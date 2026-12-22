// Tab 1, the home tab: one Opus 5.5 senior editor that reasons over the house pack, calls the newsroom's tools
// (library → canon → web via a Haiku reporter → verify → file) and stops at the board for the founder's meeting.
//
// It runs as a Workflow: each model turn is one step, so a long run survives restarts and a retry repeats one turn,
// not the whole run. The conversation lives in R2 (episodes/<key>/tab1/v<n>-state.json); the board in
// episodes/<key>/tab1/v<n>.json. Cost: Opus only reasons over short tool answers (pages are read by Haiku), the
// house pack is cached, and the run stops at TAB1_CAP_USD.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import house from "../../docs/prompts/newsroom-tab1.md";
import example from "../../docs/prompts/newsroom-tab1-example.md";
import { costOf, LENS, PRICES, STANCE, usageOf } from "../ai";
import { Reader } from "../reader";
import { getChannel, getEpisode } from "../store";
import { istDay, RUN_CTX } from "../util";
import { TOOLS, runTool, type ToolCtx } from "./tools";
import { applyFix, impactOf, mergeUpdate, mismatchesOf, targetedOpening, type Impact, type Mismatch } from "./reapply";

type AnyAI = { run: (model: string, input: unknown, opts?: unknown) => Promise<any> };

// Founder, 2026-12-21: Tab 1 runs on Gemini Helium (not Opus), with Google Search grounding next to the newsroom's tools.
export const TAB1_MODEL = "google/gemini-helium";
const isGemini = (m: string) => m.startsWith("google/");
export const TAB1_CAP_USD = 3;
const MAX_TURNS = 40;
const LIMITS = { searches: 24, reads: 18 };

export type Tab1Inputs = { angle?: string; message?: string; cta?: string; pains?: string; data?: string; format?: string; note?: string };
/** `block` set: run that one newsroom block (engine.ts) as a workflow, so it outlives an HTTP request. */
export type Tab1Params = { key: string; version: number; block?: string; note?: string; dossier?: string; dossierModel?: string; probe?: string[]; raw?: { model: string; body: unknown }[]; enrich?: string; trial?: boolean; effort?: "low" | "medium" | "high"; tab?: string; settle?: string; answer?: { id: number; action: string; text?: string }; approve?: string; rerun?: { stage: string; block: string }; start1?: boolean };
type State = { messages: any[]; usd: number; turns: number; counts: { searches: number; reads: number }; pages: Record<string, string>; nudged?: boolean; done?: boolean;
  /** "targeted": a re-apply that may only change `open` (impact analysis + links); "full": a first run. */
  mode: "full" | "targeted"; change?: string; open?: string[]; impact?: Impact };

const stateKey = (key: string, v: number) => `episodes/${key}/tab1/v${v}-state.json`;
export const boardKey = (key: string, v: number) => `episodes/${key}/tab1/v${v}.json`;

const SUBMIT = {
  name: "submit_board",
  description: "Submit the finished Tab 1 board for the founder's meeting. Call once, at the end. Every claim points to filing ids (file them first).",
  input_schema: {
    type: "object",
    properties: {
      lock: { type: "object", properties: {
        north_star: { type: "string" }, episode_type: { type: "string" }, end_customer: { type: "string" }, owner: { type: "string" },
        in_scope: { type: "array", items: { type: "string" } },
        parked: { type: "array", items: { type: "object", properties: { topic: { type: "string" }, why: { type: "string" } } } },
        cta: { type: "string" } } },
      hypothesis: { type: "array", items: { type: "object", properties: {
        id: { type: "string" }, name: { type: "string" }, claim: { type: "string" }, customer_fit: { type: "string" }, owner_fit: { type: "string" },
        status: { type: "string", enum: ["idea", "partial", "confirmed", "broken"] }, reasoning: { type: "string" },
        kpis: { type: "array", items: { type: "string" } }, filings: { type: "array", items: { type: "string" } }, gap: { type: "string" } } } },
      kpis: { type: "array", items: { type: "object", properties: {
        id: { type: "string" }, question: { type: "string" }, answer: { type: "string" }, grade: { type: "string", enum: ["finding", "lead", "gap"] },
        reasoning: { type: "string" }, filings: { type: "array", items: { type: "string" } } } } },
      fomo_chain: { type: "array", items: { type: "string" } },
      before_after: { type: "object", properties: { before: { type: "string" }, after: { type: "string" } } },
      parallels: { type: "array", items: { type: "object", properties: {
        old: { type: "string" }, new: { type: "string" }, job: { type: "string" }, commitment_match: { type: "string" }, trust_shift: { type: "string" },
        use: { type: "boolean" }, why: { type: "string" }, risk: { type: "string" }, filings: { type: "array", items: { type: "string" } } } } },
      objections: { type: "array", items: { type: "object", properties: {
        objection: { type: "string" }, owner_words: { type: "string" }, answer: { type: "string" }, this_episode: { type: "boolean" },
        filings: { type: "array", items: { type: "string" } } } } },
      opportunity_headlines: { type: "array", items: { type: "object", properties: { headline: { type: "string" }, style: { type: "string" }, why: { type: "string" } } } },
      gaps: { type: "array", items: { type: "object", properties: { what: { type: "string" }, how_to_close: { type: "string" }, who: { type: "string" } } } },
      changes: { type: "array", items: { type: "string" } },
      handoff: { type: "object", properties: { research_tab: { type: "string" }, script_tab: { type: "string" } } },
    },
    required: ["lock", "hypothesis", "kpis", "gaps", "handoff"],
  },
};

