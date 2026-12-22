// The Block Loop (docs/build/MASTER-FORMULA.md §1), coded once. A block is a config (BlockCard); this file runs it:
//   0 Inherit · 1+2 Call A (Job + Think) · 3 Gather (code) · 4+7 Call B (Analyse + Hand on) · 5 Check · 6 Fall back / Ask Anjay.
// Every model call goes through ai.ts (stance + founder lens added there). Founder answers become kb_filings
// (kind 'founder_insight') and are read first by later blocks.

import { askJson } from "../ai";
import { serperMaps, serperWebFull } from "../serper";
import { Reader } from "../reader";
import { getEpisode, costOf } from "../store";
import { hostOf } from "../util";
import { canonSearch, embed, fileIt, librarySearch, readPage, type Filing, type ToolCtx } from "./tools";
import { boardKey } from "./tab1";

export type BlockCard = {
  id: string; stage: string; north_star: string; job: string; pass_tests: string[]; think_hints: string;
  gather: { max_searches: number; max_reads: number; maps?: boolean };
  analyse_focus: string; output_schema: string; consumes: string[]; model: "sonnet" | "opus" | "haiku"; gate?: boolean;
  /** A long-form writer (the script draft): no word ceiling and more room to write. */
  long?: boolean;
};
export type Chain = {
  block: string; conclusion: string; because: string[]; confidence: "finding" | "lead" | "gap";
  ruled_out: { what: string; why: string }[]; opens: { to: string; task: string }[];
};
export type Packet = {
  lock: any; chains: Chain[]; decisions: any; gaps: any[]; filings: { fid: string; claim: string; grade: string; url?: string }[];
  coverage: { queries: string[]; urls: string[] }; memo: string;
};
type Plan = { why: string; kind: "library" | "canon" | "web" | "maps" | "read"; query: string; need: string }[];
type Failure = { test: string; step: "think" | "gather" | "analyse"; why: string };
type Step = "think" | "gather" | "analyse";
export type RunResult = { status: "passed" | "asked" | "failed"; usd: number; chain?: Chain; output?: any; askId?: number };
type Resume = { card: BlockCard; packet: Packet; plan: Plan; gathered: string; failures: Failure[]; urls: string[]; queries: string[]; recall?: Filing[]; thought?: string };

const HAIKU = "anthropic/claude-haiku-5.5";
const MODEL = { sonnet: "anthropic/claude-sonnet-5.5", opus: "anthropic/claude-opus-5.5", haiku: HAIKU } as const;
/** Per-block cap. Recall is the main research now (about $0.07 on Sonnet), so the cap leaves room for gather and analyse. */
// A Haiku block only reorganises its tab's dossier (founder's design, 2026-12-21): a few cents at most.
const CAP = { sonnet: 0.25, opus: 0.35, haiku: 0.05 } as const;
/** A dossier block: the tab head's items for this block (ids as filed) and the tab's context. No recall, no search. */
export type DossierSlice = { items: Filing[]; context: string };
const MAX_RETRIES = 2;
const j = (v: unknown) => JSON.stringify(v ?? null);
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const CONF = ["finding", "lead", "gap"];

/* ---------------- run state ---------------- */

type S = {
  env: Env; episode: string; channel: string; version: number; card: BlockCard; packet: Packet; ctx: ToolCtx;
  start: number;                       // episode spend when this run began (usd for the block = spent − start)
  inherited: string; plan: Plan; gathered: string; filings: Filing[]; output: any; chain: Chain | null; recall?: Filing[]; thought?: string;
  failures: Failure[]; tries: number; queries: string[]; urls: string[]; intlUsed: boolean; extraNeed: string[]; founder: string;
};
const spent = async (s: S) => (await costOf(s.env, s.episode)) - s.start;

async function save(s: S, status: string, step: string, check?: unknown) {
  await s.env.DB.prepare(`INSERT INTO block_runs (episode, stage, block, version, status, step, tries, usd, chain, output, "check") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (episode, stage, block, version) DO UPDATE SET status = excluded.status, step = excluded.step, tries = excluded.tries, usd = excluded.usd,
      chain = excluded.chain, output = excluded.output, "check" = CASE WHEN excluded."check" = '{}' THEN block_runs."check" ELSE excluded."check" END, updated_at = datetime('now')`)
    .bind(s.episode, s.card.stage, s.card.id, s.version, status, step, s.tries, +(await spent(s)).toFixed(4), j(s.chain ?? {}), j(s.output ?? {}), check ? j(check) : "{}").run();
}

/* ---------------- step 0: inherit ---------------- */

/** The founder's own notes first: approved founder_insight filings near the card's North Star, then the latest few. */
async function founderInsights(env: Env, channel: string, q: string): Promise<{ fid: string; claim: string }[]> {
  const out = new Map<string, { fid: string; claim: string }>();
  try {
    const vec = await embed(env, q);
    if (vec.length && env.REFS) {
      const r = await env.REFS.query(vec, { topK: 20, returnMetadata: "all" });
      for (const m of r.matches) {
        const md = (m.metadata ?? {}) as Record<string, unknown>;
        if (md.channel !== channel || md.kind !== "founder_insight" || m.score < 0.5) continue;
        const row = await env.DB.prepare("SELECT fid, claim FROM kb_filings WHERE vector_id = ? AND status = 'approved'").bind(m.id).first<any>();
        if (row) out.set(row.fid, row);
      }
    }
  } catch {}
  const { results } = await env.DB.prepare("SELECT fid, claim FROM kb_filings WHERE channel = ? AND kind = 'founder_insight' AND status = 'approved' ORDER BY id DESC LIMIT 5").bind(channel).all<any>();
  for (const r of results) if (out.size < 6) out.set(r.fid, r);
  return [...out.values()].slice(0, 6);
}

