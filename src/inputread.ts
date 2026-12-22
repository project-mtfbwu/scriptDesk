// The Input reader: one job. It reads Anjay input against the episode (brief, research, pain points, angles) and
// says back what it understood, which angle and story order fit it, and which steps the research doesn't back yet.
// It runs after the Angle desk when there's input, and when you click "Read it back". It never rewrites your input.

import { askJson } from "./ai";
import { lensFor } from "./lens";
import { FRAMES, snapOf } from "./desks2";
import { PLAIN, TRUTH, briefText, channelText, episodeText, founderText, type Ctx } from "./desks";
import { getChannel, getEpisode, getOutput, saveOutput } from "./store";

const DESKS = ["pain", "official", "data", "buyer", "case", "culture", "parallel"];

export async function readInput(c: Ctx) {
  const s = await snapOf(c), input = String(s.input ?? "").trim();
  if (!input) return { input: "", took: [], next: "No input yet. Write what you have in mind, or send it on with nothing to add." };
  const [a, f, founder] = await Promise.all([c.get<{ angles?: { id: string; name: string; line: string; hold?: boolean }[] }>("angle"), c.get<{ facts?: { id: string; status: string; finding: string }[] }>("fact"), founderText(c)]);
  const angles = [...(a?.angles ?? []), ...((s.add?.angles ?? []) as any[])];
  const frames = FRAMES.filter((x) => !x[0].startsWith("st_") && (lensFor(c.ch).anjayOrders || !["escal", "anjay"].includes(x[0])));
  const r = await askJson<{ took: string[]; angle?: { id: string; why: string }; order?: { id: string; why: string }; missing?: { step: string; need: string; desk: string }[]; next: string }>(c.env, {
    episode: c.ep.key, what: "input reader", model: c.env.MODEL_CHECK, maxTokens: 1500,
    system: `You are the Input reader. The founder wrote what they have in mind for this episode. Read it against the episode and say back:
- "took": what you understood, as 3–5 short lines, in the founder's own words where possible (their flow, step by step). Never add ideas they didn't write.
- "angle": the angle id that matches it best, with one line why. Skip it if no angles are listed yet.
- "order": the story order id whose beats fit their flow, or "own" if none fits, with one line why.
- "missing": each step in their flow that the dossier and research don't back yet: the step, what's needed (a source, a figure, a case), and which desk can find it: ${DESKS.join(" | ")} (pain = pain points, official = official figures and rules, parallel = everyday parallels, data = the problem, buyer = how they decide, case = cases or achievers, culture = references).
- "next": the one next step for the founder, in one plain line.
${TRUTH} ${PLAIN}
Return JSON {"took": [..], "angle"?: {"id", "why"}, "order": {"id", "why"}, "missing": [{"step", "need", "desk"}], "next": ".."}.
Story orders:\n${frames.map(([id, n, rule, beats]) => `- ${id} · ${n}: ${beats.join(" → ")} (${rule})`).join("\n")}`,
    user: `${channelText(c.ch)}\n\n${episodeText(c)}\n${await briefText(c)}\n\n${founder}\n\nAngles:\n${angles.map((x) => `${x.id} · ${x.name}: ${x.line}${x.hold ? " (on hold)" : ""}`).join("\n") || "(none yet)"}\n\nDossier:\n${(f?.facts ?? []).map((x) => `${x.id} [${x.status}] ${x.finding}`).join("\n") || "(empty)"}`,
  });
  const ids = new Set(angles.map((x) => x.id)), fr = new Set(frames.map((x) => x[0]));
  return {
    input, took: (r.took ?? []).map(String).filter(Boolean).slice(0, 6),
    angle: r.angle && ids.has(String(r.angle.id)) ? { id: String(r.angle.id), why: String(r.angle.why ?? "") } : null,
    order: r.order ? { id: fr.has(String(r.order.id)) ? String(r.order.id) : "own", why: String(r.order.why ?? "") } : null,
    missing: (r.missing ?? []).slice(0, 6).map((m) => ({ step: String(m.step ?? ""), need: String(m.need ?? ""), desk: DESKS.includes(String(m.desk)) ? String(m.desk) : "data" })),
    next: String(r.next ?? ""),
  };
}

/** Runs the reader for one episode and saves its file (07c-input-read.json). */
export async function runInputRead(env: Env, key: string) {
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  const out = await readInput({ env, ep, ch, note: "", get: (d) => getOutput(env, key, d) });
  await saveOutput(env, key, "inputread", "07c-input-read.json", out);
  return out;
}
