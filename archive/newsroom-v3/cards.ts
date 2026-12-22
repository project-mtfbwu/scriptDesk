// Block cards: the config the engine runs, one per block (MASTER-FORMULA §2).
// Every block below runs on Haiku from its tab's dossier (founder's design, 2026-12-21): it reorganises the dossier to
// satisfy its North Star, is checked, gets one retry for a bad analysis, and raises an Ask Anjay card for anything the
// dossier can't support. R1.2's pass tests are the founder's; the others are drafts from the master formula for QC.

import type { BlockCard } from "./engine";

const NO_GATHER = { max_searches: 0, max_reads: 0 };
const card = (c: Omit<BlockCard, "model" | "gather" | "think_hints"> & { think_hints?: string }): BlockCard =>
  ({ think_hints: "", ...c, gather: NO_GATHER, model: "haiku" });

/** R1.2 Opportunity Gap, from MASTER-FORMULA §2. */
export const EXAMPLE_CARD_OPPORTUNITY_GAP: BlockCard = card({
  id: "R1.2",
  stage: "research1",
  north_star: "Show, with measurements, the distance between how this owner's customers now choose a shop and how findable this owner is, so the owner sees the customers they're missing.",
  job: "Measure how customers in this category choose a shop today (search, maps, reviews, WhatsApp, reels) against how findable this owner is on the same routes. Serves H2.",
  pass_tests: [
    "(a) At least two customer-choice routes are measured with a number and a source each (not described).",
    "(b) The owner is the TYPICAL OLD SHOWROOM in the sample city (founder's decision, 2026-12-21): from the Maps sample, the established showrooms with thin profiles against the top results. Its findability is measured on at least Maps and reviews (rating, review count, photos, website or WhatsApp link) next to the leaders; other routes may stay gaps if marked.",
    "(c) The gap is stated in plain words the owner would repeat and follows from the numbers: how far the typical showroom sits from the shortlist (e.g. N times fewer reviews, outside the top 3), and what share of buyers that filter drops (a sourced share, proxy allowed if labelled). A count of customers missed is not required.",
    "(d) Vendor or sponsored figures are labelled, and anything unmeasured is marked a lead or a gap.",
  ],
  analyse_focus: "Pair each route's customer figure with the owner's figure, find the biggest gap, say the mechanism (why customers choose that way), the exception, and the so-what for the owner in one line.",
  output_schema: `{"routes":[{"route":"maps|search|reviews|whatsapp|reels","customer_figure":"","owner_figure":"","gap":"","filings":["id"]}],"biggest_gap":"","owner_line":"what the owner is missing, in the owner's words"}`,
  consumes: ["R1.1"],
});

