import { Reader } from "./reader";
import { searchYouTube } from "./youtube";
import { serperVideos, type WebResult } from "./serper";

/** One video search, then at most three page reads and one browser fallback. */
export async function discoverReferenceDetails(env: Env, episode: string, query: string, hits: WebResult[], deadline: number) {
  const notes: string[] = [];
  let videos: WebResult[] = [];
  if (Date.now() < deadline) {
    try {
      const key = (env as unknown as {YOUTUBE_API_KEY?:string}).YOUTUBE_API_KEY;
      if (key) {
        const found = await searchYouTube(env,query,{max:5,sinceHours:24 * 365,order:"relevance",deadline});
        videos = found.map(v => ({
          title:v.title,url:v.url,date:v.publishedAt ?? undefined,
          snippet:`Video metadata only. Channel: ${v.channel}. Views: ${v.views}; likes: ${v.likes}; comments: ${v.comments}. These counts show reach; they do not establish the video's claims. Watch before quoting.`,
        }));
      } else {
        const found = await serperVideos(env,query,deadline);
        videos = found.slice(0,5).map(v => ({title:v.title,url:v.url,snippet:`Video search lead from ${v.channel}: ${v.snippet}. Engagement metrics unavailable; popularity unverified.`}));
        notes.push("YouTube API key unavailable here; video discovery used Google Videos.");
      }
    } catch {
      notes.push("Video discovery stopped or failed; continuing with the available web leads.");
    }
  }
  const reader = new Reader(env,episode,{deadline,browserAttempts:1});
  const pages: string[] = [];
  try {
    const domains = new Set<string>();
    for (const hit of hits) {
      if (pages.length >= 3 || Date.now() >= deadline) break;
      let host: string;
      try { host = new URL(hit.url).hostname.replace(/^www\./,""); } catch { continue; }
      if (domains.has(host) || /(^|\.)(youtube\.com|youtu\.be)$/.test(host)) continue;
      domains.add(host);
      const read = await reader.read(hit.url,2400);
      pages.push(`${hit.url}\n${read.text || read.note || "Page could not be read; search lead only."}`);
    }
  } finally {
    await reader.close();
  }
  return {videos,pages,notes,limited:Date.now() >= deadline};
}
