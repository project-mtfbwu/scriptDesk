/**
 * The founder's format library (shared 2026-12-21): the 21 ad and video formats, the 9 recurring OAS series,
 * the 18 storytelling and breakdown formulas, the script validation chain and the five audience tests.
 * The Brief picks one of each for the episode (its "Format and framework" row); the pick and the episode's KPIs
 * are filed to R2 and the vector library so later episodes on a close topic start from what was chosen before.
 */
export const FORMATS: [string, string][] = [
  ["Headline Image", "strong headline supported by a visual"],
  ["Statistics-Based", "surprising number → explanation → implication"],
  ["Feature Callout", "feature → benefit → demonstration"],
  ["Text-Only", "strong written hook → explanation → CTA"],
  ["UGC Testimonial", "customer experience → problem → result"],
  ["Educational / How-To", "teach a useful technique or process"],
  ["Founder Story", "founder → struggle → discovery → progress"],
  ["Before & After", "original state → change → result"],
  ["Comparison", "option A vs B → differences → verdict"],
  ["Solo Skit", "one performer plays multiple roles"],
  ["Green Screen", "presenter explains something behind them"],
  ["Comment Overlay", "audience comment → response → explanation"],
  ["What I Ordered vs Got", "expectation → reality → reaction"],
  ["Three Reasons Why", "claim → three supporting reasons → takeaway"],
  ["Fun Facts", "surprising fact → context → discovery"],
  ["Fake Podcast / Broadcast", "conversational or broadcast-style explanation"],
  ["Platform Discovery", "discover a useful platform → explain → demonstrate"],
  ["Car Testimonial", "natural testimonial delivered from a car"],
  ["Phone Inception", "phone-screen-within-phone visual storytelling"],
  ["Partnership", "two brands or creators collaborate"],
  ["Mashup", "combine footage, concepts or references into one story"],
];
export const PRIORITY_FORMATS = ["Headline Image", "Three Reasons Why", "Educational / How-To", "UGC Testimonial"];

export const SERIES: [string, string][] = [
  ["3 Essentials", "three things someone needs before taking action"],
  ["If You're Doing X, Do Y", "current behaviour → better alternative"],
  ["What They Did", "real business → strategy → outcome"],
  ["Let Me Show You", "problem → live demonstration → takeaway"],
  ["Opportunity Radar", "emerging opportunity → who benefits → action"],
  ["Business Investigation", "suspicion → research → actual cause"],
  ["Brand Connection", "audience desire → brand behaviour → emotional connection"],
  ["This Week's Intelligence", "new development → relevance → application"],
  ["Retro Sunday", "older campaign or technique → why it worked → modern lesson"],
];

export const STORY: [string, string][] = [
  ["Reveal → Rewind", "show the result first, then how it happened"],
  ["Problem → Test → Result", "identify the issue, test an approach, reveal the outcome"],
  ["A vs B", "compare two competing approaches"],
  ["Hidden Mechanism", "show something familiar, reveal why it works"],
  ["Myth vs Reality", "common belief → evidence → correction"],
  ["Mistake / Warning", "common error → consequence → fix"],
  ["Experiment / Challenge", "hypothesis → execution → findings"],
  ["Build in Public", "starting point → process → progress"],
  ["Visual Transformation", "original → changes → final reveal"],
  ["Question → Reveal", "interesting question → investigation → answer"],
  ["Three-Stage Progression", "stage 1 → stage 2 → stage 3"],
  ["Contradiction", "expected outcome → conflicting evidence → explanation"],
  ["Outcome First", "desired result → reverse-engineer the steps"],
  ["Case Study", "situation → action → measurable outcome"],
  ["Business Breakdown", "business model → strategy → mechanics → lessons"],
  ["Comparison Breakdown", "differences → trade-offs → best-fit use"],
  ["Reverse Belief", "popular advice → overlooked problem → better approach"],
  ["Before → After → Why", "transformation → explanation → reusable lesson"],
];

export const VALIDATION = "ICP → Pain / Desire → Curiosity → Explanation → Real Evidence → Before / After → Validated Pattern → DIY → KPI → CTA";
export const AUDIENCE_TESTS = "Stop (why would they stop scrolling) · Stay (why keep watching) · Share (who would they send it to) · Follow (why want another episode) · Act (what would they do after)";

const list = (rows: [string, string][]) => rows.map(([n, h], i) => `${i + 1}. ${n}: ${h}`).join("\n");

/** The whole library as prompt text. */
export function formatLibrary(): string {
  return `THE FOUNDER'S FORMAT LIBRARY (pick from these; name them exactly)
21 VIDEO FORMATS (priority: ${PRIORITY_FORMATS.join(", ")}):
${list(FORMATS)}

9 OAS SERIES:
${list(SERIES)}

18 STORY FORMULAS:
${list(STORY)}

SCRIPT VALIDATION CHAIN: ${VALIDATION}
FIVE AUDIENCE TESTS: ${AUDIENCE_TESTS}`;
}