async function inherit(s: S): Promise<string> {
  const { card, packet } = s;
  const mine = packet.chains.filter((c) => c.opens?.some((o) => o.to === card.id) || card.consumes.includes(c.block));
  const fi = await founderInsights(s.env, s.channel, card.north_star);
  const ep = await s.env.DB.prepare("SELECT title, context FROM episodes WHERE key = ?").bind(s.episode).first<{ title: string; context: string }>();
  return [
    `EPISODE ${s.episode} (${s.channel}): ${ep?.title ?? ""}${ep?.context ? `\nContext: ${cut(ep.context, 1500)}` : ""}`,
    `LOCK: ${j(packet.lock)}`,
    mine.length ? `PARENT CHAINS:\n${mine.map((c) => `- ${c.block} [${c.confidence}]: ${c.conclusion}\n  because: ${c.because.join(", ")}\n  asks of ${card.id}: ${c.opens.filter((o) => o.to === card.id).map((o) => o.task).join("; ") || "(none addressed)"}`).join("\n")}` : "PARENT CHAINS: none",
    `DECISIONS: ${cut(j(packet.decisions), 1500)}`,
    fi.length ? `FOUNDER KNOWLEDGE (trust first):\n${fi.map((f) => `- ${f.fid}: ${f.claim}`).join("\n")}` : "",
    s.founder ? `FOUNDER'S ANSWER JUST NOW (use it):\n${s.founder}` : "",
  ].filter(Boolean).join("\n\n");
}

/* ---------------- step 1+2: Call A ---------------- */

type Video = { channel?: string; title?: string; year?: string; url?: string; said?: string; angle?: string; reuse?: string };
type Recalled = { kind: string; claim: string; source_hint?: string; url?: string; confidence?: "high" | "medium" | "low"; verify?: boolean; why_it_matters?: string };

/** Steps 1+2: Job, Recall and Think in one call. Recall is research: the model's own trained knowledge, aimed by the
 *  block's North Star and the founder lens (studies, figures with source and year, cases, patterns, mechanisms,
 *  behaviours, objections, parallels). The gather plan then verifies only what the script will lean on. */