const SUBMIT_UPDATE = {
  name: "submit_update",
  description: "Targeted re-apply only: submit the items you were told are open, and nothing else (anything else is ignored). Parallels and objections carry their id (P2, O1). Include `changes` (what moved and why) and the full current `gaps`.",
  input_schema: {
    type: "object",
    properties: {
      lock: SUBMIT.input_schema.properties.lock,
      hypothesis: SUBMIT.input_schema.properties.hypothesis,
      kpis: SUBMIT.input_schema.properties.kpis,
      parallels: { type: "array", items: { type: "object", properties: { id: { type: "string" }, ...SUBMIT.input_schema.properties.parallels.items.properties } } },
      objections: { type: "array", items: { type: "object", properties: { id: { type: "string" }, ...SUBMIT.input_schema.properties.objections.items.properties } } },
      fomo_chain: SUBMIT.input_schema.properties.fomo_chain,
      before_after: SUBMIT.input_schema.properties.before_after,
      opportunity_headlines: SUBMIT.input_schema.properties.opportunity_headlines,
      gaps: SUBMIT.input_schema.properties.gaps,
      changes: SUBMIT.input_schema.properties.changes,
      handoff: SUBMIT.input_schema.properties.handoff,
    },
    required: ["changes"],
  },
};

/** The fixed part of every request: tools + house pack + worked example. Byte-identical across turns and episodes, so it is cached. */
function fixed() {
  return {
    tools: [...TOOLS, SUBMIT, SUBMIT_UPDATE],
    system: [
      { type: "text", text: `${STANCE}\n\n${LENS}\n\n${house}` },
      { type: "text", text: example, cache_control: { type: "ephemeral" } },
    ],
  };
}

function usdOf(u: any): number {
  const [pi, po] = PRICES[TAB1_MODEL];
  const plain = Number(u?.input_tokens ?? 0), read = Number(u?.cache_read_input_tokens ?? 0), write = Number(u?.cache_creation_input_tokens ?? 0);
  return ((plain + 0.05 * read + 1.25 * write) * pi + Number(u?.output_tokens ?? 0) * po) / 1e6;
}

/** The first message of a full run: the episode, the channel and the founder's inputs. */
export async function opening(env: Env, key: string, inputs: Tab1Inputs): Promise<string> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`No episode ${key}`);
  const ch = await getChannel(env, e.channel);
  const ins = Object.entries(inputs).filter(([, v]) => String(v ?? "").trim()).map(([k, v]) => `- ${k}: ${String(v).trim().slice(0, 2000)}`);
  return [
    `Episode ${key} (channel ${e.channel}${ch.name ? `, ${ch.name}` : ""}). Today is ${istDay()}.`,
    `Headline / topic: ${e.title}`,
    e.context ? `The founder's context:\n${e.context.slice(0, 4000)}` : "",
    ch.about || ch.icp ? `The channel:\n${String(ch.about ?? "").slice(0, 1500)}\n${String(ch.icp ?? "").slice(0, 1500)}` : "",
    ins.length ? `The founder's inputs:\n${ins.join("\n")}` : "",
    `Do Tab 1: lock the North Star, state H0–H6, answer the KPIs that test them using the data ladder, file the evidence, choose parallels, and submit the board with submit_board. Budget: about $${TAB1_CAP_USD} and ${LIMITS.searches} searches / ${LIMITS.reads} page reads. Recall what you know first, then library and canon; use the web only to update and verify.`,
  ].filter(Boolean).join("\n\n");
}

/** What the founder changed, in words: their new inputs and their notes on items. */
function changeText(inputs: Tab1Inputs, prev: any): string {
  const ins = Object.entries(inputs).filter(([, v]) => String(v ?? "").trim()).map(([k, v]) => `- ${k}: ${String(v).trim().slice(0, 2000)}`);
  const notes = Object.entries<any>(prev?.decisions ?? {}).filter(([, d]) => d?.note).map(([k, d]) => `- note on ${k}: ${d.note}`);
  return [...ins, ...notes].join("\n") || "(no new inputs: re-check the board as it stands)";
}

const lockedOf = (b: any) => Object.entries<any>(b?.decisions ?? {}).filter(([, d]) => d?.locked).map(([k]) => k);

