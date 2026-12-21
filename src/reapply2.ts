// OAS Research 2: targeted re-apply (founder, 2026-12-21).
// When the founder changes something after Research 2 ran (a card's Use / Skip / edit, an added card, the Anjay input,
// a skipped research item), only the Research 2 desks the change reaches run again, with the change as their note.
// Then one mismatch check compares what was re-run with what was not, and with the brief. Each clash waits as a card
// (accept the fix / keep as is) and the Dossier does not start until every card is decided.
//
// R2: episodes/<key>/r2base.json   the founder's choices as Research 2 last saw them (the baseline for "what changed")
//     episodes/<key>/reapply.json  the last re-apply: the change, the desks re-run and why, the mismatch cards

import { askJson } from "./ai";
import { getOutput } from "./store";
import { readSkips } from "./tabbrief";
import type { DeskId } from "./desks";

export const R2_DESKS: DeskId[] = ["plan", "pain", "official", "case", "culture", "parallel", "counter", "fact"];
const JOB: Record<string, string> = {
  plan: "Input planner: turns the Anjay input and Research 1 picks into the Research 2 plan (what each scout must find)",
  pain: "Pain scout: the viewer's pains and desires in their own words",
  official: "Official scout: government and official data",
  case: "Case scout: named cases of owners who did it",
  culture: "Culture scout: references, parallels from culture and everyday life",
  parallel: "Parallel scout: offline → online parallels the owner already lived",
  counter: "Counter scout: counterarguments and objections with answers",
  fact: "Fact checker: checks every fact and case the scouts found",
};

export type Mismatch = { id: string; where: string; clash: string; fix: string; status: "open" | "accepted" | "kept"; note?: string };
export type Reapply = { at: string; change: string; desks: { desk: string; why: string }[]; mismatches: Mismatch[]; state: "running" | "review" | "done" | "nothing" };

const baseKey = (key: string) => `episodes/${key}/r2base.json`;
export const reapplyKey = (key: string) => `episodes/${key}/reapply.json`;
const readJson = <T>(env: Env, k: string) => env.FILES.get(k).then((o) => o?.json<T>() ?? null).catch(() => null);
const put = (env: Env, k: string, v: unknown) => env.FILES.put(k, JSON.stringify(v), { httpMetadata: { contentType: "application/json" } });

/** The founder's choices that the research reads, as flat "what → value" pairs. */
async function choices(env: Env, key: string): Promise<Record<string, string>> {
  const { snapOf } = await import("./desks2");
  const s: any = await snapOf({ env, ep: { key } } as any).catch(() => ({}));
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.sel ?? {})) out[`picked ${k}`] = String(v);
  for (const [k, v] of Object.entries(s.edit ?? {})) out[`edited ${k}`] = String((v as any)?.value ?? JSON.stringify(v));
  for (const [k, v] of Object.entries(s.drop ?? {})) if (v) out[`dropped ${k}`] = "yes";
  for (const [k, v] of Object.entries(s.add ?? {})) out[`added cards ${k}`] = JSON.stringify(v);
  if (String(s.input ?? "").trim()) out["Anjay input"] = String(s.input).trim();
  if (s.knowledge?.experience) out["founder's experience"] = String(s.knowledge.experience);
  for (const [k, v] of Object.entries(await readSkips(env, key))) out[`skipped research item ${k}`] = String(v);
  return out;
}

/** Saves what Research 2 has now seen, so the next re-apply knows what changed since. */
export async function saveBaseline(env: Env, key: string): Promise<void> {
  await put(env, baseKey(key), await choices(env, key));
}

/** What changed since Research 2 last ran, in plain lines ("" if nothing). */
export async function changesSince(env: Env, key: string): Promise<string> {
  const [base, now] = await Promise.all([readJson<Record<string, string>>(env, baseKey(key)), choices(env, key)]);
  if (!base) return "";
  const lines: string[] = [];
  for (const [k, v] of Object.entries(now)) if (base[k] !== v) lines.push(base[k] === undefined ? `NEW ${k}: ${v}` : `CHANGED ${k}: was "${base[k]}", now "${v}"`);
  for (const k of Object.keys(base)) if (!(k in now)) lines.push(`REMOVED ${k} (was "${base[k]}")`);
  return lines.join("\n");
}