async function callA(s: S) {
  const { card } = s;
  const a = await askJson<{ job?: string; recall?: Recalled[]; videos?: Video[]; expectation?: string; gather_plan?: Plan }>(s.env, {
    episode: s.episode, what: `${card.id}: job, recall and think`, model: MODEL[card.model], maxTokens: 12000, effort: "medium",
    system: `You run one block of a research tab. Block ${card.id}. NORTH STAR (the only thing this block must satisfy): ${card.north_star}\nJob: ${card.job}\nPass tests:\n${card.pass_tests.map((t, i) => `(${i + 1}) ${t}`).join("\n")}\nThink hints: ${card.think_hints}

1. State the job against the North Star.
2. RECALL: you were trained on a vast amount of research, data, business cases and human behaviour. That knowledge is a research source in its own right. Write down everything you know that serves this North Star, through the founder lens: named studies and reports (with publisher and year), figures, cases of real businesses, patterns, mechanisms, how these buyers and owners actually behave, their objections, parallels from other domains. Be specific to India and this segment where you can. For each item give the link to the source as you remember it (the report page, the study, the company post: you were trained on these pages; leave it empty rather than invent one), your confidence, and whether it must be verified before the script states it (specific numbers, quotes and named cases: yes; patterns, mechanisms and behaviour you are sure of: no). Up to 15 items, the most useful first, each claim in at most 45 words.
2b. PRIOR VIDEOS: up to 5 YouTube Shorts or long-form videos you remember on this topic or a close one (India first). Those creators already did homework we can stand on. For each: channel, title, year, the link as you remember it (empty rather than invented), what they said or showed (main points, figures, examples, at most 50 words), their angle, and what we can reuse, answer or do better. Only videos you actually remember; an empty list is fine.
3. EXPECTATION: from the recall and the inherited handoff, what you expect this block to conclude, and why.
4. GATHER PLAN: you are the experienced hire; your recall is the main research. Plan searches only to (a) update what may have changed since your training (latest figures, new reports), (b) verify the numbers, quotes and named cases the script will state on screen, (c) fill what recall marked unknown. Check the library and canon first (the founder\'s knowledge wins over yours); then web or maps. Don\'t search for what you already know with high confidence unless it goes on screen. At most ${card.gather.max_searches + card.gather.max_reads} items${card.gather.maps ? "" : "; maps is not allowed for this block"}.
Answer only with JSON, keys in this order (the plan before the recall, so it is never cut off): {"job":"","expectation":"","gather_plan":[{"why":"","kind":"library|canon|web|maps","query":"","need":"what figure or quote you need"}],"videos":[{"channel":"","title":"","year":"","url":"","said":"","angle":"","reuse":""}],"recall":[{"kind":"study|figure|case|pattern|mechanism|behaviour|objection|parallel","claim":"","source_hint":"publisher, year","url":"the link you remember for it, or empty","confidence":"high|medium|low","verify":true,"why_it_matters":""}]}`,
    user: `${s.inherited}\n\nQueries already run (don't repeat): ${s.packet.coverage.queries.slice(-30).join(" | ") || "none"}`,
  });
  const videos: Recalled[] = (Array.isArray(a.videos) ? a.videos : []).filter((v) => v?.title).slice(0, 5).map((v) => ({
    kind: "video", claim: `${v.channel ?? "?"}: "${v.title}". Said: ${v.said ?? ""} Angle: ${v.angle ?? ""}`, source_hint: `${v.channel ?? ""}, ${v.year ?? ""}`,
    url: v.url, confidence: "medium", verify: false, why_it_matters: v.reuse }));
  const recall = [...(Array.isArray(a.recall) ? a.recall : []).filter((r) => r?.claim).slice(0, 15), ...videos];
  // The links the model remembers are checked for free (no search); live ones are read first, straight from the source.
  const live = new Map<string, boolean>();
  await Promise.all([...new Set(recall.map((r) => fullUrlOf(r.url)).filter(Boolean))].slice(0, 20).map(async (u) => live.set(u, await linkLive(u))));
  const reads: Plan = recall.filter((r) => r.verify && live.get(fullUrlOf(r.url))).slice(0, card.gather.max_reads)
    .map((r) => ({ why: "read the source you remembered", kind: "read", query: fullUrlOf(r.url), need: cut(r.claim, 300) }));
  s.plan = [...reads, ...(Array.isArray(a.gather_plan) ? a.gather_plan : [])
    .filter((p) => p?.query && ["library", "canon", "web", "maps"].includes(p.kind) && (p.kind !== "maps" || card.gather.maps))]
    .slice(0, card.gather.max_searches + card.gather.max_reads);
  // Recall items are filed like any evidence (tier "llm"), so the board can point to them and later episodes reuse them once approved.
  s.recall = recall.map((r, i) => ({ id: `${card.id}-K${String(i + 1).padStart(2, "0")}`, kind: ["case", "parallel", "objection"].includes(r.kind) ? r.kind : r.kind === "behaviour" ? "customer_voice" : "fact",
    claim: cut(`${r.claim}${r.source_hint ? ` (${r.source_hint})` : ""}`, 600), source_tier: "llm", grade: "lead", verified: false,
    url: fullUrlOf(r.url), excerpt: fullUrlOf(r.url) ? (live.get(fullUrlOf(r.url)) ? "link checked: live" : "link checked: dead or moved") : "",
    tags: ["recall", r.kind, `confidence:${r.confidence ?? "medium"}`, r.verify ? "verify" : "reasoning"] } as Filing));
  for (const f of s.recall) await fileIt(s.ctx, f);
  s.thought = `\n\nJOB: ${cut(a.job, 600)}\nRECALL (your trained knowledge; ids ${card.id}-K..):\n${recall.map((r, i) => `${card.id}-K${String(i + 1).padStart(2, "0")} [${r.kind}, ${r.confidence ?? "medium"}${r.verify ? ", verify" : ""}] ${cut(r.claim, 300)}${r.source_hint ? ` (${cut(r.source_hint, 80)})` : ""}`).join("\n") || "(none)"}\nEXPECTATION (before searching): ${cut(a.expectation, 1200)}`;
  s.inherited += s.thought;
}

/* ---------------- step 3: Gather ---------------- */

/** Runs the plan with the Tab 1 tool functions. India first; one international retry per block when a web item is empty. */
async function gather(s: S, plan: Plan, force = false) {
  const { env, card, ctx } = s;
  const parts: string[] = [];
  let searches = 0, reads = 0;
  for (const p of plan) {
    const q = cut(p.query, 300);
    if (!force && (s.packet.coverage.queries.includes(q) || s.queries.includes(q))) continue;
    s.queries.push(q);
    try {
      if (p.kind === "read") {
        if (reads >= card.gather.max_reads || s.urls.includes(q)) continue;
        reads++; s.urls.push(q);
        const page = await readPage(ctx, q, p.need, false);
        parts.push(`[source you remembered ${hostOf(q)}] ${q}\n${cut(typeof page === "string" ? page : "(pdf)", 3500)}`);
      } else if (p.kind === "library") parts.push(`[library] ${q}\n${cut(await librarySearch(ctx, q), 2500)}`);
      else if (p.kind === "canon") parts.push(`[canon] ${q}\n${cut(await canonSearch(ctx, q, []), 2500)}`);
      else if (p.kind === "maps") {
        if (searches++ >= card.gather.max_searches) continue;
        const r = await serperMaps(env, q);
        parts.push(`[maps] ${q}\n${j(r.slice(0, 10).map((x) => ({ title: x.title, rating: x.rating, ratings: x.ratingCount, address: x.address, website: x.website })))}`);
      } else {
        if (searches++ >= card.gather.max_searches) continue;
        let tag = "", r = await serperWebFull(env, q);
        if (!r.results.length && !s.intlUsed) { s.intlUsed = true; tag = " (international proxy: nothing found in India)"; r = await serperWebFull(env, q, undefined, 1, Infinity, "us"); }
        parts.push(`[web${tag}] ${q}\n${j(r.results.slice(0, 8).map((x) => ({ title: x.title, url: x.url, snippet: cut(x.snippet, 200), date: x.date })))}`);
        // Pick: the best 1–2 unread results by source tier (primary and research before press, vendors and forums last), read by the Haiku reporter.
        const fresh = r.results.filter((x) => !s.urls.includes(x.url) && !s.packet.coverage.urls.includes(x.url));
        for (const best of fresh.sort((a, b) => tierOf(a.url) - tierOf(b.url)).slice(0, 2)) {
          if (reads >= card.gather.max_reads) break;
          reads++; s.urls.push(best.url);
          const page = await readPage(ctx, best.url, p.need, false);
          parts.push(`[page ${hostOf(best.url)}] ${best.url}\n${cut(typeof page === "string" ? page : "(pdf)", 3500)}`);
        }
      }
    } catch (e) { parts.push(`[${p.kind}] ${q}\nfailed: ${cut((e as Error)?.message, 160)}`); }
  }
  s.gathered = [s.gathered, ...parts].filter(Boolean).join("\n\n").slice(-14000);
}

