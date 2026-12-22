// Each channel runs the same desks; only the thought process changes. A lens holds a channel's words for the
// parts of the desk prompts that depend on who the video is for. OAS's lens is the original wording, unchanged.

export type Lens = {
  /** Who the video talks to, as one word in prompts ("owner", "viewer"). */
  viewer: string;
  /** Whose voice the opening line is in ("founder's", "channel's"). */
  voiceOf: string;
  /** The Shorts by Anjay story orders (Escalation, Shorts by Anjay) are offered. */
  anjayOrders: boolean;
  /** The page's Writer: voice paragraph for each block. Empty = the page's built-in one. */
  writer?: string;
  /** The page's words for this channel (section titles, desk names, lanes). Empty = the page's built-in ones. */
  ui?: Record<string, any>;
  /** How every scout orders its searches. */
  searchOrder: string;
  problem: { ask: string; role: string; gap: string };
  buyer: { ask: string; role: string; types: string[]; frictions: string[]; mech: string };
  /** Pain scout: who lives the problem (3 pain points each) and where they talk about it. */
  pain: { ask: string; role: string; who: string[] };
  /** Official data scout (Research 2): figures and rules from official and primary sources. */
  official: { ask: string; role: string };
  cases: { ask: string; role: string; original: string };
  refs: { ask: string; parallel: string; bridge: string };
  /** Brief rows after "Core message", with how to fill each. */
  brief: [string, string][];
  angle: string;
  /** Who must understand the script on first hearing. */
  plainWho: string;
  voiceCheck: string;
  /** Added to the Flow & gaps prompt (written for OAS). */
  flow: string;
};

const OAS: Lens = {
  viewer: "owner", voiceOf: "founder's", anjayOrders: true,
  searchOrder: "India first, then Asia, then global.",
  problem: {
    ask: "Evidence of what owners at this stage aren't doing (missing listing details, product page gaps, etc.): studies, platform guidance, audits, testing reports.",
    role: "You are the Problem scout (lane 1): what owners at this stage aren't doing, with checkable evidence.",
    gap: "the gap",
  },
  buyer: {
    ask: "How these owners' customers actually decide: reviews, forums (Reddit, Quora), search behaviour, consumer studies, India first.",
    role: "You are the Buyer-psychology scout (lane 2): how the owner's customers actually decide, stage by stage (awareness 1–5), naming the mechanism (social proof, loss aversion, effort cost, uncertainty, visual-first, identity…) and backing it with real behaviour from the search results only.",
    types: ["Objection", "Trigger", "Use case", "Nugget"],
    frictions: ["Efficacy", "Worth-it", "Identity", "Substitution", "Effort"],
    mech: "the mechanism in one plain line",
  },
  official: {
    ask: "Official and primary data on this topic: platform guidance and help pages (Google, Meta, marketplaces), government statistics, industry studies and testing reports. India first.",
    role: "You are the Data scout: figures, rules and guidance from official and primary sources only (the platform's own pages, government data, the original study), for an Indian business owner.",
  },
  pain: {
    ask: "Real owners describing this problem in their own words: Reddit, Quora, Google reviews, owner forums and communities, quotes in news stories. Indian owners first.",
    role: "You are the Pain scout: the pain points the owner in this episode lives through day to day, in the owner's own words, from real posts only.",
    who: ["Owner"],
  },
  cases: {
    ask: "Measured results from a real business on this topic: the business's own post or site, or the first publisher (e.g. Google's or a platform's own success story). India first, then Asia, then global.",
    role: "You are the Case-study scout. From the search results only, list every result that reports a business outcome on this topic. India first, then Asia, then global.",
    original: "the business itself or whoever first published the result (the platform's own success story)",
  },
  refs: {
    ask: "Famous Indian brands, people, films or campaigns that did the same thing well (the literal move), plus how they did it.",
    parallel: "show the same move or decision in a situation a business owner can picture immediately",
    bridge: "how it connects to this owner's problem in one step",
  },
  brief: [["Owner's desire", ""], ["Buyer's desire", ""], ["Connection", "the offline thing → its online equal, using \"→\" and \"·\"."], ["Offer", ""], ["CTA", "pick from the channel CTAs; say \"(pending …)\" if the channel marks it pending."],
    ["PMF hypothesis", "the episode is the product; fit = how it lands with the owner watching AND their end customer. Write H0–H6, one per line: H0 North Star (why we tell this story to this owner) · H1 the shift (how the end customer buys now) · H2 the opportunity gap (how they buy vs how this owner sells) · H3 owner fit (their stability, fears, what they must not risk) · H4 the opportunity grab (what they gain, the FOMO, why now) · H5 belief and proof (who did it and won, the mirror case) · H6 the act (the first small step and the CTA). Each line: the claim · status idea/partial/confirmed · the evidence from the research file (source, year, link) · what is still missing. Never a fact claim alone: every H says why it fits these people."],
    ["GTM (how we tell it)", "the story is the go-to-market for the hypothesis: the beat order hook → bridge → mechanism → proof → shield → trigger, each beat naming the H it proves and the fact, case or video it uses (with link); the opportunity hook first; honest positives and negatives of selling offline before the reasons to go online; format and length notes. Write it as a full story outline, not one line."],
    ["Format and framework", "pick from the founder's format library given below, naming each exactly: the video format (one of the 21; prefer the priority four unless another fits clearly better) · the series (one of the 9) · the story formula (one of the 18) · why this combination proves the hypothesis best · the runner-up combination and why it lost · how the script validation chain maps onto this episode (ICP → … → KPI → CTA) · one line per audience test (Stop, Stay, Share, Follow, Act). If a past episode's framework is given, say whether this one reuses it or differs and why."],
    ["What the research says", "the 8–12 strongest facts and cases from the research file that this episode stands on, one per line: the fact · source and year · link · which H it serves. Only items from the research file; mark any you are unsure of \"to verify\"."],
    ["KPIs", "the newsroom KPIs that test the hypothesis, one per line: the question · the answer from the research file (source, year, link) · grade finding/lead/gap · which H it tests. Cover at least: how the end customer finds and chooses a shop now, the share of buyers who research online first, the owner's economics online vs offline (margin after fees, returns, delivery), reach beyond the locality, the owner's capacity (who packs, replies, handles stock), proof from owners like them, and the KPI this episode is judged on (save rate)."],
    ["FOMO chain (before → after)", "the environment shift as a chain the owner can feel, one step a line, then → now: where customers looked, who they trusted, how they decided and bought, before versus now (search, Maps, reels, reviews, WhatsApp, AI assistants), ending with what the owner misses if their way of selling does not match how customers buy now. Then one line BEFORE (the owner's world today) and one line AFTER (the owner's world once they act). Facts from the research file with links."],
    ["Objections", "the owner's doubts in their own words, one per line: the objection · the answer, with the fact or case behind it (link) · IN this episode or PARKED as its own episode (big ones like delivery cost are parked)."],
    ["Opportunity headlines", "5 to 8 headline candidates that lead with the opportunity grab, never fear, each in a different style (Ogilvy benefit, Hopkins reason-why, Hey Whipple insight, XDA practical discovery, Cleo Abram optimistic curiosity, Bloomberg business stakes, plain founder talk): the headline · the style · which H it promises and the fact that backs the promise. Built on the master formula ICP → current existence → stability → human desire → pain or opportunity → missing knowledge → useful discovery → headline."],
    ["Videos already on this", "the videos in the research file, one per line: title · channel · link · what they said · the gap this episode fills that they missed."]],
  angle: "",
  plainWho: "a shop owner gets it on first hearing",
  voiceCheck: "\"Founder voice\": direct, charming, authority without ego; fail on backstory or confession lines, know-it-all lines, begging, agency or AI phrasing.",
  flow: "",
};

