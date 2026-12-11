// The ICP sheet researcher (Stability pipeline spec stage 2). One job: replace a sheet's hypotheses with what real
// people in the sub-niche actually say and do, without ever overwriting the founder.
// It runs only when the founder clicks "Research this ICP" on a sheet, and it saves nothing: it returns the sheet with
// the research merged in, and the founder reads it and clicks Save, like the drafter.
// The rules are in code, not left to the model:
// - the owner (group A) and, on OAS, their customers (group B) are kept apart: customer evidence only goes on
//   "Their customers", owner evidence on every other field
// - an evidence quote is kept only if it is really on the opened page or in the search snippet of a URL that was found
// - a status only goes up, and only with evidence: 1–2 independent sources → observed once, 3+ → observed repeatedly.
//   Research never sets "verified" and never touches a founder value: disagreeing evidence becomes a conflict
// - language phrases are kept only if they appear word for word in what was read
// - a per-run budget guard stops before any step that would pass the cap (Haiku $0.05, Opus $0.60)

import { askJson, PRICES } from "./ai";
import { serperWeb, type WebResult } from "./serper";
import { Reader } from "./reader";
import { ICP_FIELDS, cleanConflicts, cleanFields, stabilityRules, type IcpConflict, type IcpEvidence, type IcpField, type IcpStatus } from "./icp";
import { RUN_CTX } from "./util";

const OPUS = "anthropic/claude-opus-5.5";
/** Per-run caps in USD (model calls plus searches). Deep research runs the reading step on Opus. */
export const ICP_BUDGET = { haiku: 0.05, opus: 0.6 };
const LIMITS = { haiku: { queries: 10, pages: 6, out: 6000 }, opus: { queries: 14, pages: 10, out: 8000 } };

const str = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const squash = (t: string) => String(t ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const contains = (text: string, words: string) => { const p = squash(words); return p.length >= 3 && (" " + squash(text) + " ").includes(" " + p + " "); };
function urlKey(raw: unknown): string {
  try { const u = new URL(String(raw ?? "").trim()); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, "").toLowerCase() + u.pathname.replace(/\/$/, "") + u.search : ""; } catch { return ""; }
}
const RANK: Record<string, number> = { hypothesis: 0, observed_once: 1, observed_repeatedly: 2, verified: 3 };

type Hit = WebResult & { group: "A" | "B"; tier: number };
type Found = { quote?: string; url?: string; date?: string; platform?: string; who?: string; group?: string; agrees?: boolean; source_kind?: string };
type Reply = { fields?: Record<string, { value?: string; evidence?: Found[] }>; language?: string[]; open?: string[] };
export type SheetIn = { name: string; fields: Record<string, IcpField>; language: string[]; conflicts: IcpConflict[] };
export type ResearchOut = { fields: Record<string, IcpField>; language: string[]; conflicts: IcpConflict[]; open: string[]; changes: string[]; added: number };