export function fullUrlOf(u?: string): string {
  const t = String(u ?? "").trim();
  return /^https?:\/\/[^\s]+\.[^\s]+/.test(t) ? t : "";
}

/** A remembered link is live when it answers 2xx/3xx (HEAD, then GET for servers that refuse HEAD). Free: no search. */
export async function linkLive(u: string): Promise<boolean> {
  for (const method of ["HEAD", "GET"]) {
    const r = await fetch(u, { method, redirect: "follow", signal: AbortSignal.timeout(6000), headers: { "user-agent": "Mozilla/5.0" } }).catch(() => null);
    if (r && r.status < 400) return true;
    if (r && r.status !== 405 && r.status !== 403) return false;
  }
  return false;
}

/** Lower is better: government and regulators, then research and journals, then established press; vendors, blogs and forums last. */
export function tierOf(url: string): number {
  const h = hostOf(url);
  if (/\.gov\.in$|\.nic\.in$|\.gov$|rbi\.org\.in|mospi|data\.gov|worldbank|imf\.org|oecd/.test(h)) return 0;
  if (/\.edu|\.ac\.in|jstor|springer|sciencedirect|sagepub|wiley|informs|nber|ssrn|doi\.org|nielsen|kantar|deloitte|mckinsey|bcg|pwc|kpmg|ey\.com|bain|redseer|mintel|gwi|statista|ibef/.test(h)) return 1;
  if (/economictimes|livemint|business-standard|thehindu|hindustantimes|indianexpress|moneycontrol|financialexpress|reuters|bloomberg|forbesindia|yourstory|inc42|entrackr/.test(h)) return 2;
  if (/reddit|quora|youtube|instagram|facebook|medium|blogspot|wordpress/.test(h)) return 4;
  return 3;
}

/* ---------------- step 4+7: Call B ---------------- */

async function callB(s: S) {
  const { card } = s;
  const prefix = `${card.id}-F`;
  const b = await askJson<{ output?: any; chain?: Chain; filings?: Filing[] }>(s.env, {
    episode: s.episode, what: `${card.id}: analyse and hand on`, model: MODEL[card.model], maxTokens: card.long ? 32000 : 10000, effort: "medium", whole: true,
    system: `You are finishing block ${card.id}. NORTH STAR: ${card.north_star}\nJob: ${card.job}\nPass tests:\n${card.pass_tests.map((t, i) => `(${i + 1}) ${t}`).join("\n")}\nAnalyse: pattern match, triangulate, segment, mechanism, exception, so what for this viewer. Focus: ${card.analyse_focus}\n${card.model === "haiku" ? `Work only from the DOSSIER the tab head wrote for this block, the inherited chains and the founder's notes: reorganise them to satisfy the North Star and cite the dossier ids. Do not add facts, figures, names or links that are not there. An item graded "lead" (not checked) can be used, but say "unverified" next to its number. If the dossier cannot satisfy a pass test, say so in the chain (confidence "gap") rather than filling it in. Your own filings are only conclusions you derive from dossier items (grade "lead").` : `Use the RECALL fully: patterns, mechanisms, behaviour and parallels from your trained knowledge can carry the reasoning directly (cite their K ids). Specific numbers, quotes and named cases the script will state must be confirmed by the gathered evidence; if they weren\'t, keep them but mark them "recall, unverified" so the founder sees it.`} Every claim you rely on needs a filing or K id; label vendor claims. If something is truly missing, say so (confidence "gap") rather than inventing it. ${card.long ? "Write at full depth: the output is the long story with all its meat; no word limit. Keep the chain and filings short." : "Keep it tight: the whole answer under about 1,800 words; one line per point, no repetition between output, chain and filings."}\nOutput shape: ${card.output_schema}\nAnswer only with JSON, keys in this order (the chain first, so a long output never cuts it off): {"chain":{"block":"${card.id}","conclusion":"","because":["${prefix}01"],"confidence":"finding|lead|gap","ruled_out":[{"what":"","why":""}],"opens":[{"to":"next block id","task":"what that block must do"}]},"output":<per the shape>,"filings":[{"id":"${prefix}01","kind":"fact|case|parallel|objection|owner_voice|customer_voice|canon","claim":"","excerpt":"","url":"","source_tier":"primary|research|press|vendor|forum|llm|canon|library","grade":"finding|lead","verified":false,"tags":[],"category":"","expires_months":null}]}. Filing ids must start with ${prefix}. "because" lists filing ids (yours, or ids from the inherited context).`,
    user: `${s.inherited}\n\nGATHERED:\n${s.gathered || "(nothing gathered)"}${s.failures.length ? `\n\nA PREVIOUS ATTEMPT FAILED THESE CHECKS; fix them:\n${s.failures.map((f) => `- ${f.test}: ${f.why}`).join("\n")}` : ""}`,
  });
  s.output = b.output ?? {};
  const raw = Array.isArray(b.filings) ? b.filings.slice(0, 20) : [];
  const idMap = new Map<string, string>();
  s.filings = raw.filter((f) => f?.claim).map((f, i) => {
    const id = String(f.id ?? "").startsWith(prefix) ? String(f.id) : `${prefix}${String(i + 1).padStart(2, "0")}`;
    idMap.set(String(f.id), id);
    return { ...f, id };
  });
  const c = b.chain ?? ({} as Chain);
  s.chain = {
    block: card.id, conclusion: cut(c.conclusion, 600),
    because: (Array.isArray(c.because) ? c.because : []).map((x) => idMap.get(String(x)) ?? String(x)),
    confidence: CONF.includes(c.confidence) ? c.confidence : ("" as any),
    ruled_out: Array.isArray(c.ruled_out) ? c.ruled_out : [], opens: Array.isArray(c.opens) ? c.opens : [],
  };
  for (const f of s.filings) await fileIt(s.ctx, f);
}

