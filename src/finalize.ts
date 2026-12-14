// The Headline Desk in Finalize mode (Stability pipeline, phase 5; spec stage 12 and section H; 24P_01 Headline
// Handoff; formula §7.6 and §13: "Final headlines must match the actual script"). One job: package the SAME finished
// Stability episode from what its script actually delivers.
//
// Where it runs: the existing Packaging step (DESK_IDS "pack"), only in Stability mode. It replaces the 7 fixed title
// styles there (the founder's handoff: choose the form by the lesson, never rotation). Off mode never comes here.
// The founder's working headline stays first and unchanged. Up to 6 options are written and the strongest 3 kept.
//
// Code enforces (finalizeClean, pure): the headline gate of the Headline Desk (word count, no negative or fear-led
// framing, no invented numbers or urgency, no promise beyond the method, no fragments, no duplicates of other
// episodes); a title must match the script (most of its content words are in the script); a number in a title,
// thumbnail or caption only stands when the script says it on a line with a kept evidence id.
// Cost: ONE Haiku call (spec: stage 12 on Haiku), exact room, no JSON retry.

import { complete, parseJson } from "./ai";
import { stabilityRules, type IcpCard } from "./icp";
import { cardValue } from "./stability";
import { PLAIN, TRUTH, type Ctx } from "./desks";
import { stabDossier, type Snap } from "./desks2";
import { approvedPatternMd } from "./pattern";
import { CHANNEL_RULES, COUNT_RE, claimDigits, contentWords, gateHeadline, gateRefs, wordCount, type Gate, type GateRefs } from "./headlines";

const MAX_OUT = 10000; // V2 P10: 3000 cut off every time (thinking shares the budget); Haiku, under a cent.
export type FinalOption = { title: string; form: string; why: string; delivers: string; words: number; gate: Gate; kept: boolean };
export type Finalize = { at: number; model: string; options: FinalOption[]; parts: { title: string; words: number; flags: string[] }[]; caption: string; flags: string[] };

const s = (v: unknown, max = 400) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const spoken = (t: string) => t.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

/** True when every number in `t` is backed: a count of the method's parts ("3 questions") must be said in the script;
 *  any other number must be said on a line that cites a kept evidence id. */
export function numbersBacked(t: string, script: string, allowed: Set<string>): boolean {
  const nums = (x: string) => [...x.matchAll(/\d[\d,.]*/g)].map((m) => m[0].replace(/[.,]$/, ""));
  const all = nums(String(t)), claims = claimDigits(t) ? nums(String(t).replace(COUNT_RE(), "")) : [];
  if (!all.length) return true;
  const said = spoken(script), lines = said.split("\n").filter((l) => [...l.matchAll(/\[(E\d{3,4})\]/g)].some((m) => allowed.has(m[1])));
  return claims.every((n) => lines.some((l) => l.includes(n))) && all.every((n) => said.includes(n));
}
/** Thumbnails, spoken hooks and the caption: the gate's content checks only (no word count, fragment or duplicate). */
const CONTENT = new Set(["negative", "insult", "numbers", "urgency", "promise"]);
function contentFail(x: string, channel: string, numbersOk: (t: string) => boolean): string | undefined {
  const g = gateHeadline(x, { channel, numbersOk });
  return g.checks.find((c) => CONTENT.has(c.id) && !c.ok)?.note;
}
/** How much of a title the script says: the share of its content words (by their first 5 letters) found in the script. */
export function scriptMatch(title: string, script: string): { share: number; missing: string[] } {
  const words = [...contentWords(title)], have = new Set([...contentWords(spoken(script))].map((w) => w.slice(0, 5)));
  const missing = words.filter((w) => !have.has(w.slice(0, 5)));
  return { share: words.length ? 1 - missing.length / words.length : 1, missing };
}

