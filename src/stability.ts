// Stability pipeline, phase 2: what every Stability-mode research desk shares. Pure helpers, no model calls:
// - evidence types (spec stage 0 labels) and the {evidence_type, proves, doesnt_prove} every research item carries
// - the source registry (spec section "Source registry") as search guidance: a preference, never a whitelist
// - the brief's "What research must answer" questions (spec stage 4), parsed so each scout knows which are its own
// - the ICP Reality card lines the founder kept, so the scouts research the same person the brief is about
// This file imports only icp.ts (no desks.ts), so desks.ts, briefwrite.ts and evidence.ts can all use it.

import { stabilityRules, type IcpCard } from "./icp";

/** Spec stage 0's labels, plus "platform case" and "counter-evidence" (stage 4) and "illustration" (the sample run). */
export const EVIDENCE_TYPES = [
  "official requirement", "platform documentation", "independent research", "observed behaviour", "platform case",
  "brand's own account", "press report", "vendor or agency claim", "founder observation", "counter-evidence",
  "our strategic conclusion", "illustration", "hypothesis",
] as const;
/** What an item with no source may be called. Anything stronger needs a source. */
const UNSOURCED = new Set(["founder observation", "our strategic conclusion", "illustration", "hypothesis"]);
// Ordered weakest-claim first, so an off-list label never moves upward (QC I6): the first rule that matches wins.
// "agency case study" is a vendor claim, "brand case study" and "press release" are the brand's own account, "case
// study" is a platform case, never independent research, and "guide" alone (a retailer's buying guide) isn't platform documentation.
const ALIASES: [RegExp, string][] = [
  [/vendor|agency/, "vendor or agency claim"],
  [/press release|brand/, "brand's own account"],
  [/platform case|case study|success stor/, "platform case"],
  [/press|news|journalis/, "press report"],
  [/founder/, "founder observation"],
  [/counter|contradict|against/, "counter-evidence"],
  [/conclusion|interpretation|inference/, "our strategic conclusion"],
  [/illustrat|imagin|fiction|metaphor|pop culture/, "illustration"],
  [/observed|forum|review|comment|reddit|q&a|behaviou?r/, "observed behaviour"],
  [/official|regulat|government|requirement|rule/, "official requirement"],
  [/platform doc|documentation|platform guide|seller guide|help page|help cent(?:re|er)|seller university/, "platform documentation"],
  [/independent|study|usability|academic|peer|survey|research/, "independent research"],
];

/** One of EVIDENCE_TYPES. Unknown means "hypothesis" (never a guess upward); with no source it can't be stronger than that. */
export function evidenceType(v: unknown, sourced = true): string {
  const t = String(v ?? "").toLowerCase().replace(/behavior/g, "behaviour").trim();
  const hit = (EVIDENCE_TYPES as readonly string[]).find((x) => x === t) ?? ALIASES.find(([re]) => re.test(t))?.[1] ?? "hypothesis";
  return !sourced && !UNSOURCED.has(hit) ? "hypothesis" : hit;
}

const line = (v: unknown, max = 300) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The three fields every Stability research item carries. `sourced`: the item points at a real source. */
export function evFields(x: any, sourced: boolean, fallback = "hypothesis") {
  return { evidence_type: evidenceType(x?.evidence_type || fallback, sourced), proves: line(x?.proves), doesnt_prove: line(x?.doesnt_prove ?? x?.doesNotProve) };
}

/** Added to every Stability scout's system prompt: the evidence labels and what a source can prove. */
export const EVIDENCE_ASK = `Stability mode: add to every item "evidence_type" (exactly one of: ${EVIDENCE_TYPES.join(" · ")}), "proves" (one plain line: what this source can establish) and "doesnt_prove" (one plain line: what it can't establish).
Know what a source proves. A brand's policy page proves what the brand says, not that saying it sells more. A case proves one business did something; only a controlled comparison suggests the effect. A vendor or agency claim is never proof on its own. A forum post proves what one person said, not how common it is. An item with no source is "hypothesis".`;