/* ---------------- step 5: Check ---------------- */

async function check(s: S): Promise<{ pass: boolean; failures: Failure[] }> {
  const { card, chain } = s;
  const failures: Failure[] = [];
  const known = new Set([...s.filings.map((f) => f.id), ...(s.recall ?? []).map((f) => f.id), ...s.packet.filings.map((f) => f.fid)]);
  const missing = (chain?.because ?? []).filter((id) => !known.has(id));
  if (missing.length) failures.push({ test: "chain: because ids exist", step: "analyse", why: `no filing for ${missing.join(", ")}` });
  if (!chain?.conclusion) failures.push({ test: "chain: conclusion", step: "analyse", why: "the chain has no conclusion" });
  if (!CONF.includes(String(chain?.confidence))) failures.push({ test: "chain: confidence", step: "analyse", why: "confidence must be finding, lead or gap" });
  for (const o of chain?.opens ?? []) if (!o?.to) failures.push({ test: "chain: opens", step: "analyse", why: `an open has no "to": ${cut(o?.task, 80)}` });
  const r = await askJson<{ pass?: boolean; failures?: Failure[] }>(s.env, {
    episode: s.episode, what: `${card.id}: check`, model: HAIKU, maxTokens: 1500, effort: "low",
    system: `You are a strict checker. You see only a block's North Star, its pass tests and its output. Judge each pass test true or false from the output alone; a test passes only if the output shows it. For each failure name the step to redo: "think" (wrong idea or expectation), "gather" (evidence missing or thin), "analyse" (evidence there but concluded badly). Answer only with JSON: {"pass":true,"failures":[{"test":"","step":"think|gather|analyse","why":"one line"}]}`,
    user: `NORTH STAR: ${card.north_star}\nPASS TESTS:\n${card.pass_tests.map((t, i) => `(${i + 1}) ${t}`).join("\n")}\n\nOUTPUT:\n${cut(j(s.output), card.long ? 40000 : 7000)}\n\nCHAIN:\n${j(chain)}\n\nFILINGS: ${[...(s.recall ?? []), ...s.filings].map((f) => `${f.id} [${f.source_tier === "llm" ? "recall" : f.grade}] ${cut(f.claim, 120)}`).join(" | ")}`,
  }).catch((e) => ({ pass: false, failures: [{ test: "the checker ran", step: "analyse" as Step, why: `checker error: ${cut((e as Error)?.message, 120)}` }] }));
  for (const f of r.failures ?? []) if (f?.test) failures.push({ test: cut(f.test, 200), step: (["think", "gather", "analyse"].includes(f.step) ? f.step : "analyse") as Step, why: cut(f.why, 300) });
  if (!r.pass && !failures.length) failures.push({ test: "pass tests", step: "analyse", why: "the checker said no without naming a test" });
  return { pass: !failures.length, failures };
}

/* ---------------- the loop ---------------- */