/* ---------- The merge: pure, so the rules can be tested without a model ---------- */
/** Merges the model's reply into the sheet. `hits` are the search results, `pages` the opened page texts by URL. */
export function mergeResearch(sheet: SheetIn, r: Reply, hits: Hit[], pages: Map<string, string>, channel: string): ResearchOut {
  const fields: Record<string, IcpField> = JSON.parse(JSON.stringify(sheet.fields ?? {}));
  const conflicts: IcpConflict[] = [...(sheet.conflicts ?? [])];
  const byUrl = new Map(hits.map((h) => [urlKey(h.url), h]));
  const changes = new Set<string>();
  let added = 0;
  // One piece of evidence, checked: a real found URL, the right group for the field, and a quote really on the page.
  const check = (key: string, e: Found): (IcpEvidence & { agrees: boolean }) | null => {
    const hit = byUrl.get(urlKey(e?.url));
    if (!hit) return null;
    const group = String(e.group ?? hit.group).toUpperCase() === "B" ? "B" : "A";
    if (group === "B" && (channel !== "OAS" || key !== "their_customers")) return null;
    if (group === "A" && key === "their_customers") return null;
    if (/vendor|agency/i.test(String(e.source_kind ?? ""))) return null; // never audience evidence
    const quote = str(e.quote, 400).replace(/^["“]|["”]$/g, "").split(/\s+/).slice(0, 25).join(" ");
    const read = `${pages.get(hit.url) ?? ""} ${hit.snippet} ${hit.title}`;
    if (!quote || quote.length < 12 || !contains(read, quote)) return null;
    return { quote, url: hit.url, date: str(e.date || hit.date, 40), platform: str(e.platform, 80) || new URL(hit.url).hostname.replace(/^www\./, ""), who: str(e.who, 120), group, agrees: e.agrees !== false };
  };
  const keys = new Set(ICP_FIELDS.map(([k]) => k).filter((k) => channel === "OAS" || k !== "their_customers"));
  for (const [key, f] of Object.entries(r.fields ?? {})) {
    if (!keys.has(key)) continue;
    const seen = new Set((fields[key]?.evidence ?? []).map((e) => `${urlKey(e.url)}|${squash(e.quote ?? "")}`));
    const ev = (Array.isArray(f?.evidence) ? f.evidence : []).map((e) => check(key, e)).filter((e): e is IcpEvidence & { agrees: boolean } => {
      const k = e ? `${urlKey(e.url)}|${squash(e.quote ?? "")}` : "";
      if (!e || seen.has(k)) return false;
      seen.add(k); return true;
    });
    if (!ev.length) continue;
    const agree = ev.filter((e) => e.agrees).map(({ agrees: _a, ...e }) => e), disagree = ev.filter((e) => !e.agrees).map(({ agrees: _a, ...e }) => e);
    const cur = fields[key], proposed = str(f?.value, 1200);
    // Disagreeing evidence never changes a value: the founder decides.
    if (disagree.length && cur) conflicts.push({ field: key, current: cur.value, proposed: proposed && proposed !== cur.value ? proposed : "", why: "Evidence found by research disagrees with this value.", evidence: disagree });
    if (!agree.length) continue;
    if (!cur) {
      if (!proposed) continue;
      fields[key] = { value: proposed, status: statusFor(agree, "hypothesis"), evidence: agree.slice(0, 12) };
      changes.add(key); added += agree.length; continue;
    }
    cur.evidence = [...(cur.evidence ?? []), ...agree].slice(0, 12);
    added += agree.length; changes.add(key);
    if (cur.status === "founder") continue; // founder values and statuses are never touched
    // A hypothesis can be restated in the words the evidence supports; an observed value stays as it is.
    if (cur.status === "hypothesis" && proposed) cur.value = proposed;
    cur.status = statusFor(cur.evidence, cur.status);
  }
  // Language: exact phrases, found word for word in what was read. The founder's own list stays first.
  const corpus = [...pages.values(), ...hits.map((h) => `${h.title} ${h.snippet}`)].join(" \n ");
  const have = new Set((sheet.language ?? []).map(squash));
  const fresh = (Array.isArray(r.language) ? r.language : []).map((p) => str(p, 120).replace(/^["“]|["”]$/g, ""))
    .filter((p) => p && p.split(/\s+/).length <= 10 && !have.has(squash(p)) && contains(corpus, p) && (have.add(squash(p)), true)).slice(0, 15);
  return { fields: cleanFields(fields), language: [...(sheet.language ?? []), ...fresh].slice(0, 40), conflicts: cleanConflicts(dedupeConflicts(conflicts)),
    open: (Array.isArray(r.open) ? r.open : []).map((x) => str(x, 300)).filter(Boolean).slice(0, 12), changes: [...changes], added };
}

