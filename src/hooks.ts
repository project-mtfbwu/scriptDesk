// The Hook Builder (Stability pipeline, phase 4; spec stage 8 + "Hook Builder" + the founder's hook rules). One job:
// after the founder approves the pattern, write 5 hooks into the SAME approved gap and pattern, check each one
// PASS / FAIL, map the nested curiosity (the question each section opens and the next one answers) and plan the
// length (over about 3 minutes → parts of about 90 seconds, each with its own short hook).
//
// Where it runs: inside the existing Story step (DESK_IDS "struct"), only in Stability mode, after the CB previews.
// No new desk id, no new run step. The founder picks one hook on the Story tab (the "Use this hook" card pattern);
// the Writer opens on it word for word.
//
// The founder's hook rules (memory: script-hook-first-real-cases): the hook comes first and is ONE complete thought
// with context, stakes or FOMO, curiosity and connection, never fragments; "no hook means the reel fails". At least
// one hook is the founder-led interest format: Narrator (interest → opportunity → curiosity / measurability), then
// Founder (an affirmation specific to their reality → invitation); the interest line names the sub-niche. Evidence
// is how real named brands did it, never a placeholder. KPIs only from platform metrics, never invented benchmarks.
//
// Honesty is enforced by code (cleanHooks, pure): evidence ids must be kept ones; a number, money or result line
// with no kept id fails "stakes" and can't be picked; the sub-niche check and the fragment check are code checks.
// Cost: ONE Haiku call (spec: stage 8 on Haiku), no JSON retry.

import { complete, parseJson } from "./ai";
import { getSheet, stabilityRules, type IcpCard } from "./icp";
import { cardValue, keptCard } from "./stability";
import { BASELINE_RULE, PLAIN, TRUTH, channelText, episodeText, type Ctx } from "./desks";
import { stabDossier, type Snap } from "./desks2";
import { RESULT } from "./pattern";
import { recallJourney } from "./journey-memory";
import { examplesText, recallExamples } from "./examples";
import { PGS_FOUNDER_EXAMPLE, PGS_SPINE, spineOf, wordOverlap, type Spine } from "./spine";
import { pgsPromise } from "./headlines";

/** Spoken words a second (the page's SAY_WPS): the length plan's clock. */
export const WPS = 3;
/** Over this many seconds, the script splits into parts (24P_02 §12: "beyond three minutes"). */
export const SPLIT_OVER = 180;
/** Each part aims for about this many seconds. */
export const PART_SEC = 90;
const MAX_OUT = 12000; // V2 P10: 4000 cut off every time (Haiku thinking shares the budget); still under a cent.

export const MECHANISMS = ["interest", "identity", "existing behaviour", "opportunity", "curiosity", "case discovery", "demonstration", "aspiration", "FOMO", "investigation"] as const;
export const ROUTES: [id: string, label: string][] = [["pattern", "their existing pattern"], ["shift", "the market shift (FOMO)"], ["case", "the real case's surprising detail"], ["mechanism", "the counter-intuitive mechanism"], ["day", "a moment from their day"]];
/** Phase 4b: the PGS spine's routes. Hook 1 is the question about their aspiration plus the curious-friend founder line;
 *  there is no case route (PGS has no required case beat). */
export const PGS_ROUTES: [id: string, label: string][] = [["question", "the question about their aspiration"], ["pattern", "what most of us do"], ["reverse", "the reverse question"], ["discovery", "the worked example's discovery"], ["day", "a moment from their day"]];
export const CHECKS = ["context", "stakes", "curiosity", "connection", "coherence", "payoff", "subniche"] as const;
export type Verdict = ["PASS" | "FAIL", string];
export type Hook = {
  id: string; route: string; mechanism: string; format: "founder" | "single";
  /** founder format: narrator + founder; single: line. `text` is what the Writer opens on, word for word. */
  narrator: string; founder: string; line: string; text: string;
  evidence: string[]; checks: Record<(typeof CHECKS)[number], Verdict>; pickable: boolean;
};
export type MapRow = { section: string; answers: string; opens: string; words: number; restart: string };
export type LengthPlan = { words: number; seconds: number; split: boolean; parts: { n: number; sections: number[]; words: number; seconds: number; hook: string }[] };
export type Hooks = { at: number; model: string; spine?: "pgs"; subniche: string; hooks: Hook[]; map: MapRow[]; plan: LengthPlan; flags: string[] };

