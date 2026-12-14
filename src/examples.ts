// The founder's examples (Stability pipeline, phase 6; spec `approved_examples`): approved hooks, rejected hooks with
// the founder's reason, and the founder's before/after corrections (a hook they edited, a Writer block they rewrote).
// It EXTENDS the existing journey memory rather than starting a new store (spec "Libraries"): the documents live next
// to the approved journey in R2 (journeys/<channel>/<episode>/examples.json, plus a channel index), and each example
// is one vector in the same Vectorize index (REFS) with metadata kind "example", so recall filters on the metadata
// that is already indexed (channel, kind). Saved only when a Stability episode is approved; recalled by the Hook
// Builder and the Headline Desk as calibration (and the QC review reads the corrections).
// Without Vectorize (local dev, or an outage) everything degrades to the channel index: the newest examples.

import type { Snap } from "./desks2";

const EMBED = "@cf/baai/bge-base-en-v1.5";
const fileKey = (ch: string, ep: string) => `journeys/${ch}/${ep}/examples.json`;
const indexKey = (ch: string) => `journeys/${ch}/examples-index.json`;
const MAX_INDEX = 300;

export type Example = { episode: string; n: number; type: "hook" | "correction"; verdict?: "approved" | "rejected"; text?: string; reason?: string; where?: string; before?: string; after?: string; at: string };
type File = { episode: string; channel: string; saved: string; ids: string[]; items: Example[] };

const str = (v: unknown, max = 1200) => String(v ?? "").replace(/[ \t]+/g, " ").trim().slice(0, max);
const same = (a: unknown, b: unknown) => str(a, 20000).replace(/\s+/g, " ") === str(b, 20000).replace(/\s+/g, " ");
/** What gets embedded: the words the founder judged, with the verdict. */
const embedText = (x: Example) => x.type === "hook" ? `${x.verdict} hook: ${x.text}${x.reason ? ` (why: ${x.reason})` : ""}` : `correction in ${x.where}: before: ${x.before} after: ${x.after}`;

/** The examples one approved Stability episode teaches. Pure, so it can be tested. */
export function examplesOf(episode: string, snap: Snap, hooks: { id: string; narrator?: string; founder?: string; line?: string }[] = []): Example[] {
  const s = snap as any, at = new Date().toISOString(), out: Omit<Example, "n">[] = [];
  const hookWords = (h: any) => h?.narrator && h?.founder ? `${str(h.narrator)}\n${str(h.founder)}` : str(h?.line || h?.narrator);
  // The hook the founder picked (in their final words) is approved; the ones they rejected carry their reason.
  if (s.chosenHook?.text) out.push({ episode, type: "hook", verdict: "approved", text: str(s.chosenHook.text), at });
  for (const [id, r] of Object.entries((s.hookRejects ?? {}) as Record<string, { text?: string; reason?: string }>)) {
    if (r?.text && r?.reason && !same(r.text, s.chosenHook?.text)) out.push({ episode, type: "hook", verdict: "rejected", text: str(r.text), reason: str(r.reason, 400), where: id, at });
  }
  // A hook the founder edited: the Hook Builder's words before, theirs after.
  for (const [key, e] of Object.entries((s.edit ?? {}) as Record<string, Record<string, string>>)) {
    if (!key.startsWith("hook:")) continue;
    const h = hooks.find((x) => key.slice(5).split(" · ")[0] === x.id);
    const before = hookWords(h), after = hookWords({ ...h, ...e });
    if (before && after && !same(before, after)) out.push({ episode, type: "correction", where: "hook", before, after, at });
  }
  // The Writer pass: each block the founder rewrote after the Writer last wrote it.
  const W = (s.writtenBlocks ?? {}) as Record<string, string>;
  for (const n of (s.layout ?? []) as number[]) {
    const before = W[n], after = ((s.blocks?.[n] ?? []) as string[]).join("\n");
    if (before == null || !str(before) || !str(after) || same(before, after)) continue;
    out.push({ episode, type: "correction", where: str(s.defs?.[n]?.name || `block ${n}`, 120), before: str(before), after: str(after), at });
    if (out.filter((x) => x.type === "correction").length >= 12) break;
  }
  return out.slice(0, 30).map((x, n) => ({ ...x, n }));
}

/** Saves one approved episode's examples: R2 first (the source of truth), then one vector each in REFS.
 *  Safe to run again: it replaces that episode's examples. A Vectorize failure leaves R2 saved (recall falls back). */
