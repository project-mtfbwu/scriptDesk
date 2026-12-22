/**
 * Tab head: one Sonnet "homework" pass per tab (founder's design, 2026-12-21).
 *
 * The tab head reads the handoff from the previous tab, writes down everything the model already knows that the tab's
 * blocks will need (studies, figures, cases, patterns, behaviour, objections, parallels, the YouTube videos and links it
 * remembers), and plans ONE shared check. Code checks the remembered links for free, runs that check once (Haiku reads
 * pages, Serper for web and maps), and Haiku reconciles what was read with the recall. The result is the tab's master
 * research dossier: every item is filed (kb_filings), so the blocks reorganise it instead of researching again, and every
 * link and video also reaches the Assets tab.
 */
import { askJson } from "../ai";
import { serperMaps, serperVideos, serperWebFull } from "../serper";
import { Reader } from "../reader";
import { getEpisode, costOf } from "../store";
import { hostOf } from "../util";
import { searchYouTube } from "../youtube";
import { fileIt, readPage, type Filing, type ToolCtx } from "./tools";
import { assemblePacket, fullUrlOf, linkLive, tierOf } from "./engine";

const SONNET = "anthropic/claude-sonnet-5.5";
/** The parent dossier's model (founder's choice, 2026-12-21, after trials on JFA): Gemini Helium at medium effort gave
 *  nearly Opus-level depth for about a fifth of the cost ($0.135 vs $0.72). At high effort it timed out. */
const HELIUM = "google/gemini-helium";
const HAIKU = "anthropic/claude-haiku-5.5";
const j = (v: unknown) => JSON.stringify(v ?? null);
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** What each tab's blocks need from the dossier. Research 1 only for now; the other tabs follow once it is approved. */
type Tab = { name: string; prefix: string; job: string; blocks: { id: string; name: string; needs: string }[]; limits: { reads: number; web: number; maps: number }; maxOut: number; perBlock: string; videos: number };
const R1_BLOCKS = [
  { id: "R1.1", name: "Shift evidence", needs: "how the end customer's buying behaviour and environment changed (where they discover, shortlist, check, decide; who influences them now), with figures, years and sources; why now" },
  { id: "R1.2", name: "Opportunity gap", needs: "how customers choose a shop now vs how findable a typical established owner is on the same routes (Maps, reviews, search, WhatsApp, reels, AI answers); the measures to compare" },
  { id: "R1.3", name: "Belief", needs: "cases and mirrors: businesses like this owner that made the move, what they did and what changed, India first" },
  { id: "R1.4", name: "Objection handling", needs: "the owner's silent doubts in their own words (price, trust, effort, timing, 'my customers come by word of mouth'…), the answer to each, and the proof" },
  { id: "R1.5", name: "Doability", needs: "the end-to-end steps an owner takes, effort and cost, and the numbers to watch" },
  { id: "R1.6", name: "Parallel proof", needs: "parallels the owner has lived (signboard, Yellow Pages, UPI/QR…) and pattern-spreads from other domains" },
];
export const TABS: Record<string, Tab> = {
  // The parent: Opus, once, when the founder approves Tab 1. It holds the homework for the whole script; every tab head only updates it.
  parent: {
    name: "Parent dossier", prefix: "P-D",
    job: "The whole script's research, done once by the strongest model: everything every later tab needs (both research tabs, the story, the assets), with sources, links, video references and mentions, so later tabs only update and extend it.",
    blocks: [
      ...R1_BLOCKS,
      { id: "R2.1", name: "Counter-arguments and risks", needs: "where the opportunity fails or is overstated, who it doesn't suit, honest limits, and what a sceptic would say, with sources" },
      { id: "R2.2", name: "Deeper proof", needs: "official, academic and industry data that makes the strongest claims hard to dispute (government, regulators, research houses, annual reports), India first" },
      { id: "ST.1", name: "Story material", needs: "lived moments, human stories, founder stories, before/after scenes, memorable quotes and the opportunity hooks a viewer would stop for; real names where public" },
      { id: "AS.1", name: "Mentions and visuals", needs: "brands, people, places, news stories, screens, documents and videos the script can name or show, each with where to find it" },
    ],
    limits: { reads: 8, web: 6, maps: 2 }, maxOut: 56000, perBlock: "8 to 12", videos: 12,
  },
  research1: {
    name: "Research 1", prefix: "R1-D", maxOut: 32000, perBlock: "8 to 14", videos: 8,
    job: "Prove the episode's opportunity to this owner: the shift in how customers buy, the gap between that and how the owner sells, what they believe and doubt, that it is doable end to end, and parallels that make it obvious.",
    blocks: R1_BLOCKS,
    limits: { reads: 6, web: 4, maps: 2 },
  },
  // Gap-only (MASTER-FORMULA stage 4): reads Research 1's open gaps; with none left it is a simple pass and calls no model.
  research2: {
    name: "Research 2", prefix: "R2-D", maxOut: 24000, perBlock: "4 to 10", videos: 4,
    job: "Close only what Research 1 left open (its gaps, unverified leads the script leans on, the founder's open questions), add the sceptic's case and the hardest proof. Nothing Research 1 already settled is researched again.",
    blocks: [
      { id: "R2.1", name: "Counter-arguments and risks", needs: "where the opportunity fails or is overstated, who it doesn't suit, honest limits, and what a sceptic would say, with sources" },
      { id: "R2.2", name: "Deeper proof", needs: "official, academic and industry data that settles Research 1's open gaps and makes the strongest claims hard to dispute, India first" },
    ],
    limits: { reads: 4, web: 4, maps: 0 },
  },
  story: {
    name: "Story", prefix: "ST-D", maxOut: 24000, perBlock: "6 to 12", videos: 4,
    job: "Material for the story, built on the research conclusions: the scenes, people, moments, hooks and headline lines that carry the opportunity to this viewer. Facts only from the research; the story is how we tell them.",
    blocks: [
      { id: "ST.1", name: "Story material", needs: "lived moments, human stories, founder stories, before/after scenes, memorable quotes, each tied to a research conclusion; real names where public" },
      { id: "ST.2", name: "Headline and hook material", needs: "opportunity hooks and headline lines for this viewer (current existence → desire → missing knowledge → useful discovery), each backed by a research item" },
      { id: "ST.3", name: "Script draft", needs: "the research items the spoken script will state: the figures, cases, parallels and objection answers that carry each beat, with their exact wording and source" },
    ],
    // No Google search after Research 2 (founder, 2026-12-21): Story and Assets work from what the research found.
    limits: { reads: 2, web: 0, maps: 0 },
  },
  assets: {
    name: "Assets", prefix: "AS-D", maxOut: 20000, perBlock: "6 to 12", videos: 6,
    job: "Everything the edit can show or name, with where to get it: screens, documents, news, brands, people, places, b-roll and reference videos, each tied to the research item or story beat it supports.",
    blocks: [
      { id: "AS.1", name: "Mentions and visuals", needs: "brands, people, places, news stories, screens and documents the script can name or show, each with where to find it" },
      { id: "AS.2", name: "B-roll and references", needs: "b-roll to shoot or source, reference videos and links, each tied to a beat or research item, with its source and any rights note" },
    ],
    limits: { reads: 2, web: 0, maps: 0 },
  },
};

