// Copied as is from Scout Desk (news library/pipeline/src/images.ts): the Newsroom image finder.
// Scout Images: finds sourced pictures for a slide. Order of preference (docs/production-context.md):
// 0. press kits: the official release's media-kit pages and high-res downloads, found by following the story's
//    source articles to the company's or government's own release (docs/content-patterns.md §6),
// 1. official (the company's or government's own newsroom/press pages, editorial use with credit),
// 2. free licence: Wikimedia Commons and Openverse (both free, no key, and they return licence + author),
//    then Unsplash and Pexels when their keys are set (stock: rarely the real people in a news story).
// Every candidate carries source, licence and credit, so the Figma plugin's check passes. Nothing here ever invents
// a credit. The result also lists the official pages it traced and the YouTube videos they embed (for Scout Clips).
type Fetch = typeof fetch;
export type Candidate = {
  url: string; thumb: string | null; width: number | null; height: number | null;
  source: string; licence: string; credit: string; provider: string; official: boolean; title: string; note?: string; check?: string;
};
export type FindOpts = { query: string; official?: string[]; articles?: string[]; limit?: number; minWidth?: number; unsplashKey?: string; pexelsKey?: string };

const UA = "ScoutDesk/1.0 (scout-desk-pipeline image finder; editorial use with credit)";
const strip = (h: unknown) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&rsquo;|&lsquo;/gi, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
// Licences that allow reuse in a commercial editorial post with credit. NC/ND and "fair use" never pass.
export const reusable = (lic: string) => /^(cc0|pd|public domain|cc[ -]by(-sa)?([ -]\d(\.\d)?)?|cc[ -]by(-sa)? [\d.]+|unsplash license|pexels license|official|press kit|handout|source article)/i.test(lic.trim()) && !/\bnc\b|\bnd\b|fair use|non-free|not licensed/i.test(lic);
const rank = (c: Candidate) => (/^press kit/i.test(c.licence) ? -1 : c.official ? 0 : /^handout/i.test(c.licence) ? 0.5 : /^source article/i.test(c.licence) ? 5 : /cc0|public domain|^pd/i.test(c.licence) ? 1 : /sa/i.test(c.licence) ? 3 : /^cc/i.test(c.licence) ? 2 : 4);

async function commons(q: string, f: Fetch, n: number): Promise<Candidate[]> {
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  Object.entries({ action: "query", format: "json", generator: "search", gsrsearch: `${q} filetype:bitmap`, gsrnamespace: "6", gsrlimit: String(n), prop: "imageinfo", iiprop: "url|extmetadata|size|mime", iiurlwidth: "1600", origin: "*" }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await f(u.toString(), { headers: { "user-agent": UA } });
  if (!r.ok) throw new Error(`Commons ${r.status}`);
  const pages = Object.values(((await r.json()) as any)?.query?.pages || {}) as any[];
  return pages.flatMap((p) => {
    const ii = p.imageinfo?.[0], m = ii?.extmetadata || {};
    if (!ii || !/jpe?g|png|webp/i.test(ii.mime || "")) return [];
    // "Own work" is the uploader's note, not a name: use the credit line instead, or say to check the source page.
    const named = (v: string) => (v && !/^own work$/i.test(v) ? v : "");
    const licence = strip(m.LicenseShortName?.value) || "unknown", artist = named(strip(m.Artist?.value)) || named(strip(m.Credit?.value)) || "author: see source";
    return [{ url: ii.thumburl || ii.url, thumb: ii.thumburl || null, width: ii.width || null, height: ii.height || null,
      source: ii.descriptionurl, licence, credit: `Photo: ${artist} / Wikimedia Commons (${licence})`, provider: "wikimedia", official: false,
      title: strip(m.ObjectName?.value) || String(p.title || "").replace(/^File:/, "") }];
  });
}

async function openverse(q: string, f: Fetch, n: number): Promise<Candidate[]> {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license_type=commercial&page_size=${n}`;
  const r = await f(u, { headers: { "user-agent": UA, accept: "application/json" } });
  if (!r.ok) throw new Error(`Openverse ${r.status}`);
  return ((((await r.json()) as any)?.results || []) as any[]).map((x) => {
    const licence = x.license === "cc0" ? "CC0" : x.license === "pdm" ? "Public domain" : `CC ${String(x.license).toUpperCase()} ${x.license_version || ""}`.trim();
    return { url: x.url, thumb: x.thumbnail || null, width: x.width || null, height: x.height || null, source: x.foreign_landing_url || x.url, licence,
      credit: `Photo: ${x.creator || x.source || "unknown"} via ${x.source || "Openverse"} (${licence})`, provider: "openverse", official: false, title: x.title || "" };
  });
}

async function unsplash(q: string, key: string, f: Fetch, n: number): Promise<Candidate[]> {
  const r = await f(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=${n}`, { headers: { authorization: `Client-ID ${key}`, "accept-version": "v1" } });
  if (!r.ok) throw new Error(`Unsplash ${r.status}`);
  return ((((await r.json()) as any)?.results || []) as any[]).map((x) => ({
    url: x.urls?.regular, thumb: x.urls?.small || null, width: x.width || null, height: x.height || null, source: x.links?.html, licence: "Unsplash License",
    credit: `Photo: ${x.user?.name || "unknown"} on Unsplash`, provider: "unsplash", official: false, title: x.alt_description || x.description || "",
    // Unsplash's API terms: call this when the photo is actually used.
    note: x.links?.download_location ? `On use, call ${x.links.download_location} with the key` : undefined,
  }));
}