/** One model turn plus the tools it asked for. Returns true when the board is in. */
export async function turn(env: Env, key: string, version: number): Promise<{ done: boolean; usd: number; turns: number }> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`No episode ${key}`);
  const st = await env.FILES.get(stateKey(key, version)).then((o) => o!.json<State>());
  if (st.done) return { done: true, usd: st.usd, turns: st.turns };

  const run = await env.DB.prepare("SELECT status FROM tab1_runs WHERE episode = ? AND version = ?").bind(key, version).first<{ status: string }>();
  if (run?.status === "stopped") return { done: true, usd: st.usd, turns: st.turns };

  await note(env, key, version, `Turn ${st.turns + 1}: the editor is thinking`);
  const body = {
    max_tokens: 32000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high" },
    cache_control: { type: "ephemeral" },        // caches the conversation so far, so each turn pays only for what's new
    ...fixed(),
    messages: st.messages,
  };
  const g = isGemini(TAB1_MODEL) ? await geminiTurn(env, st) : null;
  const r = g ? g.raw : await (env.AI as unknown as AnyAI).run(TAB1_MODEL, body, { gateway: { id: env.AI_GATEWAY_ID } });
  const usd = g ? g.usd : usdOf(r?.usage);
  await env.DB.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(istDay(), key, TAB1_MODEL, `Tab 1 editor v${version}`, Number(r?.usage?.input_tokens ?? 0) + Number(r?.usage?.cache_read_input_tokens ?? 0) + Number(r?.usage?.cache_creation_input_tokens ?? 0), Number(r?.usage?.output_tokens ?? 0), usd).run().catch(() => {});
  st.usd += usd; st.turns++;
  if (g ? g.refused : r?.stop_reason === "refusal") throw new Error("The model declined this request [no retry]");
  const content: any[] = g ? [] : Array.isArray(r?.content) ? r.content : [];
  if (g) st.messages.push(g.content);                         // Gemini's turn, unchanged (thought signatures included)
  else st.messages.push({ role: "assistant", content });     // unchanged, thinking blocks included

  const uses: any[] = g ? g.uses : content.filter((b) => b?.type === "tool_use");
  const results: any[] = [];
  let board: any = null;
  const ctx: ToolCtx = { env, channel: e.channel, episode: key, version, reader: new Reader(env, key), pages: new Map(Object.entries(st.pages)), counts: st.counts, limits: LIMITS };
  for (const u of uses) {
    if (u.name === "submit_board" || u.name === "submit_update") {
      if ((u.name === "submit_update") !== (st.mode === "targeted")) { results.push({ type: "tool_result", tool_use_id: u.id, content: `Use ${st.mode === "targeted" ? "submit_update" : "submit_board"} for this run.`, is_error: true }); continue; }
      board = u.input; results.push({ type: "tool_result", tool_use_id: u.id, content: "Received." }); continue;
    }
    await note(env, key, version, `${u.name}: ${String(u.input?.query ?? u.input?.url ?? u.input?.id ?? "").slice(0, 90)}`);
    const out = await RUN_CTX.run({ episode: key, desk: "tab1" }, () => runTool(ctx, u.name, u.input));
    results.push({ type: "tool_result", tool_use_id: u.id, content: typeof out === "string" ? out.slice(0, 20000) : out });
  }
  // Page texts are kept for verify_quote, capped so the state stays small.
  st.pages = Object.fromEntries([...ctx.pages].slice(-24).map(([u, t]) => [u, t.slice(0, 80000)]));

  if (board) {
    if (st.mode === "targeted") await saveTargeted(env, key, version, board, st); else await saveBoard(env, key, version, board, st);
    st.done = true;
  } else if (!uses.length) {
    // Ended without the board: ask once, then give up.
    if (st.nudged) throw new Error("The editor stopped without submitting a board [no retry]");
    st.nudged = true;
    const nudge = `Please submit now with ${st.mode === "targeted" ? "submit_update (only the open items)" : "submit_board"} (put anything unfinished in gaps).`;
    if (g) { st.messages.push({ role: "user", parts: [{ text: nudge }] }); } else
    st.messages.push({ role: "user", content: `Please submit now with ${st.mode === "targeted" ? "submit_update (only the open items)" : "submit_board"} (put anything unfinished in gaps).` });
  } else {
    const nearCap = st.usd >= TAB1_CAP_USD * 0.8 || st.turns >= MAX_TURNS - 2;
    if (nearCap) results.push({ type: "text", text: `Budget note: $${st.usd.toFixed(2)} of $${TAB1_CAP_USD} used, turn ${st.turns} of ${MAX_TURNS}. File what you have and submit the board now; put the rest in gaps.` });
    st.messages.push(g ? { role: "user", parts: results.map((x) => x.type === "text" ? { text: x.text }
      : { functionResponse: { name: uses.find((u) => u.id === x.tool_use_id)?.name ?? "tool", ...(String(x.tool_use_id).startsWith("fc:") ? {} : { id: x.tool_use_id }), response: { result: x.content } } }) } : { role: "user", content: results });
  }
  await env.FILES.put(stateKey(key, version), JSON.stringify(st));
  await env.DB.prepare("UPDATE tab1_runs SET turns = ?, usd = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(st.turns, st.usd, key, version).run();
  if (!st.done && (st.usd >= TAB1_CAP_USD * 1.15 || st.turns >= MAX_TURNS)) throw new Error(`Stopped at the cap ($${st.usd.toFixed(2)}, ${st.turns} turns) without a board [no retry]`);
  return { done: !!st.done, usd: st.usd, turns: st.turns };
}