const s = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const BENCH = /\d+(?:\.\d+)?\s*(?:%|percent|x\b|×)|\bbenchmark|industry average|typical (?:rate|lift|conversion)/i;
const STOP = new Set("the and for with your you who are that this from into owner owners brand brands seller sellers selling business businesses people their them they what when where which while about over under than then just only also very more most less some any all".split(" "));
/** The sub-niche's own words (4+ letters, no filler), for the code check "the hook names the sub-niche". */
export const subnicheTerms = (t: string) => [...new Set(String(t ?? "").toLowerCase().replace(/\.(in|com|co\.uk)\b/g, " ").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !STOP.has(w)))];
const names = (text: string, terms: string[]) => { const t = text.toLowerCase(); return terms.find((w) => t.includes(w.slice(0, Math.max(4, w.length - 2)))); };
/** A spoken sentence of three words or fewer is a fragment ("One razor blade photo."), except a founder invitation. */
const fragment = (t: string) => t.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean).find((x) => (x.match(/\S+/g) ?? []).length <= 3);

/** The length plan, by code: sections grouped into parts of about 90 seconds when the whole runs over 3 minutes. */
export function lengthPlan(map: MapRow[], hookWords: number): LengthPlan {
  const total = hookWords + map.reduce((a, m) => a + m.words, 0), seconds = Math.round(total / WPS);
  if (seconds <= SPLIT_OVER || map.length < 2) return { words: total, seconds, split: false, parts: [{ n: 1, sections: map.map((_, i) => i), words: total, seconds, hook: "" }] };
  const n = Math.min(map.length, Math.max(2, Math.round(seconds / PART_SEC))), target = total / n;
  const parts: LengthPlan["parts"] = [];
  let cur: number[] = [], w = hookWords;
  map.forEach((m, i) => {
    const left = map.length - i, need = n - parts.length - 1; // sections still to place, parts still to open after this one
    if (cur.length && (w + m.words / 2 > target && need > 0 || left <= need)) { parts.push({ n: parts.length + 1, sections: cur, words: w, seconds: Math.round(w / WPS), hook: "" }); cur = []; w = 0; }
    cur.push(i); w += m.words;
  });
  if (cur.length) parts.push({ n: parts.length + 1, sections: cur, words: w, seconds: Math.round(w / WPS), hook: "" });
  for (const p of parts.slice(1)) p.hook = map[p.sections[0]]?.restart ?? "";
  return { words: total, seconds, split: true, parts };
}

