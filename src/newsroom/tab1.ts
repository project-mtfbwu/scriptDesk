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
import { PRICES, STANCE } from "../ai";
import { Reader } from "../reader";
import { getChannel, getEpisode } from "../store";
import { istDay, RUN_CTX } from "../util";
import { TOOLS, runTool, type ToolCtx } from "./tools";

type AnyAI = { run: (model: string, input: unknown, opts?: unknown) => Promise<any> };

export const TAB1_MODEL = "anthropic/claude-opus-5.5";
export const TAB1_CAP_USD = 3;
const MAX_TURNS = 40;
const LIMITS = { searches: 24, reads: 18 };

export type Tab1Inputs = { angle?: string; message?: string; cta?: string; pains?: string; data?: string; format?: string; note?: string };
export type Tab1Params = { key: string; version: number };
type State = { messages: any[]; usd: number; turns: number; counts: { searches: number; reads: number }; pages: Record<string, string>; nudged?: boolean; done?: boolean };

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

/** The fixed part of every request: tools + house pack + worked example. Byte-identical across turns and episodes, so it is cached. */
function fixed() {
  return {
    tools: [...TOOLS, SUBMIT],
    system: [
      { type: "text", text: `${STANCE}\n\n${house}` },
      { type: "text", text: example, cache_control: { type: "ephemeral" } },
    ],
  };
}

function usdOf(u: any): number {
  const [pi, po] = PRICES[TAB1_MODEL];
  const plain = Number(u?.input_tokens ?? 0), read = Number(u?.cache_read_input_tokens ?? 0), write = Number(u?.cache_creation_input_tokens ?? 0);
  return ((plain + 0.05 * read + 1.25 * write) * pi + Number(u?.output_tokens ?? 0) * po) / 1e6;
}