/** The model's answer → the package. Pure, so the harness can test every rule. */
export function finalizeClean(raw: any, a: { working: string; script: string; allowed: Set<string>; refs: GateRefs; parts: number; model: string }): { titles: [string, string][]; thumbs: string[]; hooks: string[]; finalize: Finalize } {
  const flags: string[] = [], numbersOk = (t: string) => numbersBacked(t, a.script, a.allowed);
  const options: FinalOption[] = (Array.isArray(raw?.options) ? raw.options : []).slice(0, 6).map((o: any) => {
    const title = s(o?.title, 200), g = gateHeadline(title, { ...a.refs, source: a.working, numbersOk });
    const m = scriptMatch(title, a.script);
    // Formula §13: the final headline must match the actual script.
    g.checks.push({ id: "script", label: "Matches what the script delivers", ok: m.share >= 0.5, hard: true, note: m.share >= 0.5 ? "" : `The script never says ${m.missing.map((w) => `"${w}"`).join(", ")}: the title may promise what the episode doesn't deliver.` });
    if (m.share < 0.5) { g.pass = false; g.flags.unshift(g.checks[g.checks.length - 1].note); }
    return { title, form: s(o?.form, 40) || "Direct advantage", why: s(o?.why, 300), delivers: s(o?.delivers, 300), words: wordCount(title), gate: g, kept: false, _want: o?.keep === true };
  }).filter((o: FinalOption) => o.title);
  // Keep the strongest 3: the model's picks that pass the gate, then other passing options in its order.
  const keep = [...options.filter((o: any) => o._want && o.gate.pass), ...options.filter((o: any) => !o._want && o.gate.pass)].slice(0, 3);
  for (const o of options as any[]) { o.kept = keep.includes(o); delete o._want; }
  if (!keep.length) flags.push("No option passed the gate: your working headline stands alone. Make the package again, or write your own.");
  const titles: [string, string][] = [[a.working, `Your working headline · kept unchanged · ${wordCount(a.working)} words`], ...keep.map((o): [string, string] => [o.title, `${o.form} · ${o.why || "fits this lesson"} · ${o.words} words`])];
  // Thumbnails: 2–4 words, caps; a number only when the script cites it with a kept id.
  const ch = a.refs.channel, ok = (what: string) => (x: string) => { const f = contentFail(x, ch, numbersOk); if (f) flags.push(`${what} "${x}" dropped: ${f}`); return !f; };
  const thumbs = (Array.isArray(raw?.thumbs) ? raw.thumbs : []).map((t: unknown) => s(t, 60).toUpperCase()).filter(Boolean).filter(ok("Thumbnail")).slice(0, 3);
  const hooks = (Array.isArray(raw?.hooks) ? raw.hooks : []).map((h: unknown) => s(h, 300)).filter(Boolean).filter(ok("Spoken hook")).slice(0, 3);
  const parts = a.parts > 1 ? (Array.isArray(raw?.parts) ? raw.parts : []).slice(0, a.parts).map((p: unknown) => { const title = s(p, 200), g = gateHeadline(title, { channel: a.refs.channel, numbersOk }); return { title, words: g.words, flags: g.flags }; }).filter((p: { title: string }) => p.title) : [];
  if (a.parts > 1 && parts.length < a.parts) flags.push(`${a.parts} parts, ${parts.length} part titles: write the rest yourself.`);
  let caption = s(raw?.caption, 600);
  const capFail = caption ? contentFail(caption, ch, numbersOk) : undefined;
  if (capFail) { flags.push(`The caption was left out: ${capFail} Write the caption yourself.`); caption = ""; }
  return { titles, thumbs, hooks, finalize: { at: Date.now(), model: a.model, options, parts, caption, flags } };
}

const PROMPT = (channel: string) => `${stabilityRules(channel)}

You are the Headline Desk in Finalize mode. Package the SAME approved episode using its verified teaching and outcomes. Final headlines must match what the script actually delivers; do not overpromise.
The founder's working headline is kept first and unchanged (it is given; don't return it). Write up to 6 alternative options, then mark the strongest 3 "keep": true. Choose each form by what this solution needs, never by rotation.
${CHANNEL_RULES[channel] ?? "Follow the channel profile's voice."}
Prefer 7–8 words. One natural thought, not slogan fragments, no subheadline crutch. The viewer must name the gain from the headline alone; hide only the method. Reject anything that could fit another niche unchanged.
Never tease a test, case, number or result unless the script documents it with an evidence id [E…]. No fake urgency, no guaranteed results, no negative comparison. For each option, "delivers" names the script block or quotes the line that pays it off.
Part titles: when the script has parts, one title per part (what that part delivers), 7–8 words.
Thumbnail text: 3 options, 2–4 words; a number only if the script cites it with an evidence id. Spoken hooks: 3 one-line alternates from the script's idea, in the founder's voice; they complement the headline, never repeat it.
Caption: one or two plain sentences: the gain, what's inside, and the comment-keyword CTA exactly as the script has it (if it has one).
${TRUTH} ${PLAIN}
Return JSON only: {"options": [{"title": "", "form": "", "why": "why this form fits", "delivers": "", "keep": true}], "parts": [".."], "thumbs": [".."], "hooks": [".."], "caption": ""}.`;