/** Independent sources = distinct pages. 1–2 → observed once, 3+ → observed repeatedly. Never down, never "verified". */
function statusFor(ev: IcpEvidence[], was: IcpStatus): IcpStatus {
  const n = new Set(ev.map((e) => urlKey(e.url)).filter(Boolean)).size;
  const next: IcpStatus = n >= 3 ? "observed_repeatedly" : n >= 1 ? "observed_once" : "hypothesis";
  return (RANK[next] ?? 0) > (RANK[was] ?? 0) ? next : was;
}
function dedupeConflicts(cs: IcpConflict[]): IcpConflict[] {
  const seen = new Set<string>();
  return cs.filter((c) => { const k = `${c.field}|${squash(c.proposed)}|${c.evidence.map((e) => urlKey(e.url)).sort().join(",")}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---------- The budget guard ---------- */
/** Rough cost of one model call: input characters (~3.5 per token) plus the full output allowance, twice (askJson may retry). */
export function estimateUsd(model: string, inputChars: number, maxOut: number): number {
  const [pi, po] = PRICES[model] ?? [4, 20];
  return 2 * ((inputChars / 3.5) * pi + maxOut * po) / 1e6;
}
async function spent(env: Env, run: string): Promise<number> {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_usage WHERE episode = ?").bind(run).first<{ usd: number }>().catch(() => null);
  return Number(r?.usd ?? 0);
}
async function guard(env: Env, run: string, cap: number, next: number, step: string) {
  const so = await spent(env, run);
  if (so + next > cap) throw new Error(`Budget guard: ${step} would take this run past $${cap.toFixed(2)} (spent $${so.toFixed(3)}, next step up to $${next.toFixed(3)}). Stopped; the sheet is unchanged.`);
}

/* ---------- The researcher ---------- */
export async function researchSheet(env: Env, channel: string, chText: string, sheet: SheetIn & { id?: number }, opts: { deep?: boolean } = {}) {
  if (!env.SERPER_API_KEY) throw new Error("SERPER_API_KEY isn't set, so nothing was searched. The sheet is unchanged.");
  const deep = !!opts.deep, model = deep ? OPUS : env.MODEL_CHECK, cap = deep ? ICP_BUDGET.opus : ICP_BUDGET.haiku, lim = deep ? LIMITS.opus : LIMITS.haiku;
  // Every call of this run (models and searches) is logged under one tag, so the guard can sum it.
  const run = `icp:${channel}:${sheet.id ?? "new"}:${Date.now()}`;
  return RUN_CTX.run({ episode: run, desk: "icp" }, async () => {
    const oas = channel === "OAS";
    const rules = stabilityRules(channel);
    const sheetLines = ICP_FIELDS.filter(([k]) => sheet.fields[k]?.value).map(([k, label]) => `- ${k} (${label}) [${sheet.fields[k].status}]: ${sheet.fields[k].value}`).join("\n");
    // 1. The search plan (Haiku): tiers in order, in the words these people use.
    const planSys = `${rules}

You plan searches for the ICP researcher of ${channel} · ${sheet.name}. Research two groups separately: A) the ICP themselves (${oas ? "the owner" : "the student and the parent"}): how they think, what they do, what they fear and want.${oas ? " B) their customers: how buyers of this kind of product decide." : ""}
Tiers, in this order (up to 3 searches per tier, in the words these people use, not marketer words): 1 their own voice (Reddit, Quora, ${oas ? "Amazon Seller Forums, trade communities, Amazon or Google reviews and Q&A for B" : "student forums"}, YouTube comments, quotes in news stories) · 2 what they search ("People also ask" wording, autocomplete phrasing, high-view YouTube titles in this niche) · 3 independent research on their behaviour (Google Scholar, usability research, surveys by credible bodies) · 4 official facts that shape their reality (platform or regulator pages, government statistics) · 5 press interviews with people from this sub-niche.
Aim at the hypotheses first. Return JSON {"queries": [{"group": "A"${oas ? ' | "B"' : ""}, "tier": 1-5, "q": "the search"}]}.`;
    const planUser = `${chText}\n\nThe sheet:\n${sheetLines || "(no fields yet)"}`;
    await guard(env, run, cap, estimateUsd(env.MODEL_CHECK, planSys.length + planUser.length, 1200), "Planning the searches");
    const plan = await askJson<{ queries?: { group?: string; tier?: number; q?: string }[] }>(env, { episode: run, what: "ICP research: queries", model: env.MODEL_CHECK, maxTokens: 1200, system: planSys, user: planUser });
    const queries = (plan.queries ?? []).map((x) => ({ group: (oas && String(x?.group).toUpperCase() === "B" ? "B" : "A") as "A" | "B", tier: Math.max(1, Math.min(5, Number(x?.tier) || 5)), q: str(x?.q, 300) }))
      .filter((x) => x.q).sort((a, b) => a.tier - b.tier).slice(0, lim.queries);
    if (!queries.length) throw new Error("The search plan came back empty. The sheet is unchanged.");
    // 2. Search (about $0.001 each), checked against the cap before each one.
    const hits: Hit[] = [], seen = new Set<string>();
    for (const x of queries) {
      await guard(env, run, cap, 0.002, "The next search");
      try {
        for (const h of await serperWeb(env, x.q)) { const k = urlKey(h.url); if (k && !seen.has(k)) { seen.add(k); hits.push({ ...h, group: x.group, tier: x.tier }); } }
      } catch (e) { console.warn("icp research search", x.q, String(e)); }
    }
    if (!hits.length) throw new Error("Web search found nothing for this sheet. The sheet is unchanged.");
    // 3. Open the top pages of the earliest tiers: people's own words come from the page, not the snippet.
    const toRead = [...hits].sort((a, b) => a.tier - b.tier).slice(0, lim.pages);
    const reader = new Reader(env);
    const reads = await Promise.all(toRead.map((h) => reader.read(h.url, 4000))).finally(() => reader.close());
    const pages = new Map(toRead.flatMap((h, i) => reads[i].text ? [[h.url, reads[i].text] as const] : []));
    const results = hits.slice(0, 40).map((h, i) => `[${i + 1}] group ${h.group} · tier ${h.tier} · ${h.title}\n${h.url}${h.date ? ` (${h.date})` : ""}\n${pages.get(h.url) ? `Page text (opened): ${pages.get(h.url)}` : `Snippet only: ${h.snippet}`}`).join("\n\n");
    // 4. Read and extract (Haiku, or Opus on "deep"), stage 2 prompt.
    const sys = `${rules}

You are the ICP researcher for ${channel} · ${sheet.name}. Replace hypotheses with what real people in this sub-niche actually say and do. Use only the search results below.
Research two groups separately and never mix their evidence: A) the ICP themselves (${oas ? "the owner" : "the student and the parent"}).${oas ? " B) their customers: their evidence goes only on \"their_customers\"." : ""}
For each field keep only evidence from someone actually in that group. Record: exact quote (max 25 words, copied word for word from the page text or snippet) · source URL (exactly as given) · date · platform · who said it (role, not name, unless public) · group (A${oas ? " or B" : ""}) · "agrees": true if it supports the sheet's current value, false if it contradicts it · "source_kind": "audience" | "research" | "official" | "press" | "vendor".
One post is "observed once"; three or more independent sources saying the same thing are "observed, repeated". Neither is measured demand. Code sets the status from your evidence; you only give the evidence.
Give "value" only when the evidence supports a clearer statement of the field, in the people's own terms; never add what the evidence doesn't say. If evidence contradicts a value, mark it "agrees": false and keep the value: the founder decides.
Never use a vendor or agency blog as audience evidence. Never quote private messages. Never invent a quote, a person, a number or a URL.
Return JSON {"fields": {field_key: {"value": "...", "evidence": [{"quote","url","date","platform","who","group","agrees","source_kind"}]}}, "language": ["exact phrases they use, copied word for word, max 15"], "open": ["what is still a hypothesis"]}. Field keys: ${ICP_FIELDS.map(([k]) => k).filter((k) => oas || k !== "their_customers").join(", ")}.`;
    const user = `${chText}\n\nThe sheet (status in brackets; "founder" values are the founder's and never change):\n${sheetLines || "(no fields yet)"}\n\nSearch results:\n${results}`;
    await guard(env, run, cap, estimateUsd(model, sys.length + user.length, lim.out), `Reading the results on ${deep ? "Opus" : "Haiku"}`);
    const r = await askJson<Reply>(env, { episode: run, what: "ICP research", model, maxTokens: lim.out, system: sys, user });
    const out = mergeResearch(sheet, r, hits, pages, channel);
    return { ...out, research: { at: Date.now(), model, usd: Math.round((await spent(env, run)) * 10000) / 10000, queries: queries.map((x) => `${x.group} · tier ${x.tier} · ${x.q}`), pages: pages.size, open: out.open }, cap };
  });
}