/** Google grounding cites vertexaisearch redirect links: swap each for the page it points to, so filings carry real sources. */
async function realLinks(x: any): Promise<any> {
  if (typeof x === "string") {
    if (!/^https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\//.test(x)) return x;
    try { const r = await fetch(x, { redirect: "manual" }); return r.headers.get("location") || x; } catch { return x; }
  }
  if (Array.isArray(x)) return Promise.all(x.map(realLinks));
  if (x && typeof x === "object") return Object.fromEntries(await Promise.all(Object.entries(x).map(async ([k, v]) => [k, await realLinks(v)])));
  return x;
}

/** One Helium turn in Gemini's own shape: the newsroom's tools as function declarations, plus Google Search grounding. */
async function geminiTurn(env: Env, st: State) {
  const f = fixed();
  const decls = f.tools.map((t: any) => ({ name: t.name, description: t.description, parametersJsonSchema: t.input_schema }));
  const contents = st.messages.map((m: any) => m.parts ? m : { role: m.role === "assistant" ? "model" : "user", parts: [{ text: typeof m.content === "string" ? m.content : JSON.stringify(m.content) }] });
  st.messages = contents;
  const body = (grounded: boolean) => ({
    systemInstruction: { parts: [{ text: f.system.map((x: any) => x.text).join("\n\n") }] },
    contents,
    tools: [{ functionDeclarations: decls }, ...(grounded ? [{ google_search: {} }] : [])],
    generationConfig: { maxOutputTokens: 32000, thinkingConfig: { thinkingLevel: "high" } },
  });
  const ai = env.AI as unknown as AnyAI, opts = { gateway: { id: env.AI_GATEWAY_ID } };
  let raw: any;
  try { raw = await ai.run(TAB1_MODEL, body(true), opts); }
  catch (x) { console.warn("tab1 helium: grounding with tools refused, retrying without", String(x).slice(0, 200)); raw = await ai.run(TAB1_MODEL, body(false), opts); }
  const cand = raw?.candidates?.[0], parts: any[] = cand?.content?.parts ?? [];
  const uses = await Promise.all(parts.filter((p) => p?.functionCall).map(async (p, i) => ({ id: p.functionCall.id ?? `fc:${i}`, name: p.functionCall.name, input: await realLinks(p.functionCall.args ?? {}) })));
  const u = usageOf(raw);
  return { raw: { usage: u }, usd: costOf(TAB1_MODEL, u).usd, refused: ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST"].includes(cand?.finishReason),
    content: { role: "model", parts: parts.length ? parts : [{ text: "" }] }, uses };
}

async function saveBoard(env: Env, key: string, version: number, board: any, st: State) {
  const prev = version > 1 ? await env.FILES.get(boardKey(key, version - 1)).then((o) => o?.json<any>()).catch(() => null) : null;
  // Locked items come back exactly as the founder locked them, whatever the model wrote.
  const decisions = prev?.decisions ?? {};
  for (const [id, d] of Object.entries<any>(decisions)) {
    if (!d?.locked || !prev) continue;
    for (const list of ["hypothesis", "kpis"]) {
      const was = (prev[list] ?? []).find((x: any) => x.id === id);
      if (!was) continue;
      board[list] = [...(board[list] ?? []).filter((x: any) => x.id !== id), was];
    }
    const m = /^([PO])(\d+)$/.exec(id);
    if (m) { const list = m[1] === "P" ? "parallels" : "objections", i = Number(m[2]) - 1; if (prev[list]?.[i]) { board[list] = board[list] ?? []; board[list][i] = prev[list][i]; } }
  }
  if (Array.isArray(board.hypothesis)) board.hypothesis.sort((a: any, b: any) => String(a.id).localeCompare(String(b.id), "en", { numeric: true }));
  // What moved since the last version, worked out here (not trusted to the model).
  const diff: any[] = [];
  if (prev) for (const list of ["hypothesis", "kpis"]) for (const x of board[list] ?? []) {
    const was = (prev[list] ?? []).find((y: any) => y.id === x.id);
    if (!was) diff.push({ item: x.id, was: "(new)", now: x.status ?? x.grade ?? "" });
    else if ((was.status ?? was.grade) !== (x.status ?? x.grade) || was.claim !== x.claim || was.answer !== x.answer) diff.push({ item: x.id, was: `${was.status ?? was.grade}: ${String(was.claim ?? was.answer ?? "").slice(0, 160)}`, now: `${x.status ?? x.grade}: ${String(x.claim ?? x.answer ?? "").slice(0, 160)}` });
  }
  const full = { ...board, decisions, diff, meta: { version, usd: +st.usd.toFixed(3), turns: st.turns, searches: st.counts.searches, reads: st.counts.reads, at: new Date().toISOString() } };
  await env.FILES.put(boardKey(key, version), JSON.stringify(full), { httpMetadata: { contentType: "application/json" } });
  await env.DB.prepare("UPDATE tab1_runs SET status = 'ready', note = 'Board ready for the meeting', updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(key, version).run();
}

/** A targeted update: merge only the open items into the earlier board; locks come back as they were. Status "checking" until the mismatch step. */
async function saveTargeted(env: Env, key: string, version: number, upd: any, st: State) {
  const prev = await env.FILES.get(boardKey(key, version - 1)).then((o) => o!.json<any>());
  const locked = new Set(lockedOf(prev));
  const { board, ignored } = mergeUpdate(prev, upd, (st.open ?? []).filter((id) => !locked.has(id)));
  const changed = (st.open ?? []).filter((id) => !locked.has(id));
  const diff: any[] = [];
  for (const list of ["hypothesis", "kpis"]) for (const x of board[list] ?? []) {
    const was = (prev[list] ?? []).find((y: any) => y.id === x.id);
    if (!was) diff.push({ item: x.id, was: "(new)", now: x.status ?? x.grade ?? "" });
    else if ((was.status ?? was.grade) !== (x.status ?? x.grade) || was.claim !== x.claim || was.answer !== x.answer) diff.push({ item: x.id, was: `${was.status ?? was.grade}: ${String(was.claim ?? was.answer ?? "").slice(0, 160)}`, now: `${x.status ?? x.grade}: ${String(x.claim ?? x.answer ?? "").slice(0, 160)}` });
  }
  const full = { ...board, diff, reapply: { change: st.change, impact: st.impact?.touched ?? [], open: changed, untouched_kept: true, ignored, note: st.impact?.note ?? "" }, mismatches: [],
    meta: { version, usd: +st.usd.toFixed(3), turns: st.turns, searches: st.counts.searches, reads: st.counts.reads, at: new Date().toISOString(), mode: "targeted" } };
  await env.FILES.put(boardKey(key, version), JSON.stringify(full), { httpMetadata: { contentType: "application/json" } });
  await env.DB.prepare("UPDATE tab1_runs SET status = 'checking', note = 'Checking the update against the rest of the board', updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(key, version).run();
}

/** Step 3 of a targeted re-apply: list the clashes; the board waits in "review" until the founder resolves them. */
async function checkMismatches(env: Env, key: string, version: number): Promise<number> {
  const o = await env.FILES.get(boardKey(key, version));
  const board = await o!.json<any>();
  const locked = new Set(lockedOf(board));
  const found = await mismatchesOf(env, key, board, board.reapply?.open ?? [], TAB1_MODEL);
  // A fix to a locked item is never applied: it is shown as kept, with the problem, so the founder sees it.
  const mm: Mismatch[] = found.map((m) => locked.has(m.item) ? { ...m, status: "kept", final: "(locked)" } : m);
  board.mismatches = mm;
  await env.FILES.put(boardKey(key, version), JSON.stringify(board), { httpMetadata: { contentType: "application/json" } });
  const open = mm.filter((m) => m.status === "open").length;
  await env.DB.prepare("UPDATE tab1_runs SET status = ?, note = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?")
    .bind(open ? "review" : "ready", open ? `${open} mismatch${open > 1 ? "es" : ""} to resolve before the brief` : "Update checked: no mismatches", key, version).run();
  return open;
}

/** The founder resolves one mismatch: accept the proposed fix, keep the board as it is, or write their own value. */
export async function resolveMismatch(env: Env, key: string, version: number, n: number, action: string, text = ""): Promise<{ open: number }> {
  const o = await env.FILES.get(boardKey(key, version));
  if (!o) throw new Error("No board for that version.");
  const board = await o.json<any>(), m: Mismatch | undefined = board.mismatches?.[n];
  if (!m) throw new Error("No such mismatch.");
  if (m.status !== "open") throw new Error("Already resolved.");
  if (action === "accept" || action === "edit") {
    const value = action === "accept" ? m.fix : text.trim();
    if (!value) throw new Error("Write the new text first.");
    if (!applyFix(board, m.item, m.field, value)) throw new Error(`Can't change ${m.item}.${m.field} here; edit it with a note and re-apply.`);
    m.status = action === "accept" ? "accepted" : "edited"; m.final = value;
  } else if (action === "keep") { m.status = "kept"; m.final = "(kept as it is)"; }
  else throw new Error("action is accept, edit or keep");
  const saved = await env.FILES.put(boardKey(key, version), JSON.stringify(board), { onlyIf: { etagMatches: o.etag }, httpMetadata: { contentType: "application/json" } });
  if (!saved) throw new Error("The board changed meanwhile. Reload.");
  const open = board.mismatches.filter((x: Mismatch) => x.status === "open").length;
  await env.DB.prepare("UPDATE tab1_runs SET status = ?, note = ?, updated_at = datetime('now') WHERE episode = ? AND version = ? AND status = 'review'")
    .bind(open ? "review" : "ready", open ? `${open} mismatch${open > 1 ? "es" : ""} to resolve before the brief` : "All mismatches resolved: ready for the brief", key, version).run();
  return { open };
}

async function note(env: Env, key: string, version: number, text: string) {
  await env.DB.prepare("UPDATE tab1_runs SET note = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(text.slice(0, 200), key, version).run().catch(() => {});
}

export class Tab1Workflow extends WorkflowEntrypoint<Env, Tab1Params> {
  async run(ev: WorkflowEvent<Tab1Params>, step: WorkflowStep) {
    const { key, version } = ev.payload, env = this.env;
    const STEP = { retries: { limit: 2, delay: "15 seconds", backoff: "exponential" }, timeout: "8 minutes" } as const;
    // Model probe: which model ids the AI binding accepts, with their token use (no prices: those come from the catalog).
    if (ev.payload.probe?.length) {
      return step.do("probe models", { retries: { limit: 0, delay: "1 second" }, timeout: "5 minutes" }, async () => {
        const out: Record<string, string> = {};
        for (const model of ev.payload.probe!.slice(0, 20)) {
          const t = Date.now();
          try {
            const body = model.startsWith("anthropic/") ? { max_tokens: 60, messages: [{ role: "user", content: "Reply with the single word OK." }] }
              : { max_completion_tokens: 400, messages: [{ role: "user", content: "Reply with the single word OK." }] };
            const r: any = await (env.AI as any).run(model, body, model.startsWith("@cf/") ? undefined : { gateway: { id: env.AI_GATEWAY_ID } });
            out[model] = JSON.stringify({ ok: true, ms: Date.now() - t, usage: r?.usage ?? null, text: String(r?.choices?.[0]?.message?.content ?? r?.response ?? JSON.stringify(r?.content ?? "")).slice(0, 40) });
          } catch (e) { out[model] = JSON.stringify({ ok: false, error: String((e as Error)?.message ?? e).slice(0, 300) }); }
        }
        return out;
      });
    }
    // Raw probe: send a hand-written request body to a model (tests provider features such as video input or search tools).
    if (ev.payload.raw?.length) {
      return step.do("raw probe", { retries: { limit: 0, delay: "1 second" }, timeout: "10 minutes" }, async () => {
        const out: Record<string, string> = {};
        for (const [i, { model, body }] of ev.payload.raw!.slice(0, 8).entries()) {
          const t = Date.now();
          try {
            const r: any = await (env.AI as any).run(model, body, { gateway: { id: env.AI_GATEWAY_ID } });
            out[`${i}:${model}`] = JSON.stringify({ ok: true, ms: Date.now() - t, r }).slice(0, 6000);
          } catch (e) { out[`${i}:${model}`] = JSON.stringify({ ok: false, ms: Date.now() - t, error: String((e as Error)?.message ?? e).slice(0, 600) }); }
        }
        return JSON.stringify(out);
      });
    }
    if (ev.payload.enrich) {
      const stage = ev.payload.enrich;
      return step.do(`enrich ${stage}`, { retries: { limit: 0, delay: "1 second" }, timeout: "15 minutes" }, async () => {
        const { enrichDossier } = await import("./enrich");
        return enrichDossier(env, key, stage, version);
      });
    }
    if (ev.payload.dossier) {
      const stage = ev.payload.dossier;
      const made = await step.do(`dossier ${stage}`, { retries: { limit: 0, delay: "1 second" }, timeout: "30 minutes" }, async () => {
        const { runDossier } = await import("./dossier");
        return runDossier(env, key, stage, version, ev.payload.note, ev.payload.dossierModel, !!ev.payload.trial, ev.payload.effort);
      });
      // The parent dossier is enriched straight away: Terra finds the links, Gemini watches the top videos.
      if (stage !== "parent" || ev.payload.trial) return made;
      const more = await step.do("enrich parent", { retries: { limit: 0, delay: "1 second" }, timeout: "15 minutes" }, async () => {
        const { enrichDossier } = await import("./enrich");
        return enrichDossier(env, key, stage, version);
      });
      // Locked workflow (founder, 2026-12-21): the Dossier is its own tab. It stops here; approving it starts Research 1.
      return { ...made, enrich: more };
    }
    let settleStage = ev.payload.settle;
    // Start a Tab 1 run (the same as Run on the page), for an episode started outside the page.
    if (ev.payload.start1) return step.do("start tab 1", async () => ({ version: await startTab1(env, key, {}) }));
    // Re-run one block of a tab's latest version (e.g. after its card changed), then move the tab on if it can.
    if (ev.payload.rerun) {
      const { stage, block } = ev.payload.rerun;
      const r = await step.do(`rerun ${block}`, { retries: { limit: 0, delay: "1 second" }, timeout: "15 minutes" }, async () => {
        const { runTabBlock } = await import("./tabs");
        const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(key, `${stage}:head`).first<{ v: number | null }>();
        return runTabBlock(env, key, stage, v?.v ?? 0, block).catch((err) => ({ block, status: "failed", error: String(err).slice(0, 300) }));
      });
      const next = await step.do(`after ${stage}`, async () => { const { nextTab } = await import("./tabs"); return nextTab(env, key, stage).catch((err) => `not started: ${String(err).slice(0, 200)}`); });
      return JSON.parse(JSON.stringify({ rerun: r, next }));
    }
    // A test run (no page): approve a tab, or answer an Ask Anjay card as "claude-test" and settle its tab.
    if (ev.payload.approve) {
      const stage = ev.payload.approve;
      return step.do(`approve ${stage}`, async () => { const { approveTab } = await import("./tabs"); return approveTab(env, key, stage).catch((err) => ({ error: String(err).slice(0, 300) })); });
    }
    if (ev.payload.answer) {
      const a = ev.payload.answer;
      const r = await step.do(`answer ask ${a.id}`, async () => {
        const { answerAsk } = await import("./engine");
        const res = await answerAsk(env, a.id, { action: a.action, text: a.text ?? "", by: "claude-test" });
        const row = await env.DB.prepare("SELECT stage FROM asks WHERE id = ?").bind(a.id).first<{ stage: string }>();
        return { ...res, stage: row?.stage ?? "" };
      });
      if (!["passed", "skipped"].includes(r.status)) return r;
      settleStage = r.stage;
    }
    // After an Ask Anjay answer: run the blocks that were waiting, then move the tab on if nothing is left open.
    if (settleStage) {
      const stage = settleStage;
      const { waitingBlocks } = await import("./tabs");
      const w = await step.do(`waiting in ${stage}`, async () => waitingBlocks(env, key, stage));
      const blocks: unknown[] = [];
      for (const id of w.blocks) blocks.push(await step.do(`block ${id}`, { retries: { limit: 0, delay: "1 second" }, timeout: "10 minutes" }, async () => {
        const { runTabBlock } = await import("./tabs");
        return runTabBlock(env, key, stage, w.version, id).catch((err) => ({ block: id, status: "failed", error: String(err).slice(0, 300) }));
      }));
      const next = await step.do(`after ${stage}`, async () => {
        const { nextTab } = await import("./tabs");
        return nextTab(env, key, stage).catch((err) => `not started: ${String(err).slice(0, 200)}`);
      });
      return JSON.parse(JSON.stringify({ blocks, next }));
    }
    // A tab: its head writes the dossier, then each block reorganises its slice on Haiku, in order.
    if (ev.payload.tab) {
      const stage = ev.payload.tab;
      // A tab run always takes the next version, so later steps (settle, approve) find it as the latest.
      const version = await step.do(`version ${stage}`, async () => {
        const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(key, `${stage}:head`).first<{ v: number | null }>();
        return Math.max(ev.payload.version || 0, (v?.v ?? 0) + (ev.payload.version ? 0 : 1));
      });
      const head = await step.do(`head ${stage}`, { retries: { limit: 0, delay: "1 second" }, timeout: "30 minutes" }, async () => {
        const { runDossier } = await import("./dossier");
        return runDossier(env, key, stage, version, ev.payload.note);
      });
      // Assets: Gemini watches the parent's reference videos not yet watched, so AS.2 has real takeaways to give.
      if (stage === "assets") await step.do("watch reference videos", { retries: { limit: 0, delay: "1 second" }, timeout: "20 minutes" }, async () => {
        const p = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = 'parent:head' AND status = 'passed'").bind(key).first<{ v: number | null }>();
        if (!p?.v) return { skipped: "no parent dossier" };
        const { enrichDossier } = await import("./enrich");
        return enrichDossier(env, key, "parent", p.v, { videosOnly: true }).catch((err) => ({ error: String(err).slice(0, 300) }));
      });
      const { cardsFor } = await import("./cards");
      const blocks: unknown[] = [];
      for (const c of cardsFor(stage)) {
        blocks.push(await step.do(`block ${c.id}`, { retries: { limit: 0, delay: "1 second" }, timeout: "10 minutes" }, async () => {
          const { runTabBlock } = await import("./tabs");
          return runTabBlock(env, key, stage, version, c.id).catch((err) => ({ block: c.id, status: "failed", error: String(err).slice(0, 300) }));
        }));
      }
      const next = await step.do(`after ${stage}`, async () => {
        const { nextTab } = await import("./tabs");
        return nextTab(env, key, stage).catch((err) => `not started: ${String(err).slice(0, 200)}`);
      });
      return JSON.parse(JSON.stringify({ head, blocks, next }));
    }
    if (ev.payload.block) {
      const id = ev.payload.block;
      return step.do(`block ${id}`, { retries: { limit: 0, delay: "1 second" }, timeout: "15 minutes" }, async () => {
        const { CARDS } = await import("./cards");
        const { assemblePacket, runBlock } = await import("./engine");
        const card = CARDS[id]; const e = await getEpisode(env, key);
        if (!card || !e) throw new Error(`No card ${id} or episode ${key}`);
        const packet = await assemblePacket(env, key, card.stage, version);
        const r = await runBlock(env, { episode: key, channel: e.channel, version, card, packet, note: ev.payload.note });
        return JSON.parse(JSON.stringify({ status: (r as any).status, usd: (r as any).usd }));
      });
    }
    try {
      // Targeted re-apply, step 1: what does the change touch? Builds the opening message from that.
      const impact = await step.do("impact", STEP, async () => {
        const st = await env.FILES.get(stateKey(key, version)).then((o) => o!.json<State>());
        if (st.mode !== "targeted" || st.messages.length) return { mode: st.mode, open: st.open ?? [] };
        await note(env, key, version, "Impact: which items does your change touch?");
        const prev = await env.FILES.get(boardKey(key, version - 1)).then((o) => o!.json<any>());
        const imp = await impactOf(env, key, prev, st.change ?? "", TAB1_MODEL);
        const locked = new Set(lockedOf(prev));
        imp.expanded = imp.expanded.filter((id) => !locked.has(id));
        const e = await getEpisode(env, key);
        const { results: filings } = await env.DB.prepare("SELECT fid, kind, claim, excerpt, url, grade FROM kb_filings WHERE channel = ? AND episode = ?").bind(e!.channel, key).all<any>();
        st.impact = imp; st.open = imp.expanded;
        if (!imp.expanded.length) { st.done = true; await env.FILES.put(stateKey(key, version), JSON.stringify(st)); return { mode: st.mode, open: [] }; }
        st.messages = [{ role: "user", content: targetedOpening(prev, st.change ?? "", imp, filings, Object.keys(st.pages)) }];
        await env.FILES.put(stateKey(key, version), JSON.stringify(st));
        await note(env, key, version, `Impact: updating ${imp.expanded.join(", ")}; the rest stays as it is`);
        return { mode: st.mode, open: imp.expanded };
      });
      if (impact.mode === "targeted" && !impact.open.length) {
        await step.do("nothing to change", async () => {
          const prev = await env.FILES.get(boardKey(key, version - 1)).then((o) => o!.json<any>());
          await env.FILES.put(boardKey(key, version), JSON.stringify({ ...prev, changes: ["The change doesn't touch any item on the board; nothing was re-done."], diff: [], mismatches: [], reapply: { open: [], impact: [] }, meta: { ...prev.meta, version, usd: 0, turns: 0, mode: "targeted" } }));
          await env.DB.prepare("UPDATE tab1_runs SET status = 'ready', note = 'Your change touches no item; board unchanged' WHERE episode = ? AND version = ?").bind(key, version).run();
        });
        return { done: true };
      }
      for (let i = 0; i < MAX_TURNS; i++) {
        const r = await step.do(`turn ${i + 1}`, STEP, async () => {
          try { return await turn(env, key, version); }
          catch (e) { if (/\[no retry\]/.test(String(e))) return { done: true, usd: 0, turns: 0, failed: String((e as Error).message ?? e).slice(0, 200) }; throw e; }
        });
        if ((r as any).failed) { await fail(env, key, version, (r as any).failed); return { failed: true }; }
        if (r.done) {
          if (impact.mode === "targeted") await step.do("mismatch check", STEP, async () => {
            const run = await env.DB.prepare("SELECT status FROM tab1_runs WHERE episode = ? AND version = ?").bind(key, version).first<{ status: string }>();
            if (run?.status === "checking") await checkMismatches(env, key, version);
          });
          return { done: true };
        }
      }
      await fail(env, key, version, "Turn limit reached without a board");
    } catch (e) {
      await fail(env, key, version, String((e as Error)?.message ?? e).slice(0, 200));
    }
    return { failed: true };
  }
}

async function fail(env: Env, key: string, version: number, why: string) {
  await env.DB.prepare("UPDATE tab1_runs SET status = CASE WHEN status = 'stopped' THEN status ELSE 'failed' END, note = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(why, key, version).run().catch(() => {});
}

/** Starts a new version: writes the opening message, then the workflow takes over. */
export async function startTab1(env: Env, key: string, inputs: Tab1Inputs): Promise<number> {
  const last = await env.DB.prepare("SELECT MAX(version) AS v FROM tab1_runs WHERE episode = ?").bind(key).first<{ v: number | null }>();
  const busy = await env.DB.prepare("SELECT version FROM tab1_runs WHERE episode = ? AND status = 'running'").bind(key).first();
  if (busy) throw new Error("Tab 1 is already running for this episode. Stop it first.");
  const version = (last?.v ?? 0) + 1;
  // The latest board to build on: the newest version that has one (a failed or stopped run has none).
  let prevV = 0, prev: any = null;
  for (let v = version - 1; v >= 1 && !prev; v--) { prev = await env.FILES.get(boardKey(key, v)).then((o) => o?.json<any>()).catch(() => null); if (prev) prevV = v; }
  if (prev && (prev.mismatches ?? []).some((m: any) => m.status === "open")) throw new Error(`Version ${prevV} still has mismatches to resolve. Resolve them first.`);
  if (prev && prevV !== version - 1) await env.FILES.put(boardKey(key, version - 1), JSON.stringify(prev));   // so "previous" is always version - 1
  const prevState = prev ? await env.FILES.get(stateKey(key, prevV)).then((o) => o?.json<State>()).catch(() => null) : null;
  const st: State = prev
    ? { mode: "targeted", change: changeText(inputs, prev), messages: [], usd: 0, turns: 0, counts: { searches: 0, reads: 0 }, pages: prevState?.pages ?? {} }
    : { mode: "full", messages: [{ role: "user", content: await opening(env, key, inputs) }], usd: 0, turns: 0, counts: { searches: 0, reads: 0 }, pages: {} };
  await env.FILES.put(stateKey(key, version), JSON.stringify(st));
  await env.DB.prepare("INSERT INTO tab1_runs (episode, version, status, note, inputs) VALUES (?, ?, 'running', 'Starting', ?)").bind(key, version, JSON.stringify(inputs)).run();
  await env.TAB1.create({ id: `${key}-tab1-v${version}-${Date.now()}`, params: { key, version } });
  return version;
}

/** Founder approves a board: its filings become the channel's library, embedded for later episodes. */
export async function approveTab1(env: Env, key: string, version: number): Promise<number> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`No episode ${key}`);
  const board = await env.FILES.get(boardKey(key, version)).then((o) => o?.json<any>());
  if (!board) throw new Error("No board for that version.");
  const run = await env.DB.prepare("SELECT status FROM tab1_runs WHERE episode = ? AND version = ?").bind(key, version).first<{ status: string }>();
  if (run?.status !== "ready" && run?.status !== "approved") throw new Error(run?.status === "review" ? "Resolve the mismatches first: the brief only starts from a board that holds together." : `This version is ${run?.status ?? "missing"}, not ready.`);
  // Only filings the board actually points to are approved; the rest stay pending (never reused).
  const used = new Set<string>();
  for (const list of ["hypothesis", "kpis", "parallels", "objections"]) for (const x of board[list] ?? []) for (const f of x.filings ?? []) used.add(String(f));
  const { results } = await env.DB.prepare("SELECT id, fid, kind, claim, excerpt, category FROM kb_filings WHERE channel = ? AND episode = ? AND status != 'removed'").bind(e.channel, key).all<any>();
  const pick = results.filter((r) => used.has(r.fid));
  for (let i = 0; i < pick.length; i += 20) {
    const chunk = pick.slice(i, i + 20);
    const emb: any = await env.AI.run("@cf/baai/bge-base-en-v1.5" as any, { text: chunk.map((r) => `${r.kind}: ${r.claim} ${r.excerpt}`.slice(0, 2000)) } as any);
    const vectors = chunk.map((r, j) => ({ id: `kb:${e.channel}:${key}:${r.fid}`, values: emb.data[j], namespace: e.channel, metadata: { channel: e.channel, episode: key, kind: r.kind, category: r.category } }));
    await env.REFS.upsert(vectors);
    for (const r of chunk) await env.DB.prepare("UPDATE kb_filings SET status = 'approved', vector_id = ?, updated_at = datetime('now') WHERE id = ?").bind(`kb:${e.channel}:${key}:${r.fid}`, r.id).run();
  }
  await env.DB.prepare("UPDATE tab1_runs SET status = 'approved', updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(key, version).run();
  // Approving Tab 1 starts the parent dossier: Gemini Helium does the whole script's homework once; every later tab head only updates it.
  const pv = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = 'parent:head'").bind(key).first<{ v: number | null }>();
  await env.TAB1.create({ params: { key, version: (pv?.v ?? 0) + 1, dossier: "parent" } }).catch(() => null);
  return pick.length;
}