async function pexels(q: string, key: string, f: Fetch, n: number): Promise<Candidate[]> {
  const r = await f(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=${n}`, { headers: { authorization: key } });
  if (!r.ok) throw new Error(`Pexels ${r.status}`);
  return ((((await r.json()) as any)?.photos || []) as any[]).map((x) => ({
    url: x.src?.large2x || x.src?.original, thumb: x.src?.medium || null, width: x.width || null, height: x.height || null, source: x.url, licence: "Pexels License",
    credit: `Photo: ${x.photographer || "unknown"} on Pexels`, provider: "pexels", official: false, title: x.alt || "",
  }));
}

// Press kits: links on an official page to its media kit or press images, and direct high-res downloads.
const KIT = /press[\s_-]?kit|media[\s_-]?kit|media[\s_-]?(assets|centre|center|library|resources|gallery|room)|press[\s_-]?(images|photos|pictures|materials|assets|room)|download[\s_-]?(high[\s_-]?res|hi[\s_-]?res|images|photos|assets)|high[\s_-]?resolution|b[\s_-]?roll|image[\s_-]?gallery|brand[\s_-]?assets/i;
const IMG_FILE = /\.(jpe?g|png|webp)(\?|#|$)/i;
// Links from a news article to the company's or government's own release (or a press-release wire).
const RELEASE = /press|newsroom|news-room|\/media\/|announce|pib\.gov\.in|prnewswire|businesswire|globenewswire|\/investors?\/|\/blog\//i;
const SHARE = /facebook\.com|twitter\.com|x\.com|linkedin\.com\/share|whatsapp|t\.me|telegram|reddit\.com|pinterest|mailto:|google\.|apple\.com\/app|play\.google|instagram\.com|youtube\.com|youtu\.be/i;
const YT = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/g;
/** "news.sony.com" and "www.sony.com" share the root "sony.com"; "pib.gov.in" keeps three labels. */
export const rootOf = (h: string) => { const p = h.replace(/^www\./, "").split("."); return p.slice(/^(co|com|gov|org|net|ac|nic)$/.test(p[p.length - 2] || "") ? -3 : -2).join("."); };
function linksOf(html: string, base: URL) {
  const out: { href: string; text: string }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try { out.push({ href: new URL(m[1].replace(/&amp;/g, "&"), base).toString(), text: strip(m[2]) }); } catch { /* bad link */ }
  }
  return out;
}
export type Video = { id: string; url: string; from: string };
/** What the finder picked up besides pictures: the official pages it traced and the videos they embed. */
export type Trace = { pages: Set<string>; videos: Map<string, Video> };
const noteVideos = (html: string, from: string, t?: Trace) => {
  if (t) for (const m of html.matchAll(YT)) if (!t.videos.has(m[1])) t.videos.set(m[1], { id: m[1], url: `https://www.youtube.com/watch?v=${m[1]}`, from });
};

async function page(url: string, f: Fetch, max = 600_000) {
  const r = await f(url, { headers: { "user-agent": UA, accept: "text/html" } });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return { html: (await r.text()).slice(0, max), base: new URL(r.url || url) };
}
const WIRE = /(^|\.)(prnewswire|businesswire|globenewswire|newswire|einpresswire|accesswire)\.(com|co\.in|ca)$/i;
const metaAll = (html: string, p: string) => [...html.matchAll(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)["']`, "gi"))].map((m) => m[1].replace(/&amp;/g, "&"));
const metaOf = (html: string) => (p: string) => new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)["']`, "i").exec(html)?.[1]
  || new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${p}["']`, "i").exec(html)?.[1];

/** Pictures on one official page: share image, large <img>s, and links straight to image files (the high-res downloads). */
function picturesOn(html: string, base: URL, kit: boolean) {
  const meta = metaOf(html), title = strip(meta("og:title")) || strip(/<title>([^<]*)/i.exec(html)?.[1]);
  // On a press-release wire the release's own photos are its share images; the page's other pictures are other companies'.
  const wire = WIRE.test(base.hostname), urls: { url: string; alt: string; kit: boolean }[] = [];
  const share = [...new Set(["og:image", "og:image:url", "twitter:image"].flatMap((p) => metaAll(html, p)))].filter((u) => !/logo|sharing/i.test(u));
  if (!wire) for (const l of linksOf(html, base)) if (IMG_FILE.test(l.href) && !/logo|icon|favicon|sprite/i.test(l.href)) urls.push({ url: l.href, alt: l.text || title, kit: true });
  for (const v of share) urls.push({ url: v, alt: title, kit });
  if (!wire) for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0], src = /\b(?:data-src|src)=["']([^"']+)["']/i.exec(tag)?.[1], w = Number(/\bwidth=["']?(\d+)/i.exec(tag)?.[1] || 0);
    if (!src || /logo|icon|sprite|avatar|\.svg|data:/i.test(src) || (w && w < 500)) continue;
    urls.push({ url: src, alt: strip(/\balt=["']([^"']*)["']/i.exec(tag)?.[1]), kit });
  }
  const site = (wire && strip(meta("author"))) || strip(meta("og:site_name")) || base.hostname.replace(/^www\./, "");
  return { urls, title, site, wire };
}

/** Official pages (newsroom, press release, government release). Also follows the page's press-kit / media-kit links
 * on the same site (up to 2) and takes their pictures as press-kit images, the best-licensed pictures we can get. */
export async function official(url: string, f: Fetch, n = 5, t?: Trace): Promise<Candidate[]> {
  const { html, base } = await page(url, f);
  noteVideos(html, base.toString(), t);
  const first = picturesOn(html, base, false), site = first.site, groups = [{ ...first, base }];
  const kits = first.wire ? [] : [...new Set(linksOf(html, base).filter((l) => (KIT.test(l.text) || KIT.test(new URL(l.href).pathname)) && !IMG_FILE.test(l.href)
    && rootOf(new URL(l.href).hostname) === rootOf(base.hostname) && l.href !== base.toString()).map((l) => l.href))].slice(0, 2);
  for (const k of kits) {
    try { const p = await page(k, f); noteVideos(p.html, p.base.toString(), t); groups.push({ ...picturesOn(p.html, p.base, true), base: p.base }); } catch { /* a kit page that won't load is skipped */ }
  }
  const seen = new Set<string>(), out: Candidate[] = [];
  for (const g of groups) for (const { url: u, alt, kit } of g.urls) {
    let abs: string; try { abs = new URL(u, g.base).toString(); } catch { continue; }
    const same = abs.split("?")[0]; // one picture is often listed twice with different tracking queries
    if (seen.has(same)) continue; seen.add(same);
    out.push({ url: abs, thumb: abs, width: null, height: null, source: g.base.toString(), provider: kit ? "presskit" : "official", official: true, title: alt || g.title,
      licence: kit ? "Press kit image (editorial use, credited)" : "Official press image (editorial use, credited)", credit: kit ? `Photo: ${site} press kit` : `Photo: ${site}` });
  }
  out.sort((a, b) => Number(b.provider === "presskit") - Number(a.provider === "presskit"));
  return out.slice(0, Math.max(n, 8));
}

// Photo agencies and stock libraries: their pictures are licensed to the outlet, not to us, so they're never taken.
const AGENCY = /getty|reuters|\bap\b|ap photo|associated press|afp|bloomberg|shutterstock|alamy|istock|dreamstime|adobe stock|\bepa\b|\bpti\b|\bani\b|\bians\b|bccl|imago|sipa|zuma|nurphoto/i;
// Pictures the outlet itself got from the company, government or a social post: credited, editorial use.
const HANDOUT = /handout|courtesy|press (photo|image|release)|file photo provided|supplied|via (x|twitter|instagram|linkedin|youtube|facebook)|screenshot|official|\bpib\b|company photo|by special arrangement/i;

/** The story's own source articles: their share image and inline photos, with the caption's credit line read for rights.
 * Agency and stock photos are dropped; handouts are kept as credited editorial images; anything else is kept, ranked last,
 * and marked `check` so the editor clears it before publishing. */
export async function article(url: string, f: Fetch, n = 6, t?: Trace): Promise<Candidate[]> {
  const { html, base } = await page(url, f, 900_000), meta = metaOf(html);
  // The article's links to the company's or government's own release: traced, then read as official pages.
  noteVideos(html, base.toString(), t);
  if (t) for (const l of linksOf(html, base)) {
    const h = new URL(l.href).hostname;
    if (rootOf(h) !== rootOf(base.hostname) && !SHARE.test(l.href) && RELEASE.test(l.href) && !IMG_FILE.test(l.href)) t.pages.add(l.href.split("#")[0]);
  }
  const site = strip(meta("og:site_name")) || base.hostname.replace(/^www\./, ""), title = strip(meta("og:title")) || strip(/<title>([^<]*)/i.exec(html)?.[1]);
  const found: { url: string; alt: string; cap: string }[] = [];
  // <figure> blocks carry the caption and credit; the share image usually repeats the lead figure.
  for (const m of html.matchAll(/<figure\b[\s\S]*?<\/figure>/gi)) {
    const fig = m[0], img = /<img\b[^>]*>/i.exec(fig)?.[0]; if (!img) continue;
    const src = /\b(?:data-src|data-original|src)=["']([^"']+)["']/i.exec(img)?.[1], w = Number(/\bwidth=["']?(\d+)/i.exec(img)?.[1] || 0);
    if (!src || /logo|icon|sprite|avatar|\.svg|data:|placeholder|lazy\.gif/i.test(src) || (w && w < 500)) continue;
    found.push({ url: src, alt: strip(/\balt=["']([^"']*)["']/i.exec(img)?.[1]), cap: strip(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(fig)?.[1]) });
  }
  const og = meta("og:image") || meta("og:image:url") || meta("twitter:image");
  // The share image's credit is the lead figure's caption when it is the same picture; else unknown.
  if (og) { const file = og.split("?")[0].split("/").pop() || "", lead = found.find((x) => file && x.url.includes(file)); if (!lead) found.unshift({ url: og, alt: title, cap: "" }); }
  const seen = new Set<string>(), out: Candidate[] = [];
  for (const { url, alt, cap } of found) {
    let abs: string; try { abs = new URL(url, base).toString(); } catch { continue; }
    if (seen.has(abs)) continue; seen.add(abs);
    const who = (/(?:photo|image|picture|credit|source)\s*(?:credit)?\s*[:\-–|]\s*([^.|]{2,80})/i.exec(cap)?.[1] || /\(([^()]{2,60})\)\s*$/.exec(cap)?.[1] || "").replace(/[()\s]+$/, "").trim();
    const credit = who || cap;
    if (AGENCY.test(credit) || AGENCY.test(alt)) { out.push({ url: abs, thumb: abs, width: null, height: null, source: base.toString(), licence: "Agency photo (not licensed to us)", credit: `Photo: ${who || site}`, provider: "article", official: false, title: alt || title }); continue; }
    const handout = HANDOUT.test(credit);
    out.push({ url: abs, thumb: abs, width: null, height: null, source: base.toString(), provider: "article", official: false, title: alt || cap || title,
      licence: handout ? `Handout via ${site} (editorial use, credited)` : `Source article image (rights held by ${who || site})`,
      credit: handout ? `Photo: ${who || "Handout"} via ${site}` : `Photo: ${who || site}`,
      note: cap ? `Caption: ${cap.slice(0, 200)}` : undefined,
      check: handout ? undefined : `Rights not cleared: the photo is from ${site}${who ? ` (credit: ${who})` : " with no credit line"}. Get permission or swap it before publishing.` });
    if (out.length >= n * 2) break;
  }
  return out;
}

/** All providers in parallel; one failing never stops the others. Official first, then by licence, then provider order. */
export async function findImages(o: FindOpts, f: Fetch = (i, x) => fetch(i, x)) {
  const n = Math.min(Math.max(o.limit || 6, 1), 20), q = o.query.trim(), errors: string[] = [];
  const t: Trace = { pages: new Set(), videos: new Map() }, given = new Set(o.official || []);
  // The source articles go first: their links lead to the official release and its press kit.
  const arts = (o.articles || []).map((p) => [`article ${p}`, article(p, f, n, t)] as [string, Promise<Candidate[]>]);
  await Promise.allSettled(arts.map((x) => x[1]));
  const traced = [...t.pages].filter((p) => !given.has(p)).slice(0, 3);
  const jobs: [string, Promise<Candidate[]>][] = [
    ...[...given, ...traced].map((p) => [`official ${p}`, official(p, f, n, t)] as [string, Promise<Candidate[]>]),
    ...arts,
    ...(q ? [["wikimedia", commons(q, f, n)], ["openverse", openverse(q, f, n)]] as [string, Promise<Candidate[]>][] : []),
    ...(q && o.unsplashKey ? [["unsplash", unsplash(q, o.unsplashKey, f, n)]] as [string, Promise<Candidate[]>][] : []),
    ...(q && o.pexelsKey ? [["pexels", pexels(q, o.pexelsKey, f, n)]] as [string, Promise<Candidate[]>][] : []),
  ];
  const got = await Promise.allSettled(jobs.map((j) => j[1]));
  const all: Candidate[] = [];
  got.forEach((g, i) => { if (g.status === "fulfilled") all.push(...g.value); else errors.push(`${jobs[i][0]}: ${g.reason instanceof Error ? g.reason.message : g.reason}`); });
  const seen = new Set<string>();
  // Too small to print sharp on a 1080px slide (when the size is known): dropped. Official images rarely say their size.
  const minW = o.minWidth ?? 800, big = (c: Candidate) => !c.width || c.width >= minW;
  const ok = all.filter((c) => c.url && reusable(c.licence) && big(c) && !seen.has(c.url) && (seen.add(c.url), true));
  ok.sort((a, b) => rank(a) - rank(b));
  return { query: q, candidates: ok, dropped: all.length - ok.length, errors, officialPages: traced, videos: [...t.videos.values()] };
}

/** Splits bytes into base64 pieces small enough for one Figma connector call each (its code limit is 50,000 characters). */
export function toChunks(bytes: Uint8Array, size = 40_000) {
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin), chunks: string[] = [];
  for (let i = 0; i < b64.length; i += size) chunks.push(b64.slice(i, i + size));
  return { bytes: bytes.length, chunks };
}