export const NO_SCRIPT = "Finalize packages the finished script, and there's no script yet. Write it, send it to Final, then make the package again.";
/** With no script: no model call, the working headline alone and a plain note (shown on the Packaging tab). */
export const finalizeEmpty = (working: string) => ({ script: "", titles: [[working, `Your working headline · kept unchanged · ${wordCount(working)} words`]] as [string, string][], thumbs: [] as string[], hooks: [] as string[], finalize: { at: Date.now(), model: "", options: [], parts: [], caption: "", flags: [NO_SCRIPT] } as Finalize });
/** The Packaging desk's work in Stability mode. */
export async function finalizePack(c: Ctx, sn: Snap, sc: { text: string; blocks: { name: string; md: string }[] }) {
  if (!sc.blocks.some((b) => b.md.trim())) return finalizeEmpty(c.ep.title);
  const [b, dat, fa, angle] = await Promise.all([c.get<{ icp?: IcpCard }>("brief"), c.get<any>("data"), c.get<any>("fact"), c.get<any>("angle")]);
  const stab = await stabDossier(c, sn, dat, fa?.facts);
  const allowed = new Set([...String(stab.register).matchAll(/^- \[(E\d{3,4})\]/gm)].map((m) => m[1]));
  const refs = await gateRefs(c.env, c.ep.channel);
  // Duplicates are other episodes' titles, never this episode's own working headline.
  refs.titles = (refs.titles ?? []).filter((t) => t.key !== c.ep.key);
  const intel = (c.ep.meta as any)?.intel?.record;
  const anchors = (Array.isArray(c.ch.anchors) ? c.ch.anchors : []).map((x: unknown) => s(x, 200)).filter(Boolean).slice(0, 20);
  const parts = Math.max(1, Number(sn.stabDraft?.parts) || 1);
  const user = [
    `Episode ${c.ep.key}. The founder's working headline (kept first, unchanged): ${c.ep.title}`,
    `The sub-niche: ${cardValue(b?.icp, sn, "sub_niche") || b?.icp?.sheetName || "(not set)"}`,
    intel?.logline ? `The approved intelligence record: ${intel.logline}${intel.missing_knowledge ? ` · missing knowledge: ${intel.missing_knowledge}` : ""}${intel.pattern ? ` · pattern: ${intel.pattern}` : ""}` : "",
    anchors.length ? `Founder calibration (follow the direction, don't copy the line):\n${anchors.map((x: string) => `- ${x}`).join("\n")}` : "",
    refs.rejected?.length ? `Headlines the founder rejected on the Headline Desk (learn from why):\n${refs.rejected.slice(0, 10).map((x) => `- ${x.headline}${x.reason ? ` · why: ${x.reason}` : ""}`).join("\n")}` : "",
    `The hook the founder chose: ${String(sn.chosenHook?.text ?? "(none)")}`,
    approvedPatternMd(sn, angle?.pattern) || "(the approved pattern is missing or stale)",
    `Kept evidence (only these ids prove anything):\n${stab.register.slice(0, 6000) || "(none)"}`,
    `Parts: ${parts}`,
    `The script:\n${sc.text.slice(0, 30000)}`,
  ].filter(Boolean).join("\n\n");
  const r = await complete(c.env, { episode: c.ep.key, what: "packaging (finalize)", model: c.env.MODEL_CHECK, maxTokens: MAX_OUT, exact: true, system: PROMPT(c.ep.channel), user });
  const raw = r.cut ? null : parseJson<any>(r.text);
  if (!raw) throw new Error(`Finalize's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}. Run Packaging again.`);
  return { script: sc.text, ...finalizeClean(raw, { working: c.ep.title, script: sc.text, allowed, refs, parts, model: r.model }) };
}
