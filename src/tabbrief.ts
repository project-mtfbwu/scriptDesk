// OAS only: one Helium "homework" brief per tab, built on the Tab 1 mother dossier, plus the handover packet every desk reads.
// R2: episodes/<key>/tabbrief/<tab>.json (TabBrief) and founder.json ({ items: TabItem[] }, written by Ask Anjay / "Research this").

import { askJson, newsroomRules } from "./ai";
import { RUN_CTX } from "./util";
import { getEpisode, getOutput } from "./store";
import { nicheLine, nicheOf } from "./niche";

export type TabItem = { id: string; kind: "fact" | "study" | "case" | "quote" | "video" | "link" | "parallel" | "objection" | "gap"; claim: string; source?: string; url?: string; year?: string; confidence: "high" | "medium" | "lead" };
export type TabBlock = { name: string; north_star: string; analysis: string; recommendation: string; items: string[]; status: "confirmed" | "partial" | "open" };
export type TabBrief = { tab: string; at: string; model: string; inputHash: string; items: TabItem[]; blocks?: TabBlock[]; videos: { title: string; channel?: string; url?: string; takeaway: string }[]; gaps: string[]; so_what: string; usd?: number };

export const TAB_OF_DESK: Record<string, string> = {
  brief: "brief", youwww: "brief", premise: "brief", youbrief: "brief", teach: "draft", youdraft: "draft", data: "research", buyer: "research",
  youinput: "input", plan: "research2", pain: "research2", official: "research2", case: "research2", culture: "research2", parallel: "research2", counter: "research2", fact: "research2", your2: "research2",
  news: "dossier", youdossier: "dossier", angle: "story", you1: "story", struct: "story", you3: "story", assets: "assets", youassets: "assets", writer: "script", youedit: "script", pack: "approve", you2: "approve",
};
const ORDER = ["brief", "draft", "research", "research2", "dossier", "story", "assets", "script", "approve"];
const GROUNDED = new Set(["brief", "research", "research2"]); // the only tabs where Google is allowed
const JOB: Record<string, string> = {
  brief: "the mother dossier: the whole homework for the episode",
  draft: "what the viewer must understand to act",
  research: "prove the shift/why now, the opportunity gap, the customer before→after path",
  research2: "close what Research 1 left open: pain in their words, official data, cases, parallels, counterarguments",
  dossier: "organise the approved evidence",
  story: "angles, story order, hooks from the approved dossier",
  assets: "visuals, b-roll and the reference videos per beat",
  script: "the full-length script from the story and dossier",
  approve: "headlines, thumbnails, hooks",
};
// The blocks a tab's Helium research must deliver, each with its own North Star. The desks after it only upgrade and analyse them.
const BLOCKS: Record<string, [string, string][]> = {
  research: [
    ["Shift (H1)", "prove the environment shift and why now: how the end customer found, trusted and bought before versus now, with Indian figures and links"],
    ["Opportunity gap (H2)", "measure the gap between how customers buy now and how this owner sells: the typical Indian showroom's economics offline vs online (margin after marketplace fees, returns, delivery, ads), reach beyond the locality, and what the owner loses by staying invisible"],
    ["Belief and cases (H5)", "proof from owners like them: named Indian shops or brands that added online without closing offline, what they did, the result with figures, and the mirror case the owner sees themselves in"],
    ["Objection handling", "the owner's doubts in their own words, the answer with the fact or case behind it, and which doubts are parked as their own episodes (big ones like delivery cost)"],
  ],
};
export const tabOf = (desk: string) => TAB_OF_DESK[desk] ?? "";
const brKey = (key: string, tab: string) => `episodes/${key}/tabbrief/${tab}.json`;
// No character limits anywhere in the flow (founder, 2026-12-21): the brief is the master print; only the final step shortens.
const cut = (v: unknown, _n?: number) => String(v ?? "").replace(/\s+/g, " ").trim();
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const readJson = <T>(env: Env, k: string) => env.FILES.get(k).then((o) => o?.json<T>() ?? null).catch(() => null);
// approve reuses the script brief
const storedTab = (tab: string) => (tab === "approve" ? "script" : tab);
// The founder's Skip marks, keyed by the claim (or video) so they survive a rebuild of the brief.
export const itemKey = (i: { claim?: string; url?: string; title?: string }) => (i.claim ? "i:" + hash(i.claim) : "v:" + hash(i.url || i.title || ""));
export const readSkips = async (env: Env, key: string) => (await readJson<Record<string, string>>(env, brKey(key, "skips"))) ?? {};
const unskipped = (b: TabBrief | null, sk: Record<string, string>): TabBrief | null => b && { ...b, items: (b.items ?? []).filter((i) => !sk[itemKey(i)]), videos: (b.videos ?? []).filter((v) => !sk[itemKey(v)]) };
/** A stored brief as the desks see it: without what the founder skipped. */
const readBrief = async (env: Env, key: string, tab: string) => unskipped(await readJson<TabBrief>(env, brKey(key, storedTab(tab))), await readSkips(env, key));
/** The page's view of a tab brief: every item, with the founder's Skip marks. */
export async function briefForPage(env: Env, key: string, tab: string) {
  const b = await readJson<TabBrief>(env, brKey(key, storedTab(tab))), sk = await readSkips(env, key);
  return b && { ...b, items: b.items.map((i) => ({ ...i, key: itemKey(i), skip: !!sk[itemKey(i)] })), videos: b.videos.map((v) => ({ ...v, key: itemKey(v), skip: !!sk[itemKey(v)] })) };
}
export async function setSkips(env: Env, key: string, keys: string[], skip: boolean, label = ""): Promise<number> {
  const sk = await readSkips(env, key);
  for (const k of keys.slice(0, 200)) { if (skip) sk[k] = label || "skipped"; else delete sk[k]; }
  await env.FILES.put(brKey(key, "skips"), JSON.stringify(sk), { httpMetadata: { contentType: "application/json" } });
  ctxCache.clear();
  return Object.keys(sk).length;
}