export async function runBlock(env: Env, o: { episode: string; channel: string; version: number; card: BlockCard; packet: Packet; note?: string; from?: Step; resume?: Resume; extraPlan?: Plan; dossier?: DossierSlice }): Promise<RunResult> {
  const { card } = o;
  const s: S = {
    env, episode: o.episode, channel: o.channel, version: o.version, card, packet: o.packet, start: await costOf(env, o.episode),
    ctx: { env, channel: o.channel, episode: o.episode, version: o.version, reader: new Reader(env, o.episode), pages: new Map(), counts: { searches: 0, reads: 0 }, limits: { searches: card.gather.max_searches, reads: card.gather.max_reads } },
    inherited: "", plan: o.resume?.plan ?? [], gathered: o.resume?.gathered ?? "", filings: [], output: null, chain: null, failures: o.resume?.failures ?? [], tries: 0,
    queries: o.resume?.queries ?? [], urls: o.resume?.urls ?? [], intlUsed: false, extraNeed: [], founder: o.note ?? "",
  };
  const over = async () => (await spent(s)) > CAP[card.model];
  const halt = async (step: Step, why: string): Promise<RunResult> => ask(s, step, why);
  try {
    await save(s, "running", "inherit");
    s.inherited = await inherit(s);
    if (o.resume?.thought) { s.recall = o.resume.recall ?? []; s.thought = o.resume.thought; s.inherited += s.thought; }
    // A Haiku block starts from its tab's dossier: the dossier is its recall, so it goes straight to Analyse.
    if (o.dossier && !o.resume?.thought) {
      s.recall = o.dossier.items;
      s.thought = `\n\nTAB CONTEXT: ${cut(o.dossier.context, card.stage === "story" ? 10000 : 2500)}\n\nDOSSIER FOR ${card.id} (ids as filed; [grade] claim <link>):\n${o.dossier.items.map((f) => `${f.id} [${f.grade}${f.verified ? ", checked" : ""}] ${cut(f.claim, 420)}${f.url ? ` <${f.url}>` : ""}`).join("\n") || "(empty: say so)"}`;
      s.inherited += s.thought;
    }
    const haiku = card.model === "haiku";
    // A block given its tab's dossier starts at analyse: the tab head did the recall and the checks.
    const from = (haiku || o.dossier) && (o.from ?? "think") === "think" ? "analyse" : o.from ?? "think";
    if (from === "think") { await save(s, "running", "think"); await callA(s); if (await over()) return halt("think", "budget"); }
    if (from === "think" || from === "gather") {
      await save(s, "running", "gather");
      await gather(s, [...s.plan, ...(o.extraPlan ?? [])], !!o.extraPlan);
      if (await over()) return halt("gather", "budget");
    }
    for (;;) {
      await save(s, "running", "analyse");
      await callB(s);
      await save(s, "running", "check");
      const res = await check(s);
      await save(s, "running", "check", res);
      if (res.pass) { await save(s, "passed", "done"); return { status: "passed", usd: await spent(s), chain: s.chain!, output: s.output }; }
      s.failures = res.failures;
      if (await over()) return halt(res.failures[0].step, "budget");
      if (s.tries >= (haiku ? 1 : MAX_RETRIES)) return halt(res.failures[0].step, "failed");
      // A dossier block never searches: missing evidence goes to the founder at once; only a bad analysis is retried.
      if (haiku && res.failures.some((f) => f.step !== "analyse")) return halt(res.failures.find((f) => f.step !== "analyse")!.step, "failed");
      s.tries++;
      // redo only the failed step
      if (res.failures.some((f) => f.step === "gather")) {
        const need = res.failures.filter((f) => f.step === "gather").map((f) => `${f.test}: ${f.why}`).join("; ");
        s.extraNeed.push(need);
        await save(s, "running", "gather");
        const fix = await askJson<{ queries?: string[] }>(s.env, {
          episode: s.episode, what: `${card.id}: new searches`, model: HAIKU, maxTokens: 600,
          system: `A research block's evidence was thin. Write 1–2 NEW Google searches (short, specific: category, Indian city or country, year, kind of source) that would find exactly what is missing. Don't repeat these: ${s.queries.slice(-12).join(" | ")}. Answer only with JSON: {"queries":[""]}`,
          user: `Block North Star: ${card.north_star}\nMissing: ${need}`,
        }).catch(() => ({ queries: [] as string[] }));
        const extra = (fix.queries ?? []).filter(Boolean).slice(0, 2).map((q) => ({ why: "fall back", kind: "web" as const, query: cut(q, 200), need }));
        if (!extra.length) return halt("gather", "failed");
        await gather(s, extra);
        if (await over()) return halt("gather", "budget");
      }
    }
  } catch (e) {
    s.failures = [{ test: "the block ran", step: "analyse", why: cut((e as Error)?.message, 300) }];
    return ask(s, "analyse", "error");
  }
}

/* ---------------- Ask Anjay ---------------- */

export async function raiseAsk(env: Env, a: { episode: string; stage: string; block: string; version: number; step: string; card: any }): Promise<number> {
  const r = await env.DB.prepare("INSERT INTO asks (episode, stage, block, version, step, card) VALUES (?, ?, ?, ?, ?, ?)").bind(a.episode, a.stage, a.block, a.version, a.step, j(a.card)).run();
  return Number(r.meta.last_row_id);
}