/** Tabs in order: each tab's handoff carries the conclusions of the tabs before it. */
/**
 * Past script beats of this channel close to this topic, as text: "OAS-110 [hook] line". Read from the vector library
 * (kind script_beat), with the beat text from the vector's metadata or the episode's final script.json in R2.
 */
export async function pastBeats(env: Env, channel: string, episode: string, topic: string, n = 12): Promise<string> {
  try {
    const { embed } = await import("./tools");
    const vec = await embed(env, topic);
    if (!vec.length || !env.REFS) return "";
    // Filtered on kind (a metadata index on the REFS index), so research items can never crowd the beats out.
    const r = await env.REFS.query(vec, { topK: 20, returnMetadata: "all", namespace: channel, filter: { kind: "script_beat" } });
    const scripts = new Map<string, any>(), out: string[] = [];
    for (const m of r.matches) {
      const md = (m.metadata ?? {}) as Record<string, any>;
      if (!String(m.id).startsWith("script:") || md.episode === episode || m.score < 0.5 || out.length >= n) continue;
      let text = String(md.text ?? "");
      if (!text) {
        const ep = String(md.episode);
        if (!scripts.has(ep)) scripts.set(ep, await env.FILES.get(`final/${channel}/${ep}/script.json`).then((o) => o?.json<any>()).catch(() => null));
        text = scripts.get(ep)?.beats?.[Number(String(m.id).split(":").pop()) - 1]?.line ?? "";
      }
      if (text) out.push(`${md.episode} [${md.beat}] ${cut(text, 700)}`);
    }
    return out.join("\n");
  } catch (err) { console.warn("script library lookup failed", String(err).slice(0, 120)); return ""; }
}

/** The channel's approved library items close to this episode's topic, as text ("OAS-110/F3 [kind] claim <url>"), cited as kb ids. */
export async function libraryMatches(env: Env, e: { channel: string; title: string; context: string }, episode: string, max: number): Promise<string> {
  try {
    const { embed } = await import("./tools");
    const vec = await embed(env, `${e.title}. ${cut(e.context, 1200)}`);
    const r = vec.length && env.REFS ? await env.REFS.query(vec, { topK: 40, returnMetadata: "all" }) : { matches: [] as any[] };
    const rows: string[] = [];
    for (const m of r.matches) {
      const md = (m.metadata ?? {}) as Record<string, unknown>;
      if (md.channel !== e.channel || md.episode === episode || m.score < 0.55 || !String(m.id).startsWith("kb:")) continue;
      const f = await env.DB.prepare("SELECT episode, fid, kind, claim, url, expires FROM kb_filings WHERE vector_id = ? AND status = 'approved'").bind(m.id).first<any>();
      if (f && rows.length < max) rows.push(`${f.episode}/${f.fid} [${f.kind}${f.expires && f.expires < new Date().toISOString().slice(0, 10) ? ", stale: refresh" : ""}] ${cut(f.claim, 260)}${f.url ? ` <${f.url}>` : ""}`);
    }
    return rows.join("\n");
  } catch (err) { console.warn("library lookup failed", String(err).slice(0, 120)); return ""; }
}

