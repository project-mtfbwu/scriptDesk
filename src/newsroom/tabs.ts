/**
 * A tab = its head (one dossier) + its blocks on Haiku (founder's design, 2026-12-21).
 *
 *  parent dossier (Tab 1 approved) ──► Research 1 ──► founder gate ──► Research 2 (gap-only) ──► Story ──► Assets
 *
 * The head writes the tab's dossier; each block then reorganises only its slice of it (runBlock with `dossier`), in the
 * order the cards consume each other. A block whose input block is waiting on the founder waits too; independent blocks
 * carry on. Approving a tab files the items its blocks relied on into the channel's library (REFS), so the next
 * episode's parent dossier starts from them, and starts the next tab.
 */
import { getEpisode } from "../store";
import { cardsFor } from "./cards";
import { dossierKey, STAGE_ORDER } from "./dossier";
import { assemblePacket, runBlock, type DossierSlice } from "./engine";
import type { Filing } from "./tools";

const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** Tabs that stop for the founder before the next one starts. */
export const GATES = new Set(["research1"]);

async function latestDossier(env: Env, episode: string, stage: string): Promise<any> {
  const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ? AND status = 'passed'").bind(episode, `${stage}:head`).first<{ v: number | null }>();
  return v?.v ? env.FILES.get(dossierKey(episode, stage, v.v)).then((o) => o?.json<any>()).catch(() => null) : null;
}

/** One block's slice: the ids the tab head listed for it, looked up in its own and the parent's filings. */
export async function sliceFor(env: Env, episode: string, stage: string, block: string, dossier: any): Promise<DossierSlice> {
  const parent = stage === "parent" ? null : await latestDossier(env, episode, "parent");
  const all = new Map<string, any>();
  for (const f of [...(parent?.filings ?? []), ...(dossier?.filings ?? [])]) all.set(f.id, f);
  const ids: string[] = dossier?.blocks?.[block] ?? [];
  const items: Filing[] = ids.map((id) => all.get(id)).filter(Boolean).map((f) => ({
    id: f.id, kind: f.kind ?? "fact", claim: f.claim, excerpt: f.excerpt ?? "", url: f.url ?? "", source_tier: "llm",
    grade: f.grade === "finding" ? "finding" : "lead", verified: f.grade === "finding", tags: f.tags ?? [] }));
  const ctx = dossier?.context && Object.values(dossier.context).some(Boolean) ? dossier.context : parent?.context ?? {};
  return { items, context: `${Object.entries(ctx).map(([k, v]) => `${k}: ${cut(v, 600)}`).join("\n")}${dossier?.gaps?.length ? `\nKnown gaps: ${cut(JSON.stringify(dossier.gaps), 600)}` : ""}` };
}

/** Runs one block of a tab from the tab's dossier. Returns its status. */
export async function runTabBlock(env: Env, episode: string, stage: string, version: number, blockId: string): Promise<{ block: string; status: string; usd?: number; askId?: number }> {
  const e = await getEpisode(env, episode);
  const card = cardsFor(stage).find((c) => c.id === blockId);
  if (!e || !card) throw new Error(`No block ${blockId} in ${stage} for ${episode}`);
  const dossier = await env.FILES.get(dossierKey(episode, stage, version)).then((o) => o?.json<any>()).catch(() => null);
  const mark = (status: string, step: string) => env.DB.prepare(`INSERT INTO block_runs (episode, stage, block, version, status, step, tries, usd, output) VALUES (?, ?, ?, ?, ?, ?, 0, 0, '{}')
    ON CONFLICT (episode, stage, block, version) DO UPDATE SET status = excluded.status, step = excluded.step, updated_at = datetime('now')`).bind(episode, stage, blockId, version, status, step).run();
  if (dossier?.simple_pass) { await mark("skipped", "simple pass: nothing left open"); return { block: blockId, status: "skipped" }; }
  // Wait for an input block of this tab that is not settled (passed or skipped by the founder).
  const { results } = await env.DB.prepare("SELECT block, status FROM block_runs WHERE episode = ? AND stage = ? AND version = ?").bind(episode, stage, version).all<any>();
  const state = new Map(results.map((r) => [r.block, r.status]));
  const blocked = card.consumes.filter((x) => cardsFor(stage).some((c) => c.id === x) && !["passed", "skipped"].includes(String(state.get(x))));
  if (blocked.length) { await mark("waiting", `waiting on ${blocked.join(", ")}`); return { block: blockId, status: "waiting" }; }
  const packet = await assemblePacket(env, episode, stage, version);
  const slice = await sliceFor(env, episode, stage, blockId, dossier);
  const r = await runBlock(env, { episode, channel: e.channel, version, card, packet, dossier: slice });
  return { block: blockId, status: r.status, usd: r.usd, askId: r.askId };
}

