// The Pattern Builder (Stability pipeline, phase 3; spec stage 7, "the key gate"). One job: after research, turn what
// the founder kept into the complete teachable solution, before any hook or dialogue is written. It builds ON the
// founder's own method (episode context, notes, Anjay input, their version, the brief); it never replaces it.
//
// Where it runs: inside the existing Angle step (DESK_IDS "angle"), and only when the episode is in Stability mode.
// The page skips the angle step for every other episode (okDossier goes straight to Story), so in Stability mode the
// angle slot is free: the dossier's OK sends the run to "angle" (this builder) and it stops at the existing "you1",
// where the founder Uses / Skips / edits each part and approves the pattern. DESK_IDS and progress are untouched.
//
// Honesty is enforced by code, the same way phase 2 does it:
// - an evidence id must be in the episode's register AND be one the founder kept; any other id is removed and flagged
// - an example is "real" only when it cites such an id; otherwise it is labelled an illustration
// - a case keeps only a kept Case hunter id, and its class (implementation / reported / tested) comes from the
//   Case hunter's row, never from this model
// - a percentage, "x lift", benchmark or "typical rate" sentence survives only when it cites a kept evidence id
// - the decision rule is always relative to the viewer's own baseline (the KPI desk's rule)
// - the offer must be one the channel profile names; a resource is "exists" only if the profile or founder names it
// Cost: ONE model call (Opus, Haiku fallback), never a JSON retry; a worst-case estimate is checked against $0.50
// before it runs, and the inputs are trimmed to fit.

import { complete, parseJson } from "./ai";
import { estimateUsd } from "./icpresearch";
import { stabilityRules, type IcpCard } from "./icp";
import { keptCard } from "./stability";
import { BASELINE_RULE, PLAIN, TRUTH, approvedResearchBrief, channelText, dossierMd, draftText, episodeText, founderKnowledge, type Ctx } from "./desks";
import { snapOf, stabDossier, type Snap } from "./desks2";
import type { Register } from "./evidence";

const OPUS = "anthropic/claude-opus-5.5";
/** The per-build cap (spec: about $0.15–0.40 an episode on Opus). The estimate is the worst case, not the usual cost. */
export const PATTERN_CAP = 0.5;
const MAX_OUT = 5000;

export type PatternStep = { what: string; why: string; how: string; example: { text: string; source: string }; evidence: string[]; measure: string; fails_when: string; from: "founder" | "research" | "ours" };
export type Pattern = {
  at: number; model: string; estimate: number; status: "proposed";
  founder_method: { given: boolean; summary: string; how_built_on: string; concerns: { concern: string; evidence: string[] }[] };
  knowledge_gap: string; pattern_name: string; summary: string; mechanism: { text: string; evidence: string[] };
  steps: PatternStep[];
  cases: { id: string; class: string; name: string; shows: string }[]; cases_none?: string;
  validation: { self_test: string; decision_rule: string };
  limitations: string[]; worksheet: { title: string; columns: string[] }; pro_checklist: string[];
  commercial: { diy: string; resource: { title: string; readiness: "exists" | "to make" }; course_or_service: string };
  higher_stability: string; open_questions: string[];
  /** What code removed or relabelled, for the founder to see. */
  flags: string[];
};
/** What the page saves in the History snapshot when the founder approves at "you1" (phase 4's Writer reads this). */
export type ApprovedPattern = { at: number; name: string; status: "proposed"; items: { kind: "pattern" | "pstep"; label: string; [field: string]: unknown }[] };

const s = (v: unknown, max = 1200) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);
const arr = (v: unknown, max = 12) => (Array.isArray(v) ? v : []).map((x) => s(x, 400)).filter(Boolean).slice(0, max);
const BENCH = /\d+(?:\.\d+)?\s*(?:%|percent|x\b|×)|\bbenchmark|industry average|typical (?:rate|lift|conversion)|guarantee/i;