/** The tab heads that may search Google. */
export const GROUNDED = new Set(["parent", "research1", "research2"]);
export const STAGE_ORDER = ["research1", "research2", "story", "assets"];

type Item = { replaces?: string; block: string; kind: string; claim: string; source?: string; source_hint?: string; url?: string; confidence?: string; verify?: boolean; why?: string };
type Video = { channel?: string; title?: string; year?: string; url?: string; said?: string; angle?: string; reuse?: string };
type Check = { kind: "read" | "web" | "maps"; query: string; need: string; for?: string[] };
type Recall = { video_queries?: string[]; tab_job?: string; check_plan?: Check[]; videos?: Video[]; context?: { icp?: string; environment?: string; stability?: string; tokens?: string }; items?: Item[]; gaps?: string[] };

export const dossierKey = (episode: string, stage: string, v: number) => `episodes/${episode}/${stage}/dossier-v${v}.json`;

/** `model`: the tab head (default Sonnet at high effort). Any model the AI binding accepts can be tried, e.g. a GPT or Gemini model. */
/** `trial`: a model comparison run. Nothing is filed and no version is recorded; the dossier is saved beside the real ones. */
export async function runDossier(env: Env, episode: string, stage: string, version: number, note?: string, model0?: string, trial = false, effort0?: "low" | "medium" | "high") {
  const tab = TABS[stage];
  // Founder's choices (2026-12-21): Helium writes the parent dossier and heads Research 1 (trial: more usable material than
  // Sonnet at about the same cost). Other tab heads stay on Sonnet until tried. Helium runs at medium: high timed out.
  // Google Search only where research happens (founder, 2026-12-21): the parent dossier, Research 1 and Research 2
  // run on Gemini Helium with grounding; Story and Assets run on Sonnet with no search.
  const model = model0 || (GROUNDED.has(stage) ? HELIUM : SONNET);
  if (model === HELIUM && !effort0) effort0 = "medium";
  const e = await getEpisode(env, episode);
  if (!tab || !e) throw new Error(`No tab ${stage} or episode ${episode}`);
  const start = await costOf(env, episode);
  const row = async (status: string, step: string, output?: unknown) => trial ? undefined : env.DB.prepare(
    `INSERT INTO block_runs (episode, stage, block, version, status, step, tries, usd, output) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
     ON CONFLICT (episode, stage, block, version) DO UPDATE SET status = excluded.status, step = excluded.step, usd = excluded.usd, output = CASE WHEN excluded.output = '{}' THEN block_runs.output ELSE excluded.output END, updated_at = datetime('now')`)
    .bind(episode, stage, `${stage}:head`, version, status, step, Math.round(((await costOf(env, episode)) - start) * 1e4) / 1e4, output == null ? "{}" : JSON.stringify(output)).run();
  await row("running", "inherit");

  // 0 Inherit: the previous tab's handoff (Tab 1's lock, decisions, gaps and what is already filed).
  const packet = await assemblePacket(env, episode, stage, version);
  // A tab head under an approved parent dossier only updates it: the parent's items for this tab's blocks come in the handoff.
  let parent: any = null;
  if (stage !== "parent") {
    const pv = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = 'parent:head' AND status = 'passed'").bind(episode).first<{ v: number | null }>();
    if (pv?.v) parent = await env.FILES.get(dossierKey(episode, "parent", pv.v)).then((o) => o?.json<any>()).catch(() => null);
  }
  const mine = new Set(tab.blocks.map((b) => b.id));
  const pItems: any[] = (parent?.filings ?? []).filter((f: any) => (f.tags ?? []).some((t: string) => mine.has(t)) || (f.tags ?? []).includes("video"));
  const update = pItems.length > 0;
  // Earlier tabs' conclusions (their chain records), so each tab builds on what was settled before it.
  const before = STAGE_ORDER.slice(0, Math.max(0, STAGE_ORDER.indexOf(stage)));
  const { results: prevRuns } = before.length ? await env.DB.prepare(`SELECT stage, block, chain, status FROM block_runs WHERE episode = ? AND stage IN (${before.map(() => "?").join(",")}) AND block NOT LIKE '%:head' ORDER BY id`).bind(episode, ...before).all<any>() : { results: [] as any[] };
  const latest = new Map<string, any>(); for (const r of prevRuns) latest.set(r.block, r);
  const prev = [...latest.values()].map((r) => ({ ...r, chain: JSON.parse(r.chain || "{}") }));
  // Research 2 is gap-only: what Research 1 left as a gap or lead, the founder's open asks, and the tab head's own gaps.
  let r2gaps: string[] = [];
  if (stage === "research2") {
    const rv = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = 'research1:head' AND status = 'passed'").bind(episode).first<{ v: number | null }>();
    const r1 = rv?.v ? await env.FILES.get(dossierKey(episode, "research1", rv.v)).then((o) => o?.json<any>()).catch(() => null) : null;
    r2gaps = [
      ...prev.filter((r) => r.stage === "research1" && (r.status === "asked" || ["gap", "lead"].includes(r.chain?.confidence))).map((r) => `${r.block} (${r.status === "asked" ? "waiting on the founder" : r.chain.confidence}): ${cut(r.chain?.conclusion, 300)}`),
      ...(r1?.gaps ?? []).map((g: unknown) => `Research 1 dossier gap: ${cut(g, 300)}`),
    ];
    if (!r2gaps.length) {
      const dossier = { stage, version, simple_pass: true, note: "Research 1 left no gaps or leads: nothing to research again.", blocks: Object.fromEntries(tab.blocks.map((b) => [b.id, []])), filings: [], usd: 0 };
      if (!trial) { await env.FILES.put(dossierKey(episode, stage, version), JSON.stringify(dossier)); await row("passed", "simple pass", dossier); }
      return { status: "passed", usd: 0, filed: 0, simple_pass: true };
    }
  }
  // The script library: how earlier episodes of this channel told the same beats (filed when their Assets tab was approved).
  const scripts = stage === "story" ? await pastBeats(env, e.channel, episode, `${e.title}. ${cut(e.context, 1200)}`) : "";
  // The library: what earlier episodes of this channel already approved (founder knowledge, facts, cases, links), reused first.
  const library = stage === "parent" ? await libraryMatches(env, e, episode, 25) : "";
  const handoff = `EPISODE ${episode} (${e.channel}): ${e.title}\nContext: ${cut(e.context, 3000)}\n\nLOCK (from Tab 1): ${cut(j(packet.lock), 3000)}\nDECISIONS: ${cut(j(packet.decisions), 1500)}\nOPEN GAPS: ${cut(j(packet.gaps), 1500)}\nALREADY FILED (don't repeat; build on): ${packet.filings.slice(0, 60).map((f) => `${f.fid} [${f.grade}] ${cut(f.claim, 140)}`).join(" | ") || "none"}${note ? `\n\nFOUNDER NOTE: ${cut(note, 2000)}` : ""}${prev.length ? `\n\nEARLIER TABS' CONCLUSIONS (settled; build on them, don't redo them):\n${prev.map((r) => `${r.block} [${r.status === "passed" ? r.chain?.confidence ?? "" : r.status}] ${cut(r.chain?.conclusion, 400)}`).join("\n")}` : ""}${r2gaps.length ? `\n\nRESEARCH 1 LEFT THESE OPEN (close only these; nothing else is researched again):\n${r2gaps.map((g) => `- ${g}`).join("\n")}` : ""}${scripts ? `\n\nFROM OUR SCRIPT LIBRARY (beats earlier episodes of this channel used; learn what worked, keep the voice, don't copy lines or reuse their facts unless this episode's research carries them):\n${scripts}` : ""}${library ? `\n\nFROM OUR LIBRARY (approved in earlier episodes of this channel; reuse and update these instead of researching them again; cite the id in "source"):\n${library}` : ""}${update ? `\n\nPARENT DOSSIER (v${parent.version}, ${parent.model ?? "parent model"}) for your blocks:\nCONTEXT: ${cut(j(parent.context), 2500)}\n${pItems.map((f) => `${f.id} [${f.grade}${(f.tags ?? []).includes("verify") ? ", verify" : ""}] {${(f.tags ?? []).filter((t: string) => mine.has(t) || t === "video").join(",")}} ${cut(f.claim, 260)}${f.url ? ` <${f.url}>` : ""}`).join("\n")}` : ""}`;

  // 1–2 The homework: one Sonnet recall for the whole tab. The plan comes first so a long answer never cuts it off.
  await row("running", "recall");
  const r = await askJson<Recall>(env, {
    episode, what: `${tab.name}: ${update ? "tab head update" : "tab head recall"}`, model, maxTokens: update ? 12000 : tab.maxOut, effort: effort0 ?? (update ? "medium" : "high"), fallback: model,
    // Gemini checks itself against live Google Search while it writes (founder's instruction, 2026-12-21).
    grounding: model.startsWith("google/") && GROUNDED.has(stage),
    system: update ? `You are the research head of the ${tab.name} tab. The PARENT DOSSIER in the handoff, written once for the whole script, already holds the homework for your blocks. Do not repeat it. Your job is to UPDATE it for this tab, so the blocks under you only reorganise it.
TAB JOB: ${tab.job}
THE BLOCKS YOU SUPPLY:
${tab.blocks.map((b) => `- ${b.id} ${b.name}: ${b.needs}`).join("\n")}
1. CHECK PLAN (first): checks worth paying for, mainly the parent's items marked verify that will go on screen, and anything likely to have changed since training. "read" = a link to open; "web" = a search; "maps" = a plain 2–5 word Google Maps search. At most ${tab.limits.reads} reads, ${tab.limits.web} web, ${tab.limits.maps} maps.
2. VIDEOS: only videos the parent does not already list (exact channel and title, year, link only if sure, what they said, angle, reuse). An empty list is fine.
3. CONTEXT: leave each field empty unless the parent's is missing or wrong for this tab.
4. ITEMS: 0 to 5 per block, only what is missing for a block or newer than the parent. To correct a parent item, add an item with "replaces": its id and the corrected claim. Same rules: claim in at most 45 words, precise "source", "url" only when sure, verify=true for numbers, quotes and named cases.
5. GAPS: what is still unknown.
Answer only with JSON, keys in this order: {"tab_job":"","check_plan":[{"kind":"read|web|maps","query":"","need":"","for":["block id"]}],"video_queries":["up to 2 YouTube searches, only if the parent's videos are thin"],"videos":[{"channel":"","title":"","year":"","url":"","said":"","angle":"","reuse":""}],"context":{"icp":"","environment":"","stability":"","tokens":""},"items":[{"block":"","kind":"study|figure|case|pattern|mechanism|behaviour|objection|parallel|step","claim":"","source":"","url":"","confidence":"high|medium|low","verify":true,"why":"","replaces":""}],"gaps":[""]}`
    : `You are the research head of the ${tab.name}${stage === "parent" ? ", the chief researcher for the whole script: every later tab only updates what you write" : " tab"}. Your job is the homework, done once, so that the blocks under you only reorganise it and never research again.
TAB JOB: ${tab.job}
THE BLOCKS YOU SUPPLY (each needs material from you):
${tab.blocks.map((b) => `- ${b.id} ${b.name}: ${b.needs}`).join("\n")}

You are the experienced hire. You were trained on a vast amount of research, reports, business cases, YouTube videos, forum talk and human behaviour: that knowledge is the main research source. Read the handoff, then write down everything you know that the blocks need, through the founder lens (stability, token exchange, pattern selling, observation and doing, opportunity grab, shift and FOMO, pre-aware viewers), India first and specific to this segment and city.
1. CHECK PLAN (first): the few checks worth paying for, shared by all blocks. Only (a) numbers, quotes and named cases that will go on screen, (b) what may have changed since your training, (c) what you don't know and a block needs. "read" = a link you remember and want opened; "web" = a search; "maps" = a Google Maps sample, written as a plain 2–5 word search like "furniture showroom Coimbatore" (no brackets or notes), to measure typical shops against the leaders. At most ${tab.limits.reads} reads, ${tab.limits.web} web, ${tab.limits.maps} maps.
2. VIDEOS: up to ${tab.videos} YouTube Shorts or long-form videos you actually remember on this topic or close to it (India first; local-business, retail, D2C, furniture, Google Maps and marketing channels count): the exact channel name and video title so it can be looked up, year, the link only if you are sure, what they said or showed (main points, figures, examples), their angle, and what we can reuse, answer or do better.
3. CONTEXT: one paragraph each on the ICP (owner and end customer), the environment now, what stability means for them, and the token exchange at stake.
4. ITEMS: for each block, the studies (publisher, year), figures, cases, patterns, mechanisms, behaviour, objections (in the owner's words), parallels, steps, mentions and story moments you know. Each claim in at most 45 words. Name its source precisely in "source" (publisher, exact report, article or page title, year) so it can be looked up; give "url" only when you are sure of it. Your confidence, and verify=true for specific numbers, quotes and named cases. ${tab.perBlock} items per block, the most useful first; go deep: real names, real figures, real cases, Indian and global.
5. GAPS: what no one knows yet that a block needs.
Answer only with JSON, keys in this order: {"tab_job":"","check_plan":[{"kind":"read|web|maps","query":"url or search","need":"the figure or quote","for":["block id"]}],"video_queries":["2 YouTube searches that would find the best existing videos on this topic, India first"],"videos":[{"channel":"","title":"","year":"","url":"","said":"","angle":"","reuse":""}],"context":{"icp":"","environment":"","stability":"","tokens":""},"items":[{"block":"block id","kind":"study|figure|case|pattern|mechanism|behaviour|objection|parallel|step|mention|moment","claim":"","source":"publisher, exact title, year","url":"","confidence":"high|medium|low","verify":true,"why":"what it does for the block"}],"gaps":[""]}`,
    user: handoff,
  });
  const items = (Array.isArray(r.items) ? r.items : []).filter((x) => x?.claim).slice(0, 140);
  // A video counts only if the model names its channel: generic "various channels" entries are not videos we can use.
  const videos = (Array.isArray(r.videos) ? r.videos : []).filter((v) => v?.title && cut(v.channel, 80).length > 1 && !/various|several|e\.g\./i.test(`${v.channel} ${v.title}`)).slice(0, tab.videos);
  const plan = (Array.isArray(r.check_plan) ? r.check_plan : []).filter((p) => p?.query && ["read", "web", "maps"].includes(p.kind));

  // 2b Source lookup: the model names its sources; code finds the real page with one search each, so every link is real.
  await row("running", "find sources");
  const found = new Map<string, string>(); // key → url
  const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
  const match = (want: string, got: string) => { const w = words(want); if (!w.length) return false; const g = new Set(words(got)); return w.filter((x) => g.has(x)).length / w.length >= 0.6; };
  // The page must come from the named publisher: its first word shows up in the host or the result title. Document dumps never count.
  const fromPublisher = (want: string, x: { url: string; title: string }) => {
    const pub = words(want.split(/[,(]/)[0] ?? "")[0] ?? "";
    if (/scribd|slideshare|pinterest|issuu|coursehero|studocu/.test(hostOf(x.url))) return false;
    return !pub || hostOf(x.url).includes(pub) || words(x.title).includes(pub);
  };
  const asks: { key: string; q: string; want: string }[] = [
    ...items.map((x, i) => ({ key: `i${i}`, q: cut(x.source ?? x.source_hint, 160), want: cut(x.source ?? x.source_hint, 160), skip: !!fullUrlOf(x.url) || !cut(x.source ?? x.source_hint, 160) || /founder lens|method|behaviour pattern|practitioner/i.test(String(x.source ?? x.source_hint)) })).filter((a) => !a.skip),
    ...videos.map((v, i) => ({ key: `v${i}`, q: `site:youtube.com ${cut(v.channel, 60)} ${cut(v.title, 120)}`, want: `${v.title ?? ""}`, skip: !!fullUrlOf(v.url) })).filter((a) => !a.skip),
  ].slice(0, 30);
  for (let i = 0; i < asks.length; i += 6) await Promise.all(asks.slice(i, i + 6).map(async (a) => {
    const res = await serperWebFull(env, a.q).catch(() => null);
    const hit = res?.results.find((x) => match(a.want, `${x.title} ${x.snippet}`) && (a.key.startsWith("v") ? /youtube\.com|youtu\.be/.test(x.url) : fromPublisher(a.want, x)));
    if (hit) found.set(a.key, hit.url);
  }));
  // Videos: the YouTube API finds the remembered ones by channel and title, and the top videos already made on the topic.
  // YouTube API when its key is set; otherwise Google's video search through Serper (same shape, views unknown).
  const yt = async (q: string, max: number): Promise<{ url: string; title: string; channel: string; publishedAt?: string | null; views: number; short: boolean }[]> =>
    (env as any).YOUTUBE_API_KEY ? searchYouTube(env, q, { max, sinceHours: 24 * 365 * 12, order: "relevance", region: "IN" }).catch(() => [])
      : (await serperVideos(env, q).catch(() => [])).filter((x) => /youtube\.com|youtu\.be/.test(x.url)).slice(0, max).map((x) => ({ url: x.url, title: x.title, channel: x.channel, publishedAt: null, views: 0, short: /shorts\//.test(x.url) }));
  await Promise.all(videos.map(async (v, i) => {
    if (fullUrlOf(v.url)) return;
    const hit = (await yt(`${cut(v.channel, 60)} ${cut(v.title, 120)}`, 5)).find((x) => match(String(v.title ?? ""), x.title) || match(String(v.channel ?? ""), x.channel));
    if (hit) { v.url = hit.url; v.channel = hit.channel; v.title = hit.title; }
  }));
  const topic: Video[] = [];
  for (const q of (Array.isArray(r.video_queries) ? r.video_queries : []).slice(0, 2)) for (const x of await yt(cut(q, 120), 5))
    if (!topic.some((t) => t.url === x.url) && !videos.some((t) => t.url === x.url)) topic.push({ channel: x.channel, title: x.title, year: x.publishedAt?.slice(0, 4) ?? "", url: x.url, said: `${x.views ? `${x.views.toLocaleString("en-IN")} views` : "views unknown"}${x.short ? ", a Short" : ""}. Found on YouTube for "${cut(q, 80)}"; not yet watched`, angle: "", reuse: "Watch or pull its transcript before reusing its points." });
  videos.push(...topic.slice(0, 6));
  items.forEach((x, i) => { if (!fullUrlOf(x.url) && found.get(`i${i}`)) x.url = found.get(`i${i}`); });
  videos.forEach((v, i) => { if (!fullUrlOf(v.url) && found.get(`v${i}`)) v.url = found.get(`v${i}`); });

  // 3 One shared check. Remembered links first (free), then the plan, within the tab's limits.
  await row("running", "check links");
  const urls = [...new Set([...items.map((x) => fullUrlOf(x.url)), ...videos.map((v) => fullUrlOf(v.url)), ...plan.filter((p) => p.kind === "read").map((p) => fullUrlOf(p.query))].filter(Boolean))].slice(0, 60);
  const live = new Map<string, boolean>();
  for (let i = 0; i < urls.length; i += 10) await Promise.all(urls.slice(i, i + 10).map(async (u) => live.set(u, await linkLive(u))));

  await row("running", "gather");
  const ctx: ToolCtx = { env, channel: e.channel, episode, version, reader: new Reader(env, episode), pages: new Map(), counts: { searches: 0, reads: 0 }, limits: { searches: tab.limits.web + tab.limits.maps, reads: tab.limits.reads } };
  const read: string[] = [];
  const maps: { query: string; rows: any[] }[] = [];
  let reads = 0, web = 0, mapsN = 0;
  const readOne = async (u: string, need: string, label: string) => {
    if (reads >= tab.limits.reads || read.some((x) => x.includes(u))) return;
    reads++;
    const page = await readPage(ctx, u, need, false).catch((err) => `failed: ${cut((err as Error)?.message, 120)}`);
    read.push(`[${label} ${hostOf(u)}] ${u}\n${cut(typeof page === "string" ? page : "(pdf)", 3000)}`);
  };
  for (const p of plan) {
    try {
      if (p.kind === "read") { const u = fullUrlOf(p.query); if (u && live.get(u)) await readOne(u, p.need, "remembered"); }
      else if (p.kind === "maps") {
        if (mapsN++ >= tab.limits.maps) continue;
        const hits = await serperMaps(env, cut(p.query, 200));
        maps.push({ query: cut(p.query, 200), rows: hits.slice(0, 12).map((x) => ({ title: x.title, rating: x.rating, ratings: x.ratingCount, address: x.address, website: x.website })) });
      } else {
        if (web++ >= tab.limits.web) continue;
        const res = await serperWebFull(env, cut(p.query, 300));
        const best = res.results.filter((x) => !urls.includes(x.url)).sort((a, b) => tierOf(a.url) - tierOf(b.url))[0];
        if (best) await readOne(best.url, p.need, "searched");
      }
    } catch (err) { read.push(`[${p.kind}] ${cut(p.query, 120)}\nfailed: ${cut((err as Error)?.message, 120)}`); }
  }

  // 4 Haiku reconciles: which recalled items the reading confirmed, corrected or couldn't confirm. No new claims.
  await row("running", "reconcile");
  // The parent's items marked verify are checked here too: the tab head's job is to update the parent.
  const toCheck: { i: number; x: Item; pid?: string; pf?: any }[] = [...items.map((x, i) => ({ i, x })).filter(({ x }) => x.verify),
    ...pItems.filter((f) => (f.tags ?? []).includes("verify")).slice(0, 40).map((f, k) => ({ i: 1000 + k, x: { block: "", kind: "fact", claim: f.claim } as Item, pid: f.id, pf: f }))];
  const rec = toCheck.length && read.length ? await askJson<{ updates?: { i: number; status: "verified" | "corrected" | "unconfirmed"; claim?: string; url?: string; quote?: string }[]; new_facts?: { block: string; claim: string; url: string; quote: string }[] }>(env, {
    episode, what: `${tab.name}: reconcile`, model: HAIKU, maxTokens: 4000, effort: "low",
    system: `You reconcile a research dossier with pages that were just read. For each numbered item, if a page states it, mark "verified" (give the url and the exact quote); if a page gives a different figure or fact, mark "corrected" and rewrite the claim to match the page (url and quote); otherwise "unconfirmed". Also list up to 8 new facts the pages state about the topic that a block could use (exact quote and url). Never list notes about what a page does not contain. Use only what the pages say. JSON only: {"updates":[{"i":0,"status":"verified|corrected|unconfirmed","claim":"","url":"","quote":""}],"new_facts":[{"block":"R1.x","claim":"","url":"","quote":""}]}`,
    user: `ITEMS:\n${toCheck.map(({ i, x }) => `${i}. [${x.block}] ${x.claim} (${x.source ?? x.source_hint ?? ""})`).join("\n")}\n\nPAGES READ:\n${read.join("\n\n").slice(0, 24000)}`,
  }).catch(() => ({ updates: [], new_facts: [] })) : { updates: [], new_facts: [] };
  const upd = new Map((rec.updates ?? []).map((u) => [Number(u.i), u]));

  // 5 File everything: recall items, videos, maps rows, new facts. The blocks and the Assets tab read these.
  await row("running", "file");
  const filed: Filing[] = [];
  let n = 0;
  const id = () => `${tab.prefix}${String(++n).padStart(3, "0")}`;
  items.forEach((x, i) => {
    const u = upd.get(i), url = fullUrlOf(u?.url) || fullUrlOf(x.url);
    const ok = u?.status === "verified" || u?.status === "corrected";
    filed.push({ id: id(), kind: ["case", "parallel", "objection"].includes(x.kind) ? x.kind : x.kind === "behaviour" ? "customer_voice" : "fact",
      claim: cut(`${u?.status === "corrected" && u.claim ? u.claim : x.claim}${(x.source ?? x.source_hint) ? ` (${x.source ?? x.source_hint})` : ""}`, 600),
      excerpt: ok ? cut(u?.quote, 1000) : url ? (live.get(url) ? "link checked: live" : "link checked: dead or moved") : "",
      url, source_tier: ok ? (tierOf(url) <= 1 ? "research" : tierOf(url) === 2 ? "press" : "vendor") : "llm", grade: ok ? "finding" : "lead", verified: ok,
      tags: ["dossier", stage, x.block, x.kind, `confidence:${x.confidence ?? "medium"}`, u?.status ?? (x.verify ? "verify" : "reasoning"), ...(x.replaces ? [`replaces:${cut(x.replaces, 12)}`] : [])] });
  });
  for (const v of videos) {
    const url = fullUrlOf(v.url);
    filed.push({ id: id(), kind: "fact", claim: cut(`Video: ${v.channel ?? "?"}, "${v.title}" (${v.year ?? "year?"}). Said: ${v.said ?? ""} Angle: ${v.angle ?? ""} Reuse: ${v.reuse ?? ""}`, 600),
      excerpt: url ? (live.get(url) ? "link checked: live" : "link checked: dead or moved") : "no link remembered", url, source_tier: "llm", grade: "lead", verified: false, tags: ["dossier", stage, "video"] });
  }
  for (const m of maps) for (const x of m.rows.filter((x) => cut(x.title, 200))) {
    filed.push({ id: id(), kind: "fact", claim: cut(`Maps "${m.query}": ${x.title}, ${x.rating ?? "no"} stars from ${x.ratings ?? 0} ratings${x.website ? `, site ${hostOf(x.website)}` : ", no website"}${x.address ? `, ${x.address}` : ""}`, 600),
      excerpt: "Google Maps via Serper, " + new Date().toISOString().slice(0, 10), url: fullUrlOf(x.website), source_tier: "primary", grade: "finding", verified: true, tags: ["dossier", stage, "maps", "R1.2"] });
  }
  for (const f of (rec.new_facts ?? []).slice(0, 8)) if (f?.claim && fullUrlOf(f.url))
    filed.push({ id: id(), kind: "fact", claim: cut(f.claim, 600), excerpt: cut(f.quote, 1000), url: fullUrlOf(f.url), source_tier: tierOf(f.url) <= 1 ? "research" : "press", grade: "finding", verified: true, tags: ["dossier", stage, String(f.block ?? ""), "read"] });
  // Parent items the pages verified or corrected are updated in place (same id), so every tab sees the update.
  for (const t of toCheck.filter((t) => t.pid && !trial)) {
    const u = upd.get(t.i); if (!u || u.status === "unconfirmed") continue;
    const url = fullUrlOf(u.url) || fullUrlOf(t.pf.url);
    await fileIt(ctx, { id: t.pid!, kind: t.pf.kind ?? "fact", claim: cut(u.status === "corrected" && u.claim ? u.claim : t.pf.claim, 600), excerpt: cut(u.quote, 1000), url,
      source_tier: tierOf(url) <= 1 ? "research" : tierOf(url) === 2 ? "press" : "vendor", grade: "finding", verified: true, tags: [...(t.pf.tags ?? []).filter((x: string) => x !== "verify"), u.status, `updated-by:${stage}`] });
  }
  // A rerun replaces this tab's earlier dossier rows that were never approved, so old versions don't mix in.
  if (!trial) {
    await env.DB.prepare("DELETE FROM kb_filings WHERE channel = ? AND episode = ? AND fid LIKE ? AND status = 'pending'").bind(e.channel, episode, `${tab.prefix}%`).run();
    for (const f of filed) await fileIt(ctx, f);
  }

  const dossier = {
    stage, version, tab_job: r.tab_job ?? tab.job, context: r.context ?? {}, gaps: r.gaps ?? [],
    parent: update ? { version: parent.version, items: pItems.length } : null,
    blocks: Object.fromEntries(tab.blocks.map((b) => {
      const replaced = new Set(filed.flatMap((f) => (f.tags ?? []).filter((t) => t.startsWith("replaces:")).map((t) => t.slice(9))));
      return [b.id, [...pItems.filter((f) => (f.tags ?? []).includes(b.id) && !replaced.has(f.id)).map((f) => f.id), ...filed.filter((f) => f.tags?.includes(b.id)).map((f) => f.id)]];
    })),
    videos: [...pItems.filter((f) => (f.tags ?? []).includes("video")).map((f) => f.id), ...filed.filter((f) => f.tags?.includes("video")).map((f) => f.id)], maps: maps.map((m) => ({ query: m.query, rows: m.rows.length })),
    checked: { links: urls.length, live: [...live.values()].filter(Boolean).length, pages_read: reads, web, maps: mapsN, verified: [...upd.values()].filter((u) => u.status === "verified").length, corrected: [...upd.values()].filter((u) => u.status === "corrected").length },
    filings: filed.map((f) => ({ id: f.id, kind: f.kind, claim: f.claim, url: f.url, grade: f.grade, tags: f.tags, excerpt: f.excerpt })),
    usd: Math.round(((await costOf(env, episode)) - start) * 1e4) / 1e4,
  };
  const where = trial ? `episodes/${episode}/${stage}/trial-${model.split("/").pop()}.json` : dossierKey(episode, stage, version);
  await env.FILES.put(where, JSON.stringify({ ...dossier, model }));
  if (trial) return { status: "trial", where, usd: dossier.usd, filed: filed.length };
  await row("passed", "done", { ...dossier, filings: undefined });
  return { status: "passed", usd: dossier.usd, filed: filed.length };
}

/** Every link and video filed for an episode (all tabs), for the Assets tab and the references list. Dead links are kept but marked. */
export async function linksOf(env: Env, channel: string, episode: string) {
  const { results } = await env.DB.prepare("SELECT fid, kind, claim, url, grade, verified, tags, excerpt FROM kb_filings WHERE channel = ? AND episode = ? AND url != '' AND status != 'removed' ORDER BY fid").bind(channel, episode).all<any>();
  const seen = new Set<string>();
  return results.filter((r) => !seen.has(r.url) && seen.add(r.url)).map((r) => {
    const tags: string[] = (() => { try { return JSON.parse(r.tags); } catch { return []; } })();
    const video = tags.includes("video") || /youtube\.com|youtu\.be/.test(r.url);
    return { id: r.fid, kind: video ? "video" : tags.includes("maps") ? "maps" : "link", title: cut(r.claim, 160), src: r.url, grade: r.grade, verified: !!r.verified, dead: /dead or moved/.test(r.excerpt ?? ""), tags };
  });
}