/* ---------- The source registry (spec), as tier guidance ---------- */
const REGISTRY: Record<string, [purpose: string, sources: string, can: string, cant: string][]> = {
  OAS: [
    ["Owner thinking", "Reddit, Amazon Seller Forums, trade communities, permissioned sales calls", "what owners believe and do", "how common it is"],
    ["Customer behaviour", "reviews, product Q&A, objections, user research", "the questions buyers ask", "that answering them lifts sales"],
    ["Buyer psychology", "Google Scholar, peer-reviewed consumer research", "mechanism, under study conditions", "the result on your listing"],
    ["E-commerce usability", "Baymard Institute, Nielsen Norman Group (much of Baymard is paywalled; use public summaries)", "what shoppers look for and miss", "sales lift"],
    ["Platform rules and tools", "Amazon Seller University / Seller Central help, Flipkart seller resources, Meta / Google / Amazon Ads help, Google Search Central", "rules, metrics, test tools", "that a tactic works"],
    ["Cases", "Amazon (sell.amazon.com/brands/case-studies, advertising.amazon.com), Meta Business success stories, Shopify case studies, the brand's own posts", "that a brand did it, plus a reported or tested result", "that it will work for you"],
    ["Business data", "government statistics, industry associations, credible business press", "market size and shifts", "individual decisions"],
    ["Indian owner language", "permissioned WhatsApp or business groups, YouTube comments", "their exact words", "demand"],
  ],
  PGS: [
    ["Student thinking", "Reddit, student forums, YouTube comments, permissioned counselling notes", "beliefs and worries", "how common they are"],
    ["Parent thinking", "permissioned parent discussions and counselling records", "concerns and decision roles", "how common they are"],
    ["Admissions", "official university department pages", "requirements and deadlines", "competitiveness"],
    ["Career outcomes", "Discover Uni, HESA, government employment data", "outcomes for the population measured", "an individual's outcome"],
    ["Immigration", "the destination country's immigration authority", "rules", "processing reality"],
    ["Doctors", "GMC, ECFMG, AMC and other licensing bodies", "licensing pathways", "match or job odds"],
    ["Scholarships", "official university or provider pages", "eligibility, value, deadlines", "your chances"],
    ["Academic research", "Google Scholar, PubMed, university publications", "research areas, advisors", "admission"],
    ["Successful pathways", "alumni profiles, verified candidate stories", "that it was possible", "that it's repeatable"],
  ],
};

/** The registry as prompt text. The tiers rank sources; they never limit the search. */
export function registryText(channel: string): string {
  const rows = REGISTRY[channel];
  const head = "Source registry (tier guidance, not a whitelist: search broadly, then let this decide what each source is allowed to prove):";
  if (!rows) return `${head}\n- Official and original sources first (the rule-maker's own page, the original study, the business's own account), then credible press, then forums for people's own words. A forum proves what someone said, not how common it is; a case proves it was done, not that it will work for the viewer.`;
  return `${head}\n${rows.map(([p, s, can, cant]) => `- ${p}: ${s} → can prove ${can}; can't prove ${cant}`).join("\n")}`;
}

/** Tier 1 publisher filters for the first search of the Case hunter and the KPI desk (later searches stay broad). */
export const CASE_SITES: Record<string, string> = {
  OAS: "(site:sell.amazon.com OR site:sell.amazon.in OR site:advertising.amazon.com OR site:facebook.com/business OR site:shopify.com OR site:thinkwithgoogle.com)",
  PGS: "(site:ac.uk OR site:edu OR site:edu.au OR site:ac.in)",
};
export const DOC_SITES: Record<string, string> = {
  OAS: "(site:sellercentral.amazon.in OR site:sell.amazon.in OR site:sell.amazon.com OR site:support.google.com OR site:facebook.com/business OR site:help.shopify.com OR site:seller.flipkart.com OR site:developers.google.com)",
  PGS: "(site:gov.uk OR site:ac.uk OR site:gov.in OR site:canada.ca OR site:gov.au OR site:edu)",
};

/* ---------- The brief's research questions (spec stage 4) ---------- */
export type ResearchQuestion = { q: string; types: string[] };
export const QUESTIONS_HEADING = "What research must answer";

