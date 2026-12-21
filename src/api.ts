import { requireCurrentHandoff } from "./brief-scope";
// The page's API. Everything the page shows comes from /api/bootstrap; run controls start, pause and stop the
// episode's Workflow; History (every choice you make on the page) is saved to R2 per episode.

import { learnEpisode, memoryText, memoryList, memoryForget } from "./memory";
import { readLeads } from "./leadread";
import { FOCUS_DESK, type Focus } from "./run";
import { complete, parseJson } from "./ai";
import { addDeskColumns, addExtra, airtableReady, boardRows, editField, getBoard, parseUrl, pull, pushQuiet, readRecord, startFromRecord, writeApproval, writeCandidateRow } from "./airtable";
import { COUNTS, HEADLINE_BUDGET, MODES, MODE_LABEL, STATUSES, gateRefs, getCandidate, listCandidates, markDeveloped, markWritten, parkRoute, runHeadlineDesk, updateCandidate, type Mode } from "./headlines";
import type { Pattern } from "./pattern";
import { findFor } from "./desks3";
import { buildAngle, type BuildIn } from "./anglebuild";
import { listBlocks, listRefs, saveBlock, saveRef } from "./library";
import { scriptText, snapOf, type Snap } from "./desks2";
import { runInputRead } from "./inputread";
import { CardGateError, runBriefWrite } from "./briefwrite";
import { runWww } from "./www";
import { runAttention } from "./attention";
import { draftChannel } from "./chdraft";
import { lensFor } from "./lens";
import { DESK_IDS, RESEARCH_SCOPE, SERVER, STAGE1, approvedResearchBrief, channelText, exclusionRules, excludesContent, stabilityCard, type Ctx, type DeskId } from "./desks";
import { channelExists, costOf, createEpisode, getChannel, getEpisode, getOutput, saveOutput, setRun } from "./store";
import { cleanOffers, planOf, planText } from "./channelplan";
import { ICP_FIELDS, ICP_STATUS, cleanConflicts, cleanFields, deleteSheet, draftSheet, getSheet, listSheets, saveSheet, stabilityRules } from "./icp";
import { ICP_BUDGET, researchSheet } from "./icpresearch";
import { answerAsk, assemblePacket, runBlock } from "./newsroom/engine";
import { CARDS } from "./newsroom/cards";
import { dossierKey, linksOf, STAGE_ORDER, TABS } from "./newsroom/dossier";
import { approveTab, startTab } from "./newsroom/tabs";
import { briefForPage, setSkips } from "./tabbrief";
import { changesSince, readReapply, saveReapply } from "./reapply2";
import { event as runEvent } from "./store";
import { closeCard, fileFounderAnswer, getCard, openCards, researchForCard } from "./askanjay";
import { approveTab1, boardKey, resolveMismatch, startTab1, type Tab1Inputs } from "./newsroom/tab1";
import { afterApproval, decideProposal, listProposals, proposeIcpUpdates } from "./learnloop";
import { freshDays, freshMonths, listLibrary, removeLibraryItem } from "./libraries";
import { cleanSpine } from "./spine";
import { rejectedEvidence, type Register } from "./evidence";
import { istDay, json } from "./util";

const histKey = (k: string) => `episodes/${k}/history.json`;
const KEY = /^[A-Z]{2,5}-\d{3,4}$/;

async function body<T>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { return {} as T; }
}

async function outputsOf(env: Env, key?: string): Promise<Record<string, Record<string, unknown>>> {
  const q = key ? env.DB.prepare("SELECT episode, desk, data FROM desk_outputs WHERE episode = ?").bind(key) : env.DB.prepare("SELECT episode, desk, data FROM desk_outputs");
  const { results } = await q.all<{ episode: string; desk: string; data: string }>();
  const out: Record<string, Record<string, unknown>> = {};
  for (const r of results) (out[r.episode] ||= {})[r.desk] = JSON.parse(r.data);
  return out;
}

/** The channel text plus its V2 plan (logline, pillars, offers), for the ICP drafter and researcher. */
const chPlanText = (ch: Record<string, any>) => `${channelText(ch)}\n${planText(ch)}`;
function row(e: Record<string, any>) {
  const meta = JSON.parse(e.meta || "{}");
  if (meta.production) {
    const { id, version, synced } = meta.production;
    meta.production = { id, version, synced };
  }
  return { ...meta, key: e.key, title: e.title, context: e.context, airtableRecord: e.at_rec ?? null, progress: e.progress, run_status: e.run_status, run_note: e.run_note };
}

/** Starts a fresh run from the episode's progress (or one desk again with `only`). */
async function start(env: Env, key: string, extra: { only?: DeskId; note?: string; opus?: boolean; focus?: Focus; reapply?: { change: string } } = {}) {
  const inst = await env.RUN.create({ params: { key, ...extra } });
  await setRun(env, key, { run_id: inst.id, run_status: "running", run_note: extra.reapply ? "Re-applying your change: finding what it reaches" : extra.focus ? `${extra.only}: researching ${extra.focus.id}` : extra.only ? `${extra.only} again` : "Starting" });
  return inst.id;
}
async function kill(env: Env, id: string | null) {
  if (!id) return;
  try { await (await env.RUN.get(id)).terminate(); } catch { /* already finished */ }
}

/** If the DB says running but the Workflow ended badly, say so instead of spinning forever. */
async function settle(env: Env, e: { key: string; run_id: string | null; run_status: string }) {
  if (e.run_status !== "running" && e.run_status !== "pausing") return e.run_status;
  if (!e.run_id) return e.run_status;
  try {
    const s = await (await env.RUN.get(e.run_id)).status();
    if (s.status === "errored" || s.status === "terminated") {
      await setRun(env, e.key, { run_status: "failed", run_note: String(s.error?.message ?? s.status).slice(0, 200) });
      return "failed";
    }
  } catch { /* instance gone: leave it */ }
  return e.run_status;
}

