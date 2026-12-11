// Channel drafter: one job. From your description of a channel, Haiku drafts the channel profile (North Star,
// message, who it's for, voice, CTAs) and "How the desks think" (the lens every desk prompt is built from), using
// OAS and PGS as worked examples. Nothing is saved until you click Save; you edit everything first.

import { askJson } from "./ai";
import { BUILT_IN, type Lens } from "./lens";

export type Draft = { profile: Record<string, any>; lens: Partial<Lens> };

const UI_SHAPE = `"ui": {"txt": {"pain": section title, "painEmpty", "problem": section title, "problemEmpty", "facts", "factsNote", "cases", "casesNote", "casesEmpty", "buyer"}, "lanes": [{"name", "sub"} ×3: the problem and proof / how the viewer decides / famous references], "desks": {"data": {"name", "job"}, "buyer": {"name", "job"}, "case": {"name", "job"}}}`;

export async function draftChannel(env: Env, f: { key: string; name: string; about: string; profile?: Record<string, any> }): Promise<Draft> {
  const ex = (k: string) => { const { ui: _u, writer: _w, ...l } = BUILT_IN[k] as any; return JSON.stringify(l); };
  const r = await askJson<Draft>(env, {
    episode: `channel:${f.key}`, what: "channel draft", model: env.MODEL_CHECK, maxTokens: 7000,
    system: `You set up a channel for a short-video script desk. Every desk (scouts, Angle, Structure, Writer, QA) builds its prompts from what you write, so be specific to this channel's viewer and topic.
Use only what the founder wrote. Never invent credentials, numbers, clients, results or offers; where something is missing, write "(to fill)" and keep going.
Return JSON {"profile": {"northStar", "position", "message", "icp": [who it's for, 2–4 lines], "notIcp": [2–3 lines], "voice": one paragraph, "ctas": [["LEAD"|"SELL"|"SCALE", the CTA]], "formulas": [[name, description, "proposal", true]]}, "lens": {same keys as the examples below, plus "writer": one paragraph telling the Writer the voice and who it speaks to, and ${UI_SHAPE}}}.
Example lens, OAS (founder speaking to Indian business owners): ${ex("OAS")}
Example lens, PGS (mentor speaking to students and parents): ${ex("PGS")}`,
    user: `Channel ${f.key} · ${f.name}\n\nThe founder's description:\n${f.about}${f.profile ? `\n\nWhat the profile says now:\n${JSON.stringify(f.profile).slice(0, 4000)}` : ""}`,
  });
  return { profile: r.profile ?? {}, lens: r.lens ?? {} };
}
