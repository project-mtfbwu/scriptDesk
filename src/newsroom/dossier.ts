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
const HAIKU = "anthropic/claude-haiku-5.5";
const j = (v: unknown) => JSON.stringify(v ?? null);
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** What each tab's blocks need from the dossier. Research 1 only for now; the other tabs follow once it is approved. */
export const TABS: Record<string, { name: string; prefix: string; job: string; blocks: { id: string; name: string; needs: string }[]; limits: { reads: number; web: number; maps: number } }> = {
  research1: {
    name: "Research 1", prefix: "R1-D",
    job: "Prove the episode's opportunity to this owner: the shift in how customers buy, the gap between that and how the owner sells, what they believe and doubt, that it is doable end to end, and parallels that make it obvious.",
    blocks: [
      { id: "R1.1", name: "Shift evidence", needs: "how the end customer's buying behaviour and environment changed (where they discover, shortlist, check, decide; who influences them now), with figures, years and sources; why now" },
      { id: "R1.2", name: "Opportunity gap", needs: "how customers choose a shop now vs how findable a typical established owner is on the same routes (Maps, reviews, search, WhatsApp, reels, AI answers); the measures to compare" },
      { id: "R1.3", name: "Belief", needs: "cases and mirrors: businesses like this owner that made the move, what they did and what changed, India first" },
      { id: "R1.4", name: "Objection handling", needs: "the owner's silent doubts in their own words (price, trust, effort, timing, 'my customers come by word of mouth'…), the answer to each, and the proof" },
      { id: "R1.5", name: "Doability", needs: "the end-to-end steps an owner takes, effort and cost, and the numbers to watch" },
      { id: "R1.6", name: "Parallel proof", needs: "parallels the owner has lived (signboard, Yellow Pages, UPI/QR…) and pattern-spreads from other domains" },
    ],
    limits: { reads: 6, web: 4, maps: 2 },
  },
};

type Item = { block: string; kind: string; claim: string; source?: string; source_hint?: string; url?: string; confidence?: string; verify?: boolean; why?: string };
type Video = { channel?: string; title?: string; year?: string; url?: string; said?: string; angle?: string; reuse?: string };
type Check = { kind: "read" | "web" | "maps"; query: string; need: string; for?: string[] };
type Recall = { video_queries?: string[]; tab_job?: string; check_plan?: Check[]; videos?: Video[]; context?: { icp?: string; environment?: string; stability?: string; tokens?: string }; items?: Item[]; gaps?: string[] };

export const dossierKey = (episode: string, stage: string, v: number) => `episodes/${episode}/${stage}/dossier-v${v}.json`;