export async function handleApi(req: Request, env: Env, ctx: ExecutionContext, me: string): Promise<Response> {
  const url = new URL(req.url), p = url.pathname, m = req.method;
  // A new channel: Haiku drafts its profile and How the desks think from your description; you edit it after.
  if (p === "/api/channels" && m === "POST") {
    const b = await body<{ key?: string; name?: string; about?: string }>(req);
    const key = String(b.key ?? "").trim().toUpperCase(), name = String(b.name ?? "").trim().slice(0, 80), about = String(b.about ?? "").trim();
    if (!/^[A-Z]{2,5}$/.test(key)) return json({ error: "The key is 2–5 capital letters, like NIL." }, 400);
    if (await channelExists(env, key)) return json({ error: `${key} already exists.` }, 409);
    if (!name || !about) return json({ error: "A name and a description are needed." }, 400);
    const d = await draftChannel(env, { key, name, about: about.slice(0, 6000) });
    const profile = { autoOpus: false, autoScript: false, icp: [], notIcp: [], ctas: [], formulas: [], ...d.profile, lens: d.lens, about };
    await env.DB.prepare("INSERT INTO channels (key, name, profile) VALUES (?, ?, ?)").bind(key, name, JSON.stringify(profile)).run();
    return json({ key });
  }

  // The channel the page is on (?ch=OAS). Episode routes take it from the episode itself.
  const chKey = (url.searchParams.get("ch") || "OAS").toUpperCase();
  if (!/^[A-Z]{2,5}$/.test(chKey) || !(await channelExists(env, chKey))) return json({ error: `No channel ${chKey}` }, 404);

  if (p === "/api/bootstrap" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT * FROM episodes WHERE channel = ? ORDER BY key").bind(chKey).all<Record<string, any>>();
    const hist: Record<string, unknown> = {}, all = await outputsOf(env), outputs: typeof all = {};
    await Promise.all(results.map(async (e) => {
      outputs[e.key] = all[e.key];
      const o = await env.FILES.get(histKey(e.key));
      if (o) hist[e.key] = { ...await o.json<Record<string,unknown>>(), revision:o.etag };
    }));
    const chan = await getChannel(env, chKey), { results: chans } = await env.DB.prepare("SELECT key, name FROM channels ORDER BY rowid").all<{ key: string; name: string }>();
    return json({ me, channel: { ...chan, ...planOf(chan) }, lens: { ...lensFor(chan), _saved: !!chan.lens }, channels: chans, episodes: results.map(row), outputs, hist, stage1: STAGE1, server: SERVER, serper: !!env.SERPER_API_KEY, airtable: airtableReady(env), blocks: await listBlocks(env, chKey) });
  }

  if (p === "/api/blocks" && m === "POST") {
    const b = await body<{ block?: Record<string, any>; del?: boolean }>(req);
    if (!b.block?.id && !b.block?.md) return json({ error: "No block" }, 400);
    return json({ blocks: await saveBlock(env, chKey, b.block, !!b.del) });
  }

  if (p === "/api/episodes" && m === "POST") {
    const b = await body<{ key?: string; title?: string; context?: string; slot?: string; job?: string }>(req);
    const title = String(b.title ?? "").trim().slice(0, 200);
    if (!title) return json({ error: "A headline is needed." }, 400);
    const job = ["LEAD", "SELL", "SCALE"].includes(String(b.job)) ? String(b.job) : "TBD";
    const key = await createEpisode(env, { channel: chKey, key: b.key, title, context: b.context, meta: { slot: "Not scheduled", job } });
    const airtable = await addExtra(env, chKey, key, { title, context: String(b.context ?? "").slice(0, 4000), job }).catch((x) => `Airtable skipped: ${String(x).slice(0, 160)}`);
    await start(env, key);
    return json({ key, airtable });
  }

  const em = p.match(/^\/api\/episodes\/([A-Z]{2,5}-\d+)(?:\/(history|run|status|rescout|anglebuild|assetfiles|assetfile|sample|find|final|approve|inputread|briefwrite|leadread|research|memory|learn|learnloop|www|restart|attention|stability|icpcard|parkroute|usage|tab1|blocks|asks|dossier|links|newsroom|progress|newsfinal|askanjay|tabbrief|reapply))?$/);
  if (em) {
    const [, key, sub] = em;
    const e = await getEpisode(env, key);
    if (!e) return json({ error: `No episode ${key}` }, 404);

    if (!sub && m === "GET") return json({ episode: row({ ...e, meta: JSON.stringify(e.meta) }), outputs: (await outputsOf(env, key))[key] ?? {}, cost: await costOf(env, key) });

    if (sub === "status" && m === "GET") {
      const status = await settle(env, e);
      const { results } = await env.DB.prepare("SELECT desk, what, note, at FROM run_events WHERE episode = ? ORDER BY id DESC LIMIT 20").bind(key).all();
      const done = await env.DB.prepare("SELECT desk, updated_at FROM desk_outputs WHERE episode = ?").bind(key).all<{ desk: string; updated_at: string }>();
      return json({ progress: e.progress, run_status: status, run_note: e.run_note, live: (e.meta as any).live ?? null, events: results, cost: await costOf(env, key), outputs: Object.fromEntries(done.results.map((r) => [r.desk, r.updated_at])) });
    }

    // V2 P9: what each step of this episode cost, read from ai_usage (grouped by the step's own label). Read-only, no model calls.
    // Block engine (src/newsroom/engine.ts): block runs and the Ask Anjay cards.
    if (sub === "blocks" && m === "GET") {
      const stage = url.searchParams.get("stage");
      const { results } = await env.DB.prepare(`SELECT id, stage, block, version, status, step, tries, usd, chain, output, "check", updated_at FROM block_runs WHERE episode = ? ${stage ? "AND stage = ?" : ""} ORDER BY id`).bind(...(stage ? [key, stage] : [key])).all<any>();
      return json({ blocks: results.map((r) => ({ ...r, chain: parseOr(r.chain), output: parseOr(r.output), check: parseOr(r.check) })) });
    }
    // Runs one block now (a test, or a re-run). Synchronous: a block is a few model calls.
    if (sub === "blocks" && m === "POST") {
      const b: any = await req.json().catch(() => ({}));
      const card = CARDS[String(b.block ?? "")];
      if (!card) return json({ error: `No block card ${b.block}. Known: ${Object.keys(CARDS).join(", ")}` }, 404);
      const last = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(key, card.id).first<{ v: number | null }>();
      const version = (last?.v ?? 0) + 1;
      const packet = await assemblePacket(env, key, card.stage, version);
      return json(await runBlock(env, { episode: key, channel: e.channel, version, card, packet, note: b.note ? String(b.note).slice(0, 4000) : undefined }));
    }
    // The tab head's master research dossier (latest version for a stage), and every link and video filed for the episode.
    if (sub === "dossier" && m === "GET") {
      const stage = url.searchParams.get("stage") || "research1";
      const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(key, `${stage}:head`).first<{ v: number | null }>();
      const d = v?.v ? await env.FILES.get(dossierKey(key, stage, v.v)).then((o) => o?.json<any>()).catch(() => null) : null;
      return json({ dossier: d });
    }
    if (sub === "dossier" && m === "POST") {
      const b: any = await req.json().catch(() => ({}));
      const stage = String(b.stage || "research1");
      if (!TABS[stage]) return json({ error: `No tab head for ${stage}.` }, 404);
      // op "approve": the founder approves the tab (files what its blocks used into the library) and the next tab starts.
      if (b.op === "approve") { try { return json(await approveTab(env, key, stage)); } catch (x) { return json({ error: String((x as Error).message ?? x) }, 409); } }
      // Default: run the tab (its head, then its blocks on Haiku).
      return json({ started: await startTab(env, key, stage, b.note ? String(b.note).slice(0, 4000) : undefined) });
    }
    // The newsroom at a glance: each tab's head and blocks, and the open Ask Anjay cards.
    if (sub === "newsroom" && m === "GET") {
      const { results } = await env.DB.prepare("SELECT stage, block, version, status, step, ROUND(usd, 4) AS usd, updated_at FROM block_runs WHERE episode = ? ORDER BY id").bind(key).all<any>();
      const tabs = ["parent", ...STAGE_ORDER].map((stage) => {
        const heads = results.filter((r) => r.stage === stage && r.block === `${stage}:head`);
        const head = heads.sort((x, y) => y.version - x.version)[0] ?? null;
        const blocks = head ? results.filter((r) => r.stage === stage && r.block !== `${stage}:head` && r.version === head.version) : [];
        return { stage, head, blocks, usd: +[head, ...blocks].reduce((t, r) => t + (r?.usd ?? 0), 0).toFixed(4) };
      });
      const { results: asks } = await env.DB.prepare("SELECT id, stage, block, version, step, card, created_at FROM asks WHERE episode = ? AND status = 'open' ORDER BY id").bind(key).all<any>();
      return json({ tabs, asks: asks.map((r) => { const { _resume, ...card } = parseOr(r.card); return { ...r, card }; }) });
    }
    // Progress at a glance: every step with its status and cost, the cost by model, and where each output is saved.
    if (sub === "progress" && m === "GET") {
      const { results: tab1 } = await env.DB.prepare("SELECT version, status, note, ROUND(usd, 4) AS usd, updated_at FROM tab1_runs WHERE episode = ? ORDER BY version").bind(key).all<any>();
      const { results: blocks } = await env.DB.prepare("SELECT stage, block, version, status, step, ROUND(usd, 4) AS usd, updated_at FROM block_runs WHERE episode = ? ORDER BY id").bind(key).all<any>();
      const { results: calls } = await env.DB.prepare("SELECT model, what, COUNT(*) AS n, ROUND(SUM(usd), 4) AS usd FROM ai_usage WHERE episode = ? GROUP BY model, what ORDER BY MIN(id)").bind(key).all<any>();
      const byModel: Record<string, number> = {};
      for (const c of calls) byModel[c.model] = +((byModel[c.model] ?? 0) + (c.usd ?? 0)).toFixed(4);
      const steps = [
        ...tab1.map((r) => ({ step: "Tab 1 board", ...r, saved: `R2 episodes/${key}/tab1/` })),
        ...blocks.map((r) => ({ step: `${r.stage} · ${r.block}`, ...r, saved: r.block.endsWith(":head") ? `R2 episodes/${key}/${r.stage}/dossier-v${r.version}.json` : "D1 block_runs" })),
      ];
      return json({ steps, byModel, total: +Object.values(byModel).reduce((t, u) => t + u, 0).toFixed(4), calls, final: `R2 final/${e.channel}/${key}/`, library: `Vectorize oas-script-refs (namespace ${e.channel})` });
    }
    if (sub === "newsfinal" && m === "GET") {
      const dir = `final/${e.channel}/${key}/`;
      const [md, assets] = await Promise.all([env.FILES.get(dir + "script.md").then((o) => o?.text() ?? null), env.FILES.get(dir + "assets.json").then((o) => o?.json<any>() ?? null)]);
      return json({ md, assets, dir });
    }
    if (sub === "links" && m === "GET") return json({ links: await linksOf(env, e.channel, key) });
    if (sub === "asks" && m === "GET") {
      const { results } = await env.DB.prepare("SELECT id, stage, block, version, step, card, created_at FROM asks WHERE episode = ? AND status = 'open' ORDER BY id").bind(key).all<any>();
      return json({ asks: results.map((r) => { const { _resume, ...card } = parseOr(r.card); return { ...r, card }; }) });
    }
    if (sub === "asks" && m === "POST") {
      const b: any = await req.json().catch(() => ({}));
      if (!Number.isInteger(Number(b.id))) return json({ error: "An ask id is needed." }, 400);
      if (!(await env.DB.prepare("SELECT 1 FROM asks WHERE id = ? AND episode = ?").bind(Number(b.id), key).first())) return json({ error: "No such ask for this episode." }, 404);
      const r = await answerAsk(env, Number(b.id), { action: String(b.action ?? ""), text: b.text == null ? "" : String(b.text), by: b.by === "claude-test" ? "claude-test" : "founder" });
      if (r.status === "error") return json({ error: r.error }, 400);
      // A settled block lets the blocks waiting on it run, and the tab move on if nothing is left open.
      if (["passed", "skipped"].includes(r.status)) {
        const a = await env.DB.prepare("SELECT stage FROM asks WHERE id = ?").bind(Number(b.id)).first<{ stage: string }>();
        if (a?.stage && STAGE_ORDER.includes(a.stage)) await env.TAB1.create({ params: { key, version: 0, settle: a.stage } });
      }
      return json(r);
    }

    // V3 Tab 1, the home tab (src/newsroom/tab1.ts): runs, the board, the founder's locks and notes, approval.
    if (sub === "tab1" && m === "GET") {
      const { results: runs } = await env.DB.prepare("SELECT version, status, note, turns, ROUND(usd, 3) AS usd, created_at, updated_at FROM tab1_runs WHERE episode = ? ORDER BY version DESC").bind(key).all<any>();
      const want = Number(url.searchParams.get("v")) || (runs.find((r) => ["ready", "approved", "review", "checking"].includes(r.status)) ?? runs[0])?.version || null;
      let board: any = want ? await env.FILES.get(boardKey(key, want)).then((o) => o?.json<any>()).catch(() => null) : null;
      if (board) {
        const { results: filings } = await env.DB.prepare("SELECT fid, kind, claim, excerpt, url, source_tier, grade, verified, tags, expires, status FROM kb_filings WHERE channel = ? AND episode = ? ORDER BY fid").bind(e.channel, key).all();
        board = { ...board, filings };
      }
      return json({ episode: { key, title: e.title, context: e.context }, runs, version: want, board, live: ["running", "checking"].includes(runs[0]?.status) ? { t: runs[0].note } : null });
    }
    if (sub === "tab1" && m === "POST") {
      const b = await body<{ op?: string; inputs?: Tab1Inputs; version?: number; item?: string; action?: string; note?: string }>(req);
      if (b.op === "run") {
        const inputs = Object.fromEntries(Object.entries(b.inputs ?? {}).filter(([k, v]) => ["angle", "message", "cta", "pains", "data", "format", "note"].includes(k) && typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 4000)]));
        try { return json({ version: await startTab1(env, key, inputs) }); } catch (x) { return json({ error: String((x as Error).message ?? x) }, 409); }
      }
      if (b.op === "stop") {
        await env.DB.prepare("UPDATE tab1_runs SET status = 'stopped', note = 'Stopped by you', updated_at = datetime('now') WHERE episode = ? AND status = 'running'").bind(key).run();
        return json({ ok: true });
      }
      const v = Number(b.version);
      if (b.op === "decide") {
        const item = String(b.item ?? "").slice(0, 12), o = v ? await env.FILES.get(boardKey(key, v)) : null;
        if (!o || !item) return json({ error: "Pick a version and an item." }, 400);
        const board = await o.json<any>(), d = board.decisions ?? (board.decisions = {}), cur = d[item] ?? (d[item] = { locked: false, note: "" });
        if (b.action === "lock") cur.locked = true; else if (b.action === "unlock") cur.locked = false; else if (b.action === "note") cur.note = String(b.note ?? "").slice(0, 2000);
        else return json({ error: "action is lock, unlock or note" }, 400);
        const saved = await env.FILES.put(boardKey(key, v), JSON.stringify(board), { onlyIf: { etagMatches: o.etag }, httpMetadata: { contentType: "application/json" } });
        return saved ? json({ ok: true }) : json({ error: "The board changed meanwhile. Reload." }, 409);
      }
      if (b.op === "approve") {
        if (!v) return json({ error: "Which version?" }, 400);
        try { return json({ ok: true, approved_filings: await approveTab1(env, key, v) }); } catch (x) { return json({ error: String((x as Error).message ?? x) }, 409); }
      }
      if (b.op === "resolve") {
        const n = Number((b as any).n);
        try { return json({ ok: true, ...await resolveMismatch(env, key, v, n, String(b.action ?? ""), String((b as any).text ?? "")) }); } catch (x) { return json({ error: String((x as Error).message ?? x) }, 409); }
      }
      return json({ error: "op is run, stop, decide, resolve or approve" }, 400);
    }

    if (sub === "usage" && m === "GET") {
      const { results } = await env.DB.prepare("SELECT what, model, COUNT(*) AS calls, SUM(input_tokens) AS input, SUM(output_tokens) AS output, ROUND(SUM(usd), 4) AS usd FROM ai_usage WHERE episode = ? GROUP BY what, model ORDER BY MIN(id)").bind(key).all();
      return json({ episode: key, total: await costOf(env, key), rows: results });
    }

    if (sub === "history" && m === "GET") { const o = await env.FILES.get(histKey(key)); return json(o ? { ...await o.json<Record<string,unknown>>(), revision:o.etag } : null); }
    if (sub === "history" && m === "PUT") {
      const b = await body<{ HIST?: unknown[]; cur?: number; progress?: number; revision?: string | null; meta?: Record<string, unknown> }>(req);
      if (!Array.isArray(b.HIST)) return json({ error: "HIST missing" }, 400);
      // Never let a page that hasn't loaded this episode's history wipe it: a save that drops most of the saved steps is refused.
      const existing = await env.FILES.get(histKey(key));
      if (b.revision !== (existing?.etag ?? null)) return json({ error: "This episode changed in another tab. Reload the episode before saving." }, 409);
      const was = existing ? await existing.json<{ HIST?: unknown[] }>() : null;
      const n0 = was?.HIST?.length ?? 0;
      if (n0 >= 6 && b.HIST.length < n0 / 2 && !(b as any).replace) return json({ error: `Not saved: this page would replace ${n0} saved steps with ${b.HIST.length}. Reload the page and try again.` }, 409);
      const onlyIf = existing ? { etagMatches:existing.etag } : new Headers({ "if-none-match":"*" });
      const saved = await env.FILES.put(histKey(key), JSON.stringify({ HIST: b.HIST, cur: b.cur ?? b.HIST.length - 1, at: new Date().toISOString(), by: me }), { onlyIf, httpMetadata: { contentType: "application/json" } });
      if (!saved) return json({ error: "This episode changed while you were saving. Reload the episode before trying again." }, 409);
      // Your decisions move the episode (e.g. picking the angle). Never while desks are running.
      const busy = e.run_status === "running" || e.run_status === "pausing";
      if (!busy && Number.isInteger(b.progress) && b.progress! >= 0 && b.progress! <= (e.progress === DESK_IDS.length ? DESK_IDS.length : DESK_IDS.length - 1)) await setRun(env, key, { progress: b.progress! });
      if (b.meta && typeof b.meta === "object") {
        const keep = Object.fromEntries(Object.entries(b.meta).filter(([k]) => ["stage", "gate", "show", "slot", "date", "job", "aware"].includes(k)));
        await env.DB.prepare("UPDATE episodes SET meta = json_patch(meta, json(?)), updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify(keep), key).run();
      }
      return json({ ok: true, revision:saved.etag });
    }

    if (sub === "run" && m === "POST") {
      const b = await body<{ op?: string; from?: number }>(req);
      const busy = e.run_status === "running" || e.run_status === "pausing";
      if (b.op === "play") {
        if (e.run_status === "pausing") { await setRun(env, key, { run_status: "running" }); return json({ ok: true }); }
        if (busy) return json({ ok: true, note: "Already running" });
        if (e.progress >= DESK_IDS.length) return json({ error: `${key} is approved. Use Redo to run it again.` }, 400);
        return json({ ok: true, id: await start(env, key) });
      }
      if (b.op === "pause") { if (e.run_status === "running") await setRun(env, key, { run_status: "pausing", run_note: "Pausing after this desk" }); return json({ ok: true }); }
      if (b.op === "stop") { await kill(env, e.run_id); await setRun(env, key, { run_status: "stopped", run_note: "Stopped" }); ctx.waitUntil(pushQuiet(env, key)); return json({ ok: true }); }
      if (b.op === "redo") {
        const from = Number(b.from);
        if (!Number.isInteger(from) || from < 0 || from >= DESK_IDS.length) return json({ error: "Pick a step to redo from." }, 400);
        await kill(env, e.run_id);
        await setRun(env, key, { progress: from, run_status: "idle" });
        // "Redo with my note": every desk in this run reads the note, until the run next waits for the founder.
        const note = String((b as any).note ?? "").trim().slice(0, 1200);
        // "Rerun with 2× / 3× limit": every model call in this run gets that much more room, until the run next waits.
        const boost = [2, 3].includes(Number((b as any).boost)) ? Number((b as any).boost) : null;
        await env.DB.prepare(boost ? "UPDATE episodes SET meta = json_set(meta, '$.runNote', ?, '$.boost', ?) WHERE key = ?" : "UPDATE episodes SET meta = json_remove(json_set(meta, '$.runNote', ?), '$.boost') WHERE key = ?")
          .bind(...(boost ? [note, boost, key] : [note, key])).run();
        return json({ ok: true, id: SERVER.includes(DESK_IDS[from]) ? await start(env, key) : null });
      }
      return json({ error: "op must be play, pause, stop or redo" }, 400);
    }

    // Research it: one card goes to the scout that owns its section; what it finds is added, marked found-for the card.
    if (sub === "research" && m === "POST") {
      const b = await body<{ kind?: string; id?: string; text?: string; parallel?: boolean }>(req);
      const kind = String(b.kind ?? ""), id = String(b.id ?? "").slice(0, 24), text = String(b.text ?? "").trim().slice(0, 600);
      const desk = kind === "refs" && b.parallel ? "parallel" : FOCUS_DESK[kind];
      if (!desk || !id || !text) return json({ error: "Pick a card to research." }, 400);
      const focus = { kind, id, text };
      if (e.run_status === "running" || e.run_status === "pausing") {
        const q = [...(((e.meta as any).askq ?? []) as unknown[]), { desk, note: "", focus }].slice(-6);
        await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.askq', json(?)) WHERE key = ?").bind(JSON.stringify(q), key).run();
        return json({ ok: true, queued: q.length, desk });
      }
      return json({ ok: true, id: await start(env, key, { only: desk, focus }), desk });
    }
    // Lead reader: opens the leads the founder marked Use and brings back their exact words and a screenshot.
    if (sub === "leadread" && m === "POST") {
      const b = await body<{ leads?: { id: string; name?: string; src: string; snippet?: string }[] }>(req);
      const leads = (b.leads ?? []).filter((x) => x && typeof x.id === "string" && typeof x.src === "string").slice(0, 6);
      if (!leads.length) return json({ error: "No leads to read." }, 400);
      const ch = await getChannel(env, e.channel);
      return json({ reads: await readLeads({ env, ep: e, ch, note: "", get: (d) => getOutput(env, key, d) }, leads) });
    }
    // Ask Anjay (OAS): the card a failed desk leaves, and the founder's answer (retry / add / research / skip).
    // OAS: the Helium brief of a tab, with the founder's Use/Skip on each item (skipped items never reach a desk).
    if (sub === "reapply" && m === "GET") return json({ reapply: await readReapply(env, key), changes: await changesSince(env, key) });
    if (sub === "reapply" && m === "POST") {
      const b = await body<{ note?: string; decide?: string; action?: string; text?: string }>(req);
      // A decision on one mismatch card: accept the fix (optionally in the founder's words) or keep as is.
      if (b.decide) {
        const r = await readReapply(env, key); const mm = r?.mismatches.find((x) => x.id === b.decide);
        if (!r || !mm) return json({ error: "No such mismatch card." }, 404);
        if (!["accept", "keep"].includes(String(b.action))) return json({ error: "action must be accept or keep" }, 400);
        mm.status = b.action === "accept" ? "accepted" : "kept"; if (String(b.text ?? "").trim()) mm.note = String(b.text).trim();
        r.state = r.mismatches.some((x) => x.status === "open") ? "review" : "done";
        await saveReapply(env, key, r);
        return json({ reapply: r });
      }
      if (e.run_status === "running" || e.run_status === "pausing") return json({ error: "The episode is running. Wait for it to stop first." }, 409);
      const change = [await changesSince(env, key), String(b.note ?? "").trim() && `The founder's note: ${String(b.note).trim()}`].filter(Boolean).join("\n");
      if (!change) return json({ error: "Nothing changed since Research 2 ran. Change a card or write a note first." }, 400);
      const r = { at: new Date().toISOString(), change, desks: [], mismatches: [], state: "running" } as const;
      await saveReapply(env, key, r as any);
      return json({ reapply: r, id: await start(env, key, { reapply: { change } }) });
    }
    if (sub === "tabbrief" && m === "GET") return json({ brief: await briefForPage(env, key, String(url.searchParams.get("tab") || "brief")) });
    if (sub === "tabbrief" && m === "POST") {
      const b = await body<{ keys?: string[]; skip?: boolean; label?: string }>(req);
      return json({ ok: true, skipped: await setSkips(env, key, (b.keys ?? []).map(String), !!b.skip, String(b.label ?? "")) });
    }
    if (sub === "askanjay" && m === "GET") return json({ cards: await openCards(env, key) });
    if (sub === "askanjay" && m === "POST") {
      const b = await body<{ desk?: string; action?: string; text?: string }>(req);
      const desk = String(b.desk ?? "") as DeskId, action = String(b.action ?? ""), text = String(b.text ?? "").trim().slice(0, 4000);
      if (!(DESK_IDS as readonly string[]).includes(desk)) return json({ error: "Unknown desk." }, 400);
      if (!["retry", "add", "research", "skip"].includes(action)) return json({ error: "action must be retry, add, research or skip" }, 400);
      const card = await getCard(env, key, desk);
      if (!card) return json({ error: "No Ask Anjay card for that desk." }, 404);
      if (e.run_status === "running" || e.run_status === "pausing") return json({ error: "The episode is running. Wait for it to stop first." }, 409);
      if (action === "skip") {
        // Skip = leave this desk out and carry on with the next one (a gate still stops the run for you).
        await closeCard(env, key, desk, "skipped", action, text);
        const next = DESK_IDS.indexOf(desk) + 1;
        await runEvent(env, key, desk, "done", `Skipped by the founder${text ? `: ${text.slice(0, 300)}` : ""}`).catch(() => {});
        await kill(env, e.run_id);
        await setRun(env, key, { progress: next, run_status: "idle", run_note: "" });
        await env.DB.prepare("UPDATE episodes SET meta = json_remove(meta, '$.runNote', '$.boost') WHERE key = ?").bind(key).run();
        return json({ ok: true, status: "skipped", id: next < DESK_IDS.length && SERVER.includes(DESK_IDS[next]) ? await start(env, key) : null });
      }
      if (action === "add" && !text) return json({ error: "Write your data first." }, 400);
      let note: string | undefined, items: unknown[] = [];
      if (action === "add") { await fileFounderAnswer(env, key, text, "Ask Anjay: " + desk); note = `The founder added this for ${desk}: ${text}`.slice(0, 1200); }
      if (action === "research") {
        try { items = await researchForCard(env, key, text || card.card?.research_query || card.error); } catch (x) { return json({ error: "Research failed: " + String((x as Error).message ?? x).slice(0, 300) }, 502); }
        if (!items.length) return json({ error: "The research found nothing new. Add your own data or retry." }, 409);
        note = `New research was added to the founder's data: ${(items as { id: string }[]).map((i) => i.id).join(", ")}. Use it.`;
      }
      await closeCard(env, key, desk, "answered", action, text);
      // same as the old Rerun button: go back to the failed desk and carry on through the tab, the note read by every desk until the next gate
      const from = DESK_IDS.indexOf(desk);
      await kill(env, e.run_id);
      await setRun(env, key, { progress: from, run_status: "idle" });
      await env.DB.prepare("UPDATE episodes SET meta = json_remove(json_set(meta, '$.runNote', ?), '$.boost') WHERE key = ?").bind(note ?? "", key).run();
      return json({ ok: true, status: "answered", items, id: SERVER.includes(desk) ? await start(env, key) : null });
    }
    if (sub === "inputread" && m === "POST") return json({ read: await runInputRead(env, key) });
    // Start over: back up the history and every desk's output, clear them, and run again from the Brief.
    if (sub === "restart" && m === "POST") {
      await kill(env, e.run_id);
      const stamp = new Date().toISOString().replace(/[:.]/g, "-"), h = await env.FILES.get(histKey(key));
      const { results: outs } = await env.DB.prepare("SELECT desk, data, file FROM desk_outputs WHERE episode = ?").bind(key).all<Record<string, string>>();
      const backup = `episodes/${key}/backups/${stamp}.json`;
      await env.FILES.put(backup, JSON.stringify({ at: new Date().toISOString(), by: me, history: h ? await h.json() : null, outputs: outs ?? [], meta: e.meta, progress: e.progress }), { httpMetadata: { contentType: "application/json" } });
      await env.DB.prepare("DELETE FROM desk_outputs WHERE episode = ?").bind(key).run();
      const base = { version: 0, picked: null, layout: [], blocks: {}, reviews: {}, threads: {}, edit: {}, add: {}, drop: {} };
      await env.FILES.put(histKey(key), JSON.stringify({ HIST: [{ t: new Date().toISOString().slice(11, 16), who: "You", label: "Started over from the Brief", snap: base }], cur: 0, at: new Date().toISOString(), by: me }), { httpMetadata: { contentType: "application/json" } });
      const { runNote: _n, boost: _b, ...meta } = (e.meta ?? {}) as Record<string, unknown>;
      await env.DB.prepare("UPDATE episodes SET meta = ?, updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify({ ...meta, stage: "brief", gate: "run" }), key).run();
      await setRun(env, key, { progress: 0, run_status: "idle", run_note: "" });
      return json({ ok: true, backup, id: await start(env, key) });
    }
    if (sub === "www" && m === "POST") return json({ www: await runWww(env, key) });
    // Stability mode (off by default) and the episode's ICP sheet. Only these two meta keys change.
    if (sub === "stability" && m === "PUT") {
      const b = await body<{ stability?: boolean; icp?: number | null; research?: string }>(req);
      const icp = b.icp == null || b.icp === ("" as any) ? null : Number(b.icp);
      if (icp != null && !(await getSheet(env, e.channel, icp))) return json({ error: `No ICP sheet ${b.icp} on ${e.channel}.` }, 400);
      await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.stability', json(?), '$.icp', json(?)), updated_at = datetime('now') WHERE key = ?")
        .bind(JSON.stringify(b.stability === true), JSON.stringify(icp), key).run();
      // V2 (F1): the research engine flag, "v1" (default, today's desks) or "v2" (P6). Saved only when sent; no behaviour yet.
      if (b.research === "v1" || b.research === "v2") await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.research', ?) WHERE key = ?").bind(b.research, key).run();
      return json({ ok: true, stability: b.stability === true, icp, research: b.research === "v2" ? "v2" : "v1" });
    }
    // Make (or make again) the ICP Reality card without re-running the Brief desk: it joins the Brief's output,
    // so the founder's Use / Skip / edits on the Brief cards stay as they are.
    if (sub === "icpcard" && m === "POST") {
      if (!(e.meta as any).stability) return json({ error: "Turn on Stability mode first." }, 409);
      const out = await getOutput<Record<string, unknown>>(env, key, "brief");
      if (!out) return json({ error: "The Brief desk hasn't run yet." }, 409);
      const icp = await stabilityCard({ env, ep: e, ch: await getChannel(env, e.channel), note: "", get: (d) => getOutput(env, key, d) });
      // A failed call never replaces a card the founder may already be deciding on.
      if (icp.failed) return json({ error: icp.none }, 502);
      // Re-read: the Brief desk may have re-run while the model was thinking; never write its old rows back.
      const now = await getOutput<Record<string, unknown>>(env, key, "brief");
      await saveOutput(env, key, "brief", "01-brief.json", { ...(now ?? out), icp });
      return json({ icp });
    }
    // V2 P4: park one of the Pattern Builder's alternative routes as a Discovered Headline Desk candidate.
    if (sub === "parkroute" && m === "POST") {
      if (!(e.meta as any).stability) return json({ error: "Turn on Stability mode first." }, 409);
      const b = await body<{ index?: number }>(req), i = Number(b.index);
      const pat = (await getOutput<{ pattern?: Pattern }>(env, key, "angle"))?.pattern, route = pat?.alternative_routes?.[i];
      if (!pat || !route) return json({ error: "No such route on this episode's pattern. Build the pattern again." }, 404);
      const brief = await getOutput<{ icp?: { sheetId?: number | null } }>(env, key, "brief"), sid = Number(brief?.icp?.sheetId ?? (e.meta as any).icp) || 0;
      const r = await parkRoute(env, e.channel, { episode: key, at: pat.at, index: i, route, from: e.title, sheet: sid ? await getSheet(env, e.channel, sid) : null, refs: await gateRefs(env, e.channel) });
      return json({ candidate: r.candidate, already: r.already });
    }
    if (sub === "attention" && m === "POST") return json({ attention: await runAttention(env, key) });
    if (sub === "briefwrite" && m === "POST") {
      if (e.progress < DESK_IDS.indexOf("youbrief")) return json({ error: "Finish the assumption check before writing the brief." }, 409);
      try { return json({ brief: await runBriefWrite(env, key) }); }
      catch (x) { if (x instanceof CardGateError) return json({ error: x.message }, 409); throw x; }
    }

    if (sub === "rescout" && m === "POST") {
      const b = await body<{ desk?: string; note?: string; opus?: boolean }>(req);
      const desk = String(b.desk) as DeskId;
      if (!SERVER.includes(desk)) return json({ error: `${b.desk} can't be asked again yet.` }, 400);
      if (e.run_status === "running" || e.run_status === "pausing") {
        // Queued: the run picks it up when its current desk finishes (workflow.ts → queue).
        const q = [...(((e.meta as any).askq ?? []) as unknown[]), { desk, note: String(b.note ?? "").slice(0, 600) }].slice(-6);
        await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.askq', json(?)) WHERE key = ?").bind(JSON.stringify(q), key).run();
        return json({ ok: true, queued: q.length });
      }
      return json({ ok: true, id: await start(env, key, { only: desk, note: String(b.note ?? "").slice(0, 600), opus: false }) });
    }

    // Angle build: map an angle onto the research the page shows, then scout only the gaps (see anglebuild.ts).
    if (sub === "anglebuild" && m === "POST") {
      const b = await body<BuildIn>(req);
      if (!b?.angle?.id || !String(b.angle.line ?? "").trim()) return json({ error: "Which angle? It needs a line." }, 400);
      const ch = await getChannel(env, e.channel);
      return json(await buildAngle({ env, ep: e, ch, note: "", get: (d) => getOutput(env, key, d) }, b));
    }

    // One @image / @video / @link / @file ask from the script: real results from Serper.
    if (sub === "find" && m === "POST") {
      const b = await body<{ kind?: string; what?: string }>(req);
      const what = String(b.what ?? "").trim().slice(0, 300);
      if (!what) return json({ error: "Nothing to look for." }, 400);
      if (!env.SERPER_API_KEY) return json({ items: [], note: "SERPER_API_KEY isn't set, so nothing was searched." });
      return json({ items: await findFor(env, String(b.kind ?? "link"), what, 3) });
    }

    if (sub === "final" && m === "GET") {
      const edition = url.searchParams.get("edition") || "", file = url.searchParams.get("file");
      if (!/^[a-f0-9]{24}$/.test(edition)) return json({ error: "Unknown production edition." }, 404);
      const dir = "final/" + e.channel + "/" + key + "/editions/" + edition + "/";
      const manifest = await env.FILES.get(dir + "manifest.json");
      if (!manifest) return json({ error: "This edition could not be found." }, 404);
      const data = await manifest.json<{ version: number; files: string[] }>();
      if (file) {
        if (!data.files.includes(file)) return json({ error: "File not found." }, 404);
        const object = await env.FILES.get(dir + file);
        if (!object) return json({ error: "File not found." }, 404);
        return new Response(object.body, { headers: { "content-type": "application/octet-stream", "content-disposition": 'attachment; filename="' + file.split("/").at(-1) + '"', "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
      }
      const links = data.files.filter(name => /^(assets\/)?[\w.-]+$/.test(name)).map(name => '<li><a href="?edition=' + edition + '&amp;ch=' + e.channel + '&amp;file=' + encodeURIComponent(name) + '">' + name + '</a></li>').join("");
      return new Response('<!doctype html><meta charset="utf-8"><title>' + key + ' · Production</title><main><h1>' + key + ' · Production v' + Number(data.version) + '</h1><ul>' + links + '</ul></main>', {headers:{"content-type":"text/html; charset=utf-8","cache-control":"private, no-store","content-security-policy":"default-src 'none'"}});
    }

    // Add to final scripts folder: the page sends the same files as the ZIP; they land in R2 final/<channel>/<episode>/.
    if (sub === "final" && m === "POST") {
      const b = await body<{ version?: number; files?: Record<string, string> }>(req);
      const files = Object.entries(b.files ?? {}).filter(([n, t]) => /^[\w.-]{1,80}$/.test(n) && typeof t === "string" && t.length < 2_000_000).slice(0, 20);
      if (!files.length) return json({ error: "No files." }, 400);
      const dir = `final/${e.channel}/${key}/`;
      await Promise.all(files.map(([n, t]) => env.FILES.put(dir + n, t, { httpMetadata: { contentType: n.endsWith(".csv") ? "text/csv" : n.endsWith(".json") ? "application/json" : "text/markdown; charset=utf-8" }, customMetadata: { version: String(b.version ?? ""), by: me } })));
      return json({ ok: true, dir, files: files.map(([n]) => n) });
    }

    // Asset files: the server downloads each chosen asset that is a real file (an image, a clip file or a PDF) into
    // R2 final/<channel>/<episode>/assets/, so it's in the final folder and the page can put it in the ZIP. Pages
    // (YouTube, articles) stay links. Found files are someone else's work: the rights warning stays on the list.
    if (sub === "assetfiles" && m === "POST") {
      const b = await body<{ items?: { id: string; url: string; title?: string }[] }>(req);
      const dir = `final/${e.channel}/${key}/assets/`, saved: { id: string; name: string; type: string; size: number }[] = [], skipped: { id: string; why: string }[] = [];
      for (const it of (b.items ?? []).slice(0, 20)) {
        const id = String(it.id ?? "").replace(/[^\w-]/g, "").slice(0, 24) || "asset", url = String(it.url ?? "");
        // Screenshots the lab already saved sit in this folder: nothing to download.
        const own = /^\/api\/episodes\/[^/]+\/assetfile\?name=([\w.-]{1,120})$/.exec(url);
        if (own) { const h = await env.FILES.head(dir + own[1]); if (h) saved.push({ id, name: own[1], type: h.httpMetadata?.contentType || "image/png", size: h.size }); else skipped.push({ id, why: "the screenshot is gone" }); continue; }
        if (!/^https:\/\//.test(url)) { skipped.push({ id, why: "not an https link" }); continue; }
        try {
          const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (Script Desk asset download)" }, redirect: "follow" });
          const type = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          if (!r.ok) { skipped.push({ id, why: `the site said ${r.status}` }); continue; }
          if (!/^(image\/|video\/|application\/pdf$)/.test(type)) { skipped.push({ id, why: "it's a web page, not a file: kept as a link" }); continue; }
          const buf = await r.arrayBuffer();
          if (buf.byteLength > 15_000_000) { skipped.push({ id, why: "bigger than 15 MB: kept as a link" }); continue; }
          const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "video/mp4": "mp4", "video/webm": "webm", "application/pdf": "pdf" } as Record<string, string>)[type] ?? type.split("/")[1]?.replace(/[^\w]/g, "") ?? "bin";
          const slug = String(it.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
          const name = `${id}${slug ? "-" + slug : ""}.${ext}`;
          await env.FILES.put(dir + name, buf, { httpMetadata: { contentType: type }, customMetadata: { from: url.slice(0, 500), by: me } });
          saved.push({ id, name, type, size: buf.byteLength });
        } catch (x) { skipped.push({ id, why: `couldn't download (${String((x as Error).message ?? x).slice(0, 80)})` }); }
      }
      return json({ dir, saved, skipped });
    }
    if (sub === "assetfile" && m === "GET") {
      const name = new URL(req.url).searchParams.get("name") ?? "";
      if (!/^[\w.-]{1,120}$/.test(name)) return json({ error: "Bad file name." }, 400);
      const o = await env.FILES.get(`final/${e.channel}/${key}/assets/${name}`);
      if (!o) return json({ error: "Not found." }, 404);
      return new Response(o.body, { headers: { "content-type": o.httpMetadata?.contentType || "application/octet-stream", "cache-control": "private, max-age=300" } });
    }

    // Founder memory: what the desks recall for this episode (the Writer's update pass reads it), and learn-now for an approved one.
    if (sub === "memory" && m === "GET") return json({ text: await memoryText(env, e.channel, `${e.title}\n${e.context ?? ""}`, { selfKey: key }) });
    // The learning loop (phase 6, stage 13) again by hand, e.g. after the founder fixed the ICP sheet. Proposes only.
    if (sub === "learnloop" && m === "POST") { if (!e.meta?.stability) return json({ error: "The learning loop is for Stability episodes." }, 400); return json(await proposeIcpUpdates(env, key)); }
    if (sub === "learn" && m === "POST") { if (e.meta?.stage !== "approved") return json({ error: "Only approved episodes are learned from." }, 400); return json(await learnEpisode(env, key)); }

    // Store the approved edition before updating Airtable. A sync retry uses the same edition.
    if (sub === "approve" && m === "POST") {
      const b = await body<{ version?: number; edition?: string; revision?: string; files?: Record<string, string>; assets?: string[] }>(req);
      const prior = e.meta.production as { id: string; version: number; at: string; files: string[]; titles: string[]; synced?: boolean } | undefined;
      const link = (id: string) => url.origin + "/api/episodes/" + key + "/final?edition=" + id + "&ch=" + e.channel;
      let edition = prior;
      if (b.files) {
        if (e.progress !== DESK_IDS.indexOf("you2") && e.progress !== DESK_IDS.length || ["running","pausing"].includes(e.run_status)) return json({ error: "Finish the script and Packaging before approving." }, 409);
        const history = await env.FILES.get(histKey(key));
        if (!history || b.revision !== history.etag) return json({ error: "The script changed after you reviewed it. Reload before approving." }, 409);
        const h = history ? await history.json<{ HIST?: { snap: Snap }[]; cur?: number }>() : null;
        const snap = h?.HIST?.[h.cur ?? h.HIST.length - 1]?.snap;
        if (snap) {
          try {
            requireCurrentHandoff(snap.approvedBrief?.md ?? "",{scopeBrief:snap.scriptScopeBrief,handoffVersion:snap.scriptHandoffVersion},"Script");
            requireCurrentHandoff(snap.approvedBrief?.md ?? "",await getOutput(env,key,"pack"),"Final packaging");
          } catch (error) { return json({error:String((error as Error).message)},409); }
        }
        const sc = snap ? scriptText(snap) : null;
        const pack = await getOutput<{ script?: string; titles?: [string,string][]; thumbs?: string[]; hooks?: string[] }>(env,key,"pack");
        if (!snap || !sc?.blocks.some(row => row.md.trim()) || b.version !== snap.version) return json({ error: "Save the current script before approving this edition." }, 409);
        if (/\[(?:W\d+|confirm|needs research|needs source|your story)\b/i.test(sc.text)) return json({ error: "Resolve the remaining research or story placeholders first." }, 409);
        const rejected = new Set(Object.entries(snap.sel ?? {}).filter(([,value])=>value === "skip").map(([key])=>key.split(":")[1]));
        for (const [key,dropped] of Object.entries(snap.drop ?? {})) if (dropped) rejected.add(key.split(":")[1]);
        const checked = await getOutput<{facts?: {id:string;status:string}[]; yours?: Record<string,{status:string}>}>(env,key,"fact");
        for (const f of checked?.facts ?? []) if (f.status === "Dropped") rejected.add(f.id);
        for (const [id,f] of Object.entries(checked?.yours ?? {})) if (f.status === "Dropped") rejected.add(id);
        // Stability mode: an evidence id stands for its card, so citing a skipped card's [E004] is rejected too.
        if ((e.meta as any)?.stability) for (const id of rejectedEvidence(await getOutput<Register>(env,key,"evidence"), rejected)) rejected.add(id);
        if ([...sc.text.matchAll(/\[([A-Z]{1,2}\d+)\]/g)].some(m=>rejected.has(m[1]))) return json({ error: "The script still cites skipped or contradicted research." }, 409);
        if (pack?.script !== sc.text) return json({ error: "Packaging is for a different script. Send the current script to Final again." }, 409);
        const names = ["script.md","script-with-notes.md","sources.md","references.md","assets.md","assets.csv","package.md"];
        if (names.some(name => typeof b.files?.[name] !== "string" || b.files![name].length >= 2_000_000) || !b.files["script.md"].trim()) return json({ error: "The production files are incomplete." }, 400);
        const markdown = (withNotes: boolean) => `# ${key} · ${e.title}\n\n_Script v${snap.version} · ${e.meta.show || "To decide"}_\n\n` + sc.blocks.map((row,i) => {
          const lines = row.md.split("\n").filter(line=>withNotes || !line.trim().startsWith("//"));
          return `## ${i+1} · ${row.name}\n\n` + lines.map(line=>withNotes ? line : line.replace(/@(image|video|link|file|get|parallel)\b[ \t]*([^@\n\[]*)/gi,"").trimEnd()).join("\n");
        }).join("\n\n") + "\n";
        const headings: [string,string[]][] = [["Titles",(pack.titles ?? []).map(([title])=>title)],["Thumbnail text",pack.thumbs ?? []],["Spoken hooks",pack.hooks ?? []]];
        const canonical = {...b.files,"script.md":markdown(false),"script-with-notes.md":markdown(true),"package.md":"# Package\n\n" + headings.map(([title,items])=>`## ${title}\n\n` + items.map(item=>"- " + item).join("\n")).join("\n\n") + "\n"} as Record<string,string>;
        const files = names.map(name => [name,canonical[name]] as const);
        const assets = [...new Set((Array.isArray(b.assets) ? b.assets : []).filter(name => typeof name === "string" && /^[\w.-]{1,120}$/.test(name)))].slice(0,20);
        const prefix = "final/" + e.channel + "/" + key + "/";
        const objects = await Promise.all(assets.map(async name => {
          const file = await env.FILES.get(prefix + "assets/" + name);
          return {name,file};
        }));
        if (objects.some(({file}) => !file)) return json({ error: "A selected asset could not be saved. Try again." }, 409);
        const signature = JSON.stringify([b.version,files,objects.map(({name,file})=>[name,file?.etag])]);
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
        const id = Array.from(new Uint8Array(hash), byte=>byte.toString(16).padStart(2,"0")).join("").slice(0,24);
        const dir = prefix + "editions/" + id + "/";
        edition = prior?.id === id ? prior : undefined;
        if (!edition) {
          await Promise.all([
            ...files.map(([name, text]) => env.FILES.put(dir+name,text,{httpMetadata:{contentType:name.endsWith(".csv") ? "text/csv; charset=utf-8" : "text/markdown; charset=utf-8"}})),
            ...objects.map(({name,file}) => env.FILES.put(dir+"assets/"+name,file!.body,{httpMetadata:file!.httpMetadata})),
          ]);
          edition = {id,version:b.version!,at:new Date().toISOString(),files:[...names,...assets.map(name=>"assets/"+name)],titles:(pack.titles || []).map(([title])=>title)};
          await env.FILES.put(dir+"manifest.json",JSON.stringify({id,version:edition.version,at:edition.at,files:edition.files}));
          const updated = await env.DB.prepare("UPDATE episodes SET progress = ?, run_status = 'done', run_note = 'Approved', meta = json_set(meta, '$.stage', 'approved', '$.gate', 'pass', '$.production', json(?)), updated_at = datetime('now') WHERE key = ? AND progress = ? AND run_status NOT IN ('running','pausing') AND COALESCE(json_extract(meta,'$.production.id'),'') = ?")
            .bind(DESK_IDS.length,JSON.stringify(edition),key,e.progress,prior?.id || "").run();
          if (!updated.meta.changes) return json({ error: "This episode changed during approval. Reload before trying again." }, 409);
          ctx.waitUntil(learnEpisode(env,key,snap).catch(x=>console.warn("memory failed",key,String(x))));
          // Stability mode (phase 6): libraries, hook verdicts and corrections, and the ICP proposals. Off: returns at once.
          if (e.meta?.stability) ctx.waitUntil(afterApproval(env,key,snap).catch(x=>console.warn("stage 13 failed",key,String(x))));
        }
      }
      if (!edition || e.progress !== DESK_IDS.length && !b.files) return json({ error: "Save an approved production edition first." }, 409);
      if (b.edition && b.edition !== edition.id) return json({ error: "A newer edition is approved. Reload to sync it." }, 409);
      if (key.startsWith("OAS-") && b.files) await fileFinalScript(env, key, e.channel).catch(x => console.warn("final script library failed", key, String(x)));
      const at = await writeApproval(env, {key, link:link(edition.id), date:istDay(new Date(edition.at)), titles:edition.titles}).catch(x => ({ok:false,note:"Airtable failed: " + String(x).slice(0,160)}));
      await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.production.synced', json(?)) WHERE key = ? AND json_extract(meta, '$.production.id') = ?").bind(JSON.stringify(at.ok),key,edition.id).run();
      return json({ok:true,airtable:at,edition:{id:edition.id,version:edition.version,url:link(edition.id)}});
    }

    // The page's own model calls (Writer drafts, Polish, parallel check, loglines) come here instead of the artifact's sampler.
    // The Fact checker's prompts go to Haiku, everything else to the desk models below (no Opus). Cost lands on the episode.
    if (sub === "sample" && m === "POST") {
      const b = await body<{ prompt?: string; tier?: string; json?: boolean }>(req);
      const prompt = String(b.prompt ?? "");
      if (!prompt.trim()) return json({ error: "The page sent an empty request." }, 400);
      if (prompt.length > 120000) return json({ error: `The request is too long (${prompt.length} characters, the limit is 120000). Shorten the dossier and try again.` }, 400);
      const check = /^\s*You are the Fact checker/.test(prompt);
      let what = check ? "parallel check" : /polish one block/i.test(prompt) ? "polish" : /write one block/i.test(prompt) ? "writer draft" : /short-video script update/i.test(prompt) ? "writer update" : "page ask";
      const writer = what === "writer update";
      // Stability mode (phase 4): the Stability Writer's first draft (spec stage 9) is a whole script, not a patch list,
      // so it gets its own label, the script model and more room. Only a Stability episode can send this marker.
      const stabDraft = !!(e.meta as any)?.stability && !writer && /^Stability script draft\b/m.test(prompt);
      if (stabDraft) what = "stability writer";
      const model = writer || stabDraft ? (b.tier === "deepseek" ? env.MODEL_DRAFT : env.MODEL_SCRIPT) : check ? env.MODEL_CHECK : env.MODEL_WRITE;
      const accepts = writer ? (text: string, cut: boolean) => {
        if (cut) return false;
        try {
          const patch = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")).patches;
          return Array.isArray(patch) && patch.every(x => x && Number.isInteger(x.id) && typeof x.from === "string" && typeof x.to === "string");
        } catch { return false; }
      } : undefined;
      try {
        const editorial = writer || stabDraft || what === "writer draft" || what === "polish";
        const context: Ctx = { env, ep:e, ch:{}, note:"", get:d => getOutput(env,key,d) };
        const snap = editorial ? await snapOf(context) : {};
        if (writer || stabDraft) for (const parent of ["news","struct","assets"] as DeskId[]) {
          requireCurrentHandoff(snap.approvedBrief?.md ?? "",await context.get(parent),parent);
        }
        const brief = editorial && (await approvedResearchBrief(context,snap)).text;
        // Stability mode: the stage-0 rules and the channel rule go into every writing prompt too (phase 4).
        const system = (editorial ? [RESEARCH_SCOPE,exclusionRules(snap),(e.meta as any)?.stability ? stabilityRules(e.channel) : ""].filter(Boolean).join("\n\n") : "Follow the instructions in the user message exactly.") + (b.json ? " Return only the JSON asked for." : "");
        const user = brief ? `APPROVED BRIEF:\n${brief}\n\nSCRIPT TASK:\n${prompt}` : prompt;
        const r = await complete(env, { episode: key, what, system, user, model, maxTokens: writer ? 2200 : stabDraft ? 7000 : 3000, accepts, fallback: (writer || stabDraft) && model !== env.MODEL_DRAFT ? env.MODEL_DRAFT : undefined });
        const value = b.json ? parseJson(r.text) : undefined;
        if (writer && value && typeof value === "object" && "patches" in value && Array.isArray(value.patches)) {
          value.patches = value.patches.filter(patch => !excludesContent(snap,patch?.to));
        }
        return json({ text: r.text, model: r.model, value });
      } catch (x) {
        console.error("sample failed", what, String(x));
        return json({ error: `The ${what === "writer update" ? "Writer" : "model"} failed: ${String((x as Error)?.message ?? x).slice(0, 300)}` }, 502);
      }
    }
  }

  // The Board: the channel's Airtable table. GET is the last pull (the cron pulls every 15 minutes), sync pulls now.
  if (p === "/api/board" && m === "GET") return json(await getBoard(env, chKey));
  if (p === "/api/board/sync" && m === "POST") return json(await pull(env, chKey));
  if (p === "/api/board/columns" && m === "POST") return json(await addDeskColumns(env, chKey));
  if (p === "/api/board/edit" && m === "PUT") {
    const b = await body<{ key?: string; rec?: string; field?: string; value?: string }>(req);
    const field = b.field === "context" ? "context" : b.field === "title" ? "title" : null, value = String(b.value ?? "").trim();
    if (!field || (field === "title" && !value)) return json({ error: "Need a field (title or context) and, for a headline, some text." }, 400);
    if (b.key && !KEY.test(b.key)) return json({ error: "Bad key." }, 400);
    if (b.rec && !/^rec[A-Za-z0-9]{14}$/.test(b.rec)) return json({ error: "Bad record id." }, 400);
    const r = await editField(env, chKey, { key: b.key, rec: b.rec, field, value: value.slice(0, field === "title" ? 200 : 4000) });
    return r.ok ? json(r) : json({ error: r.note }, 400);
  }
  if (p === "/api/board/start" && m === "POST") {
    const b = await body<{ rec?: string }>(req);
    if (!/^rec[A-Za-z0-9]{14}$/.test(String(b.rec))) return json({ error: "Bad record id." }, 400);
    const key = await startFromRecord(env, chKey, String(b.rec));
    await start(env, key);
    return json({ key });
  }

  // References library: save one you marked Use; list them all.
  if (p === "/api/library/refs" && m === "POST") {
    const b = await body<{ episode?: string; ref?: { name?: string } }>(req);
    if (!b.ref?.name || !KEY.test(String(b.episode))) return json({ error: "Need episode and ref.name." }, 400);
    return json(await saveRef(env, String(b.episode), b.ref as { name: string }, String(b.episode).split("-")[0]));
  }
  if (p === "/api/library/refs" && m === "GET") return json({ refs: await listRefs(env, chKey) });

  // Founder memory, per channel: the panel lists it; delete drops an episode or turns a learned line off.
  if (p === "/api/memory" && m === "GET") return json(await memoryList(env, chKey));
  if (p === "/api/memory/forget" && m === "POST") return json(await memoryForget(env, chKey, await body<{ episode?: string; pattern?: string; briefAdd?: string }>(req)));

  // Draft a profile and How the desks think from your description (nothing is saved).
  if (p === "/api/channel/draft" && m === "POST") {
    const b = await body<{ about?: string }>(req), ch = await getChannel(env, chKey);
    if (!String(b.about ?? "").trim()) return json({ error: "Describe the channel first." }, 400);
    const { key: _k, name: _n, lens: _l, ...profile } = ch;
    return json(await draftChannel(env, { key: chKey, name: ch.name, about: String(b.about).slice(0, 6000), profile }));
  }

  // Channel switches the page toggles (Ask Opus automatically).
  if (p === "/api/channel" && m === "PUT") {
    const b = await body<{ autoOpus?: boolean; airtableUrl?: string; profile?: Record<string, any>; lens?: Record<string, any> | null; name?: string }>(req);
    const ch = await getChannel(env, chKey), { key: _k, name: _n, ...profile } = ch;
    // Edit profile and How the desks think. Only these fields; a null lens goes back to the built-in one.
    // dmReady (Stability mode, phase 4): resources ready to send by comment DM; the comment-keyword CTA is pending until listed.
    // anchors (Stability mode, phase 5): the founder's anchor headlines, edited only on the Headline Desk screen.
    // freshMonths (Stability mode, phase 6): the reuse libraries' freshness window, edited only on the Reuse library screen.
    const P = ["northStar", "position", "message", "icp", "notIcp", "voice", "ctas", "formulas", "about", "dmReady", "anchors"];
    // V2 channel plan (F1): logline, pillars, offers, exclusions. Cleaned here; the page may send offers as objects.
    if (b.profile?.logline !== undefined) profile.logline = String(b.profile.logline).replace(/\s+/g, " ").trim().slice(0, 300);
    if (b.profile?.pillars !== undefined) profile.pillars = (Array.isArray(b.profile.pillars) ? b.profile.pillars : []).map((x: unknown) => String(x).trim().slice(0, 120)).filter(Boolean).slice(0, 3);
    if (b.profile?.exclusions !== undefined) profile.exclusions = (Array.isArray(b.profile.exclusions) ? b.profile.exclusions : []).map((x: unknown) => String(x).trim().slice(0, 200)).filter(Boolean).slice(0, 12);
    if (b.profile?.offers !== undefined) profile.offers = cleanOffers(b.profile.offers);
    if (b.profile) for (const k of P) if (b.profile[k] !== undefined) profile[k] = b.profile[k];
    if (b.profile?.freshMonths !== undefined) profile.freshMonths = freshMonths({ freshMonths: b.profile.freshMonths });
    // spine (Stability mode, phase 4b): "oas" | "pgs". Only a valid value is ever saved; a channel that never set it keeps
    // the code default (PGS → pgs), so no empty field is written onto an existing channel.
    if (b.profile?.spine !== undefined) { const v = cleanSpine(b.profile.spine); if (v) profile.spine = v; }
    if (b.lens !== undefined) { if (b.lens) profile.lens = b.lens; else delete profile.lens; }
    if (b.name && String(b.name).trim()) await env.DB.prepare("UPDATE channels SET name = ? WHERE key = ?").bind(String(b.name).trim().slice(0, 80), chKey).run();
    if (typeof b.autoOpus === "boolean") profile.autoOpus = b.autoOpus;
    if (b.airtableUrl !== undefined) {
      const t = parseUrl(b.airtableUrl);
      if (!t) return json({ error: "That isn't an Airtable table link (it should have app… and tbl… in it)." }, 400);
      profile.airtable = { ...(profile.airtable ?? {}), url: `https://airtable.com/${t.base}/${t.table}` };
    }
    await env.DB.prepare("UPDATE channels SET profile = ?, updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify(profile), chKey).run();
    return json({ ok: true });
  }

  // The ICP Library (Stability pipeline): the channel's sheets, one per sub-niche. Draft saves nothing.
  if (p === "/api/icp" && m === "GET") {
    // Phase 6: the learning loop's open proposals ride along only when there are any (the reply is otherwise unchanged).
    const proposals = await listProposals(env, chKey);
    return json({ sheets: await listSheets(env, chKey), fields: ICP_FIELDS, statuses: ICP_STATUS, ...(proposals.length ? { proposals } : {}) });
  }
  const pm = p.match(/^\/api\/icp\/proposals\/(\d+)$/);
  if (pm && m === "POST") {
    const b = await body<{ accept?: boolean }>(req);
    try { return json({ ok: true, ...(await decideProposal(env, chKey, Number(pm[1]), b.accept === true)) }); }
    catch (x) { return json({ error: String((x as Error).message ?? x).slice(0, 300) }, 400); }
  }
  // The reuse libraries (phase 6): browse and remove, per channel. Removing hides the row from every desk for good.
  if (p === "/api/libraries" && m === "GET") {
    const ch = await getChannel(env, chKey), lib = await listLibrary(env, chKey, freshDays(ch));
    return lib ? json({ ...lib, freshMonths: freshMonths(ch) }) : json({ error: "The libraries aren't set up yet (migration 0016)." }, 503);
  }
  const lm = p.match(/^\/api\/libraries\/(evidence_items|case_library|metric_library|pattern_library)\/(\d+)$/);
  if (lm && m === "DELETE") return (await removeLibraryItem(env, chKey, lm[1], Number(lm[2]))) ? json({ ok: true }) : json({ error: "No such library item." }, 404);
  if (p === "/api/icp/draft" && m === "POST") {
    const b = await body<{ name?: string; about?: string }>(req), name = String(b.name ?? "").trim().slice(0, 120), about = String(b.about ?? "").trim().slice(0, 6000);
    if (!name || !about) return json({ error: "Name the sub-niche and describe it first." }, 400);
    try { return json({ draft: await draftSheet(env, chKey, chPlanText(await getChannel(env, chKey)), { name, about }) }); }
    catch (x) { return json({ error: `The draft didn't come back: ${String((x as Error).message ?? x).slice(0, 200)}` }, 502); }
  }
  // The ICP sheet researcher (spec stage 2): researches the sheet as it is in the editor and returns it merged. Saves nothing.
  if (p === "/api/icp/research" && m === "POST") {
    const b = await body<{ id?: number; name?: string; fields?: unknown; language?: unknown; conflicts?: unknown; deep?: boolean }>(req);
    const name = String(b.name ?? "").trim().slice(0, 120);
    if (!name) return json({ error: "Name the sub-niche first." }, 400);
    if (!env.SERPER_API_KEY) return json({ error: "SERPER_API_KEY isn't set, so nothing was searched. The sheet is unchanged." }, 400);
    const sheet = { id: Number(b.id) || undefined, name, fields: cleanFields(b.fields), language: (Array.isArray(b.language) ? b.language : []).map((x) => String(x).trim()).filter(Boolean).slice(0, 40), conflicts: cleanConflicts(b.conflicts) };
    try { return json({ result: await researchSheet(env, chKey, chPlanText(await getChannel(env, chKey)), sheet, { deep: b.deep === true }), budget: ICP_BUDGET }); }
    catch (x) { return json({ error: String((x as Error).message ?? x).slice(0, 400) }, 502); }
  }
  if (p === "/api/icp" && m === "PUT") {
    try { return json({ sheet: await saveSheet(env, chKey, await body(req)) }); }
    catch (x) { return json({ error: String((x as Error).message ?? x) }, 400); }
  }
  const im = p.match(/^\/api\/icp\/(\d+)$/);
  if (im && m === "GET") { const sh = await getSheet(env, chKey, Number(im[1])); return sh ? json({ sheet: sh }) : json({ error: "No such ICP sheet." }, 404); }
  if (im && m === "DELETE") return (await deleteSheet(env, chKey, Number(im[1]))) ? json({ ok: true }) : json({ error: "No such ICP sheet." }, 404);

  // The Headline Intelligence Desk (Stability pipeline, phase 5): a channel-level screen, never inside an episode run.
  // Airtable is read only here; the one write is the founder's "Write to Airtable" (confirm: true), a NEW row.
  if (p === "/api/headlines" && m === "GET") {
    return json({ candidates: await listCandidates(env, chKey), modes: MODES, labels: MODE_LABEL, statuses: STATUSES, counts: COUNTS, budget: HEADLINE_BUDGET, airtable: await boardRows(env, chKey), serper: !!env.SERPER_API_KEY });
  }
  if (p === "/api/headlines/record" && m === "GET") {
    const rec = url.searchParams.get("rec") ?? "";
    if (!/^rec[A-Za-z0-9]{14}$/.test(rec)) return json({ error: "Bad record id." }, 400);
    try { const r = await readRecord(env, chKey, rec); return r ? json({ record: r }) : json({ record: null, note: "Airtable isn't connected here. Paste the headline instead." }); }
    catch (x) { return json({ error: `Couldn't read the record: ${String((x as Error).message ?? x).slice(0, 200)}` }, 502); }
  }
  if (p === "/api/headlines/run" && m === "POST") {
    const b = await body<{ mode?: string; count?: number; sheet?: number | null; rec?: string; headline?: string; topic?: string; direction?: string }>(req);
    const mode = String(b.mode) as Mode;
    if (!MODES.includes(mode)) return json({ error: `Pick a mode: ${MODES.join(", ")}.` }, 400);
    let source = null;
    if (b.rec) {
      if (!/^rec[A-Za-z0-9]{14}$/.test(String(b.rec))) return json({ error: "Bad record id." }, 400);
      try { source = await readRecord(env, chKey, String(b.rec)); } catch (x) { return json({ error: `Couldn't read the Airtable record: ${String((x as Error).message ?? x).slice(0, 200)}` }, 502); }
      if (!source) return json({ error: "Airtable isn't connected here. Paste the headline instead." }, 400);
    }
    const ch = await getChannel(env, chKey), rows = (await boardRows(env, chKey)).rows.filter((r) => r.rec !== b.rec);
    try { return json(await runHeadlineDesk(env, ch, channelText(ch), { mode, count: Number(b.count) || 5, sheet: b.sheet == null || b.sheet === ("" as any) ? null : Number(b.sheet), source, headline: String(b.headline ?? ""), topic: String(b.topic ?? ""), direction: String(b.direction ?? "") }, await gateRefs(env, chKey, rows))); }
    catch (x) { return json({ error: String((x as Error).message ?? x).slice(0, 400) }, 502); }
  }
  const hm = p.match(/^\/api\/headlines\/(\d+)(?:\/(develop|airtable))?$/);
  if (hm) {
    const id = Number(hm[1]), sub = hm[2], c = await getCandidate(env, chKey, id);
    if (!c) return json({ error: "No such candidate." }, 404);
    if (!sub && m === "PUT") {
      const rows = (await boardRows(env, chKey)).rows.filter((r) => r.rec !== c.source_rec);
      try { return json({ candidate: await updateCandidate(env, chKey, id, await body(req), await gateRefs(env, chKey, rows)) }); }
      catch (x) { return json({ error: String((x as Error).message ?? x) }, 400); }
    }
    // "Develop this episode": a new LOCAL episode, Stability mode on, the ICP sheet chosen, the record in its context
    // and meta (the Brief and the ICP Reality card read it). It doesn't start the run and writes nothing to Airtable.
    if (sub === "develop" && m === "POST") {
      if (c.rejected) return json({ error: "It's rejected. Bring it back first." }, 409);
      if (c.episode) return json({ error: `Already developed: ${c.episode}.` }, 409);
      if (c.status !== "founder_approved") return json({ error: "Approve it first." }, 409);
      if (!c.gate.pass) return json({ error: "It fails the quality gate. Edit it first." }, 409);
      // Claim it first, so a double click can't make two episodes.
      const claim = await env.DB.prepare("UPDATE headline_candidates SET episode = 'making' WHERE id = ? AND channel = ? AND episode IS NULL").bind(id, chKey).run();
      if (!claim.meta.changes) return json({ error: "It's being developed already." }, 409);
      try {
        const r = c.record, sheet = r.sheet?.id && (await getSheet(env, chKey, r.sheet.id)) ? r.sheet.id : null;
        const context = [`From the Headline Desk: candidate H${id} (${MODE_LABEL[c.mode] ?? c.mode}). Evidence status: ${r.evidence_status}; the research checks it.`,
          c.source_headline && c.source_headline !== c.headline ? `Original headline (kept as written${c.source_rec ? `, Airtable ${c.source_rec}` : ""}): ${c.source_headline}` : "",
          r.logline && `Logline: ${r.logline}`, r.what && `What: ${r.what}`, r.why && `Why: ${r.why}`, r.how && `How: ${r.how}`, r.missing_knowledge && `The gap: ${r.missing_knowledge}`, r.direction && `Founder direction: ${r.direction}`].filter(Boolean).join("\n");
        // A key no Airtable row already carries (a typed-in key would let the next pull link and overwrite it).
        const taken = new Set((await boardRows(env, chKey)).rows.map((x) => x.key).filter(Boolean));
        const mx = await env.DB.prepare("SELECT MAX(CAST(SUBSTR(key, ?) AS INTEGER)) AS n FROM episodes WHERE key LIKE ?").bind(chKey.length + 2, `${chKey}-%`).first<{ n: number | null }>();
        let n = (mx?.n ?? 100) + 1; while (taken.has(`${chKey}-${n}`)) n++;
        const key = await createEpisode(env, { channel: chKey, key: `${chKey}-${n}`, title: c.headline, context, meta: { slot: "Not scheduled", stability: true, icp: sheet, intel: { candidate: id, mode: c.mode, direction: r.direction, at: new Date().toISOString(), record: r } } });
        await markDeveloped(env, chKey, id, key);
        return json({ key, candidate: await getCandidate(env, chKey, id) });
      } catch (x) {
        await env.DB.prepare("UPDATE headline_candidates SET episode = NULL WHERE id = ? AND episode = 'making'").bind(id).run();
        return json({ error: String((x as Error).message ?? x).slice(0, 300) }, 500);
      }
    }
    // The founder's explicit write-back, behind a confirm on the page: a NEW Airtable row; the original is never changed.
    if (sub === "airtable" && m === "POST") {
      const b = await body<{ confirm?: boolean }>(req);
      if (b.confirm !== true) return json({ error: "Confirm the write first." }, 400);
      if (c.rejected || !["founder_approved", "script_production"].includes(c.status)) return json({ error: "Only an approved headline can go to Airtable." }, 409);
      if (c.airtable_rec) return json({ error: `Already in Airtable (${c.airtable_rec}).` }, 409);
      const r = c.record, context = [r.logline && `Logline: ${r.logline}`, r.what && `What: ${r.what}`, r.why && `Why: ${r.why}`, r.how && `How: ${r.how}`, `From the Headline Desk, candidate H${id}${c.source_rec ? ` (parent record ${c.source_rec})` : ""}. Evidence status: ${r.evidence_status}.`].filter(Boolean).join("\n");
      const w = await writeCandidateRow(env, chKey, { headline: c.headline, context: context.slice(0, 4000) }).catch((x) => ({ ok: false, note: `Airtable failed: ${String(x).slice(0, 160)}` } as { ok: boolean; rec?: string; note: string }));
      if (w.ok && w.rec) await markWritten(env, chKey, id, w.rec);
      return w.ok ? json({ ...w, candidate: await getCandidate(env, chKey, id) }) : json({ error: w.note }, 400);
    }
  }

  if (p === "/api/usage" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT day, episode, model, COUNT(*) AS calls, SUM(input_tokens) AS input, SUM(output_tokens) AS output, ROUND(SUM(usd), 4) AS usd FROM ai_usage GROUP BY day, episode, model ORDER BY day DESC LIMIT 200").all();
    return json({ rows: results, inr: Number(env.INR_PER_USD) || 88 });
  }

  return json({ error: "Not found" }, 404);
}

const parseOr = (t: string) => { try { return JSON.parse(t); } catch { return {}; } };

/** OAS: the approved script goes to R2 (final/<channel>/<key>/script.md + script.json) and each block into the vector library. */
async function fileFinalScript(env: Env, key: string, channel: string): Promise<void> {
  const o = await env.FILES.get(histKey(key));
  const h = o ? await o.json<{ HIST?: { snap: Snap }[]; cur?: number }>() : null;
  const snap = h?.HIST?.[h.cur ?? h.HIST.length - 1]?.snap;
  if (!snap) return;
  const sc = scriptText(snap);
  const blocks = sc.blocks.filter(r => r.md.trim());
  if (!blocks.length) return;
  const dir = "final/" + channel + "/" + key + "/";
  await env.FILES.put(dir + "script.md", sc.text, { httpMetadata: { contentType: "text/markdown; charset=utf-8" } });
  await env.FILES.put(dir + "script.json", JSON.stringify({ key, blocks }, null, 1), { httpMetadata: { contentType: "application/json" } });
  for (let i = 0; i < blocks.length; i += 20) {
    const chunk = blocks.slice(i, i + 20);
    const emb: any = await env.AI.run("@cf/baai/bge-base-en-v1.5" as any, { text: chunk.map(r => `${r.name}: ${r.md}`.slice(0, 2000)) } as any);
    await env.REFS.upsert(chunk.map((r, j) => ({ id: `script:${channel}:${key}:${i + j + 1}`, values: emb.data[j], namespace: channel,
      metadata: { channel, episode: key, kind: "script_beat", beat: r.name, category: "script", text: r.md.slice(0, 3000) } })));
  }
  // The facts the founder kept (Use) in this episode's research go to the reusable library, approved, once per fact id.
  const f = await getOutput<{ facts?: { id: string; status?: string; finding: string; src?: string }[] }>(env, key, "fact").catch(() => null);
  const sel: Record<string, string> = (snap as any).sel ?? {};
  const kept = (f?.facts ?? []).filter(x => sel[`facts:${x.id}`] === "use" && !snap.drop?.[`facts:${x.id}`] && x.status !== "Dropped");
  for (const x of kept.slice(0, 80)) {
    const fid = `K-${x.id}`, claim = String(x.finding).slice(0, 2000);
    const r = await env.DB.prepare(`INSERT INTO kb_filings (channel, episode, fid, kind, layer, category, claim, excerpt, url, source_tier, grade, verified, tags, expires, status)
        VALUES (?, ?, ?, 'kept_fact', 'episode', 'research', ?, ?, ?, 'research', 'finding', ?, '[]', NULL, 'approved') ON CONFLICT (channel, episode, fid) DO NOTHING`)
      .bind(channel, key, fid, claim, String(x.status ?? ""), String(x.src ?? "").slice(0, 500), x.status === "Verified" ? 1 : 0).run();
    if (!r.meta.changes) continue;
    const emb: any = await env.AI.run("@cf/baai/bge-base-en-v1.5" as any, { text: [`kept_fact: ${claim}`] } as any);
    const vid = `kb:${channel}:${key}:${fid}`;
    await env.REFS.upsert([{ id: vid, values: emb.data[0], namespace: channel, metadata: { channel, episode: key, kind: "kept_fact", category: "research" } }]);
    await env.DB.prepare("UPDATE kb_filings SET vector_id = ? WHERE channel = ? AND episode = ? AND fid = ?").bind(vid, channel, key, fid).run();
  }
}