const PGS: Lens = {
  viewer: "viewer", voiceOf: "channel's", anjayOrders: false,
  searchOrder: "Government and official sources first (immigration departments, embassies, ministries, the university's own pages), then reputable press, then forums. Indian students first.",
  problem: {
    ask: "Where the study-abroad decision goes wrong for Indian students and families: visa refusals and their stated reasons, loans and debt, the wrong course or country, jobs after graduation, agent traps. Official statistics and government pages first.",
    role: "Never claim the student's or the family's choices are wrong without evidence. You are the Breakpoint scout (lane 1): where the study-abroad decision goes wrong for students and their families, with checkable evidence. Official and government data first; say the country, the year and the body that published it.",
    gap: "where it breaks",
  },
  buyer: {
    ask: "What students and parents actually say and worry about when deciding to study abroad: Reddit, Quora, forums, surveys, official student surveys. Indian families first.",
    role: "You are the Student & parent scout (lane 2): how the student and the parent each decide, what they say in their own words, and the fear behind it (failure, abandonment, not belonging), backed by real behaviour from the search results only. Keep the student's and the parent's view apart.",
    types: ["Student: trigger", "Student: objection", "Parent: worry", "Parent: objection", "Nugget"],
    frictions: ["Failure", "Abandonment", "Not belonging", "Cost / worth it", "Visa risk"],
    mech: "the fear behind it in one plain line",
  },
  official: {
    ask: "Official data on this topic: the university's own pages (requirements, deadlines, fees, eligibility), immigration departments, embassies, ministries, official statistics. Say the country, the year and the body.",
    role: "You are the Official data scout: figures, rules and requirements from government and official sources first (immigration, embassies, ministries, the university's own pages), for Indian students and their parents.",
  },
  pain: {
    ask: "Real students and parents describing this problem in their own words: Reddit (study-abroad communities), Quora, forums, comments quoted in news stories. Indian families first.",
    role: "You are the Pain scout: the pain points the student and the parent in this episode live through, each in their own words, from real posts only. Keep the student's and the parent's pain apart.",
    who: ["Student", "Parent"],
  },
  cases: {
    ask: "Real students who already did it: their outcomes (course, cost, job, visa or PR) told by the student, their university, or the first publisher. Indian students first.",
    role: "You are the Achievers scout: who already did it. From the search results only, list every result that reports a real student's outcome on this topic. Indian students first.",
    original: "the student themselves, their university, or whoever first published it",
  },
  refs: {
    ask: "Famous Indian films, people, brands or moments that mirror this decision: leaving home, proving yourself, belonging somewhere new, a family deciding together.",
    parallel: "show the same move or decision through a situation a student or parent can picture immediately",
    bridge: "how it connects to this student's or parent's decision in one step",
  },
  brief: [["Student's desire", ""], ["Parent's desire", ""], ["Fear it answers", "failure, abandonment or not belonging, and how it shows up for this episode."], ["Journey stage", "Decide, Choose, Apply, Visa, Land or Work."], ["Offer", ""], ["CTA", "pick from the channel CTAs; say \"(pending …)\" if the channel marks it pending."]],
  angle: " Each angle names the fear it answers (failure, abandonment or not belonging) and the journey stage in its note. Follow the channel's thought process: curiosity + fundamentals, measure everything, fear is not your enemy, grow a thick skin, it's a journey. The story leads; official data proves it.",
  plainWho: "a student or a parent gets it on first hearing",
  voiceCheck: "\"Mentor voice\": an authoritative, caring mentor guiding the student and the parent; fail on backstory or ego lines (credentials said aloud), know-it-all lines, sugarcoating, scare tactics, agency or AI phrasing.",
  flow: "\n\nThis channel is PurpleGuide Study, not OAS. Wherever these rules say owner, read the viewer: a student planning to study abroad, or the parent guiding them. The voice is an authoritative mentor, not a founder selling a service. Check that every number comes from official data, that the fear (failure, abandonment, not belonging) is named and answered, not used to scare, and that hard truths are said plainly.",
};