/** The honesty pass. Pure, so the harness can test it: `allowed` = kept evidence ids, `caseRows` = E-id → case row. */
export function cleanPattern(raw: any, a: { allowed: Set<string>; caseRows: Map<string, { class: string; name: string }>; hunterNone: string; kpiRule: string; offers: string; founderText: string; founderGiven: boolean; model: string; estimate: number }): Pattern {
  const flags: string[] = [];
  const ids = (v: unknown, where: string) => [...new Set((Array.isArray(v) ? v : [v]).map((x) => String(x ?? "").trim().toUpperCase()).filter(Boolean))].filter((id) => {
    if (a.allowed.has(id)) return true;
    flags.push(`${where}: ${id} isn't a kept item in the evidence register, so it was removed.`);
    return false;
  });
  // [E…] inside text: kept only when allowed. A % / benchmark sentence stays only when it cites a kept id.
  const text = (v: unknown, where: string, max = 1200) => {
    const t = s(v, max).replace(/\s*\[(E\d{3,4})\]/gi, (m, id) => {
      if (a.allowed.has(id.toUpperCase())) return m;
      flags.push(`${where}: ${id} isn't a kept item in the evidence register, so the citation was removed.`);
      return "";
    });
    return t.split(/(?<=[.!?])\s+|\n/).filter((sent) => {
      if (!BENCH.test(sent) || /\[E\d{3,4}\]/i.test(sent)) return true;
      flags.push(`${where}: removed "${sent.slice(0, 80)}" (a number, benchmark or promise with no kept source).`);
      return false;
    }).join(" ").trim();
  };
  const fromOk = (v: unknown) => (v === "founder" && a.founderGiven ? "founder" : v === "research" ? "research" : "ours") as PatternStep["from"];
  const steps: PatternStep[] = (Array.isArray(raw?.steps) ? raw.steps : []).slice(0, 10).map((x: any, i: number) => {
    const where = `Step ${i + 1}`, ex = x?.example ?? {}, exText = text(typeof ex === "string" ? ex : ex.text, `${where} example`, 600);
    const src = String((typeof ex === "string" ? "" : ex.source) ?? "").trim().toUpperCase();
    const real = a.allowed.has(src);
    if (src && src !== "ILLUSTRATION" && !real) flags.push(`${where} example: ${src} isn't a kept evidence id, so the example is labelled an illustration.`);
    return { what: text(x?.what, where, 300), why: text(x?.why, where, 800), how: text(x?.how, where, 1200), example: { text: exText, source: real ? src : "illustration" },
      evidence: ids(x?.evidence, where), measure: text(x?.measure, `${where} measure`, 400), fails_when: text(x?.fails_when, where, 500), from: fromOk(x?.from) };
  }).filter((x: PatternStep) => x.what);
  if (!steps.length) throw new Error("The Pattern Builder returned no steps, so nothing was saved. Build it again.");
  // Cases: only kept Case hunter ids; the class is the Case hunter's, not the model's.
  const cases = (Array.isArray(raw?.cases) ? raw.cases : []).flatMap((x: any) => {
    const id = String(x?.id ?? "").trim().toUpperCase(), row = a.caseRows.get(id);
    if (!row) { if (id) flags.push(`Cases: ${id} isn't a case you kept from the Case hunter, so it was removed.`); return []; }
    return [{ id, class: row.class, name: row.name, shows: text(x?.shows ?? x?.use, `Case ${id}`, 500) }];
  }).slice(0, 4);
  // The decision rule is always relative to their own baseline; any number or value word falls back to the KPI desk's rule.
  let rule = text(raw?.validation?.decision_rule, "Decision rule", 500);
  if (!rule || /\d|percent|\blift\b|benchmark|\bgood\b|healthy|average|typical/i.test(rule)) { if (rule) flags.push(`Decision rule: "${rule.slice(0, 80)}" was replaced by the rule against your own baseline.`); rule = a.kpiRule || BASELINE_RULE; }
  // The offer must be one the channel profile names.
  const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  let offer = s(raw?.commercial?.course_or_service, 300);
  if (offer && !(a.offers && (norm(a.offers).includes(norm(offer)) || a.offers.split("\n").some((o) => norm(o).length > 3 && norm(offer).includes(norm(o)))))) {
    flags.push(`Offer: "${offer.slice(0, 80)}" isn't named in the channel profile, so it was left out. Add the offer to the profile's CTAs to use it.`); offer = "";
  }
  const res = raw?.commercial?.resource ?? {}, resTitle = s(typeof res === "string" ? res : res.title, 200);
  const named = resTitle && norm(`${a.offers}\n${a.founderText}`).includes(norm(resTitle));
  const conc = (Array.isArray(raw?.founder_method?.concerns) ? raw.founder_method.concerns : []).slice(0, 5).flatMap((x: any) => {
    const ev = ids(x?.evidence, "A concern about your method");
    // The founder's method is built on; only an evidence-based concern may be raised against it.
    if (!ev.length) { if (x?.concern) flags.push(`A concern about your method had no kept evidence, so it was left out: "${s(x.concern, 80)}"`); return []; }
    return [{ concern: text(x?.concern, "Concern", 400), evidence: ev }];
  });
  return {
    at: Date.now(), model: a.model, estimate: Math.round(a.estimate * 1000) / 1000, status: "proposed",
    founder_method: { given: a.founderGiven, summary: a.founderGiven ? s(raw?.founder_method?.summary, 800) : "", how_built_on: a.founderGiven ? text(raw?.founder_method?.how_built_on, "Your method", 800) : "", concerns: conc },
    knowledge_gap: text(raw?.knowledge_gap, "Knowledge gap", 600), pattern_name: s(raw?.pattern_name, 80) || "Untitled pattern", summary: text(raw?.summary ?? raw?.pattern_summary, "Summary", 800),
    mechanism: { text: text(raw?.mechanism?.text ?? raw?.mechanism, "Mechanism", 1200), evidence: ids(raw?.mechanism?.evidence ?? raw?.evidence_refs, "Mechanism") },
    steps, cases, ...(cases.length ? {} : { cases_none: a.hunterNone || "No case you kept fits this pattern yet. Say so on screen; never use a stand-in." }),
    validation: { self_test: text(raw?.validation?.self_test, "Self-test", 800), decision_rule: rule },
    limitations: arr(raw?.limitations, 8).map((x) => text(x, "Limitations", 400)).filter(Boolean),
    worksheet: { title: s(raw?.worksheet?.title, 120), columns: arr(raw?.worksheet?.columns, 12) },
    pro_checklist: arr(raw?.pro_checklist, 10).map((x) => text(x, "Pro checklist", 300)).filter(Boolean),
    commercial: { diy: text(raw?.commercial?.diy, "DIY", 800), resource: { title: resTitle, readiness: named && (res?.readiness === "exists") ? "exists" : "to make" }, course_or_service: offer },
    higher_stability: text(raw?.higher_stability, "Higher stability", 600), open_questions: arr(raw?.open_questions, 8),
    flags: [...new Set(flags)].slice(0, 30),
  };
}

