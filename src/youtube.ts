// Copied as is from Scout Desk (news library/src/lib/youtube.ts). Needs YOUTUBE_API_KEY; without it the Assets lab uses Google Videos.
// YouTube Data API v3: https://developers.google.com/youtube/v3/docs
// API quotas vary by endpoint and project. Keep discovery to one search plus batched metadata lookups.

const API = "https://www.googleapis.com/youtube/v3";

export type YtVideo = {
  id: string;
  url: string;
  title: string;
  channelId: string;
  channel: string;
  publishedAt: string | null;
  thumbnail: string | null;
  views: number;
  likes: number;
  comments: number;
  durationSec: number;
  short: boolean;
  subscribers: number | null;
  channelVerifiedHint: string; // custom URL like "@openai", used by Claude when it verifies the channel
};

/** Search results come HTML-escaped ("Q&amp;A", "It&#39;s"). */
export function unescape(s: string): string {
  return s.replace(/&(amp|quot|#39|lt|gt);/g, (_, e: string) => ({ amp: "&", quot: '"', "#39": "'", lt: "<", gt: ">" })[e] ?? _);
}

/** "PT1H2M3S" → 3723. */
export function parseDuration(iso: string | undefined): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return 0;
  const [, d, h, mi, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

async function get<T>(key: string, path: string, params: Record<string, string>, deadline = Infinity): Promise<T> {
  if (Date.now() >= deadline) throw new Error("YouTube discovery time limit reached");
  const qs = new URLSearchParams({ ...params, key });
  const res = await fetch(`${API}/${path}?${qs}`, { signal: AbortSignal.timeout(Math.max(1,Math.min(15000,deadline - Date.now()))) });
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } } & T;
  if (!res.ok) {
    const reason = body.error?.errors?.[0]?.reason ?? "";
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") throw new Error("YouTube daily quota used up. It resets at midnight Pacific time.");
    if (reason === "keyInvalid" || res.status === 400 && /API key/i.test(body.error?.message ?? "")) throw new Error("YOUTUBE_API_KEY is not valid.");
    throw new Error(`YouTube ${path}: HTTP ${res.status} ${body.error?.message ?? ""}`.trim());
  }
  return body;
}

/** Searches YouTube for a story or question, most viewed first, with views, length and channel size. */
export async function searchYouTube(
  env: Env,
  query: string,
  opts: { max?: number; sinceHours?: number; region?: string; lang?: string; channelId?: string; order?: "viewCount" | "relevance" | "date"; deadline?:number } = {},
): Promise<YtVideo[]> {
  const key = (env as unknown as { YOUTUBE_API_KEY?: string }).YOUTUBE_API_KEY;
  if (!key) throw new Error("YOUTUBE_API_KEY is not set");
  const { max = 10, sinceHours = 48, region = "IN", lang = "en", channelId, order = "viewCount" } = opts;

  type SearchRes = { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelId?: string; channelTitle?: string; publishedAt?: string; thumbnails?: { high?: { url?: string }; medium?: { url?: string } } } }[] };
  const found = await get<SearchRes>(key, "search", {
    part: "snippet",
    q: query.slice(0, 200),
    type: "video",
    order,
    ...(channelId ? { channelId } : {}),
    maxResults: String(Math.min(50, max)),
    publishedAfter: new Date(Date.now() - sinceHours * 3600_000).toISOString(),
    regionCode: region,
    relevanceLanguage: lang,
    safeSearch: "moderate",
  },opts.deadline);
  const hits = (found.items ?? []).filter((i) => i.id?.videoId);
  if (!hits.length) return [];

  type VideoRes = { items?: { id: string; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string }; contentDetails?: { duration?: string } }[] };
  type ChannelRes = { items?: { id: string; statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean }; snippet?: { customUrl?: string } }[] };
  const channelIds = [...new Set(hits.map((h) => h.snippet?.channelId).filter(Boolean))] as string[];
  const [videos, channels] = await Promise.all([
    get<VideoRes>(key, "videos", { part: "statistics,contentDetails", id: hits.map((h) => h.id!.videoId!).join(",") },opts.deadline),
    get<ChannelRes>(key, "channels", { part: "statistics,snippet", id: channelIds.join(",") },opts.deadline),
  ]);
  const vmap = new Map((videos.items ?? []).map((v) => [v.id, v]));
  const cmap = new Map((channels.items ?? []).map((c) => [c.id, c]));

  return hits.map((h) => {
    const id = h.id!.videoId!, sn = h.snippet ?? {}, v = vmap.get(id), c = cmap.get(sn.channelId ?? "");
    const durationSec = parseDuration(v?.contentDetails?.duration);
    return {
      id,
      url: `https://www.youtube.com/watch?v=${id}`,
      title: unescape(sn.title ?? ""),
      channelId: sn.channelId ?? "",
      channel: sn.channelTitle ?? "",
      publishedAt: sn.publishedAt ?? null,
      thumbnail: sn.thumbnails?.high?.url ?? sn.thumbnails?.medium?.url ?? null,
      views: Number(v?.statistics?.viewCount ?? 0),
      likes: Number(v?.statistics?.likeCount ?? 0),
      comments: Number(v?.statistics?.commentCount ?? 0),
      durationSec,
      short: durationSec > 0 && durationSec <= 180,
      subscribers: c?.statistics?.hiddenSubscriberCount ? null : c?.statistics?.subscriberCount ? Number(c.statistics.subscriberCount) : null,
      channelVerifiedHint: c?.snippet?.customUrl ?? "",
    };
  });
}

/** The subject's own YouTube channel ("Apple" → @apple), when its name or handle matches. One search: 100 units. */
export async function findChannel(env: Env, subject: string): Promise<{ id: string; title: string } | null> {
  const key = (env as unknown as { YOUTUBE_API_KEY?: string }).YOUTUBE_API_KEY;
  const want = subject.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!key || want.length < 3) return null;
  type Res = { items?: { id?: { channelId?: string }; snippet?: { title?: string; channelTitle?: string } }[] };
  const r = await get<Res>(key, "search", { part: "snippet", q: subject, type: "channel", maxResults: "5" });
  const hit = (r.items ?? []).find((i) => (i.snippet?.title ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === want);
  return hit?.id?.channelId ? { id: hit.id.channelId, title: hit.snippet?.title ?? subject } : null;
}
