// The independent QC review (Stability pipeline, phase 4; spec stage 11). One job: read the script sent to Final as an
// editor who didn't write it, compare it with the founder's approved episodes (journey memory) and the founder's own
// corrections, and report PASS / REVISE per check with the exact line and a suggested fix. It never edits the script.
//
// Where it runs: inside the existing Packaging step (DESK_IDS "pack"), only in Stability mode, after the titles. No
// new desk id. The page shows it on the Final tab; "Review again" reruns the Packaging desk.
//
// The gate: spec stage 11's nine checks and the 24P_02 §16 quality questions, merged into the 20 below (the founder's
// hook rules first). Five of them are checked by code, not by the model, because code can be sure: the hook word for
// word, kept evidence ids, unsourced numbers, open placeholders, the CTA's readiness, and the length plan.
// Cost: ONE Haiku call (spec: stage 11 on Haiku), no JSON retry. Opus isn't used, so no Opus cost guard is needed.

import { complete, parseJson } from "./ai";
import { stabilityRules, type IcpCard } from "./icp";
import { cardValue } from "./stability";
import { PLAIN, TRUTH, type Ctx } from "./desks";
import { stabDossier, type Snap } from "./desks2";
import { approvedPatternMd, RESULT } from "./pattern";
import { memoryText } from "./memory";
import { examplesText, recallExamples } from "./examples";
import { SPLIT_OVER, WPS } from "./hooks";
import { GOV_CAVEAT, govUncovered, ILLUS_LABEL, PGS_SPINE, spineOf, type Spine } from "./spine";
import { pgsPromise } from "./headlines";

/** The quality gate (20 checks). "code" checks are decided by code; the editor still reads them. */
export const GATE: [n: number, check: string, by: "editor" | "code"][] = [
  [1, "Hook first: one complete thought with context, stakes or FOMO, curiosity and connection; no fragments", "editor"],
  [2, "The script opens on the hook you chose, word for word", "code"],
  [3, "The hook names the sub-niche, and the script pays off what it opened", "editor"],
  [4, "Serves the target niche first: the hook, ICP, case and method are built for it. One light line or framing may let a broader audience take the principle away, but it must not change the niche's hook, case or method", "editor"],
  [5, "Audience questions are observed, or said as hypotheses", "editor"],
  [6, "Agree before expand: their valid existing pattern is respected", "editor"],
  [7, "Enough context for the next idea: each bridge explains the why, not filler", "editor"],
  [8, "Nested curiosity: the HOW is felt as a question before the method answers it", "editor"],
  [9, "Gap → mechanism → method: each link is explained, not just asserted", "editor"],
  [10, "A real, named case: what they did, what happened, and what it can't prove (implementation vs result), and the script says where the case comes from and why the move transfers to this niche (a case from another category or country is fine when it says so; it fails only when the niche is not served first)", "editor"],
  [11, "Every claim carries a kept evidence id, and the source proves what it is used for", "code"],
  [12, "No number, result or promise without a source id; no invented benchmark", "code"],
  [13, "The method is complete: they can do it without buying anything", "editor"],
  [14, "Self-test with the platform's own metric names and a rule against their own baseline", "editor"],
  [15, "Where it breaks: limits, failure signs and what to fix first; and every visual named in the script is one we have the rights to show", "editor"],
  [16, "Two paths: DIY, or help, with a checklist to judge any provider", "editor"],
  [17, "CTA: comment keyword + a named resource (never \"a secret\"); pending until it's ready", "code"],
  [18, "The audience is the protagonist; no credentials or years on screen", "editor"],
  [19, "Voice: ACOS unchanged, the founder's calibration and lines kept, plain American English, no agency phrasing", "editor"],
  [20, "Optimism and length: they leave with a way forward; fully developed, and split into ~90s parts when over 3 minutes", "code"],
];
/** Phase 4b: the gate on the PGS spine. Same 20 numbers, so the page and history read it the same way; the case,
 *  "where it breaks" and "two paths" checks become the PGS spine's own beats (no PGS episode fails for leaving them out).
 *  Checks 10, 15 and 16 gain code halves: the inclusive "we", who official data covers, and no promise. */
