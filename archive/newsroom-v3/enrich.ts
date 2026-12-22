/**
 * Enrich a saved dossier (founder's decision, 2026-12-21: "Gemini and Terra to get links by Opus in Tab 1").
 *
 * Opus names its sources and the videos it remembers; the dossier's Serper lookup finds some links. This pass does the rest:
 *  - Terra (GPT-6.1 Terra) with web search finds the real page for each named source still without a link, and the
 *    YouTube link for each remembered video, in batches of 10 (measured ~$0.007 per source). Every link it gives is
 *    opened before it is kept; it is told never to guess.
 *  - Gemini watches the top videos (1 frame every 5 seconds, first 15 minutes; measured ~$0.10 for a 14-minute video)
 *    and writes what they said and showed: points, numbers and prices, the hook, the angle, what our blocks can reuse.
 * Updated items keep their ids, in kb_filings and in the dossier file, so every later tab and the Assets tab see them.
 */
import { costOf, getEpisode } from "../store";
import { istDay } from "../util";
import { Reader } from "../reader";
import { fileIt, type ToolCtx } from "./tools";
import { dossierKey } from "./dossier";
import { fullUrlOf, linkLive } from "./engine";

const TERRA = "openai/gpt-6.1-terra";
const GEMINI = "google/gemini-3.5-flash";
// $/M tokens in/out and per search, from the gateway's own costs for these calls (2026-12-21).
const PRICE: Record<string, [number, number]> = { [TERRA]: [1, 5], [GEMINI]: [1.5, 9] };
const SEARCH_USD = 0.01;
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const isYT = (u: string) => /youtube\.com\/(watch|shorts)|youtu\.be\//.test(u);

export const ENRICH = { sources: 40, batch: 10, videos: 4, videoSeconds: 900 };

async function run(env: Env, episode: string, what: string, model: string, body: unknown): Promise<any> {
  const r: any = await (env.AI as any).run(model, body, { gateway: { id: env.AI_GATEWAY_ID } });
  const u = r?.usage ?? r?.usageMetadata ?? {};
  const input = Number(u.input_tokens ?? u.prompt_tokens ?? u.promptTokenCount ?? 0);
  const output = Number(u.output_tokens ?? u.completion_tokens ?? (Number(u.candidatesTokenCount ?? 0) + Number(u.thoughtsTokenCount ?? 0)));
  const searches = Array.isArray(r?.output) ? r.output.filter((x: any) => x?.type === "web_search_call").length : 0;
  const [pi, po] = PRICE[model] ?? [0, 0];
  const usd = (input * pi + output * po) / 1e6 + searches * SEARCH_USD;
  await env.DB.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(istDay(), episode, model, what.slice(0, 80), input, output, usd).run().catch(() => {});
  return r;
}

const textOf = (r: any): string =>
  Array.isArray(r?.output) ? r.output.filter((x: any) => x?.type === "message").flatMap((x: any) => x.content ?? []).map((c: any) => c?.text ?? "").join("")
    : r?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text ?? "").join("") ?? r?.choices?.[0]?.message?.content ?? "";