/** The honesty and rule pass. Pure, so the harness can test it. `allowed` = kept evidence ids; `cases` = kept case ids. */
export function cleanHooks(raw: any, a: { allowed: Set<string>; cases: Set<string>; subniche: string; model: string; spine?: Spine; world?: string; priorFounder?: string[] }): Hooks {
  // PGS (phase 4b): the hook is in the student's world, so naming the ICP or niche counts as well as the sub-niche.
  const pgs = a.spine === "pgs", routes = pgs ? PGS_ROUTES : ROUTES;
  const flags: string[] = [], terms = pgs ? [...new Set([...subnicheTerms(a.subniche), ...subnicheTerms(a.world ?? "")])] : subnicheTerms(a.subniche);
  const ids = (v: unknown, where: string) => [...new Set((Array.isArray(v) ? v : [v]).map((x) => String(x ?? "").trim().toUpperCase()).filter((x) => /^E\d{3,4}$/.test(x)))].filter((id) => {
    if (a.allowed.has(id)) return true;
    flags.push(`${where}: ${id} isn't a kept item in the evidence register, so it was removed.`);
    return false;
  });
  // E-ids are off-mic: they never stay inside the spoken words.
  const words = (v: unknown, max = 400) => s(v, max).replace(/\s*[\[(]\s*E\d{3,4}(?:\s*[,;/&]\s*E\d{3,4})*\s*[\])]/gi, "").replace(/\bE\d{3,4}\b/g, "").replace(/\s+([.,;:!?])/g, "$1").trim();
  const hooks: Hook[] = (Array.isArray(raw?.hooks) ? raw.hooks : []).slice(0, 5).map((x: any, i: number) => {
    const where = `Hook ${i + 1}`;
    const founder = x?.format === "founder" || (x?.narrator && x?.founder);
    const narrator = founder ? words(x?.narrator) : "", fline = founder ? words(x?.founder, 200) : "", line = founder ? "" : words(x?.line ?? x?.narrator);
    const text = founder ? `${narrator}\n${fline}` : line;
    const evidence = ids(x?.evidence, where);
    const route = routes.find(([id]) => id === x?.route)?.[0] ?? routes[i]?.[0] ?? "pattern";
    const mech = (MECHANISMS as readonly string[]).find((m) => m.toLowerCase() === String(x?.mechanism ?? "").toLowerCase()) ?? (founder ? "interest" : "curiosity");
    const checks = Object.fromEntries(CHECKS.map((k) => { const v = x?.checks?.[k], ok = String(Array.isArray(v) ? v[0] : v?.verdict ?? v ?? "").toUpperCase() === "PASS"; return [k, [ok ? "PASS" : "FAIL", s(Array.isArray(v) ? v[1] : v?.why ?? "", 200)] as Verdict]; })) as Hook["checks"];
    let pickable = !!(founder ? narrator && fline : line);
    // Code checks (they override the model's own verdict).
    // The sub-niche goes in the first sentence: the narrator's interest line, or a single hook's opening.
    const opening = (founder ? narrator : line).split(/(?<=[.!?])\s+/)[0];
    const hit = names(opening, terms);
    if (terms.length) checks.subniche = hit ? ["PASS", `names "${hit}" (code check)`] : ["FAIL", pgs ? `${founder ? "The narrator's question" : "The hook"} isn't in their world: it names neither the sub-niche (${a.subniche}) nor the ICP (code check).` : `${founder ? "The interest line" : "The hook"} doesn't name the sub-niche (${a.subniche}) (code check).`];
    const frag = fragment(founder ? narrator : line);
    if (frag) { checks.coherence = ["FAIL", `"${frag}" is a fragment: the hook must be one complete thought (code check).`]; }
    const claim = [narrator, line].join(" ");
    if ((BENCH.test(claim) || RESULT.test(claim)) && !evidence.length) { checks.stakes = ["FAIL", "A number, result or promise with no kept evidence id (code check)."]; pickable = false; flags.push(`${where}: a number or result with no kept source, so it can't be picked.`); }
    if (route === "case" && !evidence.some((id) => a.cases.has(id))) { checks.stakes = ["FAIL", "The case route needs a real, named case you kept; there is none to cite (code check)."]; pickable = false; flags.push(`${where}: the case route has no kept case, so it can't be picked. Never a stand-in.`); }
    // PGS: never a promise of admission, visas, scholarships or jobs (the Headline Desk's rule, said aloud).
    const promise = pgs ? pgsPromise([narrator, fline, line].join("\n")) : undefined;
    if (promise) { checks.stakes = ["FAIL", `"${promise}" promises admission, a visa, a scholarship or a job; hedge it with might / could or cut it (code check).`]; pickable = false; flags.push(`${where}: "${promise}" is a promise PGS never makes, so it can't be picked.`); }
    // PGS: the hook is a question about their aspiration (a question counts as one complete thought).
    if (pgs && route === "question" && !/\?/.test(founder ? narrator : line)) flags.push(`${where}: the PGS hook is a question about their aspiration; this one isn't a question.`);
    // PGS (QC I4): the founder's line is worded fresh every episode. A copy of the spine's example or of an earlier
    // approved founder line (80%+ of the same words) is flagged, never blocked: the founder may keep it on purpose.
    if (pgs && fline) {
      const src = [["the spine's example", PGS_FOUNDER_EXAMPLE] as const, ...(a.priorFounder ?? []).map((t) => ["an earlier approved founder line", t] as const)].find(([, t]) => wordOverlap(fline, t) >= 0.8);
      if (src) flags.push(`${where}'s founder line copies ${src[0]} ("${src[1]}"): word it fresh for this episode.`);
    }
    if (founder && (!narrator || !fline)) flags.push(`${where}: the founder-led format needs both the narrator and the founder line.`);
    return { id: `H${i + 1}`, route, mechanism: mech, format: founder ? "founder" : "single", narrator, founder: fline, line, text, evidence, checks, pickable };
  }).filter((h: Hook) => h.text.trim());
  if (!hooks.length) throw new Error("The Hook Builder returned no hooks.");
  if (!hooks.some((h) => h.format === "founder")) flags.push(pgs ? "No hook came back as the PGS question with the founder's curious-friend line (Narrator → Founder). Make the hooks again, or write one yourself with Edit." : "No hook came back in the founder-led interest format (Narrator → Founder). Make the hooks again, or write one yourself with Edit.");
  const map: MapRow[] = (Array.isArray(raw?.map) ? raw.map : []).slice(0, 12).map((m: any) => ({ section: words(m?.section, 80), answers: words(m?.answers, 200), opens: words(m?.opens, 200), words: Math.max(0, Math.min(600, Math.round(Number(m?.words) || 0))), restart: words(m?.restart, 200) })).filter((m: MapRow) => m.section);
  const h0 = hooks.find((h) => h.format === "founder") ?? hooks[0];
  return { at: Date.now(), model: a.model, ...(pgs ? { spine: "pgs" as const } : {}), subniche: a.subniche, hooks, map, plan: lengthPlan(map, (h0.text.match(/\S+/g) ?? []).length), flags: [...new Set(flags)].slice(0, 20) };
}

