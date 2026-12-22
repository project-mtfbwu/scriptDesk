// OAS: one episode, one niche (founder, 2026-12-22). The niche is chosen before any desk runs; every desk then reads it as the episode's lock.
// meta.niche = { text, by, at } once chosen; meta.niches = the desk's suggestions, with the founder's Skip marks.

import { askJson, newsroomRules } from "./ai";
import { channelText } from "./desks";
import { getChannel, getEpisode, setRun } from "./store";
import { RUN_CTX } from "./util";

export type NicheIdea = { name: string; covers: string; who: string; why: string; leaves: string; gap?: string; fomo?: string; what?: string; now?: string; how?: string; skip?: boolean };
export const nicheOf = (meta: unknown): string => String((meta as any)?.niche?.text ?? "").trim();
/** The founder's formula (2026-12-22), the same three steps under every card: what stage the owner is at, why now, how. */
export const FORMULA = `THE FOUNDER'S FORMULA (the whole episode stands on these three steps, in this order):
1. WHAT: the stage this owner is at and what this episode sets up for them.
2. WHY: why now. The trend and the data that show their customers have already moved. This is the main FOMO point, and there is only one. For selling online it is this: most customers increasingly shop online, and offline buying is also shaped online first (wishlists, WhatsApp shares, online word of mouth and PR), so the owner's brand has to be present there.
3. HOW: the essentials or steps the episode teaches, exactly as the founder names them.
EACH THING IS SAID ONCE. The cards are a chain from parent to child: niche → Logline → FOMO point → Opportunity gap → PMF hypothesis → GTM → the rest. Each has one job. The FOMO point tells and proves the WHY; every card below builds on it and names it, without telling it again. No card brings in a different why.
A detail inside one essential (reviews, checkout, carts, page speed, payment type, return rates) is only support under HOW. It is never the FOMO point, the opportunity gap, the shift or the logline.`;
/** What · Why · How when the founder's niche spells them out ("What: … Why: … How: …"). */
export function wwhOf(meta: unknown): { what: string; why: string; how: string } | null {
  const m = /(?:^|\n)\s*what\s*:\s*([\s\S]+?)\n\s*why\s*:\s*([\s\S]+?)\n\s*how\s*:\s*([\s\S]+)$/i.exec(nicheOf(meta));
  return m ? { what: m[1].trim(), why: m[2].trim(), how: m[3].trim() } : null;
}
/** Does this episode have to wait for the founder's niche before its first desk? */
export const needsNiche = (e: { key: string; progress: number; meta: unknown }) => e.key.startsWith("OAS-") && e.progress === 0 && !nicheOf(e.meta);
export const nicheLine = (meta: unknown) => { const n = nicheOf(meta); return n ? `THE EPISODE'S NICHE (the founder's lock, final: never question it or ask for proof of it; it is the one thing this whole episode is about. Every KPI, objection, headline, hypothesis, story beat, question, search and source serves it; leave out what belongs to another niche. Where the context, an Airtable "Framework" line or an older plan names other steps or essentials, the niche wins and the others are dropped): ${n}\n\n${FORMULA}${wwhOf(meta) ? "\nThe founder wrote this episode's What, Why and How in the niche above. They are decided: use them as they are." : ""}` : ""; };

const set = (env: Env, key: string, path: string, v: unknown) => env.DB.prepare(`UPDATE episodes SET meta = json_set(meta, '$.${path}', json(?)), updated_at = datetime('now') WHERE key = ?`).bind(JSON.stringify(v), key).run();
/** `from`: the suggestion it was picked from, so the gap and FOMO point the founder saw on it come first in the Brief. */
export const setNiche = (env: Env, key: string, text: string, from?: NicheIdea) => set(env, key, "niche", { text: text.trim(), by: "you", at: Date.now(), ...(from?.gap ? { gap: from.gap } : {}), ...(from?.fomo ? { fomo: from.fomo } : {}) });
/** Blocks the founder marked Use or wrote themselves, card by card, so starting over never loses their choices. */
export function keptBlocks(snap: any): { card: string; text: string; mine: boolean }[] {
  return Object.entries((snap?.parts ?? {}) as Record<string, { items?: { t: string; s?: string; mine?: boolean }[] }>)
    .flatMap(([card, p]) => (p.items ?? []).filter((i) => i.s === "use" && i.t?.trim()).map((i) => ({ card, text: i.t.trim(), mine: !!i.mine })));
}
const keptText = (meta: unknown) => { const k = ((meta as any)?.kept ?? []) as { card: string; text: string; mine: boolean }[]; return k.length ? `BLOCKS THE FOUNDER KEPT FROM THE LAST VERSION. Put each one back in the same card. "Their own words": word for word, never dropped. The others: keep the block, and change only what goes against the founder's What, Why and How; drop one only if its whole point is a different why.\n${k.map((x) => `## ${x.card}${x.mine ? " (their own words)" : ""}\n${x.text}`).join("\n")}` : ""; };
export const nicheLeads = (meta: unknown) => [pickedLeads(meta), keptText(meta)].filter(Boolean).join("\n\n");
const pickedLeads = (meta: unknown) => { const n = (meta as any)?.niche ?? {}; return n.gap || n.fomo ? `The founder picked this niche with these on it. Keep each as the first option of its row, sharpened, not replaced:${n.gap ? `\n- Opportunity gap: ${n.gap}` : ""}${n.fomo ? `\n- FOMO point: ${n.fomo}` : ""}` : ""; };
export const saveNiches = (env: Env, key: string, n: NicheIdea[]) => set(env, key, "niches", n);

/** 5–6 possible niches read from the headline and the founder's context. No search. */
export async function suggestNiches(env: Env, key: string): Promise<NicheIdea[]> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, e.channel);
  const old = ((e.meta as any).niches ?? []) as NicheIdea[];
  const r = await RUN_CTX.run({ episode: key, desk: "niche" }, () => askJson<{ niches?: Partial<NicheIdea>[] }>(env, {
    episode: key, what: "niches", model: "google/gemini-helium", fallback: "anthropic/claude-haiku-5.5", maxTokens: 8000,
    system: `${newsroomRules()}\n\nYou pick possible niches for ONE short video episode, from its headline. A niche here is the single thing the whole episode is about: one topic, one promise, for one viewer, narrow enough that every fact, objection and story beat can serve it. Example: headline "What does it take to establish an online shop? 3 essentials" → niche "The framework for establishing an online shop, and the 3 essentials in it".
Give 6. The first is the headline read straight, as the founder wrote it. The others narrow it in clearly different ways (one part of the topic, one situation, one kind of owner, one doubt). Plain short words. No statistics.
Return ONLY JSON {"niches":[{"name":"the niche in one line","covers":"what the episode would cover, one sentence","who":"the one viewer","why":"why this headline fits it, one sentence","leaves":"what it would leave out, one sentence","gap":"the opportunity gap in this niche: what customers already do or want that this owner does not offer yet, one sentence","fomo":"the FOMO point in this niche: the why below, said as the owner would feel it, one sentence, never fear","what":"the stage this owner is at and what the episode sets up, one sentence","now":"why now: the trend that shows their customers have already moved, one or two sentences, no figures","how":"the essentials or steps the episode teaches, in order, in one line"}]}.\n\n${FORMULA}`,
    user: `${channelText(ch)}\n\nHeadline: ${e.title}\n${e.context ? `Founder's context: ${e.context}` : ""}${old.length ? `\n\nAlready suggested (give different ones, except the straight reading):\n${old.map((n) => `- ${n.name}`).join("\n")}` : ""}`,
  }));
  const s = (v: unknown) => String(v ?? "").trim();
  const out = (r.niches ?? []).filter((n) => s(n?.name)).slice(0, 6).map((n) => ({ name: s(n.name), covers: s(n.covers), who: s(n.who), why: s(n.why), leaves: s(n.leaves), gap: s(n.gap), fomo: s(n.fomo), what: s(n.what), now: s(n.now), how: s(n.how) }));
  if (!out.length) throw new Error("No niche came back. Try again, or add your own.");
  await saveNiches(env, key, out);
  return out;
}