const R1: BlockCard[] = [
  card({
    id: "R1.1", stage: "research1",
    north_star: "Prove the shift: how this owner's customers discover, shortlist, check and decide today has changed, and why it matters now.",
    job: "From the dossier, show the before and after of how the end customer buys (who influences them, where they look, what they check), with figures, years and sources. Serves H1 and the FOMO 'why now'.",
    pass_tests: [
      "(a) A clear before → after of the buying path, each side with at least one dated figure or named source.",
      "(b) The influencers of the decision are named for both eras (e.g. family and friends then; search, reels, reviews now).",
      "(c) A 'why now' line follows from the figures, not from fear.",
      "(d) Vendor figures are labelled; unchecked numbers are marked unverified.",
    ],
    analyse_focus: "Order the evidence as a timeline, name the mechanism of the shift, and end with the 'why now' in the owner's words.",
    output_schema: `{"before":{"path":"","figures":["id"]},"after":{"path":"","figures":["id"]},"influencers":{"then":[""],"now":[""]},"why_now":"","owner_line":""}`,
    consumes: [],
  }),
  EXAMPLE_CARD_OPPORTUNITY_GAP,
  card({
    id: "R1.3", stage: "research1",
    north_star: "Make the owner believe it works for someone like them: real cases and mirrors of businesses that made the move.",
    job: "Pick the strongest cases from the dossier (India first, then the closest mirrors), what each did, and what changed. Serves H5.",
    pass_tests: [
      "(a) At least two named cases, one Indian and close to this owner's size or category.",
      "(b) Each case states what they did and what changed, with a source; self-reported or vendor claims are labelled.",
      "(c) The case nearest to this owner is named as the mirror, with why it fits.",
    ],
    analyse_focus: "Rank cases by how closely they mirror this owner; for each, the move, the result, and the honest limit.",
    output_schema: `{"cases":[{"name":"","what_they_did":"","what_changed":"","source":"id","fit":"why it mirrors this owner","label":"verified|self-reported|vendor|unverified"}],"mirror":"","owner_line":""}`,
    consumes: ["R1.2"],
  }),
  card({
    id: "R1.4", stage: "research1",
    north_star: "Answer the owner's silent doubts in their own words, so nothing stops them from acting.",
    job: "List the owner's doubts from the dossier as they would say them, the answer to each with proof, and which doubts are parked for their own episode.",
    pass_tests: [
      "(a) At least four doubts, each in the owner's own words (not marketing language).",
      "(b) Each answer has proof from the dossier (a figure, a case or a parallel) with its id.",
      "(c) Doubts that need their own episode (e.g. delivery cost) are parked, with one line why.",
    ],
    analyse_focus: "Group doubts by price, trust, effort and timing; answer each with the cheapest true proof; park what is a separate opportunity.",
    output_schema: `{"doubts":[{"doubt":"in the owner's words","answer":"","proof":["id"]}],"parked":[{"doubt":"","why":""}]}`,
    consumes: ["R1.2", "R1.3"],
  }),
  card({
    id: "R1.5", stage: "research1",
    north_star: "Show that the move is doable end to end for this owner, with effort, cost and the numbers to watch.",
    job: "Turn the dossier into the owner's steps from first action to the first result, with time, cost and who does it, and the two or three numbers that show it's working. Serves H6.",
    pass_tests: [
      "(a) Steps in order, each with time or effort and cost (₹0 counts).",
      "(b) Two or three numbers to watch, each with where the owner sees it.",
      "(c) The first result the owner can expect, and roughly when, labelled as an estimate if it is one.",
    ],
    analyse_focus: "Make the path concrete for a busy owner: smallest first step, what it costs, what they'll see.",
    output_schema: `{"steps":[{"step":"","time":"","cost":"","who":"","source":"id"}],"watch":[{"number":"","where":""}],"first_result":""}`,
    consumes: ["R1.2", "R1.4"],
  }),
  card({
    id: "R1.6", stage: "research1",
    north_star: "Make the move feel obvious through a parallel the owner has already lived.",
    job: "Pick the parallels from the dossier (signboard, Yellow Pages, UPI/QR, and pattern-spreads from other trades) that map step by step onto this move.",
    pass_tests: [
      "(a) At least two parallels, at least one the owner has lived personally.",
      "(b) Each parallel maps onto this move point by point (then → now), not just named.",
      "(c) The strongest parallel is chosen for the script, with why.",
    ],
    analyse_focus: "Map each parallel's old doubt, the turn, and the result onto today's move; choose the one this owner will feel.",
    output_schema: `{"parallels":[{"name":"","then":"","turn":"","now":"","maps_to":"","source":"id"}],"pick":"","why":""}`,
    consumes: ["R1.1", "R1.4"],
  }),
];