const PROMPT = (channel: string) => `24P: Hook Builder (Stability mode).
${stabilityRules(channel)}
${TRUTH} ${PLAIN}

Write 5 hooks for this episode, each a different route into the SAME approved gap and pattern. Routes, one each, in this order: "pattern" (their existing pattern), "shift" (the market shift, FOMO as opportunity cost, never fear), "case" (the real case's surprising detail), "mechanism" (the counter-intuitive mechanism), "day" (a moment from their day). Use the ICP's own language. At least one hook acknowledges what they already know or have achieved (the card's Journey and Existing pattern lines) before the open question, for example "You already know ads, content and your website matter. Which one deserves your next rupee?" Never "are you struggling".
For each hook pick the mechanism that fits this pattern from: ${MECHANISMS.join(" · ")}. Pick by fit, never by rotation.
The founder's hook rules:
- The hook comes first. No hook means the reel fails.
- Each hook is ONE complete, natural thought of 1–2 spoken sentences (about 5 seconds) carrying context (they know in 2 seconds it is about them), stakes or FOMO (something to gain or protect now, supported, never invented), curiosity (the method stays open and they want it) and connection (it sounds like someone in their world, not an ad). Never chopped fragments, never a doubting question, never fear without the opportunity. Only promise what the approved pattern delivers.
- Hook 1 is the founder-led interest format: "narrator" = interest (names the sub-niche) → opportunity → curiosity or measurability; then "founder" = an affirmation specific to their reality → an invitation. Write the founder's affirmation and invitation fresh for this episode (never a stock "Let's go!" every time). Example of the shape only, never to copy: Narrator: "If you're selling on Amazon, there's a way to make every product image work toward your sales. And you can actually measure how well it works." Founder: "It's very important to sell effectively online. Let's go!"
- Name the sub-niche in every hook's first sentence.
- Evidence is how real named brands did it, cited by a kept evidence id in "evidence" (ids stay off-mic: never inside the spoken words). The "case" route needs a kept case id; if there is none, still write it, but as a curiosity line about finding out who has done it, with no invented brand or result.
- Any number, money or result needs its kept evidence id. KPIs only by the platform's own metric names; never a benchmark.
Check each hook PASS/FAIL on context · stakes · curiosity · connection · coherence (one complete thought) · payoff (the approved pattern pays it off) · subniche (names the sub-niche), with one short reason each. Be strict: FAIL is useful.
Calibrate against the founder's approved examples when given (follow the direction, never copy a line).
Then the nested curiosity map: the episode's sections in story order (recognize and agree → the gap → the real case → the method → the self-test → where it breaks → the two paths → the next level and CTA, merged or split as this pattern needs). For each: "section" (a short name), "answers" (the viewer's question it answers), "opens" (the question it raises, which the next section answers), "words" (an honest estimate of the spoken words it needs to explain the why with context; never compact), "restart" (one short, complete hook line that could open a part starting at this section, for a split into parts). No artificial suspense.
Return JSON only: {"hooks": [{"route", "mechanism", "format": "founder"|"single", "narrator", "founder", "line", "evidence": ["E…"], "checks": {"context": ["PASS"|"FAIL", "why"], "stakes": [..], "curiosity": [..], "connection": [..], "coherence": [..], "payoff": [..], "subniche": [..]}}], "map": [{"section", "answers", "opens", "words", "restart"}]}. A "founder" hook fills narrator and founder; a "single" hook fills line.`;

