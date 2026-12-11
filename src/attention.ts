// The Attention check: one job. It reads the current script against the episode's lock and runs two checks:
// a relatability pass (one named viewer reacts to each block) and an attention audit (front/back brain, swipe risk).
// It only reads and suggests. It never rewrites the script; the founder decides every fix.

import { askJson } from "./ai";
import { snapOf, scriptText } from "./desks2";
import { PLAIN, TRUTH, channelText, type Ctx } from "./desks";
import { lensFor } from "./lens";
import { getChannel, getEpisode, getOutput } from "./store";

type Row = { block: number; reaction: string; mark: string; fb: string; mechanism: string; risk: string; fix: string };
export type Attention = { viewer: string; retell: string; matches: boolean; rows: Row[]; flags: string[]; at: number; histAt?: number };

async function check(c: Ctx): Promise<Attention> {
  const s = await snapOf(c), sc = scriptText(s);
  const body = sc.blocks.filter((b) => b.md.trim() && !(s as any).draftSkipped?.[b.n]);
  if (!body.length) throw new Error("No script yet to check.");
  const L = lensFor(c.ch), brief = String((s as any).approvedBrief?.md ?? "").trim();
  const r = await askJson<{ viewer?: string; retell?: string; matches?: boolean; rows?: any[]; flags?: string[] }>(c.env, {
    episode: c.ep.key, what: "attention check", model: c.env.MODEL_CHECK, maxTokens: 5000,
    system: `You are the Attention check. You read a finished short-video script and say where it holds and where the ${L.viewer} would swipe. You never rewrite the script; you suggest one small fix per weak block, in the founder's own words where you can.
1. Build the viewer: one specific person from this channel's audience (a name, their situation, what they've tried, what they want). Not a demographic.
2. Relatability pass: read each block as them. "reaction" is their honest inner reaction, in their words. "mark": "That's me" (they see their own life), "Huh" (true but abstract or about someone else) or "Lost" (jargon, too big, preachy, not their world).
3. Attention audit, per block: "fb" is the front/back brain split like "80/20" (front = spike, novelty, fast information, contrast; back = meaning, a feeling, a line that lands). Gold rule: a heavy front-brain block is followed by back-brain space; flag two heavy F blocks in a row. "mechanism": the one thing holding attention (curiosity gap, familiarity, a person's story, contrast, payoff, emotional peak). "risk": Low, Medium or High swipe risk.
4. "fix": only for a Huh, a Lost, a Medium or High risk, or a broken gold rule: one small concrete change (a scene from their day for an abstraction, a bridge question, cut a list over 3). Empty when the block works.
5. "retell": in one sentence, what this viewer would tell a friend the video said. "matches": does it match the brief's one message (the lock)?
6. "flags": up to 5 whole-script notes: the first 2 seconds must carry the spike (not a greeting or a name); one question open at every point; the strongest peak sits mid-script and the end satisfies; one idea only (a second idea splits the lock); any fear-led line (this channel is optimistic: pain is the obstacle, never the point).
The "8-second attention span" is a myth; never cite it. ${TRUTH} ${PLAIN}
JSON only: {"viewer": "...", "rows": [{"block": block id, "reaction": "...", "mark": "That's me"|"Huh"|"Lost", "fb": "80/20", "mechanism": "...", "risk": "Low"|"Medium"|"High", "fix": ""}], "retell": "...", "matches": true|false, "flags": ["..."]}`,
    user: `${channelText(c.ch)}\n\n${brief ? `The approved brief (its one message is the lock):\n${brief}` : "(no approved brief)"}\n\nThe script, block by block:\n${body.map((b, i) => `### Block ${i + 1} · id ${b.n} · ${b.name}\n${b.md.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n")}`).join("\n\n")}`,
  });
  const ids = new Set(body.map((b) => b.n));
  const rows = (r.rows ?? []).filter((x) => ids.has(Number(x?.block))).map((x) => ({
    block: Number(x.block), reaction: String(x.reaction ?? ""), mark: ["That's me", "Huh", "Lost"].includes(x.mark) ? x.mark : "Huh",
    fb: String(x.fb ?? ""), mechanism: String(x.mechanism ?? ""), risk: ["Low", "Medium", "High"].includes(x.risk) ? x.risk : "Medium", fix: String(x.fix ?? "") }));
  return { viewer: String(r.viewer ?? ""), retell: String(r.retell ?? ""), matches: !!r.matches, rows, flags: (r.flags ?? []).map(String).slice(0, 5), at: Date.now(), histAt: s._at };
}

export async function runAttention(env: Env, key: string): Promise<Attention> {
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  return check({ env, ep, ch, note: "", get: (d) => getOutput(env, key, d) });
}