const PROMPT = (channel: string) => `24P: Solution Pattern Builder.
You are a research-driven strategist and educator, not a scriptwriter. Your objective: develop a practical solution pattern that helps the selected ICP protect, maintain or elevate their existing stability.

${stabilityRules(channel)}
${TRUTH} ${PLAIN}

Start with: the approved ICP Reality card, the research the founder marked Use (each with its evidence id), the Mechanism desk, the Case hunter, the KPI desk, the counterarguments, and the founder's own method and notes.
The founder's own teaching outranks yours. If the founder supplied a method, BUILD ON IT: keep their steps, their order and their words; add only what the evidence supports; flag only evidence-based concerns (each with a kept evidence id). Never replace it. Mark each step "from": "founder" (their step), "research" (a step the kept evidence adds) or "ours" (our strategic conclusion).
Stage 1, understand their reality: current existence, established stability, desired stability, existing beliefs, current methods and the valid parts of those methods.
Stage 2, the missing pattern: the one important relationship, method or dimension they are overlooking, and why knowing it could help them reach their desired stability. Never assume ignorance, failure or dissatisfaction without evidence.
Stage 3, mechanism: why it could work. Keep observed behaviour, established facts, independent research, reported results and our own strategic conclusions apart. Include the contradicting evidence and where it may not work.
Stage 4, the complete solution: an actionable framework, 3–8 steps. For every step: what to do · why it matters · how to do it (beginner level: tools, where to click, what to prepare) · a practical example · the supporting evidence ids · what to measure or verify · where it could fail. Never withhold the useful core.
Examples: a real example must cite the kept evidence id it comes from ("source": "E004"). Anything else is "source": "illustration" and must read as an illustration (a made-up shop or product, no named brand, no numbers that look like results).
Stage 5, validate: the most relevant real case from the Case hunter ids you were given, and what it shows (the code adds its class: implementation, reported result or tested result). If none fits, return no cases. Give the viewer a way to test it themselves, using the KPI desk's metric names and test tool. The decision rule compares to their own baseline. Never invent benchmarks, statistics or guaranteed outcomes.
Stage 6, commercial application: the complete DIY route · a checklist for judging professional help (useful even if they hire someone else) · one downloadable resource (worksheet or tracker; "readiness": "exists" only if the founder or the channel profile names it, else "to make") · the relevant course or service, ONLY if the channel profile's CTAs name it (else ""). The audience's achievement is the objective; our product is optional.
Cite evidence only with the E-ids listed under "Evidence you may cite". Do not write dialogue, hooks or headlines. Be concise: short plain sentences.
Return JSON only: {"founder_method": {"summary": the founder's method in their words, or "" if none, "how_built_on": how the pattern keeps and extends it, "concerns": [{"concern", "evidence": ["E…"]}]}, "knowledge_gap", "pattern_name": 2–6 words, "summary": 2–3 sentences, "mechanism": {"text", "evidence": ["E…"]}, "steps": [{"what", "why", "how", "example": {"text", "source": "E…" or "illustration"}, "evidence": ["E…"], "measure", "fails_when", "from": "founder"|"research"|"ours"}], "cases": [{"id": "E…", "shows": what it shows for this pattern and what it doesn't}], "validation": {"self_test", "decision_rule"}, "limitations": [".."], "worksheet": {"title", "columns": [".."]}, "pro_checklist": [".."], "commercial": {"diy", "resource": {"title", "readiness": "exists"|"to make"}, "course_or_service"}, "higher_stability", "open_questions": [".."]}`;