const PGS_ROWS: Record<number, [check: string, by: "editor" | "code"]> = {
  1: ["Hook first: a question about their aspiration, in their world, then the founder's curious-friend line (an affirmation and an invitation, worded fresh); one complete thought (a question counts); no fragments", "editor"],
  3: ["The hook is in their world (the sub-niche or who they are), and the script pays off the question it asked", "editor"],
  6: ["Recognition and agreement: what we usually do, why it's understandable, then \"one more interesting way…\", the reverse question", "editor"],
  8: ["Nested curiosity: the reverse question is felt before the worked example answers it", "editor"],
  9: ["Discovery: a concrete worked example with steps they can do now, ending on the pattern they discover", "editor"],
  10: ["Inclusive voice: \"we / most of us\", a curious friend beside them, never a lecture. No case, breaks or paths beat is required; a kept real case sits inside Discovery or Validation and says what it can't prove", "code"],
  14: ["Validation: the pattern is checked against the courses and official data, comparing what each option could help them achieve, not rankings", "editor"],
  15: ["Limits are hedged with might / could; official data says who the figures cover (for example LEO); every visual named is one we have the rights to show", "code"],
  16: ["Solution: it puts everything together, then the possibility within their reach; no promise of admission, visas, scholarships or jobs", "code"],
  17: ["CTA: \"Comment KEYWORD to get the [named resource]\" plus a warm close (never \"a secret\"); pending until it's ready", "code"],
  19: ["Voice: ACOS unchanged, PGS's knowledgeable friend (Friends + HIMYM), conversational discovery, the founder's lines kept, plain American English", "editor"],
};
/** The gate for a channel's spine. OAS gets GATE unchanged. */
export const gateFor = (spine: Spine): typeof GATE => spine === "pgs" ? GATE.map(([n, check, by]) => PGS_ROWS[n] ? [n, ...PGS_ROWS[n]] : [n, check, by]) : GATE;
export type ReviewRow = { n: number; check: string; by: "editor" | "code"; verdict: "PASS" | "REVISE"; line: string; fix: string };
export type Review = { at: number; model: string; examples: boolean; rows: ReviewRow[]; error?: string };

const norm = (t: string) => String(t ?? "").replace(/\*\*(?:Narrator|Founder)\s*:\*\*|\b(?:Narrator|Founder)\s*:/gi, " ").replace(/^\s*\/\/.*$/gm, " ").replace(/\[[^\]]*\]|[*_>#]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const spoken = (md: string) => md.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const BENCH = /\d+(?:\.\d+)?\s*(?:%|percent|x\b|×)|\bbenchmark|industry average|typical (?:rate|lift|conversion)/i;

/** The comment-keyword CTA is ready only when the channel profile lists the resource as ready to send by comment DM
 *  ("dmReady", one resource per line). A resource still "to make" is never ready. The page uses the same rule. */
export function ctaReadyFor(ch: any, resource: string): boolean {
  const n = (t: string) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const r = n(resource.replace(/\((?:exists|to make)[^)]*\)\s*$/i, ""));
  if (!r || /to make/i.test(resource)) return false;
  const lines = (Array.isArray(ch?.dmReady) ? ch.dmReady : String(ch?.dmReady ?? "").split("\n")).map((x: unknown) => n(String(x))).filter(Boolean);
  return lines.some((l: string) => l === r || (l.split(" ").length >= 3 && r.includes(l)) || (r.split(" ").length >= 3 && l.includes(r)));
}

