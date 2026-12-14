// The Headline Intelligence Desk (Stability pipeline, phase 5; spec section H; founder sources
// 24P_Headline_Intelligence_Formula.md and 24P_01_Headline_Handoff.md). One job: from the channel's ICP intelligence,
// founder direction and the Airtable row, propose headlines that each carry the full intelligence record (formula §9),
// check them against the editorial quality gate (formula §12, handoff §6) and save them for the founder to approve.
//
// It runs on its own channel-level screen, never inside an episode run, so no DESK_IDS entry and no progress change.
// Five modes run here: Improve, Discover, Expand, Investigate, Season Builder. The sixth, Finalize, is the Packaging
// desk of a Stability episode (finalize.ts): headlines that match what the finished script delivers.
//
// Honesty is enforced by code where code can tell (gateHeadline, pure): word count, negative or fear-led framing,
// insults, invented numbers and urgency, promises beyond the method, fragments, the presenter as protagonist, and
// duplicates of existing episodes, Airtable rows, approved and rejected candidates. Evidence status is set by code,
// never by the model: "proposed" (a method to research and test) or "requires validation" (the line rests on a claim).
// Nothing is ever "verified" here: the episode's research does that.
//
// Cost: Haiku only (no Opus: drafting headlines from intelligence the founder already approved doesn't need it). One
// call per run, no JSON retry, `exact` room, and a budget guard on the true worst case. Investigate adds one Haiku
// search plan and at most 6 Serper searches, each checked against the cap first.
// Airtable: read only. The only write is the founder's "Write to Airtable" button (api.ts → writeCandidateRow).

import { complete, parseJson } from "./ai";
import { listSheets, sheetText, stabilityRules, type IcpSheet } from "./icp";
import { estimateUsd } from "./icpresearch";
import { RESULT } from "./pattern";
import { serperWeb } from "./serper";
import { evidenceType } from "./stability";
import { RUN_CTX } from "./util";
import type { SourceRecord } from "./airtable";
import { examplesText, recallExamples } from "./examples";

export const MODES = ["improve", "discover", "expand", "investigate", "season", "finalize"] as const;
export type Mode = (typeof MODES)[number];
export const MODE_LABEL: Record<Mode, string> = { improve: "Improve", discover: "Discover", expand: "Expand", investigate: "Investigate", season: "Season Builder", finalize: "Finalize" };
export const STATUSES = ["discovered", "research_required", "researched", "founder_approved", "script_production"] as const;
export type Status = (typeof STATUSES)[number];
export const COUNTS = [5, 10, 20];
/** Per-run caps in USD (model calls plus searches). */
export const HEADLINE_BUDGET = { run: 0.05, investigate: 0.06 };
const MAX_SEARCHES = 6;

/** Formula §6 and handoff §5: forms are chosen by the lesson, never rotated. */
export const FORMS = ["Formula", "Direct advantage", "Investigation", "Time-based", "Situational", "Experiment", "Opportunity", "Data-driven", "Playbook", "Case discovery", "Demonstration", "Conversational discovery", "Observation / market shift", "Deduction", "Collaborative discovery", "Personal experience", "Friends", "HIMYM"];
/** Formula §12's ranking order. Reasons are recorded; no score pretends to predict engagement. */
export const RANKS = [["relevance", "Audience relevance"], ["specificity", "Solution specificity"], ["curiosity", "Curiosity"], ["usefulness", "Practical usefulness"], ["evidence", "Evidence readiness"], ["voice", "Brand voice"]] as const;
type Level = "high" | "medium" | "low";

export type Check = { id: string; label: string; ok: boolean; hard: boolean; note: string };
export type Gate = { words: number; checks: Check[]; pass: boolean; flags: string[] };
export type Lead = { id: string; title: string; url: string; snippet: string; date?: string; q: string };
/** The intelligence record, formula §9. Every field the model didn't give is "" (shown as unknown), never invented. */
export type IntelRecord = {
  channel: string; source: { rec: string | null; headline: string; table?: string; revision?: string; fields?: Record<string, string> };
  headline: string; form: string; form_why: string; words: number;
  sheet: { id: number | null; name: string };
  icp: string; niche: string; sub_niche: string; existence: string; stability: string; objective: string; desired_stability: string;
  existing_pattern: string; valid_knowledge: string; missing_knowledge: string; desire: string; fomo: string;
  pattern: string; message: string; logline: string; what: string; why: string; how: string; outcome: string;
  research_questions: { q: string; type: string }[]; evidence: string[]; leads: Lead[]; claims: string[];
  evidence_status: "proposed" | "requires validation"; limitations: string;
  sheet_fields: { key: string; status: string }[];
  free_resource: string; offer: string; cta: string; why_works: string; why_distinct: string;
  ranking: Record<string, [Level, string]>; season?: { order: number; builds_on: string; next: string }; separate_episode?: string;
  direction: string; mode: Mode;
};
export type Candidate = {
  id: number; channel: string; run: string; mode: Mode; source_rec: string | null; source_headline: string; headline: string;
  record: IntelRecord; gate: Gate; status: Status; rejected: boolean; reject_reason: string; episode: string | null; airtable_rec: string | null;
  history: { at: string; what: string; from?: string; to?: string }[]; created_at?: string; updated_at?: string;
};