/** Compact text of a brief: items, videos, gaps. */
function compact(b: TabBrief, max: number): string {
  const items = b.items.map((i) => `[${i.id}|${i.kind}|${i.confidence}] ${i.claim}${i.source ? ` (${i.source}${i.year ? " " + i.year : ""})` : ""}${i.url ? ` <${i.url}>` : ""}`).join("\n");
  const vids = b.videos.map((v) => `VIDEO ${v.title}${v.channel ? " / " + v.channel : ""}${v.url ? " <" + v.url + ">" : ""}: ${v.takeaway}`).join("\n");
  const blocks = (b.blocks ?? []).map((k) => `BLOCK ${k.name} [${k.status}] North Star: ${k.north_star}\nAnalysis: ${k.analysis}\nRecommendation: ${k.recommendation}\nItems: ${k.items.join(", ")}`).join("\n\n");
  return `${blocks ? blocks + "\n\n" : ""}${items}\n${vids}\nGAPS: ${b.gaps.join("; ")}\nSO WHAT: ${b.so_what}`;
}

/** The handover packet for a tab: what is already decided and known, from data that already exists. Capped ~8k chars. */
export async function handoverFor(env: Env, key: string, tab: string): Promise<string> {
  try {
    const ep = await getEpisode(env, key);
    const { snapOf } = await import("./desks2");
    const s: any = await snapOf({ env, ep: { key } } as any).catch(() => ({}));
    const rowOf = async (l: string) => ((await getOutput<any>(env, key, "brief").catch(() => null))?.rows ?? []).find((r: string[]) => r[0] === l)?.[1] ?? "";
    const logline = s.approvedBrief?.logline || await rowOf("Logline"), core = await rowOf("Core message");
    const star = [`Episode: ${ep?.title ?? key}`, nicheLine(ep?.meta), ep?.context && `Context: ${cut(ep.context, 6000)}`, logline && `Logline: ${cut(logline, 3000)}`, core && `Core message: ${cut(core, 400)}`].filter(Boolean).join("\n");
    const hyp = (s.research1Approval?.cards ?? []).map((c: any) => `${c.id} ${cut(c.text, 200)}`).join("\n");
    const used = Object.entries(s.sel ?? {}).filter(([, v]) => v === "use").map(([k]) => k).join(", ");
    // The founder's edits go over whole: their own words win, so they are never shortened.
    const edits = Object.entries(s.edit ?? {}).map(([k, v]) => `${k}: ${String((v as any)?.value ?? JSON.stringify(v))}`).join("\n");
    const anjay = String(s.input ?? "").trim(), exp = String(s.knowledge?.experience ?? "").trim();
    const decisions = [anjay && `ANJAY INPUT (the founder's own research and direction; it leads, research follows it):\n${cut(anjay, 8000)}`, exp && `Founder's firsthand experience:\n${cut(exp, 4000)}`, s.approvedBrief?.md && `Approved brief:\n${cut(s.approvedBrief.md, 16000)}`, s.approvedDraft && `Approved draft:\n${cut((s.approvedDraft as any).md ?? (s.approvedDraft as any).text ?? JSON.stringify(s.approvedDraft), 6000)}`,
      hyp && `Research 1 approved hypotheses:\n${hyp}`, used && `Marked Use: ${used}`, edits && `Founder edits:\n${edits}`,
      await import("./reapply2").then((m) => m.mismatchDecisions(env, key)).then((t) => t && `Research 2 mismatch decisions (the founder's call; follow them):\n${t}`).catch(() => "")].filter(Boolean).join("\n");
    const before = ORDER.slice(0, Math.max(0, ORDER.indexOf(tab)));
    // the mother's own handover never reads the mother, or its hash would change after every build
    const [mother, ...earlier] = await Promise.all((tab === "brief" ? [] : ["brief", ...before.filter((t) => t !== "brief")]).map(async (t) => [t, await readBrief(env, key, t)] as const));
    const m = mother?.[1];
    const gaps = [m, ...earlier.map((e) => e[1])].flatMap((b) => b?.gaps ?? []).map((g) => `- ${cut(g, 200)}`).join("\n");
    const concl = earlier.filter((e) => e[1]?.so_what).map(([t, b]) => `${t}: ${cut(b!.so_what, 300)}`).join("\n");
    const fo = (await readJson<{ items?: TabItem[] }>(env, brKey(key, "founder")))?.items ?? [];
    // F-A = what the founder wrote; F-R = what "Research this" found for them (not checked yet)
    const own = fo.map((i) => `[${i.id}|${i.kind}${/^F-R/.test(i.id) ? "|research, not checked" : "|founder"}] ${cut(i.claim, 240)}${i.url ? ` <${i.url}>` : ""}`).join("\n");
    const notes = await env.DB.prepare("SELECT desk, note FROM run_events WHERE episode = ? AND note != '' AND what LIKE '%note%' ORDER BY id DESC LIMIT 30").bind(key).all<{ desk: string; note: string }>().then((r) => r.results.map((x) => `${x.desk}: ${cut(x.note, 1500)}`).join("\n")).catch(() => "");
    const skipped = Object.values(await readSkips(env, key)).filter((v) => v !== "skipped").map((v) => `- ${cut(v, 160)}`).join("\n");
    return [`NORTH STAR\n${star}`, skipped && `FOUNDER SKIPPED (do not bring these back, unless one directly proves the WHY in the founder's niche above: then it is needed)\n${skipped}`, decisions && `FOUNDER DECISIONS\n${decisions}${notes ? `\nFounder notes:\n${notes}` : ""}`, gaps && `OPEN GAPS\n${gaps}`, concl && `EARLIER TABS CONCLUDED\n${concl}`, own && `FOUNDER'S OWN DATA\n${own}`].filter(Boolean).join("\n\n");
  } catch (e) { console.warn("handoverFor", key, tab, String(e).slice(0, 200)); return ""; }
}

