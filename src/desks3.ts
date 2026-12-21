import { linksOf } from "./newsroom/dossier";
import { assetRefs } from "./tabbrief";
// Stage 3: the Assets lab. Haiku reads your script, your // notes and the references you marked Use, and lists what
// each block needs. Things that can be found are searched on Serper (web, images, videos); things only you can make
// stay "To shoot" or "To make". Found images and clips are someone else's work: every one says so until you check rights.

import { askJson } from "./ai";
import { DESK_IDS, PLAIN, TRUTH, RESEARCH_SCOPE, exclusionRules, excludesContent, omitExcluded, briefText, dossierMd, draftText, mine, type Ctx, type DeskId } from "./desks";
import { FRAMES, snapOf, scriptText } from "./desks2";
import { serperImages, serperVideos, serperWeb } from "./serper";
import { hostOf } from "./util";
import { Reader } from "./reader";
import { findImages, official, rootOf, type Candidate } from "./images";
import { searchYouTube } from "./youtube";

export type Asset = { id: string; kind: "image" | "video" | "link" | "doc"; title: string; for: string; status: string; src: string; why: string; rec: "use" | "optional"; thumb?: string; credit?: string; file?: string; manual?: string };

const UA = "ScriptDesk/1.0 (assets lab)";

/** Free stock for one beat: Pexels when its key is set (photos, or clips for "video"), else Openverse (openly licensed, no key). */
export async function stockFor(env: Env, kind: string, q: string, n = 2): Promise<Omit<Asset, "id" | "for" | "rec">[]> {
  try {
    if (env.PEXELS_API_KEY) {
      const vid = kind === "video", r = await fetch(`https://api.pexels.com/${vid ? "videos/" : "v1/"}search?per_page=${n}&orientation=portrait&query=${encodeURIComponent(q)}`, { headers: { authorization: env.PEXELS_API_KEY }, signal: AbortSignal.timeout(10000) });
      if (r.ok) {
        const d: any = await r.json();
        const got = vid
          ? (d.videos ?? []).map((v: any) => ({ kind: "video" as const, title: q, status: "Free · Pexels", src: v.url, thumb: v.image, file: ((v.video_files ?? []).filter((f: any) => /mp4/.test(f.file_type ?? "")).sort((a: any, b: any) => (a.width ?? 0) - (b.width ?? 0)).find((f: any) => (f.width ?? 0) >= 720) ?? (v.video_files ?? [])[0])?.link, credit: `${v.user?.name ?? "Pexels"} on Pexels`, why: `Pexels licence: free to use, no credit needed (credit is kind). ${v.duration ? v.duration + "s clip." : ""}`.trim() }))
          : (d.photos ?? []).map((p: any) => ({ kind: "image" as const, title: p.alt || q, status: "Free · Pexels", src: p.url, thumb: p.src?.medium, file: p.src?.large2x || p.src?.original, credit: `${p.photographer ?? "Pexels"} on Pexels`, why: "Pexels licence: free to use, no credit needed (credit is kind)." }));
        if (got.length) return got.slice(0, n);
      }
    }
    const r = await fetch(`https://api.openverse.org/v1/images/?page_size=${n + 2}&mature=false&license_type=commercial,modification&q=${encodeURIComponent(q)}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return [];
    const d: any = await r.json();
    return (d.results ?? []).filter((x: any) => x.thumbnail && x.foreign_landing_url).slice(0, n).map((x: any) => ({
      kind: "image" as const, title: x.title || q, status: "Free · " + String(x.license ?? "").toUpperCase(), src: x.foreign_landing_url, thumb: x.thumbnail,
      credit: `${x.creator || "unknown"} · ${x.source || x.provider || "Openverse"} · CC ${String(x.license ?? "").toUpperCase()} ${x.license_version ?? ""}`.trim(),
      why: `Openly licensed (CC ${String(x.license ?? "").toUpperCase()}): credit "${x.creator || "the creator"}" on screen or in the description.`,
    }));
  } catch { return []; }
}

/** A Google redirect (google.com/url?…, /goto?…) hides the real page: take the address it points at. */
const realUrl = (u: string) => { try { const x = new URL(u); if (/google\./.test(x.hostname)) { const t = x.searchParams.get("url") || x.searchParams.get("q") || x.searchParams.get("u"); if (t && /^https?:/.test(t)) return t; } return u; } catch { return u; } };
/** A fact's source is stored as "host · https://…": the address in it, never a Google redirect (its token can't be opened). */
const srcUrl = (v: string) => { const u = realUrl((String(v || "").match(/https?:\/\/\S+/) || [""])[0]); return /^https?:\/\/(www\.)?google\./.test(u) ? "" : u; };
const hash = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };

/** Screenshots of the official pages behind the facts you kept: the proof the viewer sees on screen. Saved to the
 *  episode's assets folder (R2 final/…/assets/) and shown in the lab as pictures. */
async function proofShots(c: Ctx, s: any, beatOf: (id: string) => string, have: Set<string>): Promise<Omit<Asset, "id">[]> {
  const f = await c.get<{ facts?: { id: string; finding: string; src: string; status?: string }[] }>("fact");
  const kept = (f?.facts ?? []).filter((x) => s.sel?.[`facts:${x.id}`] === "use" && !s.drop?.[`facts:${x.id}`] && x.status === "Verified" && srcUrl(x.src));
  const seen = new Set<string>(), out: Omit<Asset, "id">[] = [];
  const reader = new Reader(c.env, c.ep.key);
  try {
    for (const x of kept) {
      const url = srcUrl(x.src);
      if (seen.has(url) || have.has(url) || seen.size >= 2) continue;
      seen.add(url);
      const png = await reader.shot(url).catch(() => null);
      if (!png || png.byteLength < 2000) { out.push({ kind: "link", title: `${hostOf(url)} · the page behind ${x.id}`, for: beatOf(x.id), status: "To screenshot", src: url, manual: "Screenshot this page yourself: it wouldn't open for the lab.", why: `${x.finding.slice(0, 140)}`, rec: "use" }); continue; }
      const name = `proof-${x.id}-${hash(url)}.png`;
      await c.env.FILES.put(`final/${c.ep.channel}/${c.ep.key}/assets/${name}`, png, { httpMetadata: { contentType: "image/png" }, customMetadata: { from: url.slice(0, 500), by: "assets lab" } });
      out.push({ kind: "image", title: `${hostOf(url)} · the page behind ${x.id}`, for: beatOf(x.id), status: "Screenshot saved", src: url, thumb: `/api/episodes/${encodeURIComponent(c.ep.key)}/assetfile?name=${name}`, file: `/api/episodes/${encodeURIComponent(c.ep.key)}/assetfile?name=${name}`, credit: hostOf(url), why: `Proof on screen for ${x.id}: ${x.finding.slice(0, 160)}`, rec: "use" });
    }
  } finally { await reader.close(); }
  return out;
}

/** Up to `n` real results for one need. */
export async function findFor(env: Env, kind: string, q: string, n = 3): Promise<Omit<Asset, "id" | "for" | "rec">[]> {
  if (!env.SERPER_API_KEY) return [];
  if (kind === "image") return (await serperImages(env, q)).slice(0, n).map((h) => ({ kind: "image", title: h.title || q, status: "Found · check rights", src: h.url, thumb: h.image, why: `On ${h.source || hostOf(h.url)}. Someone else's image: ask before you use it, or shoot your own.` }));
  if (kind === "video") return (await serperVideos(env, q)).slice(0, n).map((h) => ({ kind: "video", title: h.title, status: "Found · check rights", src: h.url, why: `${h.channel || hostOf(h.url)}${h.duration ? " · " + h.duration : ""}. Name and describe it; don't re-upload without permission.` }));
  return (await serperWeb(env, q)).slice(0, n).map((h) => ({ kind: kind === "doc" ? "doc" : "link", title: h.title, status: "To verify", src: h.url, why: `${hostOf(h.url)}: ${h.snippet.slice(0, 140)}` }));
}

export type StoryHandoff = {
  frame: string;
  title: string;
  direction: string;
  notes: string;
  beats: { number: number; name: string; job: string; line: string }[];
  toAssets: string;
  toWriter: string;
};

/** Assets works from the Story handoff saved at approval. Older episodes can use their saved preview. */
async function storyText(c: Ctx, s: Awaited<ReturnType<typeof snapOf>>) {
  const fr = FRAMES.find(f => f[0] === s.structure?.frame);
  if (!fr) return null;
  const parent = s.storyHandoff?.frame === fr[0] ? s.storyHandoff : undefined;
  const so = parent ? null : await c.get<{ preview?: Record<string, string[]> }>("struct");
  const preview = (s as any).preview?.[fr[0]] ?? so?.preview?.[fr[0]] ?? [];
  const beats = parent?.beats ?? fr[3].map((name, i) => ({ number:i+1, name, job:"", line:String(preview[i] ?? "") }));
  const ownVersion = String((s as any).myVersion ?? "").trim();
  const notes = parent?.notes ?? String((s as any).cbInput ?? "");
  const [dos,draft] = await Promise.all([dossierMd(c),draftText(c,s)]);
  const sections = [
    `Story order: ${parent?.title ?? fr[1]}`,
    parent?.direction, parent?.toAssets,
    beats.map(beat => `### Beat ${beat.number} · id ${beat.number} · ${beat.name}\n${beat.job}\n${omitExcluded(s,beat.line)}`).join("\n\n"),
    notes && `Founder notes for these beats:\n${notes}`,
    ownVersion && `The founder's own version:\n${ownVersion}`,
    dos && `The approved dossier:\n${dos}`, draft,
  ];
  return { beats:beats.map(beat => ({ n:beat.number,name:beat.name,line:beat.line })), text:sections.filter(Boolean).join("\n\n") };
}

// Copied from Scout Desk's MEDIA step (news library/src/story/steps.ts: storyMedia + sourceGaps): the model lists what to look
// for, code searches all of it (the official sites behind the kept facts, their own pictures and pages, YouTube, free-licence
// photos) and keeps only what's showable, with credits. Founder footage stays "To shoot".
const SENSITIVE_SCENE = /red[- ]?light|brothel|go-?go|strip ?club|walking street|night ?life|night ?club|bar ?girls?|\bsex\b|escort|casino|pattaya|neon[- ]lit|beer bar|massage parlou?r|\bcrime\b|arrest|police|accident|protest|weapon|drunk/i;
type Want = { block: number; need: string; kind: string; how: string; official_query?: string; free_query?: string; rec?: string };

async function assets(c: Ctx) {
  const s = await snapOf(c), sc = scriptText(s);
  // The selected story order leads the first asset pass, even when the editable first draft already has blocks.
  const st = c.ep.progress <= DESK_IDS.indexOf("youassets") || !sc.blocks.length ? await storyText(c, s) : null;
  if (!sc.blocks.length && !st) return { items: [], note: "Pick a story order in Story first: the lab finds visuals for each beat." };
  const refs = mine(s,"refs",[...((await c.get<{ refs?: any[] }>("culture"))?.refs ?? []), ...((await c.get<{ parallels?: any[] }>("parallel"))?.parallels ?? [])]).filter(r => s.sel?.[`refs:${r.id}`] === "use");
  const previous = (await c.get<{ items?: Asset[] }>("assets"))?.items ?? [];
  const before = c.note ? previous : [];
  // The official sites: where the facts you kept come from (hku.hk, a government portal …).
  const f = await c.get<{ facts?: { id: string; src: string; status?: string }[] }>("fact");
  const sites = [...new Set((f?.facts ?? []).filter((x) => s.sel?.[`facts:${x.id}`] === "use" && !s.drop?.[`facts:${x.id}`] && x.status === "Verified").map((x) => { try { return rootOf(new URL(srcUrl(x.src)).hostname); } catch { return ""; } }).filter((h) => h && !/google\.|youtube\.|wikipedia\./.test(h)))].slice(0, 3);
  const plan = await askJson<{ wants: Want[] }>(c.env, {
    episode: c.ep.key, what: "assets plan", model: c.env.MODEL_CHECK, maxTokens: 3000,
    system: `You are the photo and media desk. ${RESEARCH_SCOPE} ${exclusionRules(s)} You plan what to look for; you never invent an asset. ${st ? "The script isn't written yet: read the story (one beat per step, with what each beat says), the founder's own version and the dossier. Use the beat id for \"block\"." : "Read the script (lines starting // are the founder's notes to you). Use the block id for \"block\"."}
Collect as many quality visuals as we can, before anything is written around them. List 6–10 things worth looking for: every place, page, document, institution, person, screen or moment the story mentions that a picture or clip could show, plus the viewer's own world (a student at a laptop at night, a parent reading fees). Every beat gets at least one.
For each: "official_query" searches the official sites (${sites.join(", ") || "the institutions the story names"}) for the page that shows it; "free_query" is 2–3 plain words for a free photo library (they only match short queries) ("university library students", "indian student laptop night"); "kind" is "image", "video" or "page"; "how" is "find", or "shoot" (only the founder's own footage is honest here) or "make" (a graphic or screen recording).
Skip anything already listed under "Already found". ${TRUTH} ${PLAIN}
JSON only: {"wants":[{"block": id, "need": what it shows in a few words, "kind": "image"|"video"|"page", "how": "find"|"shoot"|"make", "official_query": "", "free_query": "", "rec": "use"|"optional"}]}`,
    user: `${await briefText(c)}\n\n${st ? st.text : `Script v${s.version ?? 1}:\n${omitExcluded(s,sc.text).split("\n").filter((l) => !/^\s*\/\/\s*(brief|parallel|visual)\b/i.test(l)).join("\n")}`}\n\nReferences marked Use: ${JSON.stringify(refs.map((r) => `${r.id} ${r.name}: ${r.line}`))}\n\nAlready found: ${JSON.stringify(before.map((a) => a.title))}${c.note ? `\n\nFounder request for this pass:\n${c.note}` : ""}`,
  });
  const pos = new Map<number, string>(st ? st.beats.map((b) => [b.n, `Beat ${b.n} · ${b.name}`]) : sc.blocks.map((b, i) => [b.n, `Block ${i + 1} · ${b.name}`]));
  const items: Asset[] = [...before], seen = new Set(before.map((a) => a.thumb || a.src)), log: string[] = [];
  let k = Math.max(0, ...previous.map(a => Number(a.id.replace(/^A/,"")) || 0));
  const assetKey = (a: Omit<Asset, "id">) => JSON.stringify([a.for,a.kind,a.title,a.src,a.file]);
  const ids = new Map(previous.map(a => [assetKey(a),a.id]));
  const usedIds = new Set(items.map(a => a.id));
  const push = (a: Omit<Asset, "id">) => {
    const key = a.thumb || a.src;
    if (key && seen.has(key) || excludesContent(s,a) || SENSITIVE_SCENE.test(`${a.title} ${a.why}`)) return;
    const priorId = ids.get(assetKey(a));
    if (priorId && usedIds.has(priorId)) return;
    if (key) seen.add(key);
    const id = priorId ?? `A${++k}`;
    usedIds.add(id);
    items.push({ ...a,id });
  };
  // Proof first: screenshots of the official pages behind the facts you kept, placed at the beat that cites them.
  const beatOf = (id: string) => { if (st) { const beat = st.beats.find(b => b.line.includes(`[${id}]`)); if (beat) return `Beat ${beat.n} · ${beat.name}`; } else { const b = sc.blocks.findIndex((x) => x.md.includes(`[${id}]`)); if (b >= 0) return `Block ${b + 1} · ${sc.blocks[b].name}`; } return "Proof on screen"; };
  for (const a of await proofShots(c, s, beatOf, seen)) push(a);
  const fx: typeof fetch = (i, x) => fetch(i, { ...(x || {}), signal: AbortSignal.timeout(12000) });
  const yt = !!(c.env as any).YOUTUBE_API_KEY;
  const reader = new Reader(c.env, c.ep.key); let shots = 0;
  try {
  for (const w of (plan.wants ?? []).filter(want => !excludesContent(s,want)).slice(0, 10)) {
    const where = pos.get(Number(w.block)) ?? "Whole episode", rec = w.rec === "optional" ? "optional" : "use", need = String(w.need || "").trim();
    if (w.how === "shoot" || w.how === "make") { push({ kind: w.kind === "video" ? "video" : "image", title: need, for: where, status: w.how === "shoot" ? "To shoot" : "To make", src: "", manual: w.how === "shoot" ? "Shoot it yourself." : "Make it yourself (graphic or screen recording).", why: "Only you can make this one.", rec }); continue; }
    // 1. The official sites: the page that shows it (a link to screenshot) and the pictures on it (editorial use, credited).
    if (w.official_query) for (const site of sites.slice(0, 2)) {
      const hits = (await serperWeb(c.env, `${w.official_query} site:${site}`).catch(() => [])).filter((h) => { try { return rootOf(new URL(h.url).hostname) === site; } catch { return false; } }).slice(0, 2);
      log.push(`${need}: site:${site} → ${hits.length} pages`);
      for (const h of hits) {
        if (seen.has(h.url)) continue;
        const png = shots < 2 ? (shots++, await reader.shot(h.url).catch(() => null)) : null;
        if (png && png.byteLength > 2000) {
          const name = `page-${hash(h.url)}.png`, at = `/api/episodes/${encodeURIComponent(c.ep.key)}/assetfile?name=${name}`;
          await c.env.FILES.put(`final/${c.ep.channel}/${c.ep.key}/assets/${name}`, png, { httpMetadata: { contentType: "image/png" }, customMetadata: { from: h.url.slice(0, 500), by: "assets lab" } });
          seen.add(h.url); push({ kind: "image", title: `${hostOf(h.url)} · ${h.title}`, for: where, status: "Screenshot saved", src: h.url, thumb: at, file: at, credit: hostOf(h.url), why: `${need}: the official page itself. ${h.snippet.slice(0, 120)}`, rec });
        } else push({ kind: "link", title: `${hostOf(h.url)} · ${h.title}`, for: where, status: "To screenshot", src: h.url, credit: hostOf(h.url), manual: "Screenshot this page yourself.", why: `${need}: the official page itself. ${h.snippet.slice(0, 120)}`, rec });
        const pics = await official(h.url, fx, 2).catch(() => [] as Candidate[]);
        for (const p of pics.filter((p) => !/loading|spinner|placeholder|blank|pixel|\.gif(\?|$)|logo|icon/i.test(`${p.url} ${p.title}`)).slice(0, 2)) push({ kind: "image", title: p.title || need, for: where, status: p.licence, src: p.source, thumb: p.thumb || p.url, file: p.url, credit: p.credit, why: `${need}: a picture from the official page.`, rec });
      }
    }
    // 2. Clips: YouTube (the Data API when its key is set, else Google Videos), and Pexels clips when its key is set.
    if (w.kind === "video") {
      const q = w.official_query || need;
      if (yt) { const vids = await searchYouTube(c.env, q, { max: 2, sinceHours: 24 * 365 * 3, order: "relevance" }).catch(() => []); for (const v of vids) push({ kind: "video", title: v.title, for: where, status: "Found · check rights", src: v.url, thumb: v.thumbnail ?? undefined, credit: v.channel, manual: "Clip this yourself: YouTube videos can't be pulled.", why: `${need}: ${v.channel} · ${v.views.toLocaleString("en-IN")} views. Name it or ask before you re-use it.`, rec }); }
      else for (const v of await findFor(c.env, "video", q, 2).catch(() => [])) push({ ...v, for: where, rec, manual: "Clip this yourself: online videos can't be pulled.", why: `${need}: ${v.why}` });
      if (c.env.PEXELS_API_KEY && w.free_query) for (const v of await stockFor(c.env, "video", w.free_query, 2)) push({ ...v, for: where, rec, why: `${need}: ${v.why}` });
    }
    // 3. Free-licence photos: Wikimedia Commons and Openverse (no key), Unsplash and Pexels when their keys are set.
    if (w.free_query) {
      // Photo libraries match short queries: three words first, then two if that finds nothing.
      const words = String(w.free_query).replace(/[^\w\s-]/g, " ").split(/\s+/).filter((x) => x && !/^(a|an|the|of|on|at|in|with|and|for|to|their|his|her)$/i.test(x));
      const find = (q: string) => findImages({ query: q, limit: 3, minWidth: 600, unsplashKey: (c.env as any).UNSPLASH_ACCESS_KEY, pexelsKey: c.env.PEXELS_API_KEY }, fx).catch(() => null);
      let r = await find(words.slice(0, 3).join(" "));
      if (!r?.candidates.length && words.length > 2) r = await find(words.slice(0, 2).join(" "));
      log.push(`${need}: free "${r?.query ?? w.free_query}" → ${r?.candidates.length ?? 0} photos`);
      for (const p of (r?.candidates ?? []).slice(0, 3)) push({ kind: "image", title: p.title || need, for: where, status: p.licence, src: p.source, thumb: p.thumb || p.url, file: p.url, credit: p.credit, why: `${need}: free licence, credit it as shown.${p.note ? " " + p.note : ""}`, rec });
    }
  }
  } finally { await reader.close(); }
  const candidates = items.filter(a => !/^(To shoot|To make)$/.test(a.status) && !/the page behind F\d+/.test(a.title) && (s as any).assetSel?.[a.id] !== "use");
  let rejected: {id:string; title:string; reason:string}[] = [];
  if (candidates.length) {
    const review = await askJson<{keep:string[]; reject?:{id:string;reason:string}[]}>(c.env, {
      episode:c.ep.key,what:"assets relevance",model:c.env.MODEL_CHECK,maxTokens:2500,whole:true,thinking:"disabled",
      system:"Check candidate visual relevance. Return JSON {\"keep\":[candidate IDs],\"reject\":[{\"id\":candidate ID,\"reason\":short reason}]}. Compare each candidate title and source URL with the specific requested visual described in why. The request text in why is not evidence that the candidate shows it. Reject unrelated locations, objects, people and policy pages. A furniture photo cannot show a product-page phone interface. A contact or privacy page cannot show a product page or a salesperson. A generic stairway or landing cannot stand in for a named film scene. A random person cannot show this brand's contact screen. Require a named scene or person to match its requested identity. For generic illustrative shots, keep only titles that directly match the requested subject. If the provided title and URL cannot establish the match, reject it; fewer useful assets is better. Do not invent source contents or change IDs.",
      user:JSON.stringify(candidates.map(a=>({id:a.id,title:a.title,source:a.src,for:a.for,why:a.why}))),
    });
    const keep = new Set(review.keep ?? []);
    rejected = candidates.filter(a=>!keep.has(a.id)).map(a=>({id:a.id,title:a.title,reason:review.reject?.find(x=>x.id===a.id)?.reason || "Source does not establish the requested visual."}));
    const dropped = new Set(rejected.map(a=>a.id));
    for (let i=items.length-1;i>=0;i--) if (dropped.has(items[i].id)) items.splice(i,1);
  }
  // Every link and video the newsroom tabs filed (tab-head dossiers, block reads) joins the assets, so references are never lost.
  const have = new Set(items.map((a) => a.src));
  if (c.ep.key.startsWith("OAS-")) {
    // OAS: the links and videos of the Helium tab briefs and the founder's own data; the top videos are watched first.
    for (const l of await assetRefs(c.env, c.ep.key).catch(() => [])) {
      if (have.has(l.src)) continue;
      have.add(l.src);
      items.push({ id: `N-${hash(l.src)}`, kind: l.kind, title: l.title, for: "Research", status: "From research (to check)", src: l.src, why: l.why, rec: "optional" });
    }
  } else
  for (const l of await linksOf(c.env, c.ep.channel, c.ep.key).catch(() => [])) {
    if (have.has(l.src) || l.dead || l.kind === "maps") continue;
    items.push({ id: `N-${l.id}`, kind: l.kind === "video" ? "video" : "link", title: l.title, for: "Research", status: l.verified ? "From research (verified)" : "From research (to check)", src: l.src, why: `Filed by the research tabs as ${l.id}`, rec: "optional" });
  }
  return { items, rejected, version: s.version ?? 1, from: st ? "story" : "script", histAt: s._at, log, ...(c.env.SERPER_API_KEY ? {} : { skipped: "SERPER_API_KEY isn't set, so the official sites weren't searched." }) };
}

export const RUNNERS3: Partial<Record<DeskId, (c: Ctx) => Promise<Record<string, any>>>> = { assets };