/** `model`: the tab head (default Sonnet at high effort). Any model the AI binding accepts can be tried, e.g. a GPT or Gemini model. */
export async function runDossier(env: Env, episode: string, stage: string, version: number, note?: string, model = SONNET) {
  const tab = TABS[stage];
  const e = await getEpisode(env, episode);
  if (!tab || !e) throw new Error(`No tab ${stage} or episode ${episode}`);
  const start = await costOf(env, episode);
  const row = async (status: string, step: string, output?: unknown) => env.DB.prepare(
    `INSERT INTO block_runs (episode, stage, block, version, status, step, tries, usd, output) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
     ON CONFLICT (episode, stage, block, version) DO UPDATE SET status = excluded.status, step = excluded.step, usd = excluded.usd, output = CASE WHEN excluded.output = '{}' THEN block_runs.output ELSE excluded.output END, updated_at = datetime('now')`)
    .bind(episode, stage, `${stage}:head`, version, status, step, Math.round(((await costOf(env, episode)) - start) * 1e4) / 1e4, output == null ? "{}" : JSON.stringify(output)).run();
  await row("running", "inherit");

  // 0 Inherit: the previous tab's handoff (Tab 1's lock, decisions, gaps and what is already filed).
  const packet = await assemblePacket(env, episode, stage, version);
  const handoff = `EPISODE ${episode} (${e.channel}): ${e.title}\nContext: ${cut(e.context, 3000)}\n\nLOCK (from Tab 1): ${cut(j(packet.lock), 3000)}\nDECISIONS: ${cut(j(packet.decisions), 1500)}\nOPEN GAPS: ${cut(j(packet.gaps), 1500)}\nALREADY FILED (don't repeat; build on): ${packet.filings.slice(0, 60).map((f) => `${f.fid} [${f.grade}] ${cut(f.claim, 140)}`).join(" | ") || "none"}${note ? `\n\nFOUNDER NOTE: ${cut(note, 2000)}` : ""}`;

  // 1–2 The homework: one Sonnet recall for the whole tab. The plan comes first so a long answer never cuts it off.
  await row("running", "recall");
  const r = await askJson<Recall>(env, {
    episode, what: `${tab.name}: tab head recall`, model, maxTokens: 32000, effort: "high", fallback: model,
    system: `You are the research head of the ${tab.name} tab. Your job is the tab's homework, done once, so that the blocks under you only reorganise it and never research again.
TAB JOB: ${tab.job}
THE BLOCKS YOU SUPPLY (each needs material from you):
${tab.blocks.map((b) => `- ${b.id} ${b.name}: ${b.needs}`).join("\n")}

You are the experienced hire. You were trained on a vast amount of research, reports, business cases, YouTube videos, forum talk and human behaviour: that knowledge is the main research source. Read the handoff, then write down everything you know that the blocks need, through the founder lens (stability, token exchange, pattern selling, observation and doing, opportunity grab, shift and FOMO, pre-aware viewers), India first and specific to this segment and city.
1. CHECK PLAN (first): the few checks worth paying for, shared by all blocks. Only (a) numbers, quotes and named cases that will go on screen, (b) what may have changed since your training, (c) what you don't know and a block needs. "read" = a link you remember and want opened; "web" = a search; "maps" = a Google Maps sample, written as a plain 2–5 word search like "furniture showroom Coimbatore" (no brackets or notes), to measure typical shops against the leaders. At most ${tab.limits.reads} reads, ${tab.limits.web} web, ${tab.limits.maps} maps.
2. VIDEOS: up to 8 YouTube Shorts or long-form videos you actually remember on this topic or close to it (India first; local-business, retail, D2C, furniture, Google Maps and marketing channels count): the exact channel name and video title so it can be looked up, year, the link only if you are sure, what they said or showed (main points, figures, examples), their angle, and what we can reuse, answer or do better.
3. CONTEXT: one paragraph each on the ICP (owner and end customer), the environment now, what stability means for them, and the token exchange at stake.
4. ITEMS: for each block, the studies (publisher, year), figures, cases, patterns, mechanisms, behaviour, objections (in the owner's words), parallels and steps you know. Each claim in at most 45 words. Name its source precisely in "source" (publisher, exact report, article or page title, year) so it can be looked up; give "url" only when you are sure of it. Your confidence, and verify=true for specific numbers, quotes and named cases. 8 to 14 items per block, the most useful first; go deep: real names, real figures, real cases, Indian and global.
5. GAPS: what no one knows yet that a block needs.
Answer only with JSON, keys in this order: {"tab_job":"","check_plan":[{"kind":"read|web|maps","query":"url or search","need":"the figure or quote","for":["R1.x"]}],"video_queries":["2 YouTube searches that would find the best existing videos on this topic, India first"],"videos":[{"channel":"","title":"","year":"","url":"","said":"","angle":"","reuse":""}],"context":{"icp":"","environment":"","stability":"","tokens":""},"items":[{"block":"R1.x","kind":"study|figure|case|pattern|mechanism|behaviour|objection|parallel|step","claim":"","source":"publisher, exact title, year","url":"","confidence":"high|medium|low","verify":true,"why":"what it does for the block"}],"gaps":[""]}`,
    user: handoff,
  });
  const items = (Array.isArray(r.items) ? r.items : []).filter((x) => x?.claim).slice(0, 80);
  // A video counts only if the model names its channel: generic "various channels" entries are not videos we can use.
  const videos = (Array.isArray(r.videos) ? r.videos : []).filter((v) => v?.title && cut(v.channel, 80).length > 1 && !/various|several|e\.g\./i.test(`${v.channel} ${v.title}`)).slice(0, 8);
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
  const toCheck = items.map((x, i) => ({ i, x })).filter(({ x }) => x.verify);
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
      tags: ["dossier", stage, x.block, x.kind, `confidence:${x.confidence ?? "medium"}`, u?.status ?? (x.verify ? "verify" : "reasoning")] });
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
  // A rerun replaces this tab's earlier dossier rows that were never approved, so old versions don't mix in.
  await env.DB.prepare("DELETE FROM kb_filings WHERE channel = ? AND episode = ? AND fid LIKE ? AND status = 'pending'").bind(e.channel, episode, `${tab.prefix}%`).run();
  for (const f of filed) await fileIt(ctx, f);

  const dossier = {
    stage, version, tab_job: r.tab_job ?? tab.job, context: r.context ?? {}, gaps: r.gaps ?? [],
    blocks: Object.fromEntries(tab.blocks.map((b) => [b.id, filed.filter((f) => f.tags?.includes(b.id)).map((f) => f.id)])),
    videos: filed.filter((f) => f.tags?.includes("video")).map((f) => f.id), maps: maps.map((m) => ({ query: m.query, rows: m.rows.length })),
    checked: { links: urls.length, live: [...live.values()].filter(Boolean).length, pages_read: reads, web, maps: mapsN, verified: [...upd.values()].filter((u) => u.status === "verified").length, corrected: [...upd.values()].filter((u) => u.status === "corrected").length },
    filings: filed.map((f) => ({ id: f.id, claim: f.claim, url: f.url, grade: f.grade, tags: f.tags, excerpt: f.excerpt })),
    usd: Math.round(((await costOf(env, episode)) - start) * 1e4) / 1e4,
  };
  await env.FILES.put(dossierKey(episode, stage, version), JSON.stringify(dossier));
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
