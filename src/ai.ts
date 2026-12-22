// Model calls go through the AI binding, the same way as the newsroom (news library/src/lib/ai.ts):
// Claude is billed through AI Gateway Unified Billing; DeepSeek V4.1 Flash runs natively on Workers AI.
// Every answer's tokens and cost go to ai_usage with the episode, so each episode shows what it cost.

import { istDay, liveStep, RUN_CTX } from "./util";
import LENS from "../docs/prompts/founder-lens.md";
import LENS_SHORT from "../docs/prompts/founder-lens-short.md";
import DESKS_MD from "../docs/prompts/newsroom-desks.md";

export { LENS, LENS_SHORT };
/** The founder lens for a model: the full text for Sonnet and Opus, the short one for everything else (cached either way). */
export const lensFor = (model: string) => /sonnet|opus/.test(model) ? LENS : LENS_SHORT;

type AnyAI = { run: (model: string, input: unknown, opts?: unknown) => Promise<any> };

export const DEEPSEEK = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";
const LUNA = "openai/gpt-6-luna";

/** USD per million tokens (input, output). */
export const PRICES: Record<string, [number, number]> = {
  "anthropic/claude-haiku-5.5": [0.1, 0.5],
  "anthropic/claude-sonnet-5.5": [2, 10],
  "anthropic/claude-opus-5.5": [4, 20],
  [LUNA]: [0.1, 0.5],
  [DEEPSEEK]: [0.3, 1.2],
  // Derived from the gateway's own costs for these models (2026-12-21).
  "google/gemini-helium": [1.5, 7.5],
  "google/gemini-3.5-flash": [1.5, 9],
  "google/gemini-3.1-pro": [2, 12],
  "openai/gpt-6.1-terra": [1, 5],
  "openai/gpt-6.2-sol": [2, 10],
  "openai/gpt-6-astra": [10, 50],
};

/** Long JSON answers ran out of tokens at DeepSeek's default effort in the newsroom lab, so it runs at low. */
const EFFORT: Record<string, string> = { [DEEPSEEK]: "low" };

/** Anthropic's web search fee, USD per search (usage.server_tool_use.web_search_requests). Not part of the token prices. */
export const WEB_SEARCH_USD = 0.01;

/** Google's search fee per grounded query (Gemini, measured from the gateway: 9 queries cost $0.126). */
export const GROUNDING_USD = 0.014;

function requestFor(model: string, system: string, user: string, maxTokens: number, thinking?: "disabled", tools?: unknown[], effort?: Effort, grounding?: boolean): Record<string, unknown> {
  // Gemini with Google Search grounding: Gemini's own request shape (the OpenAI-style one has no search tool).
  if (grounding && model.startsWith("google/")) return { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }],
    tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: maxTokens, ...(effort ? { thinkingConfig: { thinkingLevel: effort } } : {}) } };
  if (model.startsWith("anthropic/")) return { max_tokens: maxTokens, ...(effort ? { output_config: { effort } } : {}), ...(tools?.length ? { tools } : {}), ...(thinking && model === "anthropic/claude-haiku-5.5" ? { thinking: { type: thinking } } : {}), system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages: [{ role: "user", content: user }] };
  const messages = [{ role: "system", content: system }, { role: "user", content: user }];
  if (!model.startsWith("@cf/")) return { max_completion_tokens: maxTokens, messages, ...(effort ? { reasoning_effort: effort } : model === LUNA ? { reasoning_effort: "low" } : {}) };
  return { max_tokens: maxTokens, messages, ...(EFFORT[model] ? { reasoning_effort: EFFORT[model] } : {}) };
}

function textOf(r: any): string {
  if (typeof r === "string") return r;
  if (typeof r?.response === "string") return r.response;
  if (Array.isArray(r?.content)) return r.content.filter((c: any) => c?.type === "text").map((c: any) => c.text).join("");
  if (r?.choices?.[0]?.message?.content) return r.choices[0].message.content;
  if (typeof r?.output_text === "string") return r.output_text;
  if (Array.isArray(r?.candidates)) return (r.candidates[0]?.content?.parts ?? []).filter((p: any) => !p?.thought).map((p: any) => p?.text ?? "").join("");
  return "";
}