const inflight = new Map<string, Promise<TabBrief | null>>();
/** Builds (or returns the stored, still-fresh) brief for a tab. One Helium call; never throws. */
export function ensureTabBrief(env: Env, key: string, tab: string): Promise<TabBrief | null> {
  const t = storedTab(tab);
  if (!JOB[t]) return Promise.resolve(null); // input (founder only) gets none
  const k = `${key}|${t}`;
  let p = inflight.get(k);
  if (!p) { p = build(env, key, t).finally(() => inflight.delete(k)); inflight.set(k, p); }
  return p;
}

async function build(env: Env, key: string, tab: string): Promise<TabBrief | null> {
  const stored = await readBrief(env, key, tab);
  try {
    const handover = await handoverFor(env, key, tab);
    const mother = tab === "brief" ? null : await readBrief(env, key, "brief");
    // the mother rebuilds only when the episode itself or the founder's own data changes, not on every later pick
    const fo = tab === "brief" ? JSON.stringify((await readJson<any>(env, brKey(key, "founder")))?.items ?? []) : "";
    const ep0 = tab === "brief" ? await getEpisode(env, key) : null;
    const inputHash = hash(tab === "brief" ? `why-first|${ep0?.title}|${ep0?.context}|${fo}${nicheOf(ep0?.meta)}` : handover + (mother?.at ?? ""));
    if (stored?.inputHash === inputHash) return stored;
    const ep = await getEpisode(env, key);
    const grounded = GROUNDED.has(tab);
    const system = `${newsroomRules()}\n\nYou are the Helium homework desk for the tab "${tab}" of one episode. Return ONLY JSON: {"items":[{"id":"short id","kind":"fact|study|case|quote|video|link|parallel|objection|gap","claim":"","source":"publisher","url":"","year":"","confidence":"high|medium|lead"}],"videos":[{"title":"","channel":"","url":"","takeaway":""}],"gaps":["what is still open"],"so_what":"what this means for the episode"}. Never invent a URL or a figure; unsure = confidence "lead". Give each claim in full, with its figure, source and year.${BLOCKS[tab] ? `\nThe items must give enough to build these blocks afterwards: ${BLOCKS[tab].map(([n, ns]) => `${n} (${ns})`).join("; ")}.` : ""}`;
    const user = tab === "brief"
      ? `EPISODE: ${ep?.title ?? key}\n${cut(ep?.context, 2500)}\n\n${handover}\n\nYOUR JOB: ${JOB.brief}.\nTHE WHY COMES FIRST: at least half of the items must prove the episode's WHY, the shift in how the end customer buys, with Indian data where it exists. Cover each part of it on its own: how many people now shop online and how fast it grows; how many look online before they buy in a shop; how wishlists, saved posts, WhatsApp and social shares, online word of mouth and PR steer an offline sale. Only then the items for the HOW. A part with no source goes in gaps, by name; never fill it with a detail of one essential (reviews, checkout, carts, page speed).\nFIRST write everything you already know from pre-training about this topic for this ICP: real studies/reports with publisher+year, Indian cases first, figures, objections, parallels, and the top YouTube videos (Shorts or long form) other creators made on this exact topic with what each said, ranked only by how closely they match the topic (not by the creator's city, region, size or views); give links when known; never invent a URL or figure; unsure = confidence "lead".\nTHEN use Google to verify and update the key figures and find missing links.\nReturn the TabBrief JSON (items, videos, gaps, so_what = one line on what this means for the episode).`
      : `EPISODE: ${ep?.title ?? key}\n\nMOTHER DOSSIER (Tab 1 homework):\n${mother ? compact(mother, 14000) : "(not built)"}\n\nHANDOVER PACKET:\n${handover}\n\nYOUR JOB for tab ${tab}: ${JOB[tab]}.\nUPDATE the mother dossier for this job: add what this tab needs, correct what is wrong, and mark what is still open in gaps. Do not start from zero and do not drop mother items this tab still needs.${grounded ? " Use Google to verify figures and find missing links." : " Do not search: reorganise and recall from what is already known."}\nReturn the TabBrief JSON.`;
    const r = await RUN_CTX.run({ episode: key, desk: "tabbrief" }, () => askJson<Partial<TabBrief>>(env, { episode: key, what: `${tab} brief`, system, user, model: "google/gemini-helium", fallback: "anthropic/claude-haiku-5.5", maxTokens: grounded ? 16000 : 32000, exact: grounded, grounding: grounded }));
    const b: TabBrief = { tab, at: new Date().toISOString(), model: "google/gemini-helium", inputHash, items: (r.items ?? []).filter((i) => i?.claim).map((i, n) => ({ ...i, id: String(i.id || `${tab[0].toUpperCase()}${n + 1}`), confidence: (["high", "medium"] as const).find((c) => c === i.confidence) ?? "lead" })),
      videos: (r.videos ?? []).filter((v) => v?.title), gaps: (r.gaps ?? []).map(String), so_what: cut(r.so_what),
 };
    // The tab's blocks: a second Helium call, without Google, reads the items it just gathered and writes each block.
    if (BLOCKS[tab]) {
      const kb = await RUN_CTX.run({ episode: key, desk: "tabbrief" }, () => askJson<{ blocks?: Partial<TabBlock>[] }>(env, { episode: key, what: `${tab} blocks`, model: "google/gemini-helium", fallback: "anthropic/claude-sonnet-5.5", maxTokens: 32000,
        system: `${newsroomRules()}\n\nYou are the Helium head of the tab "${tab}". From the research items below, write the blocks this tab must deliver, one object each, in this order. Each block serves its own North Star: analyse the items like an experienced senior (which pattern this is, what holds, what does not, where sources disagree), give your recommendation for the episode, and list the item ids it stands on. Use only these items and what you know for certain; mark anything unsure. Return ONLY JSON {"blocks":[{"name":"","north_star":"","analysis":"","recommendation":"","items":["item ids"],"status":"confirmed|partial|open"}]}.\n\nBLOCKS:\n${BLOCKS[tab].map(([n, ns]) => `- ${n}: ${ns}`).join("\n")}`,
        user: `EPISODE: ${ep?.title ?? key}\n\nHANDOVER PACKET:\n${handover}\n\nRESEARCH ITEMS FOR THIS TAB:\n${compact(b, Infinity)}` }));
      b.blocks = (kb.blocks ?? []).filter((k) => k?.name).map((k) => ({ name: String(k.name), north_star: String(k.north_star ?? ""), analysis: String(k.analysis ?? ""), recommendation: String(k.recommendation ?? ""), items: (k.items ?? []).map(String), status: (["confirmed", "partial"] as const).find((x) => x === k.status) ?? "open" }));
    }
    // a Google redirect link that did not resolve is useless to the founder: try once more, else leave the url empty
    const fix = async (u?: string) => !u || !u.includes("vertexaisearch.cloud.google.com") ? u : await fetch(u, { redirect: "manual" }).then((r) => r.headers.get("location") || "").catch(() => "");
    await Promise.all([...b.items, ...b.videos].map(async (x) => { x.url = await fix(x.url); }));
    // Helium may name no video, or none with a link: the Brief always gets the top 3 real ones from the search.
    if (tab === "brief") b.videos = await searchVideos(env, key, ep?.title ?? key, b.videos).catch((e) => { console.warn("video search", key, String(e).slice(0, 200)); return b.videos; });
    await env.FILES.put(brKey(key, tab), JSON.stringify(b), { httpMetadata: { contentType: "application/json" } });
    return b;
  } catch (e) { console.warn("ensureTabBrief", key, tab, String(e).slice(0, 300)); return stored; }
}