/** Phase 4b: the Hook Builder on the PGS spine. Same contract and checks as PROMPT; the routes, the founder-led shape
 *  and the section map follow the founder's PGS spine. */
const PGS_PROMPT = (channel: string) => `24P: Hook Builder (Stability mode, PGS spine).
${stabilityRules(channel)}
${TRUTH} ${PLAIN}

${PGS_SPINE}

Write 5 hooks for this episode, each a different route into the SAME approved gap and pattern. Routes, one each, in this order: "question" (the question about their aspiration, in their world), "pattern" (what most of us usually do), "reverse" (the reverse question: start from where they want to end up and work backward), "discovery" (the surprising thing the worked example uncovers), "day" (a moment from their day). Use the student's own language. At least one hook acknowledges what they already know or have achieved (the card's Journey and Existing pattern lines) before the open question. Never "are you struggling".
For each hook pick the mechanism that fits this pattern from: ${MECHANISMS.join(" · ")}. Pick by fit, never by rotation.
The founder's hook rules:
- The hook comes first. No hook means the reel fails.
- Each hook is ONE complete, natural thought of 1–2 spoken sentences (about 5 seconds) carrying context (they know in 2 seconds it is about them and their future), stakes (something to gain, an opportunity they may not have explored, never fear), curiosity (the answer stays open and they want it) and connection (it sounds like a friend in their world, not an ad). A question about their aspiration counts as one complete thought. Never chopped fragments, never fear, never a doubt about the student.
- Hook 1 is the PGS founder-led format: "narrator" = the question about their aspiration, in their world (it names who they are or what they're planning); then "founder" = a curious friend's affirmation plus an invitation, worded fresh for this episode (never the spine's example words).
- Name their world (the sub-niche, or who they are and what they're planning) in every hook's first sentence.
- Never promise admission, visas, scholarships, jobs or salaries. Outcomes are "might" or "could".
- Evidence ids from the kept register only, in "evidence" (ids stay off-mic: never inside the spoken words). Any number, money or result needs its kept evidence id; never an invented number. Example numbers from the pattern are illustrations: never in a hook.
Check each hook PASS/FAIL on context · stakes · curiosity · connection · coherence (one complete thought; a question counts) · payoff (the approved pattern pays it off) · subniche (in their world), with one short reason each. Be strict: FAIL is useful.
Calibrate against the founder's approved examples when given (follow the direction, never copy a line).
Then the nested curiosity map: the episode's sections in the spine's order (recognition and agreement → the reverse question → discovery, the worked example → the pattern they discover → validation → the solution and the possibility → CTA, merged or split as this pattern needs). For each: "section" (a short name), "answers" (the viewer's question it answers), "opens" (the question it raises, which the next section answers), "words" (an honest estimate of the spoken words it needs to explain the why with context; never compact), "restart" (one short, complete hook line that could open a part starting at this section, for a split into parts). No artificial suspense.
Return JSON only: {"hooks": [{"route", "mechanism", "format": "founder"|"single", "narrator", "founder", "line", "evidence": ["E…"], "checks": {"context": ["PASS"|"FAIL", "why"], "stakes": [..], "curiosity": [..], "connection": [..], "coherence": [..], "payoff": [..], "subniche": [..]}}], "map": [{"section", "answers", "opens", "words", "restart"}]}. A "founder" hook fills narrator and founder; a "single" hook fills line.`;

