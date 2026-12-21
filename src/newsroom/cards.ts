// Block cards: the config the engine runs. Only an example for now (shape reference); the real cards come per stage.

import type { BlockCard } from "./engine";

/** R1.2 Opportunity Gap, from MASTER-FORMULA §2. */
export const EXAMPLE_CARD_OPPORTUNITY_GAP: BlockCard = {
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
  think_hints: "Start from how this owner's customers behave now (the shift from R1.1) and guess where the owner is least visible; expect maps and reviews to carry the biggest gap. Use the founder's canon on opportunity grab and pre-aware customers.",
  gather: { max_searches: 4, max_reads: 3, maps: true },
  analyse_focus: "Pair each route's customer figure with the owner's figure, find the biggest gap, say the mechanism (why customers choose that way), the exception, and the so-what for the owner in one line.",
  output_schema: `{"routes":[{"route":"maps|search|reviews|whatsapp|reels","customer_figure":"","owner_figure":"","gap":"","filings":["R1.2-F01"]}],"biggest_gap":"","owner_line":"what the owner is missing, in the owner's words"}`,
  consumes: ["R1.1"],
  model: "sonnet",
};

/** The cards the engine can run, by block id. */
export const CARDS: Record<string, BlockCard> = { [EXAMPLE_CARD_OPPORTUNITY_GAP.id]: EXAMPLE_CARD_OPPORTUNITY_GAP };