const ctxCache = new Map<string, { at: number; text: string }>();
export const forgetContext = () => ctxCache.clear();
/** What complete() appends for an OAS desk: handover, this tab's brief, and the mother's so_what and gaps. Cached ≤60s; reads only. */
export async function briefContextFor(env: Env, key: string, desk: string): Promise<string> {
  const tab = tabOf(desk);
  if (!tab || !JOB[tab]) return "";
  const ck = `${key}|${tab}`, hit = ctxCache.get(ck);
  if (hit && Date.now() - hit.at < 60000) return hit.text;
  const [handover, b, mother] = await Promise.all([handoverFor(env, key, tab), readBrief(env, key, tab), tab === "brief" ? null : readBrief(env, key, "brief")]);
  // From the Dossier on, the facts a desk may use are only the ones the founder kept (Use) in Research 1 and 2.
  // So those desks get the handover and what is still open, not the brief's facts, which nobody approved.
  const approvedOnly = ["dossier", "story", "script", "approve"].includes(tab);
  const text = [handover && `HANDOVER PACKET\n${handover}`, b && (approvedOnly
    ? `THIS TAB'S BRIEF, conclusions only (its facts are NOT approved: state no fact in the episode that is not in the founder's kept research)\nSO WHAT: ${b.so_what}\nGAPS: ${b.gaps.join("; ")}`
    : `THIS TAB'S BRIEF (Helium homework; reorganise and use it before searching)\n${compact(b, Infinity)}`),
    mother && `MOTHER DOSSIER, what it concluded and left open\nSO WHAT: ${mother.so_what}\nGAPS: ${mother.gaps.join("; ")}`].filter(Boolean).join("\n\n");
  ctxCache.set(ck, { at: Date.now(), text });
  return text;
}