export async function saveExamples(env: Env, channel: string, episode: string, items: Example[]): Promise<{ saved: number; indexed: boolean }> {
  const prior = await (await env.FILES.get(fileKey(channel, episode)))?.json<File>().catch(() => null);
  if (!items.length && !prior) return { saved: 0, indexed: false };
  const ids = items.map((x) => `x:${channel}:${episode}:${x.n}`);
  await env.FILES.put(fileKey(channel, episode), JSON.stringify({ episode, channel, saved: new Date().toISOString(), ids, items } satisfies File), { httpMetadata: { contentType: "application/json" } });
  const idx = await (await env.FILES.get(indexKey(channel)))?.json<{ items: Example[] }>().catch(() => null);
  await env.FILES.put(indexKey(channel), JSON.stringify({ items: [...items, ...(idx?.items ?? []).filter((x) => x.episode !== episode)].slice(0, MAX_INDEX) }), { httpMetadata: { contentType: "application/json" } });
  let indexed = false;
  try {
    for (let i = 0; i < items.length; i += 24) {
      const batch = items.slice(i, i + 24);
      const v = (await env.AI.run(EMBED as any, { text: batch.map(embedText) } as any)) as { data?: number[][] };
      if (v.data?.length !== batch.length) throw new Error("example embedding response was incomplete");
      await env.REFS.upsert(batch.map((x, j) => ({ id: ids[i + j], values: v.data![j], metadata: { channel, kind: "example", episode, type: x.type, n: x.n } })));
    }
    const gone = (prior?.ids ?? []).filter((id) => !ids.includes(id));
    if (gone.length) await env.REFS.deleteByIds(gone);
    indexed = true;
  } catch (e) { console.warn("examples indexing skipped", String(e).slice(0, 160)); }
  return { saved: items.length, indexed };
}

/** The examples closest to `about`, of the asked types (never this episode's own). Vectorize first; without it, or
 *  when nothing is close, the newest from the channel index. Never throws. */
export async function recallExamples(env: Env, channel: string, about: string, o: { types: Example["type"][]; selfKey?: string; n?: number }): Promise<Example[]> {
  const n = o.n ?? 6;
  let index: Example[] = [];
  try { index = (await (await env.FILES.get(indexKey(channel)))?.json<{ items: Example[] }>())?.items ?? []; } catch { index = []; }
  const pool = index.filter((x) => o.types.includes(x.type) && x.episode !== o.selfKey);
  if (!pool.length) return [];
  try {
    const v = (await env.AI.run(EMBED as any, { text: [about.slice(0, 2000)] } as any)) as { data?: number[][] };
    const m = await env.REFS.query(v.data![0], { topK: 20, returnMetadata: "all", filter: { channel: { $eq: channel }, kind: { $eq: "example" } } });
    const hits = (m.matches ?? []).filter((h) => h.score >= 0.5 && h.metadata).flatMap((h) => pool.filter((x) => x.episode === h.metadata!.episode && x.n === Number(h.metadata!.n)));
    if (hits.length) return [...new Set(hits)].slice(0, n);
  } catch (e) { console.warn("examples recall: newest instead", String(e).slice(0, 120)); }
  return pool.slice(0, n);
}

/** Examples as prompt text: approved and rejected hooks (with why), then corrections (before → after). */
export function examplesText(xs: Example[]): string {
  const ok = xs.filter((x) => x.type === "hook" && x.verdict === "approved"), no = xs.filter((x) => x.type === "hook" && x.verdict === "rejected"), fix = xs.filter((x) => x.type === "correction");
  return [
    ok.length && `Hooks the founder approved (calibrate the direction; never copy a line):\n${ok.map((x) => `- ${x.episode}: ${x.text!.replace(/\n/g, " / ")}`).join("\n")}`,
    no.length && `Hooks the founder rejected, with why (learn from the reason; never write one like it):\n${no.map((x) => `- ${x.episode}: ${x.text!.replace(/\n/g, " / ")} · why: ${x.reason}`).join("\n")}`,
    fix.length && `The founder's corrections (what a desk wrote → what the founder changed it to; follow the direction of the change):\n${fix.map((x) => `- ${x.episode} · ${x.where}: "${str(x.before, 400)}" → "${str(x.after, 400)}"`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

/** Forget one episode's examples (the memory panel's Forget). Nothing to do when it has none. */
export async function forgetExamples(env: Env, channel: string, episode: string) {
  const f = await (await env.FILES.get(fileKey(channel, episode)))?.json<File>().catch(() => null);
  if (!f) return;
  try { if (f.ids.length) await env.REFS.deleteByIds(f.ids); } catch (e) { console.warn("examples forget", String(e).slice(0, 120)); }
  await env.FILES.delete(fileKey(channel, episode));
  const idx = await (await env.FILES.get(indexKey(channel)))?.json<{ items: Example[] }>().catch(() => null);
  if (idx) await env.FILES.put(indexKey(channel), JSON.stringify({ items: idx.items.filter((x) => x.episode !== episode) }), { httpMetadata: { contentType: "application/json" } });
}