/** Gemini's native answers report usage differently: put it in the shape costOf reads, with its grounded queries. */
export const usageOf = (r: any) => r?.usage ?? (r?.usageMetadata ? { input_tokens: Number(r.usageMetadata.promptTokenCount ?? 0),
  output_tokens: Number(r.usageMetadata.candidatesTokenCount ?? 0) + Number(r.usageMetadata.thoughtsTokenCount ?? 0),
  grounding_queries: (r.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? []).length } : undefined);

export function costOf(model: string, usage: any): { input: number; output: number; usd: number; searches: number } {
  const plain = Number(usage?.input_tokens ?? usage?.prompt_tokens ?? 0);
  const cached = Number(usage?.prompt_tokens_details?.cached_tokens ?? 0);
  const read = Number(usage?.cache_read_input_tokens ?? cached), write = Number(usage?.cache_creation_input_tokens ?? 0);
  const output = Number(usage?.output_tokens ?? usage?.completion_tokens ?? 0);
  const [pi, po] = PRICES[model] ?? [0, 0];
  const grounded = Number(usage?.grounding_queries ?? 0) || 0;
  const searches = (Number(usage?.server_tool_use?.web_search_requests ?? 0) || 0) + grounded;
  return { input: plain + read + write - cached, output, searches, usd: ((plain - cached + (model === DEEPSEEK ? 0.02 : 0.1) * read + 1.25 * write) * pi + output * po) / 1e6 + (searches - grounded) * WEB_SEARCH_USD + grounded * GROUNDING_USD };
}

/** How hard a Claude model thinks. Thinking is billed as output, the costly side, so routine calls run lower. */
export type Effort = "low" | "medium" | "high";
export type Ask = { effort?: Effort; episode: string; what: string; system: string; user: string; model?: string; maxTokens?: number; whole?: boolean; thinking?: "disabled"; fallback?: string; accepts?: (text: string, cut: boolean) => boolean; exact?: boolean;
  /** Provider server tools (Research v2: Claude's web_search). A call with tools makes one attempt and never falls back to another model, so a search is never paid twice. */
  tools?: unknown[];
  /** Gemini only: Google Search grounding, so the model checks itself against live search while it writes. */
  grounding?: boolean };

/** "Rerun with 2× / 3× limit": the run sets a multiplier per episode while its desk works (run.ts). */
export const BOOST = new Map<string, number>();
/** The most any one call may write. 64k fits the Opus parent dossier (the whole script's homework in one answer). */
const MAX_OUT = 64000;
// `exact`: a call under a cost cap (the Pattern Builder) ignores the boost, so its worst-case estimate holds.
// OAS: no output limit in the flow (founder, 2026-12-21); every desk gets ample room, only the final step shortens. Prompts set the shape.
const roomFor = (a: Ask) => Math.min(Math.max(Math.round((a.maxTokens ?? 4000) * (a.exact ? 1 : BOOST.get(a.episode) ?? 1)), !a.exact && /^OAS-/.test(String(a.episode ?? "")) ? 32000 : 0), MAX_OUT);

/** True when the model stopped because it hit the length limit. */
function wasCut(r: any): boolean {
  const why = r?.stop_reason ?? r?.choices?.[0]?.finish_reason ?? r?.finish_reason ?? r?.candidates?.[0]?.finishReason;
  return why === "max_tokens" || why === "length" || why === "MAX_TOKENS";
}

/** The founder's storytelling stance. Fixed for every channel (only the viewer changes: students and parents, brand
 *  owners, …), and every model call gets it, so no desk depends on the one before it to pass the tone along. */
export const STANCE = `The founder's storytelling stance (every channel, every desk): this is an optimistic, engaging channel. We sell the viewer (the student, the owner, whoever the channel's ICP is), sell the brand, create value and open opportunities. Every story connects with the viewer's desires, hopes and real opportunities and gives real solutions, to show a better future that is real. Pain, issues and fears are real and are named with facts, but they are the obstacle on the way to the desire, never the story and never the hook's point. Pros and cons stay honest for this viewer and topic; a clear framework is what gets them to that future in a strong, stable way. Entertain, ignite desire, be optimistic, make them laugh, be strict when it matters, and back everything with real-world facts, news and pain points. Never vague or generic, never fear-led, never negative or depressing. (For checking and research desks: the stance never bends a fact or a verdict; it decides what you look for and how a finding is framed.)`;