const s = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/* ---------- The quality gate: pure, so the harness can test every rule ---------- */
export const wordCount = (t: string) => (String(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? []).length;
const STOP = new Set("a an the and or for with your you our of on in to at by from into this that these those how what why when where who let's lets is are be can could might do does it its their them they my me we us".split(" "));
/** Content words, lowercase, plural s off: what two headlines must share to be the same promise. */
export const contentWords = (t: string) => new Set(String(t).toLowerCase().replace(/[’']/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(?<=\w{3})s$/, "")));
export function similarity(a: string, b: string): number {
  const A = contentWords(a), B = contentWords(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
const NUMBER = /\d+(?:\.\d+)?\s*(?:%|percent\b)|\b\d+\s*[x×]\b|\b\d+x\b/i;
const URGENCY = /\b(?:now or never|today only|hurry|last chance|before it'?s too late|don'?t miss(?: out)?|limited time|urgent(?:ly)?|right now|immediately|act now|this week(?: only)?|in (?:24|48) hours|overnight|while you still can|don'?t wait|apply now|now before|before (?:seats|spots|places) (?:fill|run out)|seats? (?:are )?fill(?:s|ing)?(?: up)?|deadline (?:is )?(?:near|close|coming)|before [^.?!,]{0,30}\b(?:update|deadline|change)s? (?:hits?|lands?|kicks? in))\b/i;
/** Result claims RESULT (pattern.ts) misses: halving, "always works", PGS "got in". Always a claim, never a count. */
const RESULT_MORE = /\b(?:in half|halve[sd]?|by half|always works|works every time|sells? out|sold out|got in)\b/i;
/** A digit that counts the method's own parts ("3 buying questions", "7 image jobs") is structure, not a claim. */
const COUNT = /\b\d+\s+(?:[\p{L}'’-]+\s+)?(?:steps?|questions?|ways?|images?|photos?|checks?|rules?|tips?|things|signals?|parts?|mistakes?|prompts?|pages?|jobs?|lessons?|fields?|moves?|habits?|principles?|ideas?)\b/giu;
export const claimDigits = (t: string) => /\d/.test(String(t).replace(COUNT, ""));
export const COUNT_RE = () => new RegExp(COUNT.source, COUNT.flags);
const PROMISE = /\bguarantee[ds]?\b|\bguaranteed\b|\bnever fails?\b|\b100\s*%|\bbestsellers?\b|\binstant(?:ly)?\b|\bskyrocket|\bexplode\b|\bsecrets?\b|\bwill (?:double|triple|multiply|explode|skyrocket)\b|\bno[- ]fail\b|\bovernight\b/i;
/* PGS (formula §5, handoff §4): never promise admission, visas, scholarships, offers or jobs. A verb that delivers the
   outcome, or the outcome stamped approved/guaranteed, or "for free". A hedge counts only when it governs the verb. */
const PGS_OUTCOME = String.raw`(?:admi(?:ssions?|tted|ts?)|accepted|acceptances?|into\b|visas?|approv(?:ed|als?)|scholarships?|fully[- ]funded|for free|jobs?|placements?|offers?(?: letters?)?|PR\b|residency)`;
const PGS_PROMISE = new RegExp(String.raw`\b(?:get|gets|getting|got|guarantee[ds]?|secure[sd]?|securing|land(?:s|ed)?|win(?:s|ning)?|won|receive[sd]?|grab(?:s|bed)?)\b[^.?!]{0,30}?\b${PGS_OUTCOME}`, "i");
const PGS_STAMP = /\b(?:visas?|admissions?|offers?(?: letters?)?|scholarships?|jobs?|PR)\b[^.?!]{0,20}\b(?:approved|guaranteed|sorted|confirmed|granted|assured)\b|\b(?:for free|fully[- ]funded|free (?:tuition|education|degree|study))\b/i;
const HEDGED = /\b(?:might|could|may)\s+(?:[\p{L}'’]+\s+){0,2}$/iu; // the text right before the promise verb
/* Phase 4b: the same PGS rule for spoken lines (hooks, the QC review), one sentence at a time. "into" is left out of
   the outcomes here: in speech "let's get into it" is not an admission promise. */
const PGS_SAID = new RegExp(PGS_PROMISE.source.replace(String.raw`|into\b`, ""), "i");
/** The phrase in a spoken line that promises admission, visas, scholarships or jobs without a might / could hedge
 *  (or any guarantee), else undefined. */
export function pgsPromise(t: string): string | undefined {
  for (const x of String(t ?? "").split(/(?<=[.!?])\s+|\n/)) {
    const m = PGS_SAID.exec(x);
    const hit = /\bguarantee[ds]?\b/i.exec(x)?.[0] ?? (m && !HEDGED.test(x.slice(0, m.index)) ? m[0] : undefined) ?? PGS_STAMP.exec(x)?.[0];
    if (hit) return hit;
  }
  return undefined;
}
const COMPETITOR = /\b(?:competitors?|competition|rivals?|other (?:brands|sellers|shops))\b/i;
/* Hard: a competitor plus a taking or losing verb. "Better/more than your competition" is a positive advantage the
   founder uses ("This is how you position your brand better than your competition."): a soft flag only. */
const NEG_COMPETE = /\b(?:beat(?:ing|s)?|steal(?:ing|s)?|stole|crush(?:ing|es)?|destroy(?:ing|s)?|kill(?:ing|s)?|outsell(?:ing|s)?|choos(?:e|es|ing)|chose|prefer(?:s|red)?|losing|lose|lost|taking|took|winning|(?:are|is) (?:already )?(?:using|doing|winning|selling))\b/i;
const THEIRS = /\b(?:for theirs|instead of (?:you|yours|your)|over yours)\b/i;
const FEAR = /\b(?:costing you|killing (?:your|you)|ruin(?:ing|s)?|destroy(?:ing|s)?|losing (?:you |your )?(?:sales|money|customers|buyers)|stop (?:doing|making|wasting)|mistakes? (?:that|you)|you'?re doing it wrong|warning|scam|dying|leaving money on the table|money you'?re (?:losing|leaving))\b/i;
const INSULT = /\b(?:stupid|dumb|idiots?|lazy|clueless|amateurs?|ugly|terrible|pathetic|useless|lousy|losers?|fools?|ignorant|worst)\b/i;
const DOUBT = /^(?:could|can|should|are|is|do|does|did|why|have|has)\b[^?]*\?\s*$/i;
const PRESENTER = /^(?:i|i'm|i’m|i've|i’ve|i'd|my)\b/i;
const PGS_FORM = /^(?:the one where|how you might)\b|\bplaybook\b/i;
/** A sentence of three words or fewer, in a line of more than one sentence ("Big win. Here's how."): a slogan fragment.
 *  A "Name Playbook:" label before a colon is the founder's PGS form, not a fragment. */
const fragment = (t: string) => { const parts = t.replace(/^[^:]{1,40}playbook\s*[:.]/i, "").split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean); return parts.length > 1 ? parts.find((x) => wordCount(x) <= 3) : undefined; };

export type GateRefs = { channel: string; source?: string; titles?: { key: string; title: string }[]; approved?: { id: number; headline: string }[]; rejected?: { id: number; headline: string; reason: string }[]; self?: number; batch?: string[]; numbersOk?: (t: string) => boolean };
/** Formula §12 + handoff §6, the parts code can be sure of. `hard` checks block approval until the founder edits. */
export function gateHeadline(text: string, r: GateRefs): Gate {
  const t = s(text, 300), n = wordCount(t), checks: Check[] = [];
  const add = (id: string, label: string, ok: boolean, hard: boolean, note = "") => checks.push({ id, label, ok, hard, note: ok ? "" : note });
  const pgsForm = r.channel === "PGS" && PGS_FORM.test(t);
  checks.push({ id: "words", label: "7–8 words", ok: n >= 7 && n <= 8, hard: false, note: n >= 7 && n <= 8 ? "" : `${n} words${pgsForm ? ": a natural PGS exception (sitcom or playbook form)" : ": an exception to 7–8; keep it only if it reads clearer"}` });
  const comp = (COMPETITOR.test(t) && NEG_COMPETE.test(t)) || THEIRS.test(t), fear = FEAR.exec(t)?.[0];
  add("negative", "No negative competitor framing, never fear-led", !comp && !fear, true, comp ? "It frames the gain as competitors taking from the owner. Say the positive advantage for the owner instead." : `"${fear}" is fear-led. Open on the real opportunity instead.`);
  if (!comp && COMPETITOR.test(t)) add("compare", "A positive advantage, not a put-down", false, false, "It names the competition. Check it reads as the owner's positive advantage, never a put-down.");
  add("insult", "No insults", !INSULT.test(t), true, `"${INSULT.exec(t)?.[0]}" talks down to the audience.`);
  // Result words ("double", "proven", "in half", "got in") never stand. Digits: on the desk, only a count of the
  // method's own parts stands; in Finalize (numbersOk given) every digit must be backed by the script.
  const word = [RESULT.exec(t)?.[0], NUMBER.exec(t)?.[0], RESULT_MORE.exec(t)?.[0]].find((x) => x && !/\d/.test(x));
  const digit = /\d/.test(t) && (r.numbersOk ? !r.numbersOk(t) : claimDigits(t)) ? (RESULT.exec(t)?.[0] ?? NUMBER.exec(t)?.[0] ?? t.match(/\S*\d\S*(?:\s+\S+)?/)?.[0]) : undefined;
  const num = word ?? digit;
  add("numbers", "No invented numbers or results", !num, true, `"${num}" is a number or result with no source behind it. Take it out, or prove it in the episode first.`);
  add("urgency", "No invented urgency", !URGENCY.test(t), true, `"${URGENCY.exec(t)?.[0]}" is manufactured urgency.`);
  const pgs = r.channel === "PGS" ? PGS_PROMISE.exec(t) : null;
  const pro = PROMISE.exec(t)?.[0] ?? (pgs && !HEDGED.test(t.slice(0, pgs.index)) ? pgs[0] : undefined) ?? (r.channel === "PGS" ? PGS_STAMP.exec(t)?.[0] : undefined);
  add("promise", "No promise beyond the method", !pro, true, `"${pro}" promises more than a method can deliver${r.channel === "PGS" ? " (never promise admission, visas, scholarships or jobs)" : ""}.`);
  const frag = fragment(t), asks = /\?\s*$/.test(t) && n < 10; // "Your customers have moved. Has your brand?": two whole thoughts
  add("fragment", "One natural thought, not slogan fragments", !frag, !asks, asks ? `"${frag}" is short. Two thoughts and a question can work; check it still names a concrete gain.` : `"${frag}" is a fragment. Write it as one thought.`);
  add("protagonist", "The audience is the protagonist", !PRESENTER.test(t), true, "It starts with the presenter. Make the owner or student the one who gains.");
  if (r.channel === "OAS") add("doubt", "Said with confidence (OAS sells)", !DOUBT.test(t), false, "A doubtful question. OAS offers a confident method; the founder rejected the tentative version.");
  // Duplicates: the original headline, episodes already made, the Airtable rows, and approved or rejected candidates.
  const close = (h: string) => similarity(t, h);
  const same = r.source && close(r.source) >= 0.99;
  const dupEp = (r.titles ?? []).map((x) => ({ ...x, v: close(x.title) })).filter((x) => x.v >= 0.7).sort((a, b) => b.v - a.v)[0];
  const dupOk = (r.approved ?? []).filter((x) => x.id !== r.self).find((x) => close(x.headline) >= 0.7);
  const dupRun = (r.batch ?? []).find((h) => close(h) >= 0.7);
  add("duplicate", "Not a duplicate of an existing episode or approved headline", !same && !dupEp && !dupOk && !dupRun, true,
    same ? "It's the same as the original headline." : dupEp ? `It repeats ${dupEp.key ? `${dupEp.key}: ` : "an Airtable row: "}"${dupEp.title}". A new episode needs new knowledge.` : dupOk ? `It repeats approved candidate H${dupOk.id}: "${dupOk.headline}".` : `It repeats another candidate of this run: "${dupRun}".`);
  const rej = (r.rejected ?? []).filter((x) => x.id !== r.self).find((x) => close(x.headline) >= 0.7);
  add("rejected", "Not one you rejected before", !rej, true, rej ? `You rejected H${rej.id} "${rej.headline}"${rej.reason ? `: ${rej.reason}` : ""}.` : "");
  const near = dupEp ? undefined : (r.titles ?? []).find((x) => close(x.title) >= 0.5);
  const flags = checks.filter((c) => !c.ok).map((c) => c.note);
  if (near) flags.push(`Close to ${near.key || "an Airtable row"}: "${near.title}". Check it teaches something new.`);
  return { words: n, checks, pass: checks.every((c) => c.ok || !c.hard), flags };
}

/** Batch-level variety (handoff §6): no repeated prefix or "Let's" on every line. */
export function batchFlags(heads: string[]): string[] {
  const first = (h: string) => (h.trim().split(/\s+/)[0] ?? "").toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
  const by = new Map<string, number>(); for (const h of heads) by.set(first(h), (by.get(first(h)) ?? 0) + 1);
  const out: string[] = [];
  for (const [p, k] of by) if (p && k >= 3 && k > heads.length / 3) out.push(`${k} of ${heads.length} start with "${p}". Vary the openings.`);
  const lets = heads.filter((h) => /^let'?s\b/i.test(h.trim())).length;
  if (lets > 1) out.push(`${lets} start with "Let's". It's one variation, not the default.`);
  return out;
}

/** Evidence status, by code: a line that rests on a claim (a number, a market shift, a named case, a lead from search)
 *  "requires validation"; a method to research and test is "proposed". Never "verified" here. */
const SHIFT = /\b(?:new|now|just changed|changed|changing|moved|moving|rising|trend(?:ing)?|this year|20\d\d)\b/i;
export function evidenceStatus(headline: string, claims: string[], leads: number): IntelRecord["evidence_status"] {
  return claims.length || leads || SHIFT.test(headline) || RESULT.test(headline) || NUMBER.test(headline) || RESULT_MORE.test(headline) || claimDigits(headline) ? "requires validation" : "proposed";
}

/** Rank by the six criteria in order (formula §12); gate passes first. Season candidates keep their order. */
const LV: Record<Level, number> = { high: 2, medium: 1, low: 0 };
export function rankOrder(a: { gate: Gate; record: IntelRecord }, b: { gate: Gate; record: IntelRecord }): number {
  if (a.record.season && b.record.season) return a.record.season.order - b.record.season.order;
  if (a.gate.pass !== b.gate.pass) return a.gate.pass ? -1 : 1;
  const v = (x: { record: IntelRecord }) => RANKS.map(([k]) => LV[x.record.ranking[k]?.[0] ?? "low"]);
  const va = v(a), vb = v(b), sum = (x: number[]) => x.reduce((p, q) => p + q, 0);
  if (sum(va) !== sum(vb)) return sum(vb) - sum(va);
  for (let i = 0; i < va.length; i++) if (va[i] !== vb[i]) return vb[i] - va[i];
  return 0;
}

/** The model's candidate → a clean record. Pure. `sheet` is the sheet the run used; `leads` the search results. */
export function cleanCandidate(x: any, a: { channel: string; mode: Mode; source: IntelRecord["source"]; sheet: IcpSheet | null; leads: Lead[]; direction: string }): IntelRecord {
  const leadIds = new Set(a.leads.map((l) => l.id));
  const evidence = [...new Set((Array.isArray(x?.evidence) ? x.evidence : []).map((e: unknown) => s(e, 12).toUpperCase()).filter((e: string) => leadIds.has(e)))] as string[];
  const claims = (Array.isArray(x?.claims) ? x.claims : []).map((c: unknown) => s(c, 300)).filter(Boolean).slice(0, 6);
  const headline = s(x?.headline, 200);
  const level = (v: unknown): Level => (["high", "medium", "low"].includes(String(v).toLowerCase()) ? String(v).toLowerCase() : "low") as Level;
  const ranking = Object.fromEntries(RANKS.map(([k]) => { const r = x?.ranking?.[k]; const [lv, why] = Array.isArray(r) ? r : [r?.level ?? r, r?.why ?? ""]; return [k, [level(lv), s(why, 240)]]; })) as Record<string, [Level, string]>;
  const status = evidenceStatus(headline, claims, evidence.length);
  // Evidence readiness is code's call: nothing here is verified yet.
  ranking.evidence = status === "proposed" ? ["medium", "A method to research and test; no claim in the line needs proof first."] : ["low", `Requires validation before it can be promised${claims.length ? `: ${claims.slice(0, 2).join("; ")}` : ""}.`];
  // The sheet lines the candidate stands on, with the status the sheet gives them (never upgraded).
  const sheet_fields = (Array.isArray(x?.sheet_fields) ? x.sheet_fields : []).map((k: unknown) => s(k, 40)).filter((k: string) => a.sheet?.fields[k]?.value).slice(0, 10).map((k: string) => ({ key: k, status: a.sheet!.fields[k].status }));
  const form = FORMS.find((f) => f.toLowerCase() === s(x?.form, 40).toLowerCase()) ?? (s(x?.form, 40) || "Direct advantage");
  return {
    channel: a.channel, source: a.source, headline, form, form_why: s(x?.form_why, 300), words: wordCount(headline),
    sheet: { id: a.sheet?.id ?? null, name: a.sheet?.name ?? "" },
    icp: s(x?.icp), niche: s(x?.niche), sub_niche: s(x?.sub_niche), existence: s(x?.existence), stability: s(x?.stability), objective: s(x?.objective, 200), desired_stability: s(x?.desired_stability),
    existing_pattern: s(x?.existing_pattern), valid_knowledge: s(x?.valid_knowledge), missing_knowledge: s(x?.missing_knowledge), desire: s(x?.desire, 300), fomo: s(x?.fomo, 400) || "none",
    pattern: s(x?.pattern, 800), message: s(x?.message), logline: s(x?.logline), what: s(x?.what), why: s(x?.why), how: s(x?.how, 800), outcome: s(x?.outcome),
    research_questions: (Array.isArray(x?.research_questions) ? x.research_questions : []).map((q: any) => ({ q: s(q?.q ?? q, 300), type: evidenceType(q?.type, true) })).filter((q: { q: string }) => q.q).slice(0, 8),
    evidence, leads: a.leads.filter((l) => evidence.includes(l.id)), claims, evidence_status: status, limitations: s(x?.limitations), sheet_fields,
    free_resource: s(x?.free_resource, 300), offer: s(x?.offer, 300), cta: s(x?.cta, 300), why_works: s(x?.why_works), why_distinct: s(x?.why_distinct),
    ranking, ...(a.mode === "season" ? { season: { order: Number(x?.season?.order) || 99, builds_on: s(x?.season?.builds_on, 300), next: s(x?.season?.next, 300) } } : {}),
    ...(s(x?.separate_episode, 300) ? { separate_episode: s(x?.separate_episode, 300) } : {}),
    direction: a.direction, mode: a.mode,
  };
}

/** The approved record as text for the Brief desk and the ICP Reality card of an episode the desk developed. "" when
 *  there is none, so every other episode's prompts stay exactly as they were. */
export function intelText(meta: Record<string, any> | null | undefined): string {
  const i = meta?.stability ? meta?.intel : null, r = i?.record as IntelRecord | undefined;
  if (!r?.headline) return "";
  const L = (label: string, v: unknown) => (s(v, 1200) ? `- ${label}: ${s(v, 1200)}` : `- ${label}: unknown`);
  return [`The intelligence record the founder approved on the Headline Desk (candidate H${i.candidate}, ${MODE_LABEL[r.mode] ?? r.mode} mode). Evidence status: ${r.evidence_status}. Every line is a proposal for research to check, not a finding:`,
    r.source?.headline ? `- Original headline (kept as written${r.source.rec ? `, Airtable ${r.source.rec}` : ""}): ${r.source.headline}` : "",
    ...(r.source?.fields ? Object.entries(r.source.fields).filter(([, v]) => v && v !== "unknown").map(([k, v]) => `- Airtable ${k}: ${s(v, 600)}`) : []),
    L("ICP · niche · sub-niche", [r.icp, r.niche, r.sub_niche].filter(Boolean).join(" · ")), L("Current existence", r.existence), L("Established stability", r.stability), L("Objective", r.objective), L("Desired stability", r.desired_stability),
    L("Existing pattern", r.existing_pattern), L("Valid knowledge (agree with it first)", r.valid_knowledge), L("Missing knowledge", r.missing_knowledge), L("Desire", r.desire), L("FOMO", r.fomo),
    L("Proposed pattern", r.pattern), L("Core message", r.message), L("Logline", r.logline), L("What", r.what), L("Why", r.why), L("How", r.how), L("Viewer outcome", r.outcome),
    r.research_questions.length ? `- Research questions:\n${r.research_questions.map((q) => `  - ${q.q} [${q.type}]`).join("\n")}` : "",
    r.claims.length ? `- Claims that require validation: ${r.claims.join("; ")}` : "", L("Limitations", r.limitations),
    L("Free resource", r.free_resource), L("Offer", r.offer), L("CTA", r.cta), i.direction || r.direction ? `- Founder direction: ${i.direction || r.direction}` : ""].filter(Boolean).join("\n");
}

/** V2 P4: an alternative route from the Pattern Builder, parked as a Discovered candidate through the same
 *  `separate_episode` field the Improve mode uses. Idempotent per episode and route: parking again returns the same row.
 *  Nothing is researched or written to Airtable; the gate still runs so the founder sees its result. */
export async function parkRoute(env: Env, channel: string, a: { episode: string; at: number; index: number; route: { route: string; headline: string; why_separate: string }; from: string; sheet: IcpSheet | null; refs: GateRefs }): Promise<{ candidate: Candidate; already: boolean }> {
  const run = `park:${a.episode}:${a.at}:${a.index}`;
  const had = await env.DB.prepare("SELECT id FROM headline_candidates WHERE channel = ? AND run = ?").bind(channel, run).first<{ id: number }>();
  if (had) return { candidate: (await getCandidate(env, channel, had.id))!, already: true };
  const source = { rec: null, headline: a.from, table: `Pattern Builder · ${a.episode}` };
  const rec = cleanCandidate({ headline: a.route.headline, form: "Direct advantage", pattern: a.route.route, separate_episode: a.route.why_separate, missing_knowledge: "", ranking: {} },
    { channel, mode: "discover", source, sheet: a.sheet, leads: [], direction: `Parked from ${a.episode}'s pattern: an alternative route to the same desire.` });
  const gate = gateHeadline(rec.headline, { ...a.refs, source: a.from });
  const hist = [{ at: new Date().toISOString(), what: `Parked from ${a.episode}'s pattern`, to: "discovered" }];
  const res = await env.DB.prepare("INSERT INTO headline_candidates (channel, run, mode, source_rec, source_headline, headline, record, gate, status, history) VALUES (?, ?, 'discover', NULL, ?, ?, ?, ?, 'discovered', ?)")
    .bind(channel, run, a.from, rec.headline, JSON.stringify(rec), JSON.stringify(gate), JSON.stringify(hist)).run();
  return { candidate: (await getCandidate(env, channel, Number(res.meta.last_row_id)))!, already: false };
}

/* ---------- Storage ---------- */
const j = <T>(t: unknown, d: T): T => { try { return JSON.parse(String(t ?? "")) as T; } catch { return d; } };
const fromRow = (r: Record<string, any>): Candidate => ({ id: r.id, channel: r.channel, run: r.run, mode: r.mode, source_rec: r.source_rec ?? null, source_headline: r.source_headline, headline: r.headline, record: j(r.record, {} as IntelRecord), gate: j(r.gate, { words: 0, checks: [], pass: false, flags: [] }), status: r.status, rejected: !!r.rejected, reject_reason: r.reject_reason, episode: r.episode ?? null, airtable_rec: r.airtable_rec ?? null, history: j(r.history, []), created_at: r.created_at, updated_at: r.updated_at });
export async function listCandidates(env: Env, channel: string): Promise<Candidate[]> {
  const { results } = await env.DB.prepare("SELECT * FROM headline_candidates WHERE channel = ? ORDER BY id DESC LIMIT 500").bind(channel).all<Record<string, any>>();
  return results.map(fromRow);
}
export async function getCandidate(env: Env, channel: string, id: number): Promise<Candidate | null> {
  const r = await env.DB.prepare("SELECT * FROM headline_candidates WHERE id = ? AND channel = ?").bind(id, channel).first<Record<string, any>>();
  return r ? fromRow(r) : null;
}
/** What the gate compares against: episode titles, Airtable rows, approved and rejected candidates on this channel. */
export async function gateRefs(env: Env, channel: string, rows: { title: string; key: string }[] = []): Promise<GateRefs> {
  const [{ results: eps }, all] = await Promise.all([env.DB.prepare("SELECT key, title FROM episodes WHERE channel = ?").bind(channel).all<{ key: string; title: string }>(), listCandidates(env, channel)]);
  const keys = new Set(eps.map((e) => e.key));
  return {
    channel, titles: [...eps.map((e) => ({ key: e.key, title: e.title })), ...rows.filter((r) => !r.key || !keys.has(r.key)).map((r) => ({ key: "", title: r.title }))],
    approved: all.filter((c) => !c.rejected && ["founder_approved", "script_production"].includes(c.status)).map((c) => ({ id: c.id, headline: c.headline })),
    rejected: all.filter((c) => c.rejected).map((c) => ({ id: c.id, headline: c.headline, reason: c.reject_reason })),
  };
}

/** Founder actions on one candidate: edit the headline (re-gated), set a research status, approve, reject (with a
 *  reason), or bring a rejected one back. Every change is one line in its history. */
export async function updateCandidate(env: Env, channel: string, id: number, b: { headline?: string; status?: string; approve?: boolean; reject?: string; restore?: boolean; record?: Record<string, unknown> }, refs: GateRefs): Promise<Candidate> {
  const c = await getCandidate(env, channel, id);
  if (!c) throw new Error("No such candidate.");
  if (c.episode && (b.headline !== undefined || b.reject !== undefined || b.status !== undefined)) throw new Error(`H${id} is already episode ${c.episode}. Change the headline on the episode.`);
  const at = new Date().toISOString(), hist = [...c.history];
  let { headline, status, rejected, reject_reason, gate, record } = c;
  if (b.headline !== undefined) {
    const h = s(b.headline, 200);
    if (!h) throw new Error("The headline can't be empty.");
    if (h !== headline) { hist.push({ at, what: "Edited by you", from: headline, to: h }); headline = h; }
    // Founder-edited fields of the record (logline, What / Why / How, …): only known text fields, only as text.
    for (const [k, v] of Object.entries(b.record ?? {})) if (["logline", "what", "why", "how", "pattern", "message", "free_resource", "offer", "cta"].includes(k) && typeof v === "string" && s(v, 1200) !== (record as any)[k]) { hist.push({ at, what: `Edited ${k}`, from: (record as any)[k], to: s(v, 1200) }); (record as any)[k] = s(v, 1200); }
    record = { ...record, headline, words: wordCount(headline), evidence_status: evidenceStatus(headline, record.claims ?? [], (record.evidence ?? []).length) };
    gate = gateHeadline(headline, { ...refs, source: c.source_headline, self: id });
  }
  if (b.status !== undefined) {
    if (!["discovered", "research_required", "researched"].includes(b.status)) throw new Error("Pick Discovered, Research required or Researched. Approve with the Approve button.");
    if (b.status !== status) { hist.push({ at, what: "Status", from: status, to: b.status }); status = b.status as Status; }
  }
  if (b.approve) {
    if (rejected) throw new Error("Bring it back first, then approve it.");
    if (!gate.pass) throw new Error(`It fails the quality gate: ${gate.checks.filter((x) => !x.ok && x.hard).map((x) => x.note).join(" ")} Edit it first.`);
    if (status !== "founder_approved") { hist.push({ at, what: "Approved by you", from: status, to: "founder_approved" }); status = "founder_approved"; }
  }
  if (b.reject !== undefined) {
    const why = s(b.reject, 400);
    if (!why) throw new Error("Say why you're rejecting it: the reason teaches later runs.");
    hist.push({ at, what: "Rejected by you", to: why }); rejected = true; reject_reason = why;
    if (status === "founder_approved") status = "discovered";
  }
  if (b.restore && rejected) { hist.push({ at, what: "Brought back by you", from: reject_reason }); rejected = false; reject_reason = ""; }
  await env.DB.prepare("UPDATE headline_candidates SET headline = ?, record = ?, gate = ?, status = ?, rejected = ?, reject_reason = ?, history = ?, updated_at = datetime('now') WHERE id = ? AND channel = ?")
    .bind(headline, JSON.stringify(record), JSON.stringify(gate), status, rejected ? 1 : 0, reject_reason, JSON.stringify(hist.slice(-60)), id, channel).run();
  return (await getCandidate(env, channel, id))!;
}

/** "Develop this episode" has made the episode: link it and move the candidate to Script production. Only once
 *  (api.ts claims the row with episode = 'making' before it creates the episode). */
export async function markDeveloped(env: Env, channel: string, id: number, key: string): Promise<boolean> {
  const c = await getCandidate(env, channel, id);
  const hist = [...(c?.history ?? []), { at: new Date().toISOString(), what: "Developed into an episode", from: c?.status, to: key }];
  const r = await env.DB.prepare("UPDATE headline_candidates SET episode = ?, status = 'script_production', history = ?, updated_at = datetime('now') WHERE id = ? AND channel = ? AND (episode IS NULL OR episode = 'making')")
    .bind(key, JSON.stringify(hist), id, channel).run();
  return !!r.meta.changes;
}
export async function markWritten(env: Env, channel: string, id: number, rec: string) {
  const c = await getCandidate(env, channel, id);
  const hist = [...(c?.history ?? []), { at: new Date().toISOString(), what: "Written to Airtable by you (a new row)", to: rec }];
  await env.DB.prepare("UPDATE headline_candidates SET airtable_rec = ?, history = ?, updated_at = datetime('now') WHERE id = ? AND channel = ?").bind(rec, JSON.stringify(hist), id, channel).run();
}

/* ---------- The prompt: the founder's Headline Intelligence Engine (formula §14), adapted ---------- */
export const CHANNEL_RULES: Record<string, string> = {
  OAS: `OAS · locked direction (formula §4, handoff §3). AGGRESSIVE SELLING IS THE DEFAULT: the owner immediately sees a positive, practical business advantage (sell better, find buyers, enter markets, make existing assets work harder, improve positioning, build visibility, earn returns). Aggressive means confidently offering a concrete, applicable method or useful commercial intelligence; never bullying, inflated claims, fake urgency or guaranteed sales. Established, investment-ready owners are the protagonists, never ignorant beginners. Pillars: FOMO (a real opportunity from market or technology change) · Sell better online · Online PR. Voice: a third-party editorial investigator talking to the owner with natural you/your (or we/let's when they genuinely take part); not every line starts with "Let's".
Avoid (the founder rejected these): a doubtful question ("Could we find customers before cold calling?"); a negative comparison ("…why customers choose your competitors"); a disconnected slogan ("Packaging that sells without a salesman"); the presenter as protagonist ("I find my advertising ideas…"); an intriguing line with no application ("One week studying a single landing page"); two or three slogan fragments; generic growth or visibility lines with no concrete object or method; fake urgency, unsupported metrics, "guaranteed bestseller", "double sales".
The founder's own signals (follow the direction, never copy the line): "Find customers before cold calling with this formula." · "Let's find advertising ideas inside your customer reviews." (one variation, not the default) · "This is how you position your brand better than your competition." (a constructive advantage) · "What one landing page taught me about selling." (only with a positive application and a genuine investigation).
Illustrative directions (formula §4, not proof): Sell Better on Amazon With This Image Formula · Turn Your Website Into Your Best Salesperson · Bring Your Showroom's Selling Power Online · Find Your Next Product Image in Reviews · Test Your Amazon Images Before Scaling Ads · Build Sales Offers Around Your Profit Margins · Turn Product Features Into Visual Selling Points.`,
  PGS: `PGS · locked direction (formula §5, handoff §4). A knowledgeable friend guiding a student or parent through an informed decision; the student is the protagonist. Draw from BOTH Friends ("The one where…", a genuine opportunity and a useful subject, not a conclusion) AND How I Met Your Mother ("How you might…", a playbook, an incident, a theory); the founder rejected a batch dominated by Friends. Use a plain conversational line when a reference would hide the subject. "Might" or "could" where outcomes are uncertain. Never promise admission, visas, scholarships or jobs. Acknowledge existing methods (top-ten rankings) and add the missing dimension (subject fit, eligibility, outcomes, reachable programs, costs, deadlines). Pillars: aspiration · future · show off (only when relevant).
The founder's own anchors (the highest-quality references; follow the direction): How you might find your potential PhD advisors. · The Shortlist Playbook. Let's find universities within your reach. · The one where we discuss global opportunities post MBBS. · The one where MBBS might open global opportunities.
Avoid: "The University Ranking Incident" alone (no useful destination); "The one where MBBS opens global opportunities" (asserts a conclusion); "Unlock your future" (no specific opportunity); sitcom prefixes on generic lines.`,
};
const MODE_TASK: Record<Exclude<Mode, "finalize">, string> = {
  improve: "IMPROVE: preserve the source headline and its core message; generate stronger alternatives for the SAME episode. If an alternative would really be a different episode (its own gap), still return it, and say so in \"separate_episode\" (it will be parked as Discovered).",
  discover: "DISCOVER: find entirely new episode opportunities from the ICP sheet's gaps, missing patterns, execution barriers and opportunities. Each candidate is its own episode with one distinct actionable pattern.",
  expand: "EXPAND: split the one broad topic into independent knowledge gaps; each candidate gets its own headline and teaching promise. Never two candidates that teach the same pattern.",
  investigate: "INVESTIGATE: the search results below are LEADS (snippets, not checked pages). Find real audience questions, developments and opportunities in them first, then propose titles. Cite the lead ids (L1 …) each candidate stands on in \"evidence\"; never treat a lead as a fact, and list what the line rests on in \"claims\".",
  season: "SEASON BUILDER: sequence distinct patterns into a coherent educational journey for this ICP and subject. One gap per episode. Give each its place in \"season\": {order, builds_on (what the earlier episode taught that this one needs), next (what it sets up)}.",
};

function systemPrompt(channel: string, mode: Exclude<Mode, "finalize">, count: number): string {
  return `${stabilityRules(channel)}

You are the 24P Headline Intelligence Engine. You receive the channel, the operating mode, the original Airtable record, founder direction, the candidate count, approved ICP intelligence, evidence leads, and approved and rejected headline examples. Begin with the Stability, Thinking & Existence formula: ICP → niche → sub-niche → current existence → current stability → desired stability → existing thinking → valid knowledge → pain point or opportunity → missing knowledge → human desire → credible FOMO → actionable solution → headline.
For each candidate identify one specific sub-niche, existing reality, valid existing thinking, desired stability, missing knowledge, human desire, credible opportunity and actionable solution. Distinguish facts from hypotheses. A headline is the final expression of audience intelligence, not a random catchy phrase.
Generate positive, specific, natural headlines that communicate the gain and preserve curiosity about the method: the viewer must name the gain from the headline alone; hide only the method. Context + curiosity + positive solution intent + natural conversation are ingredients, not four compulsory clauses: write ONE coherent thought, never two or three tiny slogans, never a subheadline crutch. Prefer seven to eight words without sacrificing clarity; count honestly. Read it aloud: it should sound like something a person would say to this audience. Simple American English.
Choose the form from what the lesson needs, never by rotation: ${FORMS.join(" · ")}. Vary openings across the batch.
Preserve the original and approved titles. Do not invent proof, numbers, demand, pain, urgency, a research week, a ranking edition, a result or a company's revenue. A title can be a proposed research assignment, never a fabricated finding. Never claim access to private AI queries. Keep ACOS unchanged.
${CHANNEL_RULES[channel] ?? "Follow the channel profile's voice."}

${MODE_TASK[mode]}
Return ${count} candidates, strongest first.

Editorial quality gate (formula §12): leave out any candidate that could fit almost any unrelated niche unchanged; whose subject or advantage is unclear; that lacks a meaningful knowledge gap or practical solution; whose promised lesson can't be delivered or substantiated; that duplicates an episode already covered (listed below) or a headline the founder rejected (listed with the reason: learn from it); that invents facts, results, urgency, demand or pain; that conflicts with the channel's approved voice or founder direction; or that is a fragmented slogan, an unnecessary negative comparison or clickbait.
Rank what remains by: audience relevance, solution specificity, curiosity, practical usefulness, evidence readiness, brand voice. Give each a level (high | medium | low) and a one-line reason; never a number.

For each candidate return the intelligence record (formula §9). Write "unknown" for anything the inputs don't tell you; never invent it. Label hypotheses as hypotheses.
Return JSON {"candidates": [{
 "headline": "", "form": "one of the forms above", "form_why": "why this form fits this lesson",
 "icp": "", "niche": "", "sub_niche": "", "existence": "current existence", "stability": "established stability", "objective": "protect | maintain | elevate, and what", "desired_stability": "",
 "existing_pattern": "what they already do", "valid_knowledge": "what is right about it (we agree first)", "missing_knowledge": "the ONE missing relationship, pain point or opportunity", "desire": "", "fomo": "stability | opportunity | none, and the line it rests on",
 "pattern": "the proposed actionable pattern", "message": "core message", "logline": "for whom, what they learn, what they get", "what": "", "why": "", "how": "steps, plainly", "outcome": "intended viewer outcome",
 "research_questions": [{"q": "what research must answer", "type": "the evidence type that can answer it"}], "evidence": ["L1"], "claims": ["each factual claim the headline or logline rests on, which research must validate"], "limitations": "",
 "sheet_fields": ["the ICP sheet field keys this stands on"],
 "free_resource": "a free resource the episode could give (a checklist, worksheet…)", "offer": "the relevant offer from the channel profile, or unknown", "cta": "",
 "why_works": "", "why_distinct": "why it is distinct from the episodes already covered",
 "ranking": {"relevance": ["high","why"], "specificity": [..], "curiosity": [..], "usefulness": [..], "evidence": [..], "voice": [..]},
 "season": {"order": 1, "builds_on": "", "next": ""}, "separate_episode": ""
}]}. "season" only in Season Builder mode; "separate_episode" only when an Improve alternative is really another episode.`;
}

/* ---------- One run of the desk ---------- */
export type RunIn = { mode: Mode; count: number; sheet: number | null; source: SourceRecord | null; headline: string; topic: string; direction: string };
async function spent(env: Env, run: string): Promise<number> {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_usage WHERE episode = ?").bind(run).first<{ usd: number }>().catch(() => null);
  return Number(r?.usd ?? 0);
}
async function guard(env: Env, run: string, cap: number, next: number, step: string) {
  const so = await spent(env, run);
  if (so + next > cap) throw new Error(`Budget guard: ${step} would take this run past $${cap.toFixed(2)} (spent $${so.toFixed(3)}, next step up to $${next.toFixed(3)}). Stopped; nothing was saved.`);
}

export async function runHeadlineDesk(env: Env, ch: Record<string, any>, chText: string, a: RunIn, refs: GateRefs): Promise<{ run: string; candidates: Candidate[]; flags: string[]; usd: number; searches: number }> {
  const channel = String(ch.key), mode = a.mode;
  if (mode === "finalize") throw new Error("Finalize runs on an episode's Packaging step. Pick a Stability episode below.");
  const count = COUNTS.includes(a.count) ? a.count : 5;
  const sheets = await listSheets(env, channel);
  const sheet = a.sheet ? sheets.find((x) => x.id === Number(a.sheet)) ?? null : null;
  if (a.sheet && !sheet) throw new Error(`No ICP sheet ${a.sheet} on ${channel}.`);
  const source: IntelRecord["source"] = a.source ? { rec: a.source.id, headline: a.source.headline, table: a.source.table, revision: a.source.revision, fields: a.source.fields } : { rec: null, headline: s(a.headline, 200) };
  const topic = s(a.topic, 600), direction = s(a.direction, 2000);
  if ((mode === "improve") && !source.headline) throw new Error("Improve needs a headline: pick an Airtable row or paste one.");
  if ((mode === "discover" || mode === "season") && !sheet) throw new Error(`${MODE_LABEL[mode]} needs an ICP sheet. Pick one.`);
  if (mode === "expand" && !topic && !source.headline) throw new Error("Expand needs one broad topic: type it, or pick an Airtable row.");
  if (mode === "investigate" && !sheet && !topic && !source.headline) throw new Error("Investigate needs an ICP sheet or a subject to research.");
  if (mode === "investigate" && !env.SERPER_API_KEY) throw new Error("SERPER_API_KEY isn't set, so Investigate can't search. Nothing was spent. Use Discover instead.");
  const run = `hl:${channel}:${Date.now()}`, cap = mode === "investigate" ? HEADLINE_BUDGET.investigate : HEADLINE_BUDGET.run;
  const sheetBlock = sheet ? sheetText(sheet) : sheets.length ? `No sheet picked. The channel's sheets (pick the one that fits, or say unknown):\n${sheets.slice(0, 3).map((x) => sheetText(x).slice(0, 2500)).join("\n\n")}` : "No ICP sheet yet: every audience line is a hypothesis.";
  const anchors = (Array.isArray(ch.anchors) ? ch.anchors : []).map((x: unknown) => s(x, 200)).filter(Boolean).slice(0, 20);
  return RUN_CTX.run({ episode: run, desk: "headlines" }, async () => {
    // Investigate: a Haiku search plan, then up to 6 Serper searches. Results are leads (snippets), never facts.
    const leads: Lead[] = [];
    let searches = 0;
    if (mode === "investigate") {
      const planSys = `${stabilityRules(channel)}\n\nPlan up to ${MAX_SEARCHES} Google searches that find what this audience is actually asking, searching and discussing now about the subject: their own words first (Reddit, Quora, forums, YouTube comments, "People also ask" phrasing), then real developments (platform or regulator announcements, press). Use the words these people use, not marketer words. Return JSON {"queries": ["…"]}.`;
      const planUser = `${chText}\n\n${sheetBlock}\n\nSubject: ${topic || source.headline || "(from the sheet)"}${direction ? `\nFounder direction: ${direction}` : ""}`;
      await guard(env, run, cap, estimateUsd(env.MODEL_CHECK, planSys.length + planUser.length, 800, env.MODEL_CHECK), "Planning the searches");
      const p = await complete(env, { episode: run, what: "headline desk: queries", model: env.MODEL_CHECK, maxTokens: 800, exact: true, system: planSys, user: planUser });
      const qs = (parseJson<{ queries?: unknown[] }>(p.text)?.queries ?? []).map((q) => s(q, 300)).filter(Boolean).slice(0, MAX_SEARCHES);
      if (!qs.length) throw new Error("The search plan came back empty. Nothing was saved; try again.");
      const seen = new Set<string>();
      for (const q of qs) {
        await guard(env, run, cap, 0.002, "The next search");
        searches++;
        try { for (const h of (await serperWeb(env, q)).slice(0, 5)) if (!seen.has(h.url)) { seen.add(h.url); leads.push({ id: `L${leads.length + 1}`, title: s(h.title, 200), url: h.url, snippet: s(h.snippet, 400), date: h.date, q }); } }
        catch (e) { console.warn("headline desk search", q, String(e)); }
      }
      if (!leads.length) throw new Error("Web search found nothing for this subject. Nothing was saved.");
    }
    const sys = systemPrompt(channel, mode, count);
    const examples = examplesText(await recallExamples(env, channel, [source.headline, topic, direction].filter(Boolean).join("\n") || channel, { types: ["hook", "correction"], n: 8 }));
    const rejected = (refs.rejected ?? []).slice(0, 15), approved = (refs.approved ?? []).slice(0, 15);
    const user = [
      chText,
      `Mode: ${MODE_LABEL[mode]} · candidates: ${count}`,
      a.source ? `The original Airtable record (${a.source.id}, table ${a.source.table}, ${a.source.revision}). A field marked unknown is missing: never invent it.\n${Object.entries(a.source.fields).map(([k, v]) => `- ${k}: ${v}`).join("\n")}` : source.headline ? `The source headline (pasted by the founder): ${source.headline}` : "",
      topic ? `The subject or broad topic: ${topic}` : "",
      direction ? `Founder direction (outranks your ideas): ${direction}` : "",
      anchors.length ? `The founder's anchor headlines (calibration: follow the direction, don't copy the line):\n${anchors.map((x: string) => `- ${x}`).join("\n")}` : "",
      `ICP intelligence (each line keeps its evidence status):\n${sheetBlock}`,
      approved.length ? `Headlines the founder approved (calibration, never repeat them):\n${approved.map((x) => `- ${x.headline}`).join("\n")}` : "",
      rejected.length ? `Headlines the founder rejected, with why (learn from the reason; never propose them again):\n${rejected.map((x) => `- ${x.headline}${x.reason ? ` · why: ${x.reason}` : ""}`).join("\n")}` : "",
      // Phase 6: the founder's approved and rejected hooks and their corrections (journey memory), as voice calibration.
      examples ? `How the founder judges openings and wording (from approved episodes; calibrate the direction, never copy a line):\n${examples.slice(0, 4000)}` : "",
      (refs.titles ?? []).length ? `Episodes and Airtable rows already covered (avoid duplicates):\n${(refs.titles ?? []).slice(0, 150).map((x) => `- ${x.key ? `${x.key}: ` : ""}${x.title}`).join("\n")}` : "",
      leads.length ? `Search leads (snippets, not checked; cite by id):\n${leads.map((l) => `[${l.id}] ${l.title} · ${l.url}${l.date ? ` (${l.date})` : ""}\n${l.snippet}`).join("\n\n").slice(0, 16000)}` : "",
    ].filter(Boolean).join("\n\n");
    const maxOut = Math.min(16000, 600 + count * 800);
    await guard(env, run, cap, estimateUsd(env.MODEL_CHECK, sys.length + user.length, maxOut, env.MODEL_CHECK), "Writing the candidates");
    // One call, exact room, no JSON retry: the estimate above is the true ceiling.
    const r = await complete(env, { episode: run, what: `headline desk: ${mode}`, model: env.MODEL_CHECK, maxTokens: maxOut, exact: true, system: sys, user });
    const raw = r.cut ? null : parseJson<{ candidates?: any[] }>(r.text);
    if (!raw || !Array.isArray(raw.candidates)) throw new Error(`The desk's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}, so nothing was saved. Run it again${r.cut ? " with fewer candidates" : ""}.`);
    const made = raw.candidates.slice(0, count).map((x) => cleanCandidate(x, { channel, mode, source, sheet, leads, direction })).filter((x) => x.headline);
    if (!made.length) throw new Error("The desk returned no headlines. Nothing was saved.");
    // Within the batch, a later near-copy of an earlier candidate is a duplicate too.
    const seenHeads: string[] = [];
    const gated = made.map((rec) => { const g = gateHeadline(rec.headline, { ...refs, source: source.headline, batch: [...seenHeads] }); seenHeads.push(rec.headline); return { record: rec, gate: g }; });
    gated.sort(rankOrder);
    const ids: number[] = [];
    for (const g of gated) {
      const status: Status = g.record.evidence_status === "requires validation" ? "research_required" : "discovered";
      const hist = [{ at: new Date().toISOString(), what: `Made by the desk (${MODE_LABEL[mode]})`, to: status }];
      const res = await env.DB.prepare("INSERT INTO headline_candidates (channel, run, mode, source_rec, source_headline, headline, record, gate, status, history) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(channel, run, mode, source.rec, source.headline, g.record.headline, JSON.stringify(g.record), JSON.stringify(g.gate), status, JSON.stringify(hist)).run();
      ids.push(Number(res.meta.last_row_id));
    }
    const all = await listCandidates(env, channel);
    return { run, candidates: ids.map((id) => all.find((c) => c.id === id)!).filter(Boolean), flags: batchFlags(gated.map((g) => g.record.headline)), usd: await spent(env, run), searches };
  });
}