/** The six code checks. Pure, so the harness can test them. */
export function codeChecks(a: { blocks: { name: string; md: string }[]; hook: string; allowed: Set<string>; rejected: Set<string>; ctaReady: boolean; spine?: Spine }): Map<number, Omit<ReviewRow, "n" | "check" | "by">> {
  const out = new Map<number, Omit<ReviewRow, "n" | "check" | "by">>();
  const all = a.blocks.map((b) => b.md).join("\n\n"), talk = spoken(all);
  // 2: the chosen hook, word for word, at the very start.
  const first = norm(spoken(a.blocks.slice(0, 2).map((b) => b.md).join("\n\n")));
  out.set(2, !a.hook ? { verdict: "REVISE", line: "", fix: "Pick a hook on the Story tab; the Writer opens on it word for word." }
    : first.startsWith(norm(a.hook)) ? { verdict: "PASS", line: a.hook.split("\n")[0], fix: "" }
    : { verdict: "REVISE", line: a.blocks[0]?.md.split("\n").find((l) => l.trim()) ?? "", fix: `Open on your chosen hook exactly: "${a.hook.replace(/\n/g, " / ")}".` });
  // 11: every E-id is a kept one.
  const bad = [...new Set([...all.matchAll(/\bE\d{3,4}\b/g)].map((m) => m[0]).filter((id) => !a.allowed.has(id) || a.rejected.has(id)))];
  out.set(11, bad.length ? { verdict: "REVISE", line: bad.join(", "), fix: "Remove these ids or the lines that lean on them: they aren't kept evidence." } : { verdict: "PASS", line: "", fix: "" });
  // 12: a number, money, result or benchmark sentence needs a source tag.
  const naked = talk.split("\n").filter((para) => !/\[illustration\]/i.test(para)).join("\n").split(/(?<=[.!?])\s+|\n/).filter((x) => (BENCH.test(x) || RESULT.test(x)) && !/\[[A-Z]{1,2}\d+\]/.test(x) && !/\[illustration\]/i.test(x)); // V2: a tagged worked scenario is an illustration, not a claim
  out.set(12, naked.length ? { verdict: "REVISE", line: naked[0].trim().slice(0, 200), fix: `${naked.length} line${naked.length > 1 ? "s carry" : " carries"} a number or result with no source id. Cite a kept id or cut the number.` } : { verdict: "PASS", line: "", fix: "" });
  // 17: the comment-keyword CTA, a named resource, and its readiness.
  const pgs = a.spine === "pgs";
  const cta = a.blocks.find((b) => /\bcomment\b/i.test(spoken(b.md)) && (pgs ? /\b(?:to get|send you)\b/i : /\bsend you\b/i).test(spoken(b.md)));
  out.set(17, !cta ? { verdict: "REVISE", line: "", fix: pgs ? "Add the comment-keyword CTA: \"Comment KEYWORD to get the [named resource].\" plus a warm close." : "Add the comment-keyword CTA: \"Comment KEYWORD and we'll send you the [named resource].\"" }
    : /\bsecret\b/i.test(cta.md) ? { verdict: "REVISE", line: spoken(cta.md).trim(), fix: "Name the actual resource; never \"a secret\"." }
    : !a.ctaReady ? { verdict: "REVISE", line: spoken(cta.md).trim().split("\n")[0], fix: "Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist." }
    : { verdict: "PASS", line: spoken(cta.md).trim().split("\n")[0], fix: "" });
  // 20 (length part): over 3 minutes must be split into parts.
  const words = (talk.replace(/\[[^\]]*\]/g, "").match(/\S+/g) ?? []).length, sec = Math.round(words / WPS);
  const parts = a.blocks.filter((b) => /^Part \d/i.test(b.name)).length + 1;
  out.set(20, sec > SPLIT_OVER && parts < 2 ? { verdict: "REVISE", line: `${words} words, about ${sec}s`, fix: "Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook." } : { verdict: "PASS", line: `${words} words, about ${sec}s${parts > 1 ? ` in ${parts} parts` : ""}`, fix: "" });
  // Open placeholders block approval anyway; say so here too (folded into 12).
  const open = all.match(/\[(?:confirm|needs source|needs research|your story)[^\]]*\]/i);
  if (open && out.get(12)!.verdict === "PASS") out.set(12, { verdict: "REVISE", line: open[0], fix: "Resolve the open placeholder before approval." });
  // Example numbers (phase 4b): shown on screen labelled illustrative, and never without their exclusions note.
  const illus = a.blocks.find((b) => b.md.includes(ILLUS_LABEL) && !/Leaves out:/i.test(b.md));
  if (illus && out.get(12)!.verdict === "PASS") out.set(12, { verdict: "REVISE", line: illus.md.split("\n")[0], fix: "These example numbers need their exclusions note (what they leave out) before they go on screen." });
  // QC I3: only the app's example-numbers block may put numbers or the illustrative label on screen. Any other block's
  // "// visual:" line with a number, result or the label is an unchecked on-screen claim.
  const fake = a.blocks.filter((b) => !/^Example numbers\b/.test(b.name)).flatMap((b) => b.md.split("\n")).find((l) => /^\s*\/\/\s*visual:/i.test(l) && (l.includes(ILLUS_LABEL) || BENCH.test(l) || RESULT.test(l)));
  if (fake && out.get(12)!.verdict === "PASS") out.set(12, { verdict: "REVISE", line: fake.trim().slice(0, 200), fix: "An on-screen note carries numbers or the illustrative label. Only your approved example numbers go on screen; cite a kept id in a spoken line, or cut it." });
  if (pgs) {
    const said = talk.split(/(?<=[.!?])\s+|\n/), ctaTalk = cta ? spoken(cta.md) : "";
    // 10: the inclusive "we / most of us" (the recognition beat says what WE usually do).
    const we = /\bmost of us\b|\bwe\b/i.test(talk.replace(ctaTalk, ""));
    out.set(10, we ? { verdict: "PASS", line: "", fix: "" } : { verdict: "REVISE", line: "", fix: "Say the recognition in the inclusive \"we / most of us\": what we usually do, and why that's understandable." });
    // 15: official graduate outcomes data says who the figures cover.
    // QC I1: coverage about graduates, in the same sentence as the data or the next one.
    const gov = govUncovered(talk);
    out.set(15, gov ? { verdict: "REVISE", line: gov.trim().slice(0, 200), fix: GOV_CAVEAT } : { verdict: "PASS", line: "", fix: "" });
    // 16: no promise of admission, visas, scholarships or jobs.
    const pro = said.map((x) => [x, pgsPromise(x)] as const).find(([, p]) => p);
    out.set(16, pro ? { verdict: "REVISE", line: pro[0].trim().slice(0, 200), fix: `"${pro[1]}" is a promise PGS never makes. Hedge it with might / could, or cut it.` } : { verdict: "PASS", line: "", fix: "" });
  }
  return out;
}

