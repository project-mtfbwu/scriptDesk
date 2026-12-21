// Serper: Google web, news and Maps results as JSON, the same service and key Scout Desk uses.
// About $0.30–1 per 1,000 credits. Every call is logged in ai_usage, so it counts toward the monthly ceiling.
// https://serper.dev

import { RUN_CTX, istDay, liveStep } from "./util";

type Hit = Record<string, any>;

async function call(env: Env, kind: "search" | "news" | "maps" | "images" | "videos", body: Record<string, unknown>, deadline = Infinity): Promise<Hit> {
  if (Date.now() >= deadline) throw new Error("Reference discovery time limit reached");
  if (!env.SERPER_API_KEY) throw new Error("SERPER_API_KEY is not set");
  await liveStep(env, `Searching Google${kind === "search" ? "" : " " + kind}: “${String(body.q ?? "").slice(0, 90)}”`);
  const res = await fetch(`https://google.serper.dev/${kind}`, {
    method: "POST",
    headers: { "X-API-KEY": env.SERPER_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ gl: "in", hl: "en", ...body }),
    signal: AbortSignal.timeout(Math.max(1,Math.min(20000,deadline - Date.now()))),
  });
  if (!res.ok) throw new Error(`Serper HTTP ${res.status} ${(await res.text()).slice(0, 160)}`);
  const d = (await res.json()) as Hit;
  const credits = Number(d.credits) || 1;
  await env.DB.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, ?, ?, ?, 0, ?)")
    .bind(istDay(), RUN_CTX.getStore()?.episode ?? null, `serper/${kind}`, String(body.q ?? "").slice(0, 80), credits, credits / 1000).run().catch(() => {});
  return d;
}

/** OAS brief, premise and teach use the mother dossier, not Google (founder, 2026-12-21): their searches come back empty. */
function blockedForDesk(): boolean {
  const c = RUN_CTX.getStore();
  if (!c?.episode.startsWith("OAS-") || !["brief", "premise", "teach"].includes(c.desk ?? "")) return false;
  console.info(`serper skipped: ${c.desk} on ${c.episode} uses the mother dossier`);
  return true;
}

export type WebResult = { title: string; url: string; snippet: string; date?: string; source?: string };

export type WebFull = { results: WebResult[]; peopleAlsoAsk: { question: string; snippet: string; url: string }[]; relatedSearches: string[] };

/** Google web results plus what Serper returns for free alongside them: "People also ask" and related searches
 *  (how people phrase the question: audience wording, a lead and never evidence). `tbs` "qdr:w" or "qdr:m" limits to the last week or month. */
export async function serperWebFull(env: Env, q: string, tbs?: string, page = 1, deadline = Infinity, gl?: string): Promise<WebFull> {
  if (blockedForDesk()) return { results: [], peopleAlsoAsk: [], relatedSearches: [] };
  const d = await call(env, "search", { q: q.slice(0, 400), num: 10, page, ...(tbs ? { tbs } : {}), ...(gl ? { gl } : {}) }, deadline);
  return {
    results: ((d.organic ?? []) as Hit[]).filter((h) => h.title && h.link).map((h) => ({ title: String(h.title).trim(), url: h.link, snippet: String(h.snippet ?? "").trim(), date: h.date })),
    peopleAlsoAsk: ((d.peopleAlsoAsk ?? []) as Hit[]).filter((h) => h.question).map((h) => ({ question: String(h.question).trim(), snippet: String(h.snippet ?? "").trim(), url: String(h.link ?? "") })),
    relatedSearches: ((d.relatedSearches ?? []) as Hit[]).map((h) => String(h.query ?? "").trim()).filter(Boolean),
  };
}

/** Google web results. The same call as before; callers that want "People also ask" use serperWebFull. */
export async function serperWeb(env: Env, q: string, tbs?: string, page = 1, deadline = Infinity): Promise<WebResult[]> {
  return (await serperWebFull(env, q, tbs, page, deadline)).results;
}

/** Google News results with outlet and date. */
export async function serperNews(env: Env, q: string, tbs: string): Promise<WebResult[]> {
  if (blockedForDesk()) return [];
  const d = await call(env, "news", { q: q.slice(0, 400), num: 10, tbs });
  return ((d.news ?? []) as Hit[]).filter((h) => h.title && h.link).map((h) => ({ title: String(h.title).trim(), url: h.link, snippet: String(h.snippet ?? "").trim(), date: h.date, source: h.source }));
}

/** Google Maps results for a search like "bakery in Anna Nagar, Chennai". */
export async function serperMaps(env: Env, q: string, page = 1): Promise<Hit[]> {
  const d = await call(env, "maps", { q, page });
  return (d.places ?? []) as Hit[];
}

/** Google Images: title, image url, the page it's on and the site. */
export async function serperImages(env: Env, q: string): Promise<{ title: string; image: string; url: string; source: string }[]> {
  const d = await call(env, "images", { q: q.slice(0, 400), num: 10 });
  return ((d.images ?? []) as Hit[]).filter((h) => h.imageUrl && h.link).map((h) => ({ title: String(h.title ?? "").trim(), image: h.imageUrl, url: h.link, source: String(h.source ?? h.domain ?? "") }));
}

/** Google Videos (mostly YouTube): title, link, channel, duration. */
export async function serperVideos(env: Env, q: string, deadline = Infinity): Promise<{ title: string; url: string; channel: string; duration: string; snippet: string }[]> {
  const d = await call(env, "videos", { q: q.slice(0, 400), num: 10 },deadline);
  return ((d.videos ?? []) as Hit[]).filter((h) => h.title && h.link).map((h) => ({ title: String(h.title).trim(), url: h.link, channel: String(h.channel ?? h.source ?? ""), duration: String(h.duration ?? ""), snippet: String(h.snippet ?? "") }));
}