/** The first message: the episode, the channel, the founder's inputs, and (on re-apply) the earlier board with its locks. */
export async function opening(env: Env, key: string, version: number, inputs: Tab1Inputs): Promise<string> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`No episode ${key}`);
  const ch = await getChannel(env, e.channel);
  const prev = version > 1 ? await env.FILES.get(boardKey(key, version - 1)).then((o) => o?.json<any>()).catch(() => null) : null;
  const locked = prev ? Object.entries(prev.decisions ?? {}).filter(([, d]: any) => d?.locked).map(([k]) => k) : [];
  const notes = prev ? Object.entries(prev.decisions ?? {}).filter(([, d]: any) => d?.note).map(([k, d]: any) => `${k}: ${d.note}`) : [];
  const ins = Object.entries(inputs).filter(([, v]) => String(v ?? "").trim()).map(([k, v]) => `- ${k}: ${String(v).trim().slice(0, 2000)}`);
  const parts = [
    `Episode ${key} (channel ${e.channel}${ch.name ? `, ${ch.name}` : ""}). Today is ${istDay()}.`,
    `Headline / topic: ${e.title}`,
    e.context ? `The founder's context:\n${e.context.slice(0, 4000)}` : "",
    ch.about || ch.icp ? `The channel:\n${String(ch.about ?? "").slice(0, 1500)}\n${String(ch.icp ?? "").slice(0, 1500)}` : "",
    ins.length ? `The founder's inputs for this version:\n${ins.join("\n")}` : "",
    prev ? `This is a re-apply (version ${version}). The earlier board is below. Keep these items exactly as they are (locked): ${locked.join(", ") || "none"}.` +
      (notes.length ? `\nThe founder's notes on items:\n${notes.join("\n")}` : "") +
      `\nRe-think only what the change touches, reuse the earlier filings (their ids stay valid), and list what moved in \`changes\`.\n<earlier_board>\n${JSON.stringify({ ...prev, filings: undefined, decisions: undefined }).slice(0, 30000)}\n</earlier_board>` : "",
    `Do Tab 1: lock the North Star, state H0–H6, answer the KPIs that test them using the data ladder, file the evidence, choose parallels, and submit the board. Budget: about $${TAB1_CAP_USD} and ${LIMITS.searches} searches / ${LIMITS.reads} page reads. Library and canon first.`,
  ];
  return parts.filter(Boolean).join("\n\n");
}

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
  const r = await (env.AI as unknown as AnyAI).run(TAB1_MODEL, body, { gateway: { id: env.AI_GATEWAY_ID } });
  const usd = usdOf(r?.usage);
  await env.DB.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(istDay(), key, TAB1_MODEL, `Tab 1 editor v${version}`, Number(r?.usage?.input_tokens ?? 0) + Number(r?.usage?.cache_read_input_tokens ?? 0) + Number(r?.usage?.cache_creation_input_tokens ?? 0), Number(r?.usage?.output_tokens ?? 0), usd).run().catch(() => {});
  st.usd += usd; st.turns++;
  if (r?.stop_reason === "refusal") throw new Error("The model declined this request [no retry]");
  const content: any[] = Array.isArray(r?.content) ? r.content : [];
  st.messages.push({ role: "assistant", content });          // unchanged, thinking blocks included

  const uses = content.filter((b) => b?.type === "tool_use");
  const results: any[] = [];
  let board: any = null;
  const ctx: ToolCtx = { env, channel: e.channel, episode: key, version, reader: new Reader(env, key), pages: new Map(Object.entries(st.pages)), counts: st.counts, limits: LIMITS };
  for (const u of uses) {
    if (u.name === "submit_board") { board = u.input; results.push({ type: "tool_result", tool_use_id: u.id, content: "Board received." }); continue; }
    await note(env, key, version, `${u.name}: ${String(u.input?.query ?? u.input?.url ?? u.input?.id ?? "").slice(0, 90)}`);
    const out = await RUN_CTX.run({ episode: key, desk: "tab1" }, () => runTool(ctx, u.name, u.input));
    results.push({ type: "tool_result", tool_use_id: u.id, content: typeof out === "string" ? out.slice(0, 20000) : out });
  }
  // Page texts are kept for verify_quote, capped so the state stays small.
  st.pages = Object.fromEntries([...ctx.pages].slice(-24).map(([u, t]) => [u, t.slice(0, 80000)]));

  if (board) {
    await saveBoard(env, key, version, board, st);
    st.done = true;
  } else if (!uses.length) {
    // Ended without the board: ask once, then give up.
    if (st.nudged) throw new Error("The editor stopped without submitting a board [no retry]");
    st.nudged = true;
    st.messages.push({ role: "user", content: "Please submit the board now with submit_board (put anything unfinished in gaps)." });
  } else {
    const nearCap = st.usd >= TAB1_CAP_USD * 0.8 || st.turns >= MAX_TURNS - 2;
    if (nearCap) results.push({ type: "text", text: `Budget note: $${st.usd.toFixed(2)} of $${TAB1_CAP_USD} used, turn ${st.turns} of ${MAX_TURNS}. File what you have and submit the board now; put the rest in gaps.` });
    st.messages.push({ role: "user", content: results });
  }
  await env.FILES.put(stateKey(key, version), JSON.stringify(st));
  await env.DB.prepare("UPDATE tab1_runs SET turns = ?, usd = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(st.turns, st.usd, key, version).run();
  if (!st.done && (st.usd >= TAB1_CAP_USD * 1.15 || st.turns >= MAX_TURNS)) throw new Error(`Stopped at the cap ($${st.usd.toFixed(2)}, ${st.turns} turns) without a board [no retry]`);
  return { done: !!st.done, usd: st.usd, turns: st.turns };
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

async function note(env: Env, key: string, version: number, text: string) {
  await env.DB.prepare("UPDATE tab1_runs SET note = ?, updated_at = datetime('now') WHERE episode = ? AND version = ?").bind(text.slice(0, 200), key, version).run().catch(() => {});
}

export class Tab1Workflow extends WorkflowEntrypoint<Env, Tab1Params> {
  async run(ev: WorkflowEvent<Tab1Params>, step: WorkflowStep) {
    const { key, version } = ev.payload, env = this.env;
    const STEP = { retries: { limit: 2, delay: "15 seconds", backoff: "exponential" }, timeout: "8 minutes" } as const;
    try {
      for (let i = 0; i < MAX_TURNS; i++) {
        const r = await step.do(`turn ${i + 1}`, STEP, async () => {
          try { return await turn(env, key, version); }
          catch (e) { if (/\[no retry\]/.test(String(e))) return { done: true, usd: 0, turns: 0, failed: String((e as Error).message ?? e).slice(0, 200) }; throw e; }
        });
        if ((r as any).failed) { await fail(env, key, version, (r as any).failed); return { failed: true }; }
        if (r.done) return { done: true };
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
  const text = await opening(env, key, version, inputs);
  await env.FILES.put(stateKey(key, version), JSON.stringify({ messages: [{ role: "user", content: text }], usd: 0, turns: 0, counts: { searches: 0, reads: 0 }, pages: {} } satisfies State));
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
  return pick.length;
}