const PROMPT = (channel: string, spine: Spine = "oas") => `You are an independent editor (Stability mode QC). You did not write this script. Compare it with the founder's approved episodes and the founder's corrections when given.
${stabilityRules(channel)}
${TRUTH} ${PLAIN}
Lines starting with // are production notes, not spoken. Tags like [E004] or [F2] are off-mic source ids.
Report every check below, PASS or REVISE. For REVISE give the exact line from the script (copied) and the fix, as one concrete suggestion in the founder's direction. Never rewrite the script. Suggest only. Be strict: a vague PASS helps nobody.
${spine === "pgs" ? `${PGS_SPINE}\n${GOV_CAVEAT}\nExample numbers marked "${ILLUS_LABEL}" are on-screen illustrations: never a claim, and they must carry their exclusions note.\n` : ""}Checks:
${gateFor(spine).map(([n, t]) => `${n}. ${t}`).join("\n")}
Return JSON only: {"rows": [{"n": number, "verdict": "PASS"|"REVISE", "line": "the exact line, or \\"\\"", "fix": "one suggestion, or \\"\\""}]} with all 20.`;

/** Runs the review on the script sent to Final. Called by the Packaging desk in Stability mode. */
export async function reviewScript(c: Ctx, sn: Snap, sc: { text: string; blocks: { name: string; md: string }[] }): Promise<Review> {
  const [b, dat, fa, angle, reg] = await Promise.all([c.get<{ icp?: IcpCard }>("brief"), c.get<any>("data"), c.get<any>("fact"), c.get<any>("angle"), c.get<any>("evidence")]);
  const stab = await stabDossier(c, sn, dat, fa?.facts);
  const allowed = new Set([...String(stab.register).matchAll(/^- \[(E\d{3,4})\]/gm)].map((m) => m[1]));
  const skipped = new Set(Object.entries(sn.sel ?? {}).filter(([, v]) => v === "skip").map(([k]) => k.split(":")[1]));
  const rejected = new Set<string>((reg?.items ?? []).filter((x: any) => x.ref && skipped.has(x.ref)).map((x: any) => x.id));
  const hook = String(sn.chosenHook?.text ?? "");
  const ctaReady = ctaReadyFor(c.ch, String(sn.stabDraft?.resource ?? ""));
  const spine = spineOf(c.ch, c.ep.channel);
  const code = codeChecks(spine === "pgs" ? { blocks: sc.blocks, hook, allowed, rejected, ctaReady, spine } : { blocks: sc.blocks, hook, allowed, rejected, ctaReady });
  const subniche = cardValue(b?.icp, sn, "sub_niche") || b?.icp?.sheetName || "";
  const memory = await memoryText(c.env, c.ep.channel, `${c.ep.title}\n${sc.text.slice(0, 1500)}`, { selfKey: c.ep.key, scripts: 2 }).catch(() => "");
  // Phase 6: the founder's before/after corrections on earlier Stability episodes (journey memory examples).
  const fixes = examplesText(await recallExamples(c.env, c.ep.channel, `${c.ep.title}\n${sc.text.slice(0, 1500)}`, { types: ["correction"], selfKey: c.ep.key, n: 6 }));
  const user = [
    `Episode ${c.ep.key}: ${c.ep.title}`, `The sub-niche: ${subniche || "(not set)"}`,
    `The hook the founder chose (the script must open on it word for word):\n${hook || "(none chosen)"}`,
    approvedPatternMd(sn, angle?.pattern) || "(the approved pattern is missing or stale)",
    `Kept evidence (what each source supports and doesn't):\n${stab.register.slice(0, 10000)}`,
    memory ? `The founder's approved episodes and corrections (journey memory):\n${memory.slice(0, 9000)}` : "The founder's approved episodes: none in journey memory yet. Judge by the checks alone.",
    ...(fixes ? [fixes.slice(0, 4000)] : []),
    `The script:\n${sc.text.slice(0, 30000)}`,
  ].join("\n\n");
  const r = await complete(c.env, { episode: c.ep.key, what: "stability review", model: c.env.MODEL_CHECK, maxTokens: 10000, exact: true, system: PROMPT(c.ep.channel, spine), user });
  const raw = r.cut ? null : parseJson<{ rows?: any[] }>(r.text);
  if (!raw) throw new Error(`The review's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}. Click Review again.`);
  const byN = new Map((Array.isArray(raw.rows) ? raw.rows : []).map((x: any) => [Number(x?.n), x]));
  const rows: ReviewRow[] = gateFor(spine).map(([n, check, by]) => {
    const m: any = byN.get(n) ?? {}, k = code.get(n);
    const ed = { verdict: (String(m.verdict ?? "").toUpperCase() === "PASS" ? "PASS" : "REVISE") as ReviewRow["verdict"], line: String(m.line ?? "").slice(0, 300), fix: String(m.fix ?? "").slice(0, 400) };
    // A code check wins when it fails; when it passes, the editor's REVISE still shows (it may see what code can't).
    const v = k && (k.verdict === "REVISE" || ed.verdict === "PASS") ? k : byN.has(n) ? ed : k ?? { verdict: "REVISE" as const, line: "", fix: "The editor didn't report this check. Read it yourself." };
    return { n, check, by, ...v };
  });
  return { at: Date.now(), model: r.model, examples: !!memory, rows };
}