/** After a tab's blocks: stop at a gate, or start the next tab. */
export async function nextTab(env: Env, episode: string, stage: string): Promise<string | null> {
  if (GATES.has(stage)) return null;
  // A tab with a block still waiting on the founder does not move on; answering it settles the tab (settleTab).
  const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(episode, `${stage}:head`).first<{ v: number | null }>();
  const { results } = await env.DB.prepare("SELECT status FROM block_runs WHERE episode = ? AND stage = ? AND version = ? AND block NOT LIKE '%:head'").bind(episode, stage, v?.v ?? 0).all<any>();
  if (results.some((r) => !["passed", "skipped"].includes(r.status))) return null;
  const next = STAGE_ORDER[STAGE_ORDER.indexOf(stage) + 1];
  if (!next) return null;
  return startTab(env, episode, next);
}

export async function startTab(env: Env, episode: string, stage: string, note?: string): Promise<string> {
  // A new run of a tab replaces the old one: its open Ask Anjay cards no longer apply.
  await env.DB.prepare("UPDATE asks SET status = 'superseded' WHERE episode = ? AND stage = ? AND status = 'open'").bind(episode, stage).run();
  const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(episode, `${stage}:head`).first<{ v: number | null }>();
  const inst = await env.TAB1.create({ params: { key: episode, version: (v?.v ?? 0) + 1, tab: stage, ...(note ? { note } : {}) } });
  return inst.id;
}

/**
 * The founder approves a tab: every item its passed blocks relied on (their "because" ids and the dossier items they
 * were given) is approved and embedded in the channel's library, so later episodes reuse it; then the next tab starts.
 */
export async function approveTab(env: Env, episode: string, stage: string): Promise<{ approved: number; next: string | null }> {
  const e = await getEpisode(env, episode);
  if (!e) throw new Error(`No episode ${episode}`);
  const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(episode, `${stage}:head`).first<{ v: number | null }>();
  if (!v?.v) throw new Error(`${stage} has not run yet.`);
  const { results } = await env.DB.prepare("SELECT block, status, chain FROM block_runs WHERE episode = ? AND stage = ? AND version = ? AND block NOT LIKE '%:head'").bind(episode, stage, v.v).all<any>();
  const open = results.filter((r) => !["passed", "skipped"].includes(r.status));
  if (open.length) throw new Error(`Answer these first: ${open.map((r) => `${r.block} (${r.status})`).join(", ")}.`);
  const used = new Set<string>();
  for (const r of results) for (const id of JSON.parse(r.chain || "{}").because ?? []) used.add(String(id));
  const { results: rows } = await env.DB.prepare("SELECT id, fid, kind, claim, excerpt, category FROM kb_filings WHERE channel = ? AND episode = ? AND status = 'pending'").bind(e.channel, episode).all<any>();
  const pick = rows.filter((r) => used.has(r.fid));
  for (let i = 0; i < pick.length; i += 20) {
    const chunk = pick.slice(i, i + 20);
    const emb: any = await env.AI.run("@cf/baai/bge-base-en-v1.5" as any, { text: chunk.map((r) => `${r.kind}: ${r.claim} ${r.excerpt}`.slice(0, 2000)) } as any);
    await env.REFS.upsert(chunk.map((r, j) => ({ id: `kb:${e.channel}:${episode}:${r.fid}`, values: emb.data[j], namespace: e.channel, metadata: { channel: e.channel, episode, kind: r.kind, category: r.category } })));
    for (const r of chunk) await env.DB.prepare("UPDATE kb_filings SET status = 'approved', vector_id = ?, updated_at = datetime('now') WHERE id = ?").bind(`kb:${e.channel}:${episode}:${r.fid}`, r.id).run();
  }
  await env.DB.prepare("UPDATE block_runs SET step = 'approved by founder', updated_at = datetime('now') WHERE episode = ? AND stage = ? AND block = ? AND version = ?").bind(episode, stage, `${stage}:head`, v.v).run();
  const next = STAGE_ORDER[STAGE_ORDER.indexOf(stage) + 1];
  return { approved: pick.length, next: next ? await startTab(env, episode, next) : null };
}

/** After the founder answers an Ask Anjay card: the blocks that were waiting on it run, then the tab moves on if it can. */
export async function waitingBlocks(env: Env, episode: string, stage: string): Promise<{ version: number; blocks: string[] }> {
  const v = await env.DB.prepare("SELECT MAX(version) AS v FROM block_runs WHERE episode = ? AND block = ?").bind(episode, `${stage}:head`).first<{ v: number | null }>();
  const { results } = await env.DB.prepare("SELECT block FROM block_runs WHERE episode = ? AND stage = ? AND version = ? AND status = 'waiting'").bind(episode, stage, v?.v ?? 0).all<any>();
  const waiting = new Set(results.map((r) => r.block));
  return { version: v?.v ?? 0, blocks: cardsFor(stage).map((c) => c.id).filter((id) => waiting.has(id)) };
}