const LENSES: Record<string, Lens> = { OAS, PGS };
export const BUILT_IN = LENSES;

/** A starting lens for a channel with no built-in one, from its profile. "Draft from my description" replaces it. */
function generic(ch: Record<string, any>): Lens {
  const who = Array.isArray(ch.icp) && ch.icp.length ? String(ch.icp[0]) : "the viewer";
  return {
    viewer: "viewer", voiceOf: "channel's", anjayOrders: false,
    searchOrder: "Official and original sources first, then reputable press, then forums.",
    problem: { ask: `Where things go wrong for ${who} on this topic, with checkable evidence.`, role: `You are the Problem scout (lane 1): where things go wrong for ${who} on this topic, with checkable evidence.`, gap: "where it breaks" },
    buyer: { ask: `How ${who} actually decides on this, in their own words: Reddit, Quora, forums, reviews, surveys.`, role: `You are the Decision scout (lane 2): how ${who} decides, what they say in their own words, and the reason behind it, backed by real behaviour from the search results only.`, types: ["Trigger", "Objection", "Use case", "Nugget"], frictions: ["Efficacy", "Worth-it", "Identity", "Substitution", "Effort"], mech: "the reason behind it in one plain line" },
    official: { ask: "Official and primary data on this topic: the source's own pages, government statistics, the original study.", role: `You are the Official data scout: figures and rules from official and primary sources only, for ${who}.` },
    pain: { ask: `Real people like ${who} describing this problem in their own words: Reddit, Quora, forums, reviews, quotes in news stories.`, role: `You are the Pain scout: the pain points ${who} lives through, in their own words, from real posts only.`, who: ["Viewer"] },
    cases: { ask: "Real people or businesses who already did it, with their outcome, told by them or the first publisher.", role: "You are the Case scout. From the search results only, list every result that reports a real outcome on this topic.", original: "the person or business itself, or whoever first published it" },
    refs: { ask: "Famous people, brands, films or moments that mirror this topic, and how they did it.", parallel: "show the same move or decision in a scene the viewer can picture immediately", bridge: "how it connects to the viewer's problem in one step" },
    brief: [["Viewer's desire", ""], ["Offer", ""], ["CTA", "pick from the channel CTAs; say \"(pending …)\" if the channel marks it pending."]],
    angle: "", plainWho: `${who} gets it on first hearing`,
    voiceCheck: `"Channel voice": ${String(ch.voice ?? "the channel's voice")}; fail on backstory or ego lines, know-it-all lines, agency or AI phrasing.`,
    flow: `\n\nThis channel is ${ch.name ?? ch.key}, not OAS. Wherever these rules say owner, read the viewer: ${who}.`,
  };
}

/** The channel's lens: its saved one (Channel profile → How the desks think) over the built-in or starting one. */
export function lensFor(ch: Record<string, any>): Lens {
  const base: Lens = LENSES[ch.key] ?? generic(ch), own = (ch.lens ?? {}) as Partial<Lens>;
  const out: any = { ...base };
  for (const [k, v] of Object.entries(own)) if (v !== undefined && v !== null && v !== "") out[k] = v && typeof v === "object" && !Array.isArray(v) && typeof (base as any)[k] === "object" && !Array.isArray((base as any)[k]) ? { ...(base as any)[k], ...v } : v;
  return out as Lens;
}
/** Older callers that only know the channel key: the built-in lens (no saved edits). */
export const lensOf = (channel: string): Lens => LENSES[channel] ?? OAS;