const LATER: BlockCard[] = [
  card({
    id: "R2.1", stage: "research2",
    north_star: "Give the sceptic's case honestly, so the script's promise holds up and the viewer trusts it.",
    job: "From the Research 2 dossier, state where the opportunity fails or is overstated, who it doesn't suit, and the answer or honest limit for each.",
    pass_tests: [
      "(a) At least three counter-arguments, each with a source or a labelled reasoning.",
      "(b) Each has an answer or is accepted as a limit the script will say.",
      "(c) Who this does not suit is named.",
    ],
    analyse_focus: "Separate real limits from objections that have answers; keep the limits the script must say out loud.",
    output_schema: `{"counter":[{"claim":"","answer_or_limit":"","source":"id"}],"not_for":[""],"limits_to_say":[""]}`,
    consumes: ["R1.2", "R1.4"],
  }),
  card({
    id: "R2.2", stage: "research2",
    north_star: "Close what Research 1 left open with the hardest proof available.",
    job: "For each gap or unverified lead Research 1 left, say whether the dossier now closes it, with the proof, or what is still open.",
    pass_tests: [
      "(a) Every open item handed over from Research 1 is addressed: closed with an id, or still open with why.",
      "(b) Official or research sources are preferred; vendor figures are labelled.",
    ],
    analyse_focus: "Go gap by gap; prefer government, regulator and research-house sources; never call a lead verified without a checked item.",
    output_schema: `{"closed":[{"gap":"","proof":"id"}],"still_open":[{"gap":"","why":""}]}`,
    consumes: ["R1.1", "R1.2", "R1.3"],
  }),
  card({
    id: "ST.1", stage: "story",
    north_star: "Give the story the scenes and people that carry the opportunity to this viewer.",
    job: "From the Story dossier, pick the opening scene, the turning point, the mirror story and the before/after, each tied to a research conclusion.",
    pass_tests: [
      "(a) An opening scene, a turning point, a mirror story and a before/after, each with the research id it rests on.",
      "(b) Made-up or composite scenes are labelled as such; real names only where public.",
      "(c) The scenes lead to the opportunity, not to fear.",
    ],
    analyse_focus: "Choose moments the viewer has lived; tie each to the fact it dramatises.",
    output_schema: `{"opening":{"scene":"","rests_on":["id"]},"turn":{"scene":"","rests_on":["id"]},"mirror":{"story":"","rests_on":["id"]},"before_after":{"before":"","after":"","rests_on":["id"]},"labels":[""]}`,
    consumes: ["R1.1", "R1.2", "R1.3", "R1.6"],
  }),
  card({
    id: "ST.2", stage: "story",
    north_star: "Give the opportunity headline and hooks this viewer stops for, each backed by research.",
    job: "Write headline and hook candidates from the dossier with the formula current existence → desire → missing knowledge → useful discovery, each backed by an id.",
    pass_tests: [
      "(a) At least five headline or hook candidates, each with the research id that backs its promise.",
      "(b) Each leads with the opportunity, not fear; the promise is one the script can deliver.",
      "(c) One is picked, with why.",
    ],
    analyse_focus: "Lead with the opportunity grab; check each promise against the research it rests on.",
    output_schema: `{"candidates":[{"line":"","kind":"headline|hook","promise":"","backed_by":["id"]}],"pick":"","why":""}`,
    consumes: ["R1.2", "ST.1"],
  }),
  {
    ...card({
      id: "ST.3", stage: "story",
      north_star: "Write the script that sells this viewer the opportunity: why now, what they are missing, proof it works, the answer to their objection, how to do it, and the next step with OAS.",
      job: "Write the full long-form spoken script from the settled research and the story blocks: the picked hook (ST.2), the scenes (ST.1), the shift as the why-now (R1.1), the opportunity gap (R1.2), a parallel or case as proof, one objection answered (R1.4), the how (do it yourself, or what to ask of whoever you hire), then the OAS call to action.",
      pass_tests: [
        "(a) Beats in order: hook, shift (why now), gap (what they are missing), proof (case or parallel), objection answered, how, call to action; each beat with its spoken line, what is on screen, and the research ids it rests on.",
        "(b) The North Star holds: it leads with the opportunity, not fear; the shift is the reason to act now; the call to action follows from the how.",
        "(c) No number, name or case is spoken unless a research id carries it; an unverified figure is either left out or said as an estimate.",
        "(d) Full depth (founder, 2026-12-21): every beat carries all the settled research that serves it (several proofs and parallels where the research has them, each objection with its answer, the full how with steps, cost and timing); no word limit. Plain spoken Indian English a shop owner uses; no jargon. Cutting to Short length is a separate final step.",
      ],
      analyse_focus: "Write the long story for the ear: short lines, one idea a line, the viewer's own words; use all the meat the research has; every claim traced to an id.",
      output_schema: `{"title":"","headline":"","beats":[{"beat":"hook|shift|gap|proof|parallel|objection|how|cta","line":"spoken words","on_screen":"","rests_on":["id"]}],"spoken_words":0,"labels":[""]}`,
      consumes: ["R1.1", "R1.2", "R1.4", "R1.6", "ST.1", "ST.2"],
    }),
    // The writer is the team lead (founder's roles): Sonnet, from the Story dossier, with no search.
    model: "sonnet",
    long: true,
  },
  card({
    id: "AS.1", stage: "assets",
    north_star: "List everything the script can name or show, with where to get it.",
    job: "From the Assets dossier, list the screens, documents, news, brands, people and places to show, each tied to a beat or research item, with its source.",
    pass_tests: [
      "(a) Each asset names what it shows, where to get it (link or how to record it) and the research id or beat it supports.",
      "(b) Brand or people mentions note any permission or blur needed.",
    ],
    analyse_focus: "One row per asset; prefer screens the viewer recognises and documents that prove a number.",
    output_schema: `{"assets":[{"what":"","show":"screen|document|news|brand|person|place","source":"","supports":"id or beat","rights":""}]}`,
    consumes: ["ST.1", "ST.3"],
  }),
  card({
    id: "AS.2", stage: "assets",
    north_star: "Give the edit its b-roll and reference videos, each tied to a beat.",
    job: "From the Assets dossier, list b-roll to shoot or source and reference videos and links, each tied to a beat or research item.",
    pass_tests: [
      "(a) Each item says shoot or source, where from, and the beat or id it supports.",
      "(b) Reference videos carry their link and what to take from them.",
    ],
    analyse_focus: "Match each beat with the cheapest real visual; mark what must be shot.",
    output_schema: `{"broll":[{"what":"","shoot_or_source":"","from":"","supports":""}],"references":[{"title":"","url":"","take":""}]}`,
    consumes: ["ST.1", "ST.3", "AS.1"],
  }),
];

/** The cards the engine can run, by block id. */
export const CARDS: Record<string, BlockCard> = Object.fromEntries([...R1, ...LATER].map((c) => [c.id, c]));

/** A tab's cards in run order: a block runs after the blocks of the same tab it consumes. */
export function cardsFor(stage: string): BlockCard[] {
  const mine = [...R1, ...LATER].filter((c) => c.stage === stage);
  const done = new Set<string>(), out: BlockCard[] = [];
  while (out.length < mine.length) {
    const next = mine.find((c) => !done.has(c.id) && c.consumes.every((x) => done.has(x) || !mine.some((m) => m.id === x)));
    if (!next) { out.push(...mine.filter((c) => !done.has(c.id))); break; }
    out.push(next); done.add(next.id);
  }
  return out;
}