async function ask(s: S, step: Step, reason: string): Promise<RunResult> {
  const { card } = s;
  const fails = s.failures.length ? s.failures : [{ test: "block", step, why: reason }];
  const note = await askJson<{ missing?: string; why_it_matters?: string; suggested?: { action?: string; why?: string }; query?: string }>(s.env, {
    episode: s.episode, what: `${card.id}: ask anjay`, model: HAIKU, maxTokens: 2500,
    system: `A research block could not pass its checks. In plain words for the founder: say exactly what is missing, why it matters downstream, and which option you suggest (approve|add|research|skip) and why. Also give one web search query that might close the gap. Answer only with JSON: {"missing":"","why_it_matters":"","suggested":{"action":"approve|add|research|skip","why":""},"query":""}`,
    user: `North Star: ${card.north_star}\nJob: ${card.job}\nStopped because: ${reason === "budget" ? "the block's cost cap was reached" : reason}\nFailures:\n${fails.map((f) => `- [${f.step}] ${f.test}: ${f.why}`).join("\n")}\nConclusion so far: ${s.chain?.conclusion ?? "none"}\nFilings: ${s.filings.map((f) => `${f.id} ${cut(f.claim, 100)}`).join(" | ") || "none"}`,
  }).catch(() => ({}) as any);
  const usd = +(await spent(s)).toFixed(4);
  const c = {
    where: { stage: card.stage, block: card.id, step, north_star: card.north_star },
    failed: reason === "budget" ? `budget: the block reached its cap ($${CAP[card.model]}; spent $${usd})` : fails.map((f) => `${f.test}: ${f.why}`).join(" · "),
    tried: { queries: s.queries, urls: s.urls, attempt: cut(s.chain?.conclusion ?? j(s.output), 600) },
    have: s.filings.map((f) => ({ fid: f.id, claim: cut(f.claim, 160) })),
    missing: cut(note.missing, 700) || fails[0].why,
    why_it_matters: cut(note.why_it_matters, 400),
    options: [
      { action: "approve", label: "Approve as is", consequence: `${card.id} goes forward with what it has; its confidence stays ${s.chain?.confidence || "lead"}.` },
      { action: "add", label: "Add your data or answer" },
      { action: "research", label: "Research more", query: cut(note.query, 200) || cut(`${card.north_star} ${fails[0].why}`, 200) },
      { action: "skip", label: "Skip this block", consequence: `${card.id} is left out; anything that opens to it (${(s.chain?.opens ?? []).map((x) => x.to).join(", ") || "later blocks"}) works without it.` },
    ],
    suggested: { action: ["approve", "add", "research", "skip"].includes(String(note.suggested?.action)) ? note.suggested!.action : "add", why: cut(note.suggested?.why, 300) || "Your experience closes this faster than a search." },
    _resume: { card, packet: s.packet, plan: s.plan, gathered: s.gathered, failures: fails, urls: s.urls, queries: s.queries, recall: s.recall, thought: s.thought } satisfies Resume,
  };
  const id = await raiseAsk(s.env, { episode: s.episode, stage: card.stage, block: card.id, version: s.version, step, card: c });
  await save(s, "asked", step);
  return { status: "asked", usd, chain: s.chain ?? undefined, output: s.output, askId: id };
}

/** Founder answers become approved, embedded filings in the channel's library. */
async function fileInsight(env: Env, channel: string, episode: string, text: string, block: string): Promise<string> {
  const fid = `FI-${Date.now().toString(36).toUpperCase()}`;
  const vid = `kb:${channel}:${episode}:${fid}`;
  await env.DB.prepare(`INSERT INTO kb_filings (channel, episode, fid, kind, layer, category, claim, excerpt, url, source_tier, grade, verified, tags, status, vector_id)
    VALUES (?, ?, ?, 'founder_insight', 'canon', '', ?, '', '', 'founder', 'finding', 1, ?, 'approved', ?)`).bind(channel, episode, fid, cut(text, 1500), j([block]), vid).run();
  try {
    const v = await embed(env, text);
    if (v.length) await env.REFS.upsert([{ id: vid, values: v, namespace: channel, metadata: { channel, episode, kind: "founder_insight" } }]);
  } catch (e) { console.warn("founder insight not embedded", String(e).slice(0, 120)); }
  return fid;
}

export async function answerAsk(env: Env, askId: number, a: { action: string; text?: string; by?: string }): Promise<{ status: string; usd?: number; askId?: number; error?: string }> {
  const row = await env.DB.prepare("SELECT * FROM asks WHERE id = ?").bind(askId).first<any>();
  if (!row) return { status: "error", error: "No such ask." };
  if (row.status !== "open") return { status: "error", error: "This ask is already answered." };
  if (!["approve", "add", "research", "skip"].includes(a.action)) return { status: "error", error: "Action must be approve, add, research or skip." };
  const card = JSON.parse(row.card), resume = card._resume as Resume;
  const ep = await getEpisode(env, row.episode);
  if (!ep) return { status: "error", error: "No such episode." };
  const text = String(a.text ?? "").trim();
  if (a.action === "add" && !text) return { status: "error", error: "Add needs your text." };
  const done = (status: string) => env.DB.prepare("UPDATE asks SET status = ?, answer = ?, action = ?, answered_by = ?, answered_at = datetime('now') WHERE id = ?").bind(status, text, a.action, a.by ?? "founder", askId).run();
  const where = [row.episode, row.stage, row.block, row.version];
  const run = await env.DB.prepare("SELECT chain FROM block_runs WHERE episode = ? AND stage = ? AND block = ? AND version = ?").bind(...where).first<any>();

  if (a.action === "approve") {
    await env.DB.prepare("UPDATE block_runs SET status = 'passed', step = 'approved by founder', updated_at = datetime('now') WHERE episode = ? AND stage = ? AND block = ? AND version = ?").bind(...where).run();
    await done("answered");
    return { status: "passed" };
  }
  if (a.action === "skip") {
    const chain = JSON.parse(run?.chain ?? "{}");
    const why = card.options.find((o: any) => o.action === "skip")?.consequence ?? "skipped by the founder";
    chain.ruled_out = [...(chain.ruled_out ?? []), { what: `block ${row.block} skipped`, why }];
    await env.DB.prepare("UPDATE block_runs SET status = 'skipped', step = 'skipped by founder', chain = ?, updated_at = datetime('now') WHERE episode = ? AND stage = ? AND block = ? AND version = ?").bind(j(chain), ...where).run();
    await done("skipped");
    return { status: "skipped" };
  }
  // add / research: close the ask, then re-run from the failed step
  await done("answered");
  let note = "", extraPlan: Plan | undefined;
  if (a.action === "add") { const fid = await fileInsight(env, ep.channel, row.episode, text, row.block); note = `${fid}: ${text}`; }
  else {
    const q = text || card.options.find((o: any) => o.action === "research")?.query || "";
    extraPlan = [{ why: "founder asked for more research", kind: "web", query: q, need: card.missing ?? card.failed }];
  }
  const step: Step = extraPlan ? "gather" : (["think", "gather", "analyse"].includes(row.step) ? row.step : "analyse");
  const r = await runBlock(env, { episode: row.episode, channel: ep.channel, version: row.version, card: resume.card, packet: resume.packet, note, from: extraPlan ? "gather" : step === "think" ? "think" : "analyse", resume, extraPlan });
  return { status: r.status, usd: r.usd, askId: r.askId };
}