/** Builds the hooks, map and plan. Called by the Story desk in Stability mode, with the approved pattern's Markdown. */
export async function buildHooks(c: Ctx, sn: Snap, patternMd: string): Promise<Hooks> {
  const [b, dat, fa, cs, off] = await Promise.all([c.get<{ icp?: IcpCard }>("brief"), c.get<any>("data"), c.get<any>("fact"), c.get<any>("case"), c.get<any>("official")]);
  const stab = await stabDossier(c, sn, dat, fa?.facts);
  const allowed = new Set([...String(stab.register).matchAll(/^- \[(E\d{3,4})\]/gm)].map((m) => m[1]));
  // Kept case ids: a Case hunter row (leads) the founder marked Use, with its register id.
  const reg = await c.get<any>("evidence");
  const cases = new Set<string>((cs?.mentions?.rows ?? []).filter((r: any) => sn.sel?.[`leads:${r.id}`] === "use" && !sn.drop?.[`leads:${r.id}`]).map((r: any) => (reg?.items ?? []).find((x: any) => x.kind === "leads" && x.ref === r.id && x.status === "active")?.id).filter((id: any) => id && allowed.has(id)));
  const card = keptCard(b?.icp, sn);
  const subniche = [cardValue(b?.icp, sn, "sub_niche"), b?.icp?.sheetName].map((x) => String(x ?? "").trim()).find(Boolean) || cardValue(b?.icp, sn, "niche") || "";
  const examples = await recallJourney(c.env, c.ep.channel, `${c.ep.title}\n${patternMd.slice(0, 1500)}`, c.ep.key);
  // Phase 4b: the channel's spine. PGS hooks are in the student's world: the ICP and niche count as well as the sub-niche.
  const spine = spineOf(c.ch, c.ep.channel);
  const sheet = spine === "pgs" && b?.icp?.sheetId ? await getSheet(c.env, c.ep.channel, Number(b.icp.sheetId)).catch(() => null) : null;
  const world = spine === "pgs" ? [sheet?.fields?.icp?.value, sheet?.fields?.niche?.value, cardValue(b?.icp, sn, "current_existence")].filter(Boolean).join(" ") : "";
  // Phase 6: the founder's approved and rejected hooks (with why) and their hook corrections, from journey memory.
  const recalled = await recallExamples(c.env, c.ep.channel, `${c.ep.title}\n${subniche}\n${patternMd.slice(0, 1000)}`, { types: ["hook", "correction"], selfKey: c.ep.key, n: 8 });
  const verdicts = examplesText(recalled);
  // QC I4: earlier approved founder lines (the second line of a founder-led hook), so a copy can be flagged.
  const priorFounder = recalled.filter((x) => x.type === "hook" && x.verdict === "approved").map((x) => String(x.text ?? "").split("\n")[1] ?? "").map((t) => t.trim()).filter(Boolean);
  const user = [
    channelText(c.ch), episodeText(c),
    `The sub-niche: ${subniche || "(not set on the card: name the audience the brief names)"}`,
    card.length ? `The ICP Reality card the founder approved (statuses kept):\n${card.map((x) => `- ${x.label} [${x.status}]: ${x.value}`).join("\n")}` : "",
    patternMd,
    `Evidence you may cite (kept research, Mechanism and KPI desks):\n${`${stab.text}\n\n${stab.register}`.slice(0, 12000)}`,
    `Kept case ids: ${[...cases].join(", ") || `none (${cs?.hunter?.none || "no kept case"})`}`,
    `KPI decision rule: ${off?.kpi?.decision_rule || BASELINE_RULE}`,
    examples ? `The founder's approved examples (journey memory; calibrate the direction, never copy):\n${examples.slice(0, 5000)}` : "",
    verdicts ? verdicts.slice(0, 5000) : examples ? "" : "The founder's approved and rejected hooks: none recorded yet.",
  ].filter(Boolean).join("\n\n");
  const r = await complete(c.env, { episode: c.ep.key, what: "hook builder", model: c.env.MODEL_CHECK, maxTokens: MAX_OUT, exact: true, system: spine === "pgs" ? PGS_PROMPT(c.ep.channel) : PROMPT(c.ep.channel), user });
  const raw = r.cut ? null : parseJson<any>(r.text);
  if (!raw) throw new Error(`The Hook Builder's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}. Click Preview again to make the hooks again.`);
  return cleanHooks(raw, spine === "pgs" ? { allowed, cases, subniche, model: r.model, spine, world, priorFounder } : { allowed, cases, subniche, model: r.model });
}