/** Assets: links and videos from every stored tab brief plus the founder's own data, de-duplicated by url. Watches the top 3 YouTube videos
 *  first, in the order the research found them (relevance to the topic only; founder, 2026-12-22: no view counts needed). */
export async function assetRefs(env: Env, key: string): Promise<{ kind: "video" | "link"; title: string; src: string; why: string }[]> {
  const sk = await readSkips(env, key);
  const briefs = (await Promise.all([...ORDER.filter((t) => t !== "approve"), "founder"].map((t) => readJson<any>(env, brKey(key, t)).then((b) => [t, unskipped(b, sk) as any] as const)))).filter((x) => x[1]);
  const yt = (u?: string) => !!u && /youtube\.com\/(watch|shorts)|youtu\.be\//.test(u);
  const tops = briefs.flatMap(([, b]) => (b.videos ?? []) as TabBrief["videos"]).filter((v) => yt(v.url)).filter((v, i, a) => a.findIndex((x) => x.url === v.url) === i).slice(0, 3);
  const { watchVideo } = await import("./newsroom/enrich");
  const ep = await getEpisode(env, key);
  // each video is watched once per episode; later asset runs reuse the stored takeaway
  const seen = (await readJson<Record<string, string>>(env, brKey(key, "watched"))) ?? {};
  for (const v of tops) {
    const t = seen[v.url!] || await watchVideo(env, key, ep?.title ?? key, v.url!).catch(() => "");
    if (t) { v.takeaway = t; seen[v.url!] = t; }
  }
  await env.FILES.put(brKey(key, "watched"), JSON.stringify(seen)).catch(() => {});
  // takeaways go back into the assets tab brief
  const a = briefs.find(([t]) => t === "assets")?.[1] as TabBrief | undefined;
  if (a) { for (const v of a.videos ?? []) { const w = tops.find((x) => x.url === v.url); if (w?.takeaway) v.takeaway = w.takeaway; } await env.FILES.put(brKey(key, "assets"), JSON.stringify(a)).catch(() => {}); }
  const out = new Map<string, { kind: "video" | "link"; title: string; src: string; why: string }>();
  for (const [, b] of briefs) {
    for (const v of (b.videos ?? []) as TabBrief["videos"]) if (v.url && !out.has(v.url)) out.set(v.url, { kind: "video", title: v.title, src: v.url, why: cut(tops.find((x) => x.url === v.url)?.takeaway || v.takeaway, 400) });
    for (const i of (b.items ?? []) as TabItem[]) if (i.url && !out.has(i.url)) out.set(i.url, { kind: i.kind === "video" ? "video" : "link", title: cut(`${i.source ? i.source + ": " : ""}${i.claim}`, 140), src: i.url, why: cut(i.claim, 300) });
  }
  return [...out.values()];
}