/** OAS desks: each desk's model by role (founder, 2026-12-21). research = Gemini Helium with Google grounding, write = Sonnet, reorganise = Haiku. */
export const DESK_ROLE: Record<string, "research" | "write" | "reorganise"> = {
  brief: "research", premise: "research", teach: "research", data: "research", buyer: "research", pain: "research",
  official: "research", case: "research", culture: "research", parallel: "research", counter: "research",
  angle: "write", struct: "write", writer: "write", assets: "write", pack: "write",
  plan: "reorganise", fact: "reorganise", news: "reorganise",
};
const HELIUM = "google/gemini-helium", HAIKU = "anthropic/claude-haiku-5.5", SONNET = "anthropic/claude-sonnet-5.5";

/** The newsroom context for one desk: the shared rules plus that desk's own "### <desk>" section, parsed once. */
let deskDocs: { rules: string; desks: Record<string, string> } | undefined;
function newsroomFor(desk: string): string {
  if (!deskDocs) {
    const [rules = "", rest = ""] = DESKS_MD.split(/^## Desk focus\s*$/m);
    const desks: Record<string, string> = {};
    for (const part of rest.split(/^### /m).slice(1)) { const nl = part.indexOf("\n"); desks[part.slice(0, nl).trim()] = part.slice(nl + 1).trim(); }
    deskDocs = { rules: rules.replace(/^# .*\n+/, "").trim(), desks };
  }
  return `${deskDocs.rules}\n\n## Your desk: ${desk}\n${deskDocs.desks[desk] ?? ""}`;
}

/** The shared newsroom rules text (no desk section), for the tab briefs. */
export const newsroomRules = (): string => { newsroomFor("brief"); return deskDocs!.rules; };

/** Tabs where Google is allowed (founder, 2026-12-21): the mother (brief) and the two research tabs only. */
const GOOGLE_DESKS = new Set(["data", "buyer", "pain", "official", "case", "culture", "parallel", "counter"]);

/** Grounded answers cite vertexaisearch redirect links; swap each for the page it points to (same pattern as realLinks in the archived archive/newsroom-v3/tab1.ts). */
async function realUrls(text: string): Promise<string> {
  const links = [...new Set(text.match(/https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\/[^\s"'<>)\]\\]+/g) ?? [])].slice(0, 40);
  if (!links.length) return text;
  const to = await Promise.all(links.map((u) => fetch(u, { redirect: "manual" }).then((r) => r.headers.get("location") || u).catch(() => u)));
  return links.reduce((t, u, i) => t.split(u).join(to[i]), text);
}

/** Asks the desk's model; if it fails, Haiku (MODEL_CHECK) once, so one provider's outage can't stop a run. */
export async function complete(env: Env, a00: Ask): Promise<{ text: string; model: string; cut: boolean; room: number; blocks?: any[]; searches?: number; usd?: number }> {
  // OAS desks only: the role's model and the newsroom context. Same prompts and formats; other channels pass through untouched.
  let a0 = a00, helium = false;
  const desk = RUN_CTX.getStore()?.desk, role = desk ? DESK_ROLE[desk] : undefined;
  if (role && desk && (a00.episode ?? RUN_CTX.getStore()?.episode)?.startsWith("OAS-")) {
    let system = `${a00.system}\n\n${newsroomFor(desk)}`;
    if (desk === "news") {
      // The library is a cross-check after the model's own knowledge and Google, not a starting point.
      const { getEpisode } = await import("./store"), { libraryMatches } = await import("./newsroom/links");
      const ep = await getEpisode(env, a00.episode).catch(() => null);
      const lib = ep ? await libraryMatches(env, ep, a00.episode, 12) : "";
      if (lib) system += `\n\nLIBRARY CROSS-CHECK (approved research from earlier episodes; use it to confirm, deepen or contradict what this episode found — cite as episode/id, e.g. OAS-110/F3):\n${lib}`;
    }
    // The handover packet, this tab's Helium brief and the mother's gaps (src/tabbrief.ts); a failure never blocks the desk.
    const epKey = a00.episode ?? RUN_CTX.getStore()!.episode;
    const { briefContextFor } = await import("./tabbrief");
    // The OAS Story desk works from the approved Brief alone: no second copy, old gaps or past episodes' beats to pull it away.
    const storyDesk = /You are the Story desk/.test(a00.system);
    const bc = storyDesk ? "" : await briefContextFor(env, epKey, desk).catch(() => "");
    if (bc) system += `\n\n${bc}`;
    if (!storyDesk && (desk === "struct" || desk === "writer")) {
      const { getEpisode } = await import("./store"), { pastBeats } = await import("./newsroom/links");
      const ep = await getEpisode(env, epKey).catch(() => null);
      const beats = ep ? await pastBeats(env, ep.channel, epKey, `${ep.title}. ${ep.context.slice(0, 1200)}`, 10) : "";
      if (beats) system += `\n\nHOW EARLIER EPISODES TOLD SIMILAR BEATS (reuse the pattern, not the words):\n${beats}`;
    }
    a0 = { ...a00, system };
    if (!a00.tools?.length) {
      helium = role === "research";
      a0 = { ...a0, model: helium ? HELIUM : role === "write" ? SONNET : HAIKU, fallback: HAIKU, ...(helium ? { ...(GOOGLE_DESKS.has(desk) ? { grounding: true } : {}), maxTokens: Math.max(a00.maxTokens ?? 0, 8000) } : {}) };
    }
  }
  // No Opus anywhere (founder, 2026-12-21): the old Opus spots (Ask Opus on Flow & gaps, Pattern Builder, deep ICP research)
  // run on Helium with Google for research (ICP) and on Sonnet for everything else.
  if (/claude-opus/.test(a0.model ?? "") && !a0.tools?.length) {
    const icp = RUN_CTX.getStore()?.desk === "icp";
    a0 = { ...a0, model: icp ? HELIUM : SONNET, ...(icp ? { grounding: true } : {}) };
  }
  if (/claude-opus/.test(a0.fallback ?? "")) a0 = { ...a0, fallback: HAIKU };
  // Every desk, every model: the stance, then the founder lens, then the desk's own prompt.
  const lensed = (m: string) => `${STANCE}\n\n${lensFor(m)}\n\n${a0.system}`;
  const a: Ask = { ...a0, system: lensed(a0.model ?? env.MODEL_CHECK) };
  const chain0 = [...new Set([a.model ?? env.MODEL_CHECK, a.tools?.length ? a.model ?? env.MODEL_CHECK : a.fallback ?? env.MODEL_CHECK])];
  // Helium sometimes hangs for 10 minutes and then fails: give each Helium call 4 minutes and try it twice before the fallback.
  const chain = /helium/.test(chain0[0]) && !a.tools?.length ? [chain0[0], ...chain0] : chain0;
  let last: unknown;
  for (const [i, model] of chain.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 2000));
    try {
      await liveStep(env, /: queries$/.test(a.what) ? `${a.what.replace(/: queries$/, "")}: writing the searches` : `${a.what}: ${model.startsWith("@cf/deepseek") ? "DeepSeek" : /haiku/.test(model) ? "Haiku" : /helium/.test(model) ? "Helium" : /sonnet/.test(model) ? "Sonnet" : /opus/.test(model) ? "Opus" : "the model"} is ${/writer|newsroom|brief writer/.test(a.what) ? "writing" : "thinking"}${i ? " (second try)" : ""}`, a.episode);
      const third = !model.startsWith("@cf/");
      let r: any;
      for (let attempt = 0; attempt < 2; attempt++) {
        const room = Math.min(roomFor(a) * (attempt + 1), MAX_OUT);
        const call = (effort?: Effort) => (env.AI as unknown as AnyAI).run(model, requestFor(model, a.system, a.user, room, a.thinking, a.tools, effort, a.grounding), third ? { gateway: { id: env.AI_GATEWAY_ID, metadata: { app: "scriptdesk", episode: String(a.episode ?? "none") } } } : undefined);
        const run = (effort?: Effort) => !/helium/.test(model) ? call(effort) : Promise.race([call(effort), new Promise<never>((_, no) => setTimeout(() => no(new Error("Helium took over 4 minutes")), 240000))]);
        // If the gateway refuses the effort setting, the same call runs once without it.
        r = a.effort ? await run(a.effort).catch(() => run()) : await run();
        const cost = costOf(model, usageOf(r));
        await env.DB.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .bind(istDay(), a.episode, model, a.what.slice(0, 80), cost.input, cost.output, cost.usd).run().catch(() => {});
        if (textOf(r).trim() || !wasCut(r) || a.tools?.length) break;
        // Retry only the model call when reasoning consumed the entire allowance.
        // Do not repeat the preceding searches and page reads.
      }
      let text = textOf(r).trim();
      if (text && model.startsWith("google/") && a.grounding) text = (await realUrls(text)).trim();
      if (text) {
        const cut = wasCut(r);
        if (!a.accepts || a.accepts(text, cut)) return { text, model, cut, room: roomFor(a), ...(a.tools?.length ? { blocks: Array.isArray(r?.content) ? r.content : [], searches: costOf(model, r?.usage).searches, usd: costOf(model, r?.usage).usd } : {}) };
        last = new Error(`Incomplete or invalid answer from ${model}`);
        continue;
      }
      last = new Error(wasCut(r) ? `cut off at the length limit (${roomFor(a)} tokens) before any text` : `empty answer from ${model}`);
    } catch (e) {
      last = e;
      console.warn(`model ${model} failed on ${a.what}`, String(e));
    }
  }
  throw new Error(`${a.what}: ${chain[chain.length - 1]} failed (${String(last instanceof Error ? last.message : last).slice(0, 300)})`);
}

/** Pulls the first JSON object out of a model answer, repairing one that was cut off. */
/** Closes whatever is still open (strings, arrays, objects) at the end of `t`. */
function closeOpen(t: string): string {
  const stack: string[] = [];
  let inStr = false, esc = false;
  for (const ch of t) {
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") stack.pop();
  }
  return t + (inStr ? '"' : "") + stack.reverse().join("");
}

export function parseJson<T>(text: string): T | null {
  const a = text.indexOf("{");
  if (a < 0) return null;
  const body = text.slice(a), b = body.lastIndexOf("}");
  for (const t of [b > 0 ? body.slice(0, b + 1) : "", body + '"}', body + '"]}', body + "]}", body + "}"]) {
    if (!t) continue;
    try { return JSON.parse(t) as T; } catch {}
  }
  // Some models (Gemini) leave a comma before a closing bracket: drop those and try again before salvaging.
  if (b > 0) try { return JSON.parse(body.slice(0, b + 1).replace(/,(\s*[}\]])/g, "$1")) as T; } catch {}
  // Cut off at the token limit: keep every item that finished, drop the one that didn't.
  for (let i = body.length - 1, n = 0; i > 0 && n < 400; i--) {
    if (body[i] !== "}" && body[i] !== "]") continue;
    n++;
    try { return JSON.parse(closeOpen(body.slice(0, i + 1).replace(/,\s*$/, ""))) as T; } catch {}
  }
  return null;
}

/** complete() + parseJson(), retried once with a reminder when the JSON doesn't parse. */
export async function askJson<T>(env: Env, a: Ask): Promise<T> {
  const r = await complete(env, a);
  const j = parseJson<T>(r.text);
  // A desk that needs the whole answer (whole: true) never keeps a cut one that was patched up: it retries with more room.
  if (j && !(a.whole && r.cut)) return j;
  // Usually the answer ran out of room: retry with twice the room and shorter lines.
  // OAS has no length limits (founder, 2026-12-21): the retry gets full room and is never told to shorten.
  const oas = /^OAS-/.test(String(a.episode ?? "")), tail = `Return ONLY the JSON object, nothing before or after it.${oas ? "" : " Keep every line short."}`;
  const again = await complete(env, { ...a, maxTokens: oas ? MAX_OUT : Math.min((a.maxTokens ?? 2000) * 2, 12000), user: (Array.isArray(a.user) ? [...(a.user as any[]), { type: "text", text: tail }] : `${a.user}\n\n${tail}`) as any });
  const j2 = parseJson<T>(again.text);
  if (a.whole && again.cut) throw new Error(`${a.what}: the answer was cut off at the length limit (${again.room} tokens), so the complete handoff was not saved`);
  // "cut off at the length limit" is what the tab reads to offer a rerun with more room.
  if (!j2) throw new Error(r.cut || again.cut ? `${a.what}: the answer was cut off at the length limit (${again.room} tokens), so it wasn't valid JSON` : `${a.what}: the answer wasn't valid JSON`);
  return j2;
}