/** The founder's own method, from everything they wrote for this episode. "" when they wrote nothing. */
function founderMethod(c: Ctx, sn: Snap): string {
  const x = sn as any;
  return [
    c.ep.context && `Episode context (the founder's first note):\n${c.ep.context}`,
    founderKnowledge(sn),
    String(x.input ?? "").trim() && `Anjay input (the founder's own direction):\n${String(x.input).trim()}`,
    String(x.myVersion ?? "").trim() && `The founder's own version of the episode:\n${String(x.myVersion).trim()}`,
    String(x.cbInput ?? "").trim() && `The founder's story notes:\n${String(x.cbInput).trim()}`,
  ].filter(Boolean).join("\n\n");
}

/** Builds the pattern. Called by the Angle desk in Stability mode. */
export async function buildPattern(c: Ctx): Promise<Pattern> {
  const sn = await snapOf(c);
  const [b, reg, dat, fa, cs, off, co] = await Promise.all([c.get<{ icp?: IcpCard }>("brief"), c.get<Register>("evidence"), c.get<any>("data"), c.get<any>("fact"), c.get<any>("case"), c.get<any>("official"), c.get<any>("counter")]);
  const card = keptCard(b?.icp, sn), brief = (await approvedResearchBrief(c, sn)).brief;
  const stab = await stabDossier(c, sn, dat, fa?.facts);
  // The ids the model may cite: exactly the ones in the kept register (Use cards, plus the Mechanism and KPI sources).
  const allowed = new Set([...String(stab.register).matchAll(/^- \[(E\d{3,4})\]/gm)].map((m) => m[1]));
  const kept = (ref: string) => sn.sel?.[`leads:${ref}`] === "use" && !sn.drop?.[`leads:${ref}`];
  const caseRows = new Map<string, { class: string; name: string }>();
  for (const r of cs?.mentions?.rows ?? []) {
    const id = (reg?.items ?? []).find((x) => x.kind === "leads" && x.ref === r.id && x.status === "active")?.id;
    if (id && allowed.has(id) && kept(r.id) && r.class) caseRows.set(id, { class: r.class, name: String(r.name ?? r.brand ?? "") });
  }
  const counter = (co?.counter ?? []).filter((x: any) => sn.sel?.[`counter:${x.id}`] === "use").map((x: any) => `- ${x.id} (${x.kind ?? "Objection"}): ${x.text}${x.answer ? ` · honest answer: ${x.answer}` : ""}`).join("\n");
  const method = founderMethod(c, sn), note = await draftText(c, sn);
  const offers = [...(Array.isArray(c.ch.ctas) ? c.ch.ctas : []).map((x: unknown) => Array.isArray(x) ? x.join(": ") : String(x)), c.ch.offer, c.ch.offers].filter(Boolean).join("\n");
  const parts: [string, string, number][] = [
    ["Channel", channelText(c.ch), 2500],
    ["Episode", episodeText(c), 3000],
    ["The ICP Reality card the founder approved (each line keeps its evidence status)", card.map((x) => `- ${x.label} [${x.status}]: ${x.value}`).join("\n") || "(no card approved: work from the brief)", 3000],
    ["The founder's own method and notes (build on this; never replace it)", method || "(the founder wrote no method for this episode: propose one, clearly as ours)", 7000],
    ["The approved brief", brief, 7000],
    ["What they already know (the founder's approved note)", note, 2500],
    ["Evidence you may cite (kept research, Mechanism desk and KPI desk, with ids)", `${stab.text}\n\n${stab.register}`, 16000],
    ["Case hunter ids you may use as cases", [...caseRows].map(([id, r]) => `- ${id}: ${r.name} (${r.class})`).join("\n") || `(none: ${cs?.hunter?.none || "no kept case"})`, 1500],
    ["KPI desk decision rule", off?.kpi?.decision_rule || BASELINE_RULE, 500],
    ["Counterarguments and limits the founder kept", counter || "(none kept)", 3000],
    ["Approved dossier (context)", await dossierMd(c).catch(() => ""), 6000],
  ];
  const sys = PROMPT(c.ep.channel);
  const userOf = (scale: number) => parts.filter(([, t]) => String(t ?? "").trim()).map(([h, t, max]) => `## ${h}\n${String(t).slice(0, Math.floor(max * scale))}`).join("\n\n");
  // Cost guard: trim the inputs until the worst case of one call fits the cap; refuse if it never does.
  let scale = 1, user = userOf(1), est = estimateUsd(OPUS, sys.length + user.length, MAX_OUT, c.env.MODEL_CHECK);
  while (est > PATTERN_CAP && scale > 0.3) { scale -= 0.1; user = userOf(scale); est = estimateUsd(OPUS, sys.length + user.length, MAX_OUT, c.env.MODEL_CHECK); }
  if (est > PATTERN_CAP) throw new Error(`Budget guard: the Pattern Builder could cost up to $${est.toFixed(2)}, over the $${PATTERN_CAP.toFixed(2)} cap. Nothing ran.`);
  const r = await complete(c.env, { episode: c.ep.key, what: "pattern builder", model: OPUS, fallback: c.env.MODEL_CHECK, maxTokens: MAX_OUT, system: sys, user });
  // One call, no JSON retry, so the estimate holds. A cut-off answer is never patched into a half pattern.
  const raw = r.cut ? null : parseJson<any>(r.text);
  if (!raw) throw new Error(`The Pattern Builder's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}, so nothing was saved. Build it again.`);
  return cleanPattern(raw, { allowed, caseRows, hunterNone: cs?.hunter?.none ?? "", kpiRule: off?.kpi?.decision_rule || BASELINE_RULE, offers, founderText: method, founderGiven: !!method, model: r.model, estimate: est });
}

/** The approved pattern as Markdown for a later desk (phase 4: hooks, Writer), or "" when it isn't approved or the
 *  pattern was rebuilt after the approval. Read-only: it never changes the pattern. */
export function approvedPatternMd(snap: Snap, pattern: Pattern | null | undefined): string {
  const a = (snap as any).approvedPattern as ApprovedPattern | undefined;
  if (!a?.items?.length || !pattern || a.at !== pattern.at) return "";
  const line = (x: ApprovedPattern["items"][number]) => x.kind === "pstep"
    ? `### ${x.label}: ${x.what}\n- Why: ${x.why}\n- How: ${x.how}\n- Example (${x.exampleSource === "illustration" ? "illustration" : x.exampleSource}): ${x.example}\n- Evidence: ${((x.evidence as string[]) ?? []).join(", ") || "none"}\n- Measure: ${x.measure}\n- Fails when: ${x.fails_when}`
    : `### ${x.label}\n${x.value}`;
  return `## The approved pattern: ${a.name} (a proposed method, not a proven sequence)\n${a.items.map(line).join("\n\n")}`;
}
