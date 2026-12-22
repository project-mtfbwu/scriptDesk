/**
 * Gemini watches a reference video for the Assets tab (kept from the archived newsroom chain,
 * archive/newsroom-v3/enrich.ts, where the rest of the Tab 1 enrich pass now lives).
 */
import { istDay } from "../util";

const GEMINI = "google/gemini-3.5-flash";
// $/M tokens in/out, from the gateway's own costs for these calls (2026-12-21).
const PRICE: Record<string, [number, number]> = { [GEMINI]: [1.5, 9] };
const SEARCH_USD = 0.01;
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const ENRICH = { videoSeconds: 900 };

async function run(env: Env, episode: string, what: string, model: string, body: unknown): Promise<any> {
  const r: any = await (env.AI as any).run(model, body, { gateway: { id: env.AI_GATEWAY_ID, metadata: { app: "scriptdesk", episode } } });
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

/** Gemini watches one YouTube video  and returns a short takeaway: hook, points, angle. "" if it can't. */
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
