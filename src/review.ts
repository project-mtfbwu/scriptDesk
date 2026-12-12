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

/** The quality gate (20 checks). "code" checks are decided by code; the editor still reads them. */
export const GATE: [n: number, check: string, by: "editor" | "code"][] = [
  [1, "Hook first: one complete thought with context, stakes or FOMO, curiosity and connection; no fragments", "editor"],
  [2, "The script opens on the hook you chose, word for word", "code"],
  [3, "The hook names the sub-niche, and the script pays off what it opened", "editor"],
  [4, "One ICP, one sub-niche, one message: it couldn't fit any other niche unchanged", "editor"],
  [5, "Audience questions are observed, or said as hypotheses", "editor"],
  [6, "Agree before expand: their valid existing pattern is respected", "editor"],
  [7, "Enough context for the next idea: each bridge explains the why, not filler", "editor"],
  [8, "Nested curiosity: the HOW is felt as a question before the method answers it", "editor"],
  [9, "Gap → mechanism → method: each link is explained, not just asserted", "editor"],
  [10, "A real, named case: what they did, what happened, and what it can't prove (implementation vs result), and whether it fits this ICP's market (a foreign case says so)", "editor"],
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
export function codeChecks(a: { blocks: { name: string; md: string }[]; hook: string; allowed: Set<string>; rejected: Set<string>; ctaReady: boolean }): Map<number, Omit<ReviewRow, "n" | "check" | "by">> {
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
  const naked = talk.split(/(?<=[.!?])\s+|\n/).filter((x) => (BENCH.test(x) || RESULT.test(x)) && !/\[[A-Z]{1,2}\d+\]/.test(x));
  out.set(12, naked.length ? { verdict: "REVISE", line: naked[0].trim().slice(0, 200), fix: `${naked.length} line${naked.length > 1 ? "s carry" : " carries"} a number or result with no source id. Cite a kept id or cut the number.` } : { verdict: "PASS", line: "", fix: "" });
  // 17: the comment-keyword CTA, a named resource, and its readiness.
  const cta = a.blocks.find((b) => /\bcomment\b/i.test(spoken(b.md)) && /\bsend you\b/i.test(spoken(b.md)));
  out.set(17, !cta ? { verdict: "REVISE", line: "", fix: "Add the comment-keyword CTA: \"Comment KEYWORD and we'll send you the [named resource].\"" }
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
  return out;
}

const PROMPT = (channel: string) => `You are an independent editor (Stability mode QC). You did not write this script. Compare it with the founder's approved episodes and the founder's corrections when given.
${stabilityRules(channel)}
${TRUTH} ${PLAIN}
Lines starting with // are production notes, not spoken. Tags like [E004] or [F2] are off-mic source ids.
Report every check below, PASS or REVISE. For REVISE give the exact line from the script (copied) and the fix, as one concrete suggestion in the founder's direction. Never rewrite the script. Suggest only. Be strict: a vague PASS helps nobody.
Checks:
${GATE.map(([n, t]) => `${n}. ${t}`).join("\n")}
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
  const code = codeChecks({ blocks: sc.blocks, hook, allowed, rejected, ctaReady });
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
  const r = await complete(c.env, { episode: c.ep.key, what: "stability review", model: c.env.MODEL_CHECK, maxTokens: 4000, exact: true, system: PROMPT(c.ep.channel), user });
  const raw = r.cut ? null : parseJson<{ rows?: any[] }>(r.text);
  if (!raw) throw new Error(`The review's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}. Click Review again.`);
  const byN = new Map((Array.isArray(raw.rows) ? raw.rows : []).map((x: any) => [Number(x?.n), x]));
  const rows: ReviewRow[] = GATE.map(([n, check, by]) => {
    const m: any = byN.get(n) ?? {}, k = code.get(n);
    const ed = { verdict: (String(m.verdict ?? "").toUpperCase() === "PASS" ? "PASS" : "REVISE") as ReviewRow["verdict"], line: String(m.line ?? "").slice(0, 300), fix: String(m.fix ?? "").slice(0, 400) };
    // A code check wins when it fails; when it passes, the editor's REVISE still shows (it may see what code can't).
    const v = k && (k.verdict === "REVISE" || ed.verdict === "PASS") ? k : byN.has(n) ? ed : k ?? { verdict: "REVISE" as const, line: "", fix: "The editor didn't report this check. Read it yourself." };
    return { n, check, by, ...v };
  });
  return { at: Date.now(), model: r.model, examples: !!memory, rows };
}