function jsonOf<T>(t: string): T | null {
  const s = t.replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "");
  const a = s.search(/[[{]/);
  if (a < 0) return null;
  try { return JSON.parse(s.slice(a, Math.max(s.lastIndexOf("]"), s.lastIndexOf("}")) + 1)); } catch { return null; }
}

/** The named source in an item's claim: the text in its last brackets. */
const sourceOf = (claim: string) => { const c = claim.trim(); return c.endsWith(")") && c.includes("(") ? c.slice(c.lastIndexOf("(") + 1, -1) : ""; };
/** Only outside sources can be looked up: a year, not a founder-lens note or a pointer to another item. */
const lookable = (s: string) => /(19|20)\d\d/.test(s) && s.length > 20 && !/founder|D0\d\d|confirm with|this check|method/i.test(s);

export async function enrichDossier(env: Env, episode: string, stage: string, version: number, opts: { videosOnly?: boolean } = {}) {
  const e = await getEpisode(env, episode);
  const d: any = await env.FILES.get(dossierKey(episode, stage, version)).then((o) => o?.json()).catch(() => null);
  if (!e || !d) throw new Error(`No dossier ${stage} v${version} for ${episode}`);
  const start = await costOf(env, episode);
  const ctx: ToolCtx = { env, channel: e.channel, episode, version, reader: new Reader(env, episode), pages: new Map(), counts: { searches: 0, reads: 0 }, limits: { searches: 0, reads: 0 } };
  const F: any[] = d.filings ?? [];
  const changed = new Set<string>();

  // 1 Terra finds the pages: unlinked sources and remembered videos without a link.
  const want = opts.videosOnly ? [] : [
    ...F.filter((f) => !f.url && !(f.tags ?? []).some((t: string) => ["video", "maps"].includes(t)) && lookable(sourceOf(f.claim)))
      .map((f) => ({ id: f.id, ask: sourceOf(f.claim), video: false })),
    ...F.filter((f) => !f.url && (f.tags ?? []).includes("video"))
      .map((f) => ({ id: f.id, ask: `YouTube video: ${cut(f.claim.replace(/^Video:\s*/, "").split(". Said:")[0], 200)}`, video: true })),
  ].slice(0, ENRICH.sources);
  let linked = 0;
  for (let i = 0; i < want.length; i += ENRICH.batch) {
    const part = want.slice(i, i + ENRICH.batch);
    const r = await run(env, episode, `${stage}: Terra finds links`, TERRA, {
      input: `For each source below, find the real web page: the publisher's own page if it exists, else a reputable report of it. For a YouTube video, find that exact video on youtube.com. Reply only with JSON: [{"id":"","url":"","title":"","found":true}]. Set found=false when you cannot find it; never guess a url.\n\n${part.map((p) => `${p.id}: ${p.ask}`).join("\n")}`,
      tools: [{ type: "web_search" }], max_output_tokens: 4000, reasoning: { effort: "low" },
    }).catch(() => null);
    const got = jsonOf<{ id: string; url: string; title: string; found: boolean }[]>(textOf(r)) ?? [];
    for (const p of part) {
      const hits = got.filter((g) => g?.id === p.id && g.found && fullUrlOf(g.url) && (!p.video || isYT(g.url)));
      for (const h of hits) {
        const url = fullUrlOf(h.url).replace(/[?&]previewMode=true/, "");
        if (!(await linkLive(url))) continue;
        const f = F.find((x) => x.id === p.id);
        f.url = url; f.excerpt = `link found by Terra web search: ${cut(h.title, 200)}`; f.tags = [...new Set([...(f.tags ?? []), "linked-by:terra"])];
        changed.add(f.id); linked++;
        break;
      }
    }
  }

  // 2 Gemini watches the top videos: remembered ones first (the model chose them for this topic), then the search finds.
  const vids = F.filter((f) => (f.tags ?? []).includes("video") && isYT(f.url ?? "") && !(f.tags ?? []).includes("watched"))
    .sort((a, b) => Number(/not yet watched/.test(a.claim)) - Number(/not yet watched/.test(b.claim))).slice(0, ENRICH.videos);
  const blocks = Object.keys(d.blocks ?? {}).join(", ");
  let watched = 0;
  for (const f of vids) {
    const r = await run(env, episode, `${stage}: Gemini watches a video`, GEMINI, {
      contents: [{ role: "user", parts: [
        { file_data: { file_uri: f.url, mime_type: "video/*" }, video_metadata: { fps: 0.2, end_offset: `${ENRICH.videoSeconds}s` } },
        { text: `We are researching "${e.title}" for a short video. Watch this video and reply only with JSON: {"title":"","channel":"","length":"","hook":"what the first 5 seconds say or show","said":["the main points, in order, each with any numbers, prices or claims spoken"],"angle":"their angle in one line","reuse":"what our blocks (${blocks}) can reuse, answer or do better","language":""}` },
      ] }],
      generationConfig: { maxOutputTokens: 2000, mediaResolution: "MEDIA_RESOLUTION_LOW", responseMimeType: "application/json" },
    }).catch(() => null);
    const v = jsonOf<{ title: string; channel: string; length: string; hook: string; said: string[]; angle: string; reuse: string; language: string }>(textOf(r));
    if (!v?.said?.length) continue;
    f.claim = cut(`Video: ${v.channel || "?"}, "${v.title || "?"}" (${v.length || "length?"}, ${v.language || "language?"}). Hook: ${v.hook} Said: ${v.said.join("; ")} Angle: ${v.angle} Reuse: ${v.reuse}`, 1200);
    f.excerpt = `watched by Gemini on ${istDay()} (1 frame per 5 s, first ${ENRICH.videoSeconds / 60} min)`;
    f.tags = [...new Set([...(f.tags ?? []), "watched"])];
    changed.add(f.id); watched++;
  }

  // 3 Save: same ids in kb_filings and in the dossier file.
  for (const f of F.filter((x) => changed.has(x.id)))
    await fileIt(ctx, { id: f.id, kind: f.kind ?? "fact", claim: f.claim, excerpt: f.excerpt, url: f.url, source_tier: "llm", grade: f.grade === "finding" ? "finding" : "lead", verified: f.grade === "finding", tags: f.tags });
  const usd = Math.round(((await costOf(env, episode)) - start) * 1e4) / 1e4;
  d.enrich = { at: new Date().toISOString(), asked: want.length, linked, videos: vids.length, watched, usd };
  await env.FILES.put(dossierKey(episode, stage, version), JSON.stringify(d));
  return { status: "passed", ...d.enrich };
}

/** Gemini watches one YouTube video (same settings as enrichDossier) and returns a short takeaway: hook, points, angle. "" if it can't. */
export async function watchVideo(env: Env, episode: string, topic: string, url: string): Promise<string> {
  const r = await run(env, episode, "assets: Gemini watches a video", GEMINI, {
    contents: [{ role: "user", parts: [
      { file_data: { file_uri: url, mime_type: "video/*" }, video_metadata: { fps: 0.2, end_offset: `${ENRICH.videoSeconds}s` } },
      { text: `We are researching "${topic}" for a short video. Watch this video and reply only with JSON: {"hook":"what the first 5 seconds say or show","said":["main points with any numbers"],"angle":"their angle in one line","reuse":"what we can reuse or do better"}` },
    ] }],
    generationConfig: { maxOutputTokens: 1500, mediaResolution: "MEDIA_RESOLUTION_LOW", responseMimeType: "application/json" },
  }).catch(() => null);
  const v = jsonOf<{ hook: string; said: string[]; angle: string; reuse: string }>(textOf(r));
  return v?.said?.length ? cut(`Hook: ${v.hook} Said: ${v.said.join("; ")} Angle: ${v.angle} Reuse: ${v.reuse}`, 900) : "";
}