/** Start over from the Brief: everything is backed up first, then cleared. The founder's firsthand knowledge and input always stay;
 *  `keep` names card edits (their own words) that stay too. Tab research is rebuilt, so nothing from an older niche is carried on. */
export async function startOver(env: Env, key: string, by: string, o: { niche?: string; keep?: string[] } = {}): Promise<string> {
  const e = await getEpisode(env, key);
  if (!e) throw new Error(`no episode ${key}`);
  const histKey = `episodes/${key}/history.json`, now = new Date().toISOString();
  const h: any = await env.FILES.get(histKey).then((x) => x?.json() ?? null);
  const { results: outs } = await env.DB.prepare("SELECT desk, data, file FROM desk_outputs WHERE episode = ?").bind(key).all<Record<string, string>>();
  const tabs: Record<string, unknown> = {};
  for (const t of ["brief", "draft", "research", "research2", "dossier", "story", "assets", "script", "skips", "founder"]) {
    const x = await env.FILES.get(`episodes/${key}/tabbrief/${t}.json`);
    if (x) tabs[t] = await x.json();
  }
  const backup = `episodes/${key}/backups/${now.replace(/[:.]/g, "-")}.json`;
  await env.FILES.put(backup, JSON.stringify({ at: now, by, history: h, outputs: outs ?? [], tabbriefs: tabs, meta: e.meta, progress: e.progress }), { httpMetadata: { contentType: "application/json" } });
  await env.DB.prepare("DELETE FROM desk_outputs WHERE episode = ?").bind(key).run();
  // What the founder skipped and wrote themselves (skips, founder) stays.
  await env.FILES.delete(Object.keys(tabs).filter((t) => t !== "skips" && t !== "founder").map((t) => `episodes/${key}/tabbrief/${t}.json`));
  const was = h?.HIST?.[h.cur ?? h.HIST.length - 1]?.snap ?? {}, edit: Record<string, unknown> = {}, sel: Record<string, string> = {};
  for (const k of o.keep ?? []) if (was.edit?.[k]) { edit[k] = was.edit[k]; if (was.sel?.[k] === "use") sel[k] = "use"; }
  const base = { version: 0, picked: null, layout: [], blocks: {}, reviews: {}, threads: {}, edit, add: {}, drop: {}, sel, ...(was.knowledge ? { knowledge: was.knowledge } : {}), ...(was.input ? { input: was.input } : {}) };
  await env.FILES.put(histKey, JSON.stringify({ HIST: [{ t: now.slice(11, 16), who: "You", label: o.niche ? "Started over from the niche" : "Started over from the Brief", snap: base }], cur: 0, at: now, by }), { httpMetadata: { contentType: "application/json" } });
  const { runNote: _n, boost: _b, live: _l, askq: _a, ...meta } = (e.meta ?? {}) as Record<string, unknown>;
  await env.DB.prepare("UPDATE episodes SET meta = ?, updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify({ ...meta, kept: keptBlocks(was), stage: "brief", gate: "run", ...(o.niche ? { niche: { text: o.niche.trim(), by: "you", at: Date.now() } } : {}) }), key).run();
  await setRun(env, key, { progress: 0, run_note: "" });
  (await import("./tabbrief")).forgetContext();
  return backup;
}