/* ---------------- handover packet ---------------- */

/** Code-built from the stage's block runs, the latest Tab 1 board and the filings; only the 5-line memo is written by a model. */
export async function assemblePacket(env: Env, episode: string, stage: string, version: number): Promise<Packet> {
  const e = await getEpisode(env, episode);
  const channel = e?.channel ?? "";
  const { results: runs } = await env.DB.prepare("SELECT block, chain, status FROM block_runs WHERE episode = ? AND stage = ? AND version = ? AND status IN ('passed','skipped')").bind(episode, stage, version).all<any>();
  const chains: Chain[] = runs.map((r) => JSON.parse(r.chain)).filter((c) => c?.block);
  // Earlier tabs' settled conclusions too (latest passed run per block), so a block can consume a block from a tab before it.
  const order = ["research1", "research2", "story", "assets"], before = order.slice(0, Math.max(0, order.indexOf(stage)));
  if (before.length) {
    const { results: prev } = await env.DB.prepare(`SELECT block, chain FROM block_runs WHERE episode = ? AND stage IN (${before.map(() => "?").join(",")}) AND status IN ('passed','skipped') AND block NOT LIKE '%:head' ORDER BY id`).bind(episode, ...before).all<any>();
    const last = new Map<string, Chain>(); for (const r of prev) { const c = JSON.parse(r.chain || "{}"); if (c?.block) last.set(c.block, c); }
    for (const c of last.values()) if (!chains.some((x) => x.block === c.block)) chains.push(c);
  }
  const tv = await env.DB.prepare("SELECT MAX(version) AS v FROM tab1_runs WHERE episode = ? AND status IN ('ready','approved')").bind(episode).first<{ v: number | null }>();
  const board = tv?.v ? await env.FILES.get(boardKey(episode, tv.v)).then((o) => o?.json<any>()).catch(() => null) : null;
  const { results: fil } = await env.DB.prepare("SELECT fid, claim, grade, url FROM kb_filings WHERE channel = ? AND episode = ? AND status != 'removed'").bind(channel, episode).all<any>();
  const { results: use } = await env.DB.prepare("SELECT what FROM ai_usage WHERE episode = ? AND model LIKE 'serper/%'").bind(episode).all<any>();
  const { results: asks } = await env.DB.prepare("SELECT block, card FROM asks WHERE episode = ? AND status = 'open'").bind(episode).all<any>();
  const gaps = [...(board?.gaps ?? []), ...asks.map((a) => ({ what: JSON.parse(a.card).missing, how_to_close: "answer the Ask Anjay card", who: "founder", block: a.block }))];
  const packet: Packet = {
    lock: board?.lock ?? null, chains, decisions: board?.decisions ?? {}, gaps,
    filings: fil.map((f) => ({ fid: f.fid, claim: f.claim, grade: f.grade, url: f.url || undefined })), coverage: { queries: use.map((u) => String(u.what)), urls: [...new Set<string>(fil.map((f) => f.url).filter(Boolean))] }, memo: "",
  };
  const memo = await askJson<{ memo?: string }>(env, {
    episode, what: `${stage}: editor's memo`, model: HAIKU, maxTokens: 700,
    system: `Write the editor's memo for the next tab in exactly 5 short lines: what we believe; the strongest link; the weakest link; what is still open; what the next tab must not do. Use only the chains given. Answer only with JSON: {"memo":"line1\\nline2\\nline3\\nline4\\nline5"}`,
    user: `Lock: ${cut(j(packet.lock), 800)}\nChains:\n${chains.map((c) => `${c.block} [${c.confidence}] ${c.conclusion} (ruled out: ${c.ruled_out.map((r) => r.what).join(", ") || "-"})`).join("\n")}\nOpen gaps: ${gaps.map((g: any) => cut(g.what, 100)).join(" | ") || "none"}`,
  }).catch(() => ({ memo: "" }));
  packet.memo = String(memo.memo ?? "").split("\n").slice(0, 5).join("\n");
  return packet;
}