/** Reads "## What research must answer" from a brief: one question per line, "question → evidence type[ / type]". */
export function researchQuestions(md: string): ResearchQuestion[] {
  const m = String(md ?? "").match(new RegExp(`^##\\s*${QUESTIONS_HEADING}[^\\n]*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, "m"));
  if (!m) return [];
  return m[1].split("\n").map((l) => l.trim()).filter((l) => /^([-*•]|\d+[.)])\s+/.test(l)).flatMap((l) => {
    const body = l.replace(/^([-*•]|\d+[.)])\s+/, "").replace(/\*\*/g, "");
    const at = Math.max(body.lastIndexOf("→"), body.lastIndexOf("->"));
    if (at < 0) return [];
    const q = body.slice(0, at).trim(), tag = body.slice(at).replace(/^(→|->)\s*/, "");
    const types = [...new Set(tag.split(/\/|,|\bor\b|·|;/).map((t) => t.trim()).filter(Boolean).map((t) => evidenceType(t)))];
    return q && types.length ? [{ q, types }] : [];
  });
}

/** Which evidence types each research desk answers, so a scout knows which brief questions are its own. */
export const DESK_TYPES: Record<string, string[]> = {
  data: ["independent research", "platform documentation", "observed behaviour"],
  buyer: ["observed behaviour", "independent research"],
  pain: ["observed behaviour"],
  official: ["official requirement", "platform documentation"],
  case: ["platform case", "brand's own account", "press report", "vendor or agency claim"],
  counter: ["counter-evidence"],
};

/* ---------- The ICP Reality card the founder kept ---------- */
type SnapLike = { sel?: Record<string, string>; edit?: Record<string, any>; drop?: Record<string, any> };
/** Card rows marked Use, with the founder's edits (an edited value is "founder"). Same rule as the Brief writer. */
export function keptCard(card: IcpCard | null | undefined, s: SnapLike): { key: string; label: string; value: string; status: string }[] {
  return (card?.rows ?? []).filter((x) => s.sel?.[`icp:${x.id}`] === "use" && !s.drop?.[`icp:${x.id}`]).map((x) => {
    const e = s.edit?.[`icp:${x.id}`]?.value;
    const mine = e != null && e !== x.value;
    return { key: x.key, label: x.id, value: String(mine ? e : x.value), status: mine ? "founder" : x.status };
  });
}

/** One card value by key (kept rows first, then the card as made), for desks that need the candidate pattern. */
export function cardValue(card: IcpCard | null | undefined, s: SnapLike, key: string): string {
  return keptCard(card, s).find((x) => x.key === key)?.value ?? card?.rows?.find((x) => x.key === key)?.value ?? "";
}

/** The block every Stability scout reads: the shared rules, the kept card, the brief's questions (its own marked),
 *  and the source registry. Empty strings never reach a prompt: callers only add this in Stability mode. */
export function stabilityContext(a: { channel: string; card?: IcpCard | null; snap: SnapLike; briefMd: string; desk: string }): string {
  const card = keptCard(a.card, a.snap);
  const qs = researchQuestions(a.briefMd), mine = DESK_TYPES[a.desk] ?? [];
  return [
    `Stability mode. ${stabilityRules(a.channel)}`,
    card.length ? `The ICP Reality card the founder approved${a.card?.sheetName ? ` (${a.card.sheetName})` : ""}; each line keeps its evidence status, and a hypothesis stays a hypothesis until you find evidence:\n${card.map((x) => `- ${x.label} [${x.status}]: ${x.value}`).join("\n")}` : "No ICP Reality card was approved for this episode: research the audience the brief names.",
    qs.length ? `What research must answer (from the approved brief; the ones marked "yours" are this desk's job, the others are context):\n${qs.map((x) => `- ${x.q} → ${x.types.join(" / ")}${x.types.some((t) => mine.includes(t)) ? " (yours)" : ""}`).join("\n")}` : "",
    registryText(a.channel),
  ].filter(Boolean).join("\n\n");
}