const outputsText = async (env: Env, key: string, desks: string[]) =>
  (await Promise.all(desks.map(async (d) => `=== ${d} (${JOB[d] ?? d}) ===\n${JSON.stringify(await getOutput<any>(env, key, d as DeskId).catch(() => null) ?? "(no output yet)")}`))).join("\n\n");

/** Which Research 2 desks the change reaches, and why. One Haiku call: it reads, it does not research. */
export async function impact(env: Env, key: string, change: string): Promise<{ desk: string; why: string }[]> {
  const r = await askJson<{ desks?: { desk: string; why: string }[] }>(env, {
    episode: key, what: "reapply: impact", model: "anthropic/claude-haiku-5.5",
    system: `You decide which Research 2 desks must run again after the founder changed something. Pick a desk only if the change alters what it must find or makes something it already found wrong or unwanted. Leave out every desk the change does not reach: re-running it would waste money and could undo work the founder kept. The Fact checker runs on its own after any scout that feeds it, so name "fact" only if the change is about checking. Return ONLY JSON {"desks":[{"desk":"one of ${R2_DESKS.join("|")}","why":"which part of the change reaches it and what it must now do differently"}]} in run order. Return {"desks":[]} if nothing is reached.`,
    user: `THE FOUNDER'S CHANGE:\n${change}\n\nRESEARCH 2 DESKS AND WHAT EACH FOUND:\n${await outputsText(env, key, R2_DESKS)}`,
  });
  const seen = new Set<string>();
  return (r.desks ?? []).filter((d) => R2_DESKS.includes(d?.desk as DeskId) && !seen.has(d.desk) && seen.add(d.desk)).sort((a, b) => R2_DESKS.indexOf(a.desk as DeskId) - R2_DESKS.indexOf(b.desk as DeskId));
}

/** After the re-run: what now clashes between the re-run desks, the untouched ones and the brief. One Sonnet call. */
export async function mismatchCheck(env: Env, key: string, rerun: string[], change: string): Promise<Mismatch[]> {
  const others = R2_DESKS.filter((d) => !rerun.includes(d));
  const brief = await getOutput<any>(env, key, "brief").catch(() => null);
  const r = await askJson<{ mismatches?: { where: string; clash: string; fix: string }[] }>(env, {
    episode: key, what: "reapply: mismatch check", model: "anthropic/claude-sonnet-5.5",
    system: `You are the senior editor checking a Research 2 re-apply before the Dossier is written. Some desks were re-run after the founder's change; the rest were not. Find every clash: a re-run desk now says something the untouched desks or the brief contradict, an untouched desk still relies on something the change removed, or a finding no longer serves the brief's North Star and PMF hypothesis. For each clash say where it is (desk and item), what clashes, and the fix you propose. The founder's change always wins. Do not invent clashes: if everything fits, return none. Return ONLY JSON {"mismatches":[{"where":"","clash":"","fix":""}]}.`,
    user: `THE FOUNDER'S CHANGE:\n${change}\n\nTHE BRIEF:\n${JSON.stringify(brief?.rows ?? brief ?? "")}\n\nRE-RUN DESKS:\n${await outputsText(env, key, rerun)}\n\nUNTOUCHED DESKS:\n${await outputsText(env, key, others)}`,
  });
  return (r.mismatches ?? []).filter((m) => m?.clash).map((m, i) => ({ id: `M${i + 1}`, where: String(m.where ?? ""), clash: String(m.clash), fix: String(m.fix ?? ""), status: "open" as const }));
}

export const readReapply = (env: Env, key: string) => readJson<Reapply>(env, reapplyKey(key));
export const saveReapply = (env: Env, key: string, r: Reapply) => put(env, reapplyKey(key), r);
export const openMismatches = async (env: Env, key: string) => ((await readReapply(env, key))?.mismatches ?? []).filter((m) => m.status === "open");

/** The founder's decisions on the mismatch cards, for the handover. */
export async function mismatchDecisions(env: Env, key: string): Promise<string> {
  const r = await readReapply(env, key);
  return (r?.mismatches ?? []).filter((m) => m.status !== "open").map((m) => `- ${m.where}: ${m.clash} → ${m.status === "accepted" ? `FIX ACCEPTED: ${m.note || m.fix}` : "KEPT AS IS by the founder"}`).join("\n");
}