const isYT = (u?: string) => !!u && /youtube\.com\/(watch|shorts)|youtu\.be\//.test(u);
/** The top 3 YouTube videos Google returns for the episode's topic: real links only, in search order (no region or view-count preference). */
async function searchVideos(env: Env, key: string, title: string, have: TabBrief["videos"]): Promise<TabBrief["videos"]> {
  if (!env.SERPER_API_KEY || have.filter((v) => isYT(v.url)).length >= 3) return have;
  const { serperVideos } = await import("./serper");
  const q = `${title.split(/(?<=[?.!])\s/)[0]} site:youtube.com`;
  const hits = (await RUN_CTX.run({ episode: key, desk: "tabbrief" }, () => serperVideos(env, q))).filter((h) => isYT(h.url) && !have.some((v) => v.url === h.url));
  const need = 3 - have.filter((v) => isYT(v.url)).length;
  return [...have, ...hits.slice(0, need).map((h) => ({ title: h.title, channel: h.channel, url: h.url, takeaway: h.snippet }))];
}
/** Finds the videos for an episode whose dossier has fewer than 3 with a link, and saves them in it. */
export async function findVideos(env: Env, key: string): Promise<number> {
  const b = await readJson<TabBrief>(env, brKey(key, "brief")), ep = await getEpisode(env, key);
  if (!b || !ep) return 0;
  const videos = await searchVideos(env, key, ep.title, b.videos ?? []), n = videos.length - (b.videos ?? []).length;
  if (n) { await env.FILES.put(brKey(key, "brief"), JSON.stringify({ ...b, videos }), { httpMetadata: { contentType: "application/json" } }); ctxCache.clear(); }
  return n;
}
export type SavedRef = { kind: "video" | "link"; title: string; src: string; why: string };
/** Every link and video saved for the episode so far: exactly what the Assets desk loads (without watching the videos). */
export async function savedRefs(env: Env, key: string): Promise<SavedRef[]> {
  const sk = await readSkips(env, key), out = new Map<string, SavedRef>();
  for (const t of [...ORDER.filter((x) => x !== "approve"), "founder"]) {
    const b = unskipped(await readJson<TabBrief>(env, brKey(key, t)), sk); if (!b) continue;
    for (const v of b.videos ?? []) if (v.url && !out.has(v.url)) out.set(v.url, { kind: "video", title: `${v.title}${v.channel ? ` · ${v.channel}` : ""}`, src: v.url, why: cut(v.takeaway) });
    for (const i of b.items ?? []) if (i.url && !out.has(i.url)) out.set(i.url, { kind: i.kind === "video" ? "video" : "link", title: `${i.source || "Source"}${i.year ? ` ${i.year}` : ""}`, src: i.url, why: cut(i.claim) });
  }
  return [...out.values()];
}

/** Builds the mother and this desk's tab brief ahead of the desk (its own workflow step). Returns a short status; never throws. */
export async function prepTabBrief(env: Env, key: string, desk: string): Promise<string> {
  if (desk === "plan") {
    // the founder has finished Anjay input: file what they wrote to the library, once per distinct text
    const { snapOf } = await import("./desks2"), { fileFounderInput } = await import("./askanjay");
    const s: any = await snapOf({ env, ep: { key } } as any).catch(() => ({}));
    if (String(s.input ?? "").trim()) await fileFounderInput(env, key, String(s.input)).catch(() => {});
  }
  const tab = tabOf(desk);
  if (!tab || /^you/.test(desk) || !JOB[storedTab(tab)]) return "no brief";
  if (tab !== "brief") await ensureTabBrief(env, key, "brief");
  const b = await ensureTabBrief(env, key, tab);
  return b ? `${tab} brief ${b.at}` : "no brief";
}

/** The mother dossier's items as the desks see them (without what the founder skipped). */
export async function motherItems(env: Env, key: string): Promise<TabItem[]> { return (await readBrief(env, key, "brief"))?.items ?? []; }
