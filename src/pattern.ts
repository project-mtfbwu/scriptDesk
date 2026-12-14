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
import { freshDays, libraryPatterns } from "./libraries";
import { ILLUS_LABEL } from "./spine";
import { planOf, planText, type Offer } from "./channelplan";

const OPUS = "anthropic/claude-opus-5.5";
/** The per-build cap (spec: about $0.15–0.40 an episode on Opus). The estimate is the worst case, not the usual cost. */
export const PATTERN_CAP = 0.9; // V2: raised with MAX_OUT 12000 (worst case incl. fallback ≈ $0.79; real calls ≈ $0.17–0.35)
// V2 P4 added five short parts; the real run (P10) cut off at 6000 every time (Opus thinking shares the budget). 12000 tokens needs the $0.90 cap below.
const MAX_OUT = 12000;
/** Every Pattern Builder error starts with this: the workflow never retries it (a retry would be a second paid call). */
export const NO_RETRY = "[no retry]";

export type PatternStep = { what: string; why: string; how: string; example: { text: string; source: string }; evidence: string[]; measure: string; fails_when: string; from: "founder" | "research" | "ours" };
export type Pattern = {
  at: number; model: string; estimate: number; status: "proposed";
  /** source: the founder's own text, verbatim, set by code (never by the model). */
  founder_method: { given: boolean; source?: string; summary: string; how_built_on: string; concerns: { concern: string; evidence: string[] }[] };
  knowledge_gap: string; pattern_name: string; summary: string; mechanism: { text: string; evidence: string[] };
  steps: PatternStep[];
  cases: { id: string; class: string; name: string; shows: string }[]; cases_none?: string;
  validation: { self_test: string; decision_rule: string };
  limitations: string[]; worksheet: { title: string; columns: string[] }; pro_checklist: string[];
  commercial: { diy: string; resource: { title: string; readiness: "exists" | "to make" }; course_or_service: string;
    /** V2 P4: the offer ladder, free resource → course/LMS → service. Course and service are catalog offers only, "" when the research doesn't support one. */
    ladder?: { free: string; course: string; service: string } };
  /** V2 P4: the principle underneath the episode (1-2 concepts), named on screen or taught implicitly. */
  idea_underneath?: { concepts: string[]; taught: "named" | "implicit" };
  /** V2 P4: other solutions to the same desire. Each can be parked as a Discovered headline candidate (src/headlines.ts parkRoute). */
  alternative_routes?: { route: string; headline: string; why_separate: string }[];
  /** V2 P4: who should reconsider, next to fails_when. Without a kept evidence id it is our conclusion, and says so. */
  who_should_reconsider?: { who: string; why: string; evidence: string[] }[];
  /** V2 P4: KPI business formulas, written as formulas ("our formula"), never with a number or a target. */
  formulas?: { name: string; formula: string }[];
  higher_stability: string; open_questions: string[];
  /** Phase 4b: example numbers (a comparison table or calculator), kept as on-screen illustrations, never evidence.
   *  Present only when the builder made one, so a pattern without any is unchanged. */
  illustrations?: Illustration[];
  /** What code removed or relabelled, for the founder to see. */
  flags: string[];
};
/** Example numbers: shown on screen labelled "Illustrative, not real outcomes", with what they leave out. */
export type Illustration = { title: string; md: string; exclusions: string; /** QC I2: why it may read as a real figure (the page won't "Use all" it). */ warn?: string[] };
/** Placeholder names an illustration may use ("University A", "Option B"). */
const PLACEHOLDER = /\b(?:Universit(?:y|ies)|Option|College|Shop|Brand|Company|Course|Program(?:me)?|Country|Person|Student|Job|Role|Offer|Product|Store|Seller|City)\s+[A-Z]\b/g;
/** A real-looking name: "University of …", "… College / Institute / School / University", or two or more capitalized words. */
const REAL_NAME = /\bUniversity of [A-Z][\p{L}]+|\b[A-Z][\p{L}&'’-]+(?:\s+[A-Z][\p{L}&'’-]+)*\s+(?:University|College|Institute|School)\b|\b[A-Z][\p{L}'’-]+(?:\s+(?:of\s+)?[A-Z][\p{L}'’-]+)+\b/u;
const LABEL_WORDS = new Set("total study cost costs annual monthly yearly potential salary salaries savings taxes tax living expenses year years simplified recovery course courses fees fee income net gross price prices sales orders before after version image images of and the per month months rent loan interest example numbers parameter what you your".split(" "));
/** QC I2: why an illustration may read as a real figure, for the founder to decide. Pure. */
export function illusWarnings(md: string, register: { source?: string; finding?: string }[]): string[] {
  const out: string[] = [], body = md.replace(PLACEHOLDER, " ");
  if (/\bE\d{3,4}\b/i.test(md)) out.push("It cited a source, so it reads as a real figure. Make the numbers clearly made up, or move the figure to a step with its evidence id.");
  // Capitalized table labels ("Total Study Cost") aren't names: a match made only of common label words is skipped.
  const name = [...body.matchAll(new RegExp(REAL_NAME.source, "gu"))].map((m) => m[0]).find((n) => !n.split(/\s+/).every((w) => LABEL_WORDS.has(w.toLowerCase())));
  if (name) out.push(`It names "${name}". Use placeholder names only (University A / B, Option A / B).`);
  const src = register.map((x) => String(x.source ?? "").trim()).find((x) => x.length >= 3 && new RegExp(`(?<![\\p{L}\\p{N}])${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(body));
  if (src && !name) out.push(`It names a source from your evidence ("${src}"). Use placeholder names only.`);
  const nums = (t: string) => new Set((t.match(/\d[\d,.]*\d|\d{2,}/g) ?? []).map((n) => n.replace(/[,.]$/, "")));
  const mine = nums(md.replace(/\bE\d{3,4}\b/gi, "")), hit = [...nums(register.map((x) => x.finding ?? "").join(" "))].find((n) => mine.has(n));
  if (hit) out.push(`"${hit}" matches a figure in your kept evidence, so it may read as real. Use made-up round numbers.`);
  return out;
}
/** What the page saves in the History snapshot when the founder approves at "you1" (phase 4's Writer reads this). */
export type ApprovedPattern = { at: number; name: string; status: "proposed"; sig?: string; items: { kind: "pattern" | "pstep" | "illus"; label: string; [field: string]: unknown }[] };

const s = (v: unknown, max = 1200) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);
const arr = (v: unknown, max = 12) => (Array.isArray(v) ? v : []).map((x) => s(x, 400)).filter(Boolean).slice(0, max);
const BENCH = /\d+(?:\.\d+)?\s*(?:%|percent|x\b|×)|\bbenchmark|industry average|typical (?:rate|lift|conversion)|guarantee/i;
/** Money, multiples, promises and result claims ("from 3 to 9 orders", "₹40k", "doubles sales", "proven"), and ranges of them. */
export const RESULT = /[₹$€£]\s?\d|\d[\d,.]*\s*(?:lakhs?|crores?|k|million|mn|cr)\b|\b(?:doubl(?:e[sd]?|ing)|tripl(?:e[sd]?|ing))\b(?!-check)|\d+\s*(?:times|-?fold)\b|\bwill (?:increase|boost|grow|double|triple|multiply)|\bproven\b|guarantee|\bfrom\s+[₹$€£]?\d[\d,.]*\s*\S*\s+to\s+[₹$€£]?\d|\d[\d,.]*\s*(?:orders|sales|units|customers|buyers|leads)\b|\d[\d,.]*\s*(?:-|–|—|to)\s*\d[\d,.]*\s*(?:%|x\b|×|times|orders|sales|units|lakhs?|crores?|k\b)/i;
/** A decision rule must compare against the viewer's own baseline or version A. */
const BASELINE_OK = /\b(baseline|before|your own|version a|a vs\.? b|than (?:a|before|last|your))\b/i;
/** Profile lines that are not offers. */
const NOT_OFFER = /^\s*(?:—|-|–)?\s*$|^\s*—|\bto decide\b|\bnot used\b/i;
export type OfferLine = { label: string; text: string; line: string };
/** The channel profile's offers as whole lines: CTAs as [label, text], offer / offers split into lines ("Label: text"). */
export function offerLines(ch: any): OfferLine[] {
  const out: OfferLine[] = [];
  const add = (label: string, text: string, line: string) => { if (text.trim() && !NOT_OFFER.test(text) && !NOT_OFFER.test(line)) out.push({ label: label.trim(), text: text.trim(), line: line.trim() }); };
  for (const x of Array.isArray(ch?.ctas) ? ch.ctas : []) {
    if (Array.isArray(x)) add(String(x[0] ?? ""), String(x[1] ?? ""), x.filter(Boolean).join(": "));
    else add("", String(x ?? ""), String(x ?? ""));
  }
  // V2 channel plan (F1): catalog offers are objects. Only ready ones are offers the pattern may name.
  for (const o of planOf(ch).offers) if (o.ready && o.tier !== "free") add(o.name, o.solves, `${o.name}: ${o.solves}`);
  for (const v of [ch?.offer, Array.isArray(ch?.offers) && typeof ch.offers[0] === "object" ? [] : ch?.offers]) for (const line of String(Array.isArray(v) ? v.join("\n") : v ?? "").split(/\n+/)) {
    const l = line.replace(/^\s*[-*•]\s*/, "").trim(), m = l.match(/^([^:]{1,60}):\s*(.+)$/);
    if (l) add(m ? m[1] : "", m ? m[2] : l, l);
  }
  return out;
}

/** The honesty pass. Pure, so the harness can test it: `allowed` = kept evidence ids, `caseRows` = E-id → case row. */
export function cleanPattern(raw: any, a: { register?: { source?: string; finding?: string }[]; allowed: Set<string>; caseRows: Map<string, { class: string; name: string }>; hunterNone: string; kpiRule: string; offers: OfferLine[]; catalog?: Offer[]; founderText: string; founderGiven: boolean; model: string; estimate: number }): Pattern {
  const flags: string[] = [];
  const ids = (v: unknown, where: string) => [...new Set((Array.isArray(v) ? v : [v]).map((x) => String(x ?? "").trim().toUpperCase()).filter(Boolean))].filter((id) => {
    if (a.allowed.has(id)) return true;
    flags.push(`${where}: ${id} isn't a kept item in the evidence register, so it was removed.`);
    return false;
  });
  // E-ids inside text, in every form ([E001], (E999), bare E777, [E001, E999]): kept only when allowed; a disallowed
  // id goes with its brackets. A %, benchmark, money, multiple, promise or result sentence stays only when it cites an
  // allowed id; in an illustration it never stays (an illustration has no source to cite).
  const drop = (id: string, where: string) => flags.push(`${where}: ${id.toUpperCase()} isn't a kept item in the evidence register, so the citation was removed.`);
  const cites = (sent: string) => [...sent.matchAll(/\bE\d{3,4}\b/gi)].some((m) => a.allowed.has(m[0].toUpperCase()));
  const text = (v: unknown, where: string, max = 1200, illustration = false) => {
    const t = s(v, max)
      .replace(/\s*([\[(])\s*(E\d{3,4}(?:\s*[,;/&]\s*(?:and\s+)?E\d{3,4})*)\s*([\])])/gi, (m, open, list, close) => {
        const all = String(list).match(/E\d{3,4}/gi) ?? [], ok = all.filter((id) => a.allowed.has(id.toUpperCase()));
        all.filter((id) => !a.allowed.has(id.toUpperCase())).forEach((id) => drop(id, where));
        return ok.length === all.length ? m : ok.length ? ` ${open}${ok.map((x) => x.toUpperCase()).join(", ")}${close}` : "";
      })
      .replace(/\bE\d{3,4}\b/gi, (id) => (a.allowed.has(id.toUpperCase()) ? id : (drop(id, where), "")))
      .replace(/[ \t]{2,}/g, " ").replace(/\s+([.,;:!?])/g, "$1");
    return t.split(/(?<=[.!?])\s+|\n/).filter((sent) => {
      if (!BENCH.test(sent) && !RESULT.test(sent)) return true;
      if (!illustration && cites(sent)) return true;
      flags.push(`${where}: removed "${sent.slice(0, 80)}" (${illustration ? "an illustration can't carry a number, result or promise" : "a number, result, benchmark or promise with no kept source"}).`);
      return false;
    }).join(" ").trim();
  };
  const fromOk = (v: unknown) => (v === "founder" && a.founderGiven ? "founder" : v === "research" ? "research" : "ours") as PatternStep["from"];
  const steps: PatternStep[] = (Array.isArray(raw?.steps) ? raw.steps : []).slice(0, 10).map((x: any, i: number) => {
    const where = `Step ${i + 1}`, ex = x?.example ?? {};
    const src = String((typeof ex === "string" ? "" : ex.source) ?? "").trim().toUpperCase();
    const real = a.allowed.has(src);
    if (src && src !== "ILLUSTRATION" && !real) flags.push(`${where} example: ${src} isn't a kept evidence id, so the example is labelled an illustration.`);
    const exText = text(typeof ex === "string" ? ex : ex.text, `${where} example`, 600, !real);
    return { what: text(x?.what, where, 300), why: text(x?.why, where, 800), how: text(x?.how, where, 1200), example: { text: exText, source: real ? src : "illustration" },
      evidence: ids(x?.evidence, where), measure: text(x?.measure, `${where} measure`, 400), fails_when: text(x?.fails_when, where, 500), from: fromOk(x?.from) };
  }).filter((x: PatternStep) => x.what);
  if (!steps.length) throw new Error(NO_RETRY + " The Pattern Builder returned no steps, so nothing was saved. Build it again.");
  // Cases: only kept Case hunter ids; the class is the Case hunter's, not the model's.
  const cases = (Array.isArray(raw?.cases) ? raw.cases : []).flatMap((x: any) => {
    const id = String(x?.id ?? "").trim().toUpperCase(), row = a.caseRows.get(id);
    if (!row) { if (id) flags.push(`Cases: ${id} isn't a case you kept from the Case hunter, so it was removed.`); return []; }
    return [{ id, class: row.class, name: row.name, shows: text(x?.shows ?? x?.use, `Case ${id}`, 500) }];
  }).slice(0, 4);
  // The decision rule is always relative to their own baseline; any number or value word falls back to the KPI desk's rule.
  let rule = text(raw?.validation?.decision_rule, "Decision rule", 500);
  if (!rule || !BASELINE_OK.test(rule) || /\d|percent|\blift\b|benchmark|\bgood\b|healthy|average|typical/i.test(rule)) { if (rule) flags.push(`Decision rule: "${rule.slice(0, 80)}" ${BASELINE_OK.test(rule) ? "used a number or a value word" : "didn't compare against your own baseline"}, so it was replaced by the rule against your own baseline.`); rule = a.kpiRule || BASELINE_RULE; }
  // The offer must be one the channel profile names.
  const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  // Matched against whole profile lines only (the line, its label or its text part), and stored as the profile's line.
  const asked = norm(text(raw?.commercial?.course_or_service, "Offer", 300));
  const hit = asked ? a.offers.find((o) => [o.line, o.label, o.text].some((p) => norm(p).length > 2 && norm(p) === asked) || (norm(o.text).length >= 8 && asked.includes(norm(o.text)))) : undefined;
  if (asked && !hit) flags.push(`Offer: "${String(raw?.commercial?.course_or_service).slice(0, 80)}" isn't a line in the channel profile, so it was left out. Add the offer to the profile's CTAs to use it.`);
  const offer = hit?.line ?? "";
  const res = raw?.commercial?.resource ?? {}, resTitle = text(typeof res === "string" ? res : res.title, "Resource", 200);
  const named = resTitle && norm(`${a.offers.map((o) => o.line).join("\n")}\n${a.founderText}`).includes(norm(resTitle));
  const conc = (Array.isArray(raw?.founder_method?.concerns) ? raw.founder_method.concerns : []).slice(0, 5).flatMap((x: any) => {
    const ev = ids(x?.evidence, "A concern about your method");
    // The founder's method is built on; only an evidence-based concern may be raised against it.
    if (!ev.length) { if (x?.concern) flags.push(`A concern about your method had no kept evidence, so it was left out: "${s(x.concern, 80)}"`); return []; }
    return [{ concern: text(x?.concern, "Concern", 400), evidence: ev }];
  });
  // Example numbers (phase 4b): kept with their numbers (they are illustrations, so no evidence ids), never stripped
  // like a claim. Each must carry its exclusions note; one without it is kept but flagged, and the page won't approve
  // it until the founder adds the note.
  const illustrations: Illustration[] = (Array.isArray(raw?.illustrations) ? raw.illustrations : []).slice(0, 2).map((x: any, i: number) => {
    const md = String(x?.md ?? "").replace(/\s*[\[(]?\bE\d{3,4}\b[\])]?/gi, "").replace(/\r/g, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim()).slice(0, 14).join("\n").slice(0, 1500);
    const ex = s(x?.exclusions, 400);
    if (md && !ex) flags.push(`Example numbers ${i + 1}: no exclusions note (what the numbers leave out). Add one before you approve it.`);
    // QC I2: a source id, a real name or a kept figure means it may read as real. Flagged, never silently cleaned.
    const warn = illusWarnings(`${s(x?.title, 120)}\n${String(x?.md ?? "")}`, a.register ?? []);
    warn.forEach((w) => flags.push(`Example numbers ${i + 1}: ${w}`));
    return { title: s(x?.title, 120) || `Example numbers ${i + 1}`, md, exclusions: ex, ...(warn.length ? { warn } : {}) };
  }).filter((x: Illustration) => x.md);
  // V2 P4. Each part is optional: an older or shorter answer just doesn't carry it.
  const concepts = arr(raw?.idea_underneath?.concepts ?? raw?.idea_underneath, 2).map((x) => text(x, "The idea underneath", 160)).filter(Boolean);
  const idea = concepts.length ? { concepts, taught: raw?.idea_underneath?.taught === "named" ? "named" as const : "implicit" as const } : undefined;
  const routes = (Array.isArray(raw?.alternative_routes) ? raw.alternative_routes : []).slice(0, 6).map((x: any) => ({ route: text(x?.route, "Alternative route", 200), headline: s(x?.headline, 160), why_separate: text(x?.why_separate, "Alternative route", 240) }))
    .filter((x: { route: string; headline: string }) => x.route && x.headline);
  const reconsider = (Array.isArray(raw?.who_should_reconsider) ? raw.who_should_reconsider : []).slice(0, 4).map((x: any) => ({ who: text(x?.who, "Who should reconsider", 200), why: text(x?.why, "Who should reconsider", 300), evidence: ids(x?.evidence, "Who should reconsider") }))
    .filter((x: { who: string }) => x.who);
  // A formula is words and symbols only: a digit, a percent or a benchmark word makes it a target, so it is dropped.
  const formulas = (Array.isArray(raw?.formulas) ? raw.formulas : []).slice(0, 6).flatMap((x: any) => {
    const name = s(x?.name, 80), formula = s(x?.formula, 240);
    if (!name || !/[=÷×/*]/.test(formula)) return [];
    if (/\d|%|\bbenchmark|\btarget|\btypical|\baverage/i.test(`${name} ${formula}`.replace(/[×x*]\s*100\b|\b\d\+|(?:≥|>=)\s*\d\b|\b\d+\s*(?:days?|months?|orders?|purchases?)\b/gi, ""))) { flags.push(`Formula "${name}": removed because it carried a number or a target. Formulas are written without benchmarks.`); return []; }
    return [{ name, formula }];
  });
  // The ladder: course and service must be ready catalog offers of that tier; anything else is left out and said.
  const cat = (a.catalog ?? []).filter((o) => o.ready);
  const rung = (v: unknown, tier: Offer["tier"], label: string) => {
    const asked = norm(s(v, 200));
    if (!asked) return "";
    const o = cat.find((x) => x.tier === tier && (norm(x.name) === asked || asked.includes(norm(x.name))));
    if (!o) { flags.push(`Offer ladder: "${s(v, 80)}" isn't a ready ${label} in the channel's offer catalog, so it was left out.`); return ""; }
    return o.name;
  };
  const ladder = { free: resTitle, course: rung(raw?.commercial?.ladder?.course, "course", "course"), service: rung(raw?.commercial?.ladder?.service, "paid", "service") };
  const howBuilt = a.founderGiven ? text(raw?.founder_method?.how_built_on, "Your method", 800) : "";
  if (a.founderGiven && !steps.some((x) => x.from === "founder")) flags.push(`No step builds on your method: no step is marked as yours${howBuilt ? "" : " and the builder didn't say how it keeps your method"}. Check the steps against "Your method" before you approve.`);
  return {
    at: Date.now(), model: a.model, estimate: Math.round(a.estimate * 1000) / 1000, status: "proposed",
    founder_method: { given: a.founderGiven, ...(a.founderGiven ? { source: a.founderText } : {}), summary: a.founderGiven ? text(raw?.founder_method?.summary, "Your method (summary)", 800) : "", how_built_on: howBuilt, concerns: conc },
    knowledge_gap: text(raw?.knowledge_gap, "Knowledge gap", 600), pattern_name: text(raw?.pattern_name, "Pattern name", 80) || "Untitled pattern", summary: text(raw?.summary ?? raw?.pattern_summary, "Summary", 800),
    mechanism: { text: text(raw?.mechanism?.text ?? raw?.mechanism, "Mechanism", 2400), evidence: ids(raw?.mechanism?.evidence ?? raw?.evidence_refs, "Mechanism") },
    steps, cases, ...(cases.length ? {} : { cases_none: a.hunterNone || "No case you kept fits this pattern yet. Say so on screen; never use a stand-in." }),
    validation: { self_test: text(raw?.validation?.self_test, "Self-test", 800), decision_rule: rule },
    limitations: arr(raw?.limitations, 8).map((x) => text(x, "Limitations", 400)).filter(Boolean),
    worksheet: { title: text(raw?.worksheet?.title, "Worksheet", 120), columns: arr(raw?.worksheet?.columns, 12).map((x) => text(x, "Worksheet column", 400)).filter(Boolean) },
    pro_checklist: arr(raw?.pro_checklist, 10).map((x) => text(x, "Pro checklist", 300)).filter(Boolean),
    commercial: { diy: text(raw?.commercial?.diy, "DIY", 800), resource: { title: resTitle, readiness: named && (res?.readiness === "exists") ? "exists" : "to make" }, course_or_service: offer, ...(ladder.free || ladder.course || ladder.service ? { ladder } : {}) },
    ...(idea ? { idea_underneath: idea } : {}), ...(routes.length ? { alternative_routes: routes } : {}), ...(reconsider.length ? { who_should_reconsider: reconsider } : {}), ...(formulas.length ? { formulas } : {}),
    higher_stability: text(raw?.higher_stability, "Higher stability", 600), open_questions: arr(raw?.open_questions, 8).map((x) => text(x, "Open questions", 400)).filter(Boolean),
    ...(illustrations.length ? { illustrations } : {}),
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
The idea underneath: name the 1–2 principles this episode really teaches (for example "uncertainty reduction", "desire is not purchase confidence"). "taught": "named" if the script should say the idea outright, "implicit" if it should be felt through the steps.
Alternative routes: 3–6 other solutions to the SAME desire that this episode does not teach. Each is a possible future episode: "route" (the other solution, one line), "headline" (a plain 7–8 word headline for it, desire-first, never fear-led), "why_separate" (why it is its own episode). Never teach them here.
Who should reconsider: who this method does not suit (for example low-traffic stores can't test reliably), each with "why" and the kept evidence ids that support it. With no kept evidence the line is our conclusion: still write it, with "evidence": [].
Formulas: the business formulas the viewer can compute for this method (for example conversion rate = orders ÷ sessions, revenue per visit = revenue ÷ sessions, CAC = acquisition spend ÷ new customers, contribution profit = revenue − variable costs). Words and symbols only: never a number, a target or a benchmark. They are our formulas, not platform metrics; platform metric names stay as the platform writes them.
Offer ladder: in "commercial", "ladder": {"course": a course or LMS offer, "service": a service offer}, each EXACTLY a name from the channel's offer catalog, only when the kept research points to it, else "". The free resource is the ladder's first rung. There is always a no-purchase path: the DIY route and the free resource stand on their own.
Desire before pain: open from what they already know and want; never "are you struggling".
Example numbers: when a simple worked comparison or calculator would help the viewer see the pattern (for example the cost, salary and savings of two options side by side), put it in "illustrations", never in a step: round, clearly made-up numbers with placeholder names only (University A / B, Option A / B, Shop A), never a real university, company, brand or person, and never a figure taken from the evidence, as a small Markdown table or a few calculator lines, each with "exclusions" (what the simplified numbers leave out, for example loan interest, lost income, time out of work, currency changes). They are shown on screen labelled "Illustrative, not real outcomes", never said as fact, never in a hook or headline. Return [] when none would help.
Cite evidence only with the E-ids listed under "Evidence you may cite". Do not write dialogue, hooks or headlines. Be concise: short plain sentences.
Return JSON only: {"founder_method": {"summary": the founder's method in their words, or "" if none, "how_built_on": how the pattern keeps and extends it, "concerns": [{"concern", "evidence": ["E…"]}]}, "knowledge_gap", "pattern_name": 2–6 words, "summary": 2–3 sentences, "mechanism": {"text", "evidence": ["E…"]}, "steps": [{"what", "why", "how", "example": {"text", "source": "E…" or "illustration"}, "evidence": ["E…"], "measure", "fails_when", "from": "founder"|"research"|"ours"}], "cases": [{"id": "E…", "shows": what it shows for this pattern and what it doesn't}], "validation": {"self_test", "decision_rule"}, "limitations": [".."], "worksheet": {"title", "columns": [".."]}, "pro_checklist": [".."], "commercial": {"diy", "resource": {"title", "readiness": "exists"|"to make"}, "course_or_service", "ladder": {"course", "service"}}, "idea_underneath": {"concepts": ["..", ".."], "taught": "named"|"implicit"}, "alternative_routes": [{"route", "headline", "why_separate"}], "who_should_reconsider": [{"who", "why", "evidence": ["E…"]}], "formulas": [{"name", "formula"}], "higher_stability", "open_questions": [".."], "illustrations": [{"title", "md", "exclusions"}]}`;

/** The episode context counts as a method only when it reads like one (a list, steps, "I do / I use…"), not just because
 *  it exists: the context is often a one-line topic note. */
export const METHOD_SIGNAL = /^\s*(?:\d+[.)]|[-*•])\s+\S|\b(?:step|steps|first|then|next|my (?:method|way|process|system|rule)|i (?:do|use|tell|teach|ask|check|make|always))\b/im;
/** The founder's own method, from everything they wrote for this episode. "" when they wrote nothing method-like. */
export function founderMethod(c: Ctx, sn: Snap): string {
  const x = sn as any, ctx = String(c.ep.context ?? "").trim();
  return [
    ctx && METHOD_SIGNAL.test(ctx) && `Episode context (the founder's first note):\n${ctx}`,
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
  const offers = offerLines(c.ch);
  // Phase 6, spec: "Check the Pattern Library first." Patterns the founder approved on earlier episodes of this channel
  // that match this sub-niche and gap: reference only. Their evidence ids belong to other episodes, so every id and
  // evidence line is taken out (the honesty pass would remove any that slipped through anyway).
  const card0 = b?.icp, sub = card0?.rows?.find((x) => x.key === "sub_niche")?.value || card0?.sheetName || "";
  const gap = card0?.rows?.find((x) => x.key === "knowledge_gap")?.value || "";
  const libPats = await libraryPatterns(c.env, { channel: c.ep.channel, episode: c.ep.key, sheet: Number((c.ep.meta as any)?.icp) || card0?.sheetId || null, days: freshDays(c.ch), about: [gap, sub, c.ep.title, card0?.rows?.find((x) => x.key === "candidate_pattern")?.value].filter(Boolean).join(" ") });
  const library = libPats.map((p) => `### ${p.name} (approved on ${p.episode}, ${p.checked}${p.subniche ? `, for ${p.subniche}` : ""})\nGap: ${p.gap}\n${String(p.md).split("\n").filter((l) => !/^- (Evidence|Example)\b/.test(l) && !/^## The approved pattern/.test(l)) /* QC M1: another episode's examples are its cases, not evidence here */.map((l) => l.replace(/^#{1,6}\s*/, "- ")).join("\n").replace(/\s*[[(]?\bE\d{3,4}\b[\])]?/g, "")}`).join("\n\n");
  const parts: [string, string, number][] = [
    ["Channel", `${channelText(c.ch)}\n${planText(c.ch)}`, 3500],
    ["Episode", episodeText(c), 3000],
    ["The ICP Reality card the founder approved (each line keeps its evidence status)", card.map((x) => `- ${x.label} [${x.status}]: ${x.value}`).join("\n") || "(no card approved: work from the brief)", 3000],
    ["The founder's own method and notes (build on this; never replace it)", method || "(the founder wrote no method for this episode: propose one, clearly as ours)", 7000],
    ["The Pattern Library: patterns the founder approved on earlier episodes (reference only; the founder's method for THIS episode outranks them; if one fits this sub-niche and gap, extend it instead of starting from zero, and say so in how_built_on; never copy its examples or cases as evidence here)", library, 5000],
    ["The approved brief", brief, 7000],
    ["What they already know (the founder's approved note)", note, 2500],
    ["Evidence you may cite (kept research, Mechanism desk and KPI desk, with ids)", `${stab.text}\n\n${stab.register}`, 16000],
    ["Case hunter ids you may use as cases", [...caseRows].map(([id, r]) => `- ${id}: ${r.name} (${r.class})`).join("\n") || `(none: ${cs?.hunter?.none || "no kept case"})`, 1500],
    ["KPI desk decision rule", off?.kpi?.decision_rule || BASELINE_RULE, 500],
    ["Counterarguments and limits the founder kept", counter || "(none kept)", 3000],
    ["Approved dossier (context)", await dossierMd(c).catch(() => ""), 6000],
  ];
  const sys = PROMPT(c.ep.channel);
  // A section the cap trims is marked "(cut)", so the model knows the founder's text (or any other) goes on.
  const userOf = (scale: number) => parts.filter(([, t]) => String(t ?? "").trim()).map(([h, t, max]) => { const n = Math.floor(max * scale), x = String(t); return `## ${h}\n${x.length > n ? `${x.slice(0, n)}… (cut)` : x}`; }).join("\n\n");
  // Cost guard: trim the inputs until the worst case of one call fits the cap; refuse if it never does.
  let scale = 1, user = userOf(1), est = estimateUsd(OPUS, sys.length + user.length, MAX_OUT, c.env.MODEL_CHECK);
  while (est > PATTERN_CAP && scale > 0.3) { scale -= 0.1; user = userOf(scale); est = estimateUsd(OPUS, sys.length + user.length, MAX_OUT, c.env.MODEL_CHECK); }
  if (est > PATTERN_CAP) throw new Error(`${NO_RETRY} Budget guard: the Pattern Builder could cost up to $${est.toFixed(2)}, over the $${PATTERN_CAP.toFixed(2)} cap. Nothing ran.`);
  // exact: the 2×/3× limit boost never applies here, so MAX_OUT (and the estimate) is the true ceiling.
  // Any failure of the paid call is marked no-retry too: a step retry would be a second call over the same cap.
  const r = await complete(c.env, { episode: c.ep.key, what: "pattern builder", model: OPUS, fallback: c.env.MODEL_CHECK, maxTokens: MAX_OUT, exact: true, system: sys, user })
    .catch((e) => { throw new Error(`${NO_RETRY} The Pattern Builder's call failed, so nothing was saved: ${String((e as Error)?.message ?? e).replace(/^\[no retry\]\s*/, "")}`); });
  // One call, no JSON retry, so the estimate holds. A cut-off answer is never patched into a half pattern.
  const raw = r.cut ? null : parseJson<any>(r.text);
  if (!raw) throw new Error(`${NO_RETRY} The Pattern Builder's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}, so nothing was saved. Build it again.`);
  const register = (reg?.items ?? []).filter((x) => allowed.has(x.id)).map((x) => ({ source: x.source, finding: x.finding }));
  try { return cleanPattern(raw, { register, allowed, caseRows, hunterNone: cs?.hunter?.none ?? "", kpiRule: off?.kpi?.decision_rule || BASELINE_RULE, offers, catalog: planOf(c.ch).offers, founderText: method, founderGiven: !!method, model: r.model, estimate: est }); }
  catch (e) { const m = String((e as Error)?.message ?? e); throw new Error(m.startsWith(NO_RETRY) ? m : `${NO_RETRY} ${m}`); }
}

/** Example numbers as a later desk reads them: always labelled, always with what they leave out. */
export const illusMd = (x: Record<string, unknown>) => `### Example numbers: ${String(x.title ?? "")} (${ILLUS_LABEL}: shown on screen only, never said as fact, never in a hook or headline)\n${String(x.md ?? "")}\nLeaves out: ${String(x.exclusions ?? "") || "[confirm: what these numbers leave out]"}`;
/** The approved pattern as Markdown for a later desk (phase 4: hooks, Writer), or "" when it isn't approved or the
 *  pattern was rebuilt after the approval. Read-only: it never changes the pattern. */
export function approvedPatternMd(snap: Snap, pattern: Pattern | null | undefined): string {
  const a = (snap as any).approvedPattern as ApprovedPattern | undefined;
  if (!a?.items?.length || !pattern || a.at !== pattern.at) return "";
  const line = (x: ApprovedPattern["items"][number]) => x.kind === "pstep"
    ? `### ${x.label}: ${x.what}\n- Why: ${x.why}\n- How: ${x.how}\n- Example (${x.exampleSource === "illustration" ? "illustration" : x.exampleSource}): ${x.example}\n- Evidence: ${((x.evidence as string[]) ?? []).join(", ") || "none"}\n- Measure: ${x.measure}\n- Fails when: ${x.fails_when}`
    : x.kind === "illus" ? illusMd(x)
    : `### ${x.label}\n${x.value}`;
  return `## The approved pattern: ${a.name} (a proposed method, not a proven sequence)\n${a.items.map(line).join("\n\n")}`;
}
