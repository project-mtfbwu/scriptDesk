// The Brief writer: one job. It reads what the founder decided on the Brief and Premise check (Use, Skip, edits,
// comments) and writes the episode brief every later desk works from. Undecided cards count as Skip.
// It runs when the founder clicks "Write the brief"; the founder can edit the result before research starts.

import { nicheOf } from "./niche";
import { complete } from "./ai";
import { snapOf } from "./desks2";
import { PLAIN, TRUTH, channelText, episodeText, founderKnowledge, exclusionRules, excludesContent, omitExcluded, noDraftStep, type Ctx } from "./desks";
import { wwwOf, wwwLines } from "./www";
import { againstFounder, founderEdits } from "./brief-align";
import { getChannel, getEpisode, getOutput, saveOutput } from "./store";
import { memoryText } from "./memory";
import { stabilityRules, type IcpCard } from "./icp";
import { EVIDENCE_TYPES, QUESTIONS_HEADING, researchQuestions } from "./stability";

// Stability mode (spec stage 4), only when the founder kept ICP Reality card fields. The brief asks research questions
// and never answers them early: "What research must answer" replaces "What they're stuck on" (which framed the viewer
// as stuck) and the old "What research must find" list.
const STAB_HEADINGS = ["Where they stand", "What they already know and do", "The gap we think exists", QUESTIONS_HEADING];
const STAB_SECTIONS = `## Where they stand: current existence · current stability · desired stability · objective, from the approved ICP Reality card, with each line's status.
## What they already know and do: the existing pattern and its valid part, then the steps of their journey they have already taken (the card's Journey and Pillar lines, if kept). Agree with the valid part; start from what they know and have achieved, never "are you struggling"; never call them wrong or failing.
## The gap we think exists: the knowledge gap, marked "(hypothesis)" unless the card says observed or verified. Name the candidate pattern only as a candidate research must test. Never answer it here.
## ${QUESTIONS_HEADING}: 5–8 questions research must answer before anything is taught, one per line, written exactly as "- the question → the evidence type that can answer it" (one or two types from: ${EVIDENCE_TYPES.filter((t) => t !== "illustration" && t !== "hypothesis").join(" · ")}). Cover: is the existing pattern real for this sub-niche (observed behaviour) · does the gap matter to the decision{{customers}} (independent research / observed behaviour) · why could the candidate method work (independent research / platform documentation) · who has done it, and with what measured result (platform case / brand's own account / press report) · how can they test it themselves (platform documentation) · when does it not work (counter-evidence). Add the founder's verification requests as questions too. Never answer these questions in the brief, and keep every hypothesis label.`;
/** 5–8 questions, each tagged with an evidence type: the brief isn't complete without them. */
const questionsOk = (md: string) => { const n = researchQuestions(md).length; return n >= 5 && n <= 8; };

/** Thrown when Stability mode has no approved ICP Reality card. The route turns it into a 409 with this message. */
export class CardGateError extends Error {}
export const CARD_GATE_MSG = "Approve the ICP Reality card first. In Stability mode the Brief writer needs it: make the card on the Brief tab (pick an ICP sheet if none fits), mark at least one line Use, then write the brief.";

export async function writeBrief(c: Ctx) {
  const [b, p, s] = await Promise.all([c.get<{ rows?: [string, string][]; icp?: IcpCard }>("brief"), c.get<{ rows?: [string, string, string][] }>("premise"), snapOf(c)]);
  const sel = s.sel ?? {}, edit = (s.edit ?? {}) as Record<string, any>, drop = ((s as any).drop ?? {}) as Record<string, any>;
  const used = (k: string, id: string) => sel[`${k}:${id}`] === "use" && !drop[`${k}:${id}`];
  const rows = [...(b?.rows ?? []).map(([id, value]) => ({ id, value })), { id: "Persona", value: "the channel's ICP (see the channel profile)" }]
    .filter((x) => used("brief", x.id))
    .map((x) => { const e = edit[`brief:${x.id}`]?.value; return `- ${x.id}: ${e ?? x.value}${e != null && e !== x.value ? edit[`brief:${x.id}`]?.by === "desk" ? " [matched to the founder's edit]" : " [the founder's own words: final]" : ""}`; })
    .filter(line => !excludesContent(s,line));
  const prem = [...(p?.rows ?? []).map(([text, verdict, why], i) => ({ id: `P${i + 1}`, text, verdict, why })), ...(((s.add as any)?.premise ?? []) as any[])]
    .filter((x) => used("premise", x.id))
    .map((x) => ({ ...x, ...(edit[`premise:${x.id}`] ?? {}) }))
    .map((x) => `- ${x.id} [${x.verdict === "reject" ? "reject: never claim it" : x.verdict === "ok" ? "supported" : "decided by the founder"}] ${x.text}${String(x.data ?? "").trim() ? ` · THE FOUNDER'S DATA (wins over any desk figure): ${String(x.data).trim()}` : ""}${x.why && x.verdict !== "evidence" ? ` (${x.why})` : ""}${x._added ? " [added by the founder]" : edit[`premise:${x.id}`] ? " [edited by the founder]" : ""}`);
  const threads = Object.entries(((s as any).threads ?? {}) as Record<string, { who: string; text: string }[]>)
    .filter(([k]) => /^(brief|premise)/.test(k))
    .flatMap(([k, msgs]) => msgs.filter((m) => m.who === "You" && m.text).map((m) => `- on ${k}: ${m.text}`));
  // Stability mode only: the ICP Reality card fields the founder kept (Use), with their edits and evidence status.
  const stab = !!(c.ep.meta as any).stability;
  const card = (stab ? b?.icp?.rows ?? [] : []).filter((x) => used("icp", x.id))
    .map((x) => { const e = edit[`icp:${x.id}`]?.value; return `- ${x.id} [${e != null && e !== x.value ? "founder" : x.status}]: ${e ?? x.value}${e != null && e !== x.value ? " [edited by the founder]" : ""}`; })
    .filter(line => !excludesContent(s,line));
  // V2 (P3): in Stability mode the card is not optional. No card, or no line kept, stops here instead of silently
  // writing a brief without the audience reality. Other episodes are unaffected.
  if (stab && !(b?.icp?.rows ?? []).some((x) => used("icp", x.id))) throw new CardGateError(CARD_GATE_MSG);
  const knowledge = omitExcluded(s,founderKnowledge(s));
  if (!rows.length && !card.length && !prem.length && !knowledge && !(await wwwOf(c))) return { histAt: s._at, md: "", note: "Nothing marked Use yet. Mark the brief fields and assumptions you want, then write the brief." };
  const dir = omitExcluded(s,wwwLines(await wwwOf(c)));
  const mem = await memoryText(c.env, c.ep.channel, `${c.ep.title}\n${c.ep.context ?? ""}`, { selfKey: c.ep.key, scripts: 0 }).catch(() => "");
  // The founder's decisions, kept apart from the desk's cards so nothing drafted earlier can outrank them.
  const own = founderEdits(s, b?.rows ?? []).filter((x) => used("brief", x.id));
  const decided = prem.filter((l) => /^- \S+ \[(decided by the founder|supported)\]/.test(l)), hasData = prem.some((l) => l.includes("THE FOUNDER'S DATA"));
  const decisions = omitExcluded(s, [...own.map((x) => `- ${x.id}: ${x.value}`), ...decided].join("\n"));
  // PMF, GTM, KPIs and Objections get their own section whenever the founder kept the card.
  const KEPT: [string, string, string][] = [
    ["Opportunity gap", "Opportunity gap", "the gap the founder picked, in their words. One gap leads; any other they kept is one supporting line. Its figures go in Validation points when there is that section, else here with their link."],
    ["FOMO point", "FOMO point", "the FOMO point the founder picked, in their words. One leads; any other they kept is one supporting line. Its figures go in Validation points when there is that section, else here with their link. Opportunity, never fear."],
    ["PMF hypothesis", "PMF hypothesis", "the episode is the product. every H the founder kept, one line each: the claim and why it fits the owner and their end customer. H1 and H2 name the FOMO point and the gap in a few words and don't tell them again. Leave out every \"missing\" and \"status\" note."],
    ["GTM (how we tell it)", "How we talk with them (GTM)", "the strategy for how the founder talks with this owner: who we talk to and where they are now · our position · what we lead with and why · the conversation (what they need to hear first, second, third) · how we sound · why they believe us · how we answer their doubts · where the conversation goes on · the one thing we ask them to do. One line each, opening with that label. Never a video outline: no hook, bridge, mechanism, proof or trigger beats (Story decides those). If the kept card is a list of beats, turn its points into this. If no GTM card was kept, write it from the niche, What · Why · How, the persona, the FOMO point and the objections, with no new fact."],
    ["KPIs", "KPIs", "every KPI the founder kept, one line each, with its number and source link unless a section above already has it."],
    ["Objections", "Objections", "every objection the founder kept, one line each: the doubt → the answer. Keep \"in this episode\" or \"parked\" as marked."],
  ];
  const master = noDraftStep(c.ep); // OAS: this brief is the master copy, Story starts from it
  // GTM is always in the master copy, even when the desk's card was skipped: the skipped text itself is never sent.
  const extra = KEPT.filter(([id]) => master && id.startsWith("GTM") || used("brief", id) && rows.some((l) => l.startsWith(`- ${id}: `)));
  const OPEN = master ? "Still open" : "What research must find";
  const DECIDED = "The founder's decisions", VALID = "Validation points", BRANDS = "What other brands are doing";
  // Validation points (founder, 2026-12-22): every figure the founder selected, and every brand in the research as its own headline.
  const proof = c.ep.key.startsWith("OAS-") ? (await (await import("./tabbrief")).motherItems(c.env, c.ep.key)).filter((x) => !excludesContent(s, x)) : [];
  const proofText = proof.map((x) => `- [${x.kind}, ${x.confidence}] ${x.claim}${x.source ? ` · ${x.source}${x.year ? ` ${x.year}` : ""}` : ""} · ${x.url || "no link saved"}`).join("\n");
  const request = {
    // The main handoff: written by Sonnet (founder: Sonnet for writing), Haiku only if Sonnet is down.
    episode: c.ep.key, what: "brief writer", ...(c.ep.key.startsWith("OAS-") ? { model: "anthropic/claude-sonnet-5.5", fallback: c.env.MODEL_WRITE } : { model: c.env.MODEL_WRITE }), maxTokens: c.ep.key.startsWith("OAS-") ? 20000 : 10000,
    system: `You are the Brief writer. The founder went through the Brief and the Premise check and decided every card. Write the episode brief every later desk works from: short, plain words, no list longer than eight lines${proof.length ? ` (except ${VALID} and ${BRANDS}, which have no limit)` : ""}.
THE FOUNDER DECIDES. Order of authority: 1. the founder's decisions, data and edits (listed first below); 2. What · Why · How; 3. the desk's other cards; 4. the headline and context. Where a lower one differs from a higher one, write the higher one and drop the other: never list the founder's choice under Never claim, never call it unproven, never offer the desk's version as an alternative. An item the founder marked Use is decided. Don't ask them for proof, data or sign-off. Research may look for support for it and can't overrule it. Say who a figure is from: the founder's data is "the founder's data", never "verified". If a decided line says that data or a study confirms something and gives no source, write the point itself as the founder's decision and leave out the claim that data confirms it.
EACH THING ONCE. The kept cards may repeat each other. Merge every repeat: a point, figure or link is written in full only in the section it belongs to (the shift in FOMO point, what the owner is missing in Opportunity gap, how we talk with them in GTM${proof.length ? ", every figure in Validation points, every brand in What other brands are doing" : ""}). A later section names it in a few words and moves on, with no figure or link told again. If two kept cards say the same thing in different words, keep the founder's wording, or else the clearer one. A card that points to another ("FOMO point, line 2") gets the point itself in a few words, never the pointer. Merging never drops a separate point the founder kept.
Sections, each a "## " heading:
## What · Why · How: the episode's direction exactly as the founder approved it (three lines: What, Why, How). Every section after it serves this direction.
${extra.filter(([id]) => /^(Opportunity gap|FOMO point|PMF|GTM)/.test(id)).map(([, h, how]) => `## ${h}: ${how}\n`).join("")}${proof.length ? `## ${VALID}: the points this episode stands on, in this order: the shift, the gap, then each of the founder's essentials or steps by name. No limit on points, figures or brands: everything the founder selected goes in. For each point:
### The point as a short headline
- one line for each figure that proves it: the figure · who it is from and the year · its link.
Every figure in a card the founder kept appears under the one point it proves best, or under a last headline "### More facts you kept". Then add every other fact, study and figure in the research file the same way: this brief is the master copy, and the later desks see only what is in it. A point with nothing behind it says "None found yet" and is listed under ${OPEN}.
## ${BRANDS}: every brand or shop in the kept cards and the research file, each under its own headline, at least three when the research has three. For each:
### Brand name: what it did, in a few words
- What they did: one or two lines.
- Result: the figure, with who it is from, the year and its link.
- Proves: which point above, or which of the founder's essentials.
- For your shop: the small version this owner can do, in one line.
The same brand twice becomes one headline with both stories under it. Never leave out a brand the research has, and never invent one. If the research has fewer than three, list what there is and say so under ${OPEN}.
In both sections: India first; write "(not India)" when it isn't, "(lead, to verify)" when the file marks it a lead, and "no link saved" when there is none. Never make a figure or a brand fit a point it doesn't prove. Each figure appears once.
` : ""}## Who it's for: the persona, in the founder's words where they edited it.
${card.length ? `${STAB_SECTIONS.replace("{{customers}}", c.ep.channel === "OAS" ? " their customers make" : "")}
` : `## What they're stuck on: the problem this episode is about.
`}## The one message: the episode's lock, three lines: Niche (${nicheOf(c.ep.meta) ? "exactly the founder's niche above, never narrowed or widened" : "who it's for, one line"}) · Idea (the one explanation) · Message (the one takeaway, one sentence). One niche, one idea, one message: every later desk serves this lock and never splits it.
${extra.filter(([id]) => !/^(Opportunity gap|FOMO point|PMF|GTM)/.test(id)).map(([, h, how]) => `## ${h}: ${how}\n`).join("")}${decisions ? `## ${DECIDED}: only the decisions the sections above don't already say, one line each, in the founder's words; if they are all above, write "All in the sections above."${hasData ? ", with their data word for word, labelled (the founder's data)" : ""}. These are final: no desk asks for proof of them.\n` : ""}## Never claim: every rejected assumption, said as "Don't say …", and factual caveats already in the kept cards. Nothing here may go against a founder decision. "Nothing rejected." if there are none.
## Founder’s firsthand experience: keep their observations attributed and within their stated scope when provided.
${card.length ? "" : `${master ? `## ${OPEN}: what no source here shows yet, one line each, so the script says it as the founder's view and not as a proven fact. Include the founder’s verification requests. Never question a founder decision. "Nothing open." if there is none.` : `## ${OPEN}: 3–5 questions Research 1 should answer, including the founder’s verification requests. For a founder decision, only "Find support for …": never whether it is right.`}
`}## Parked angles: good ideas in the kept cards that would split the lock (a second idea, a second audience, a second message), each one line, kept for a future episode. Skip this section if there are none. Never park something the founder's What · Why · How asks for.
Use only what the founder kept${proof.length ? "; the research file is for Validation points and What other brands are doing only" : ""}. Preserve their teaching, reasoning, ideas, audience, and intended outcome. ${exclusionRules(s)} Where the founder edited or commented, follow them over the desks. Never add a claim, number or name that isn't in the cards${proof.length ? " or, in those two sections, the research file" : ""}. ${TRUTH} ${PLAIN} ${mem ? " The founder's memory below says what they usually add to briefs: never add those as claims, but where this brief is missing one of those kinds, add it as a question under " + OPEN + "." : ""} Return only the brief in Markdown.${card.length ? `\n\n${stabilityRules(c.ep.channel)}\nThe ICP Reality card below is the founder's approved card (${b?.icp?.sheetName || "ICP sheet"}). Each line carries its evidence status in brackets: founder, hypothesis, observed_once, observed_repeatedly, verified, or conclusion (our strategic conclusion). Keep those labels in the brief. Never present a hypothesis as fact.` : ""}`,
    user: `${decisions ? `THE FOUNDER'S DECISIONS (final, they win over everything below):\n${decisions}\n\n` : ""}${channelText(c.ch)}\n\n${omitExcluded(s,episodeText(c))}${dir ? `\n\nWhat · Why · How (the founder approved this direction):\n${dir}` : ""}\n\nBrief fields the founder kept:\n${rows.join("\n") || "(none)"}${card.length ? `\n\nICP Reality card the founder kept (${b?.icp?.sheetName || "ICP sheet"}):\n${card.join("\n")}` : ""}\n\nAssumptions the founder kept:\n${prem.join("\n") || "(none)"}${proof.length ? `\n\nThe research file (already found; for Validation points and What other brands are doing only):\n${proofText}` : ""}\n\n${knowledge}${threads.length ? `\n\nThe founder's comments:\n${threads.join("\n")}` : ""}${mem ? `\n\n${mem}` : ""}`,
  };
  let r = await complete(c.env, request);
  const completeBrief = (text: string) => ["What · Why · How", "Who it's for", ...(card.length ? STAB_HEADINGS : ["What they're stuck on"]), "The one message", ...extra.map(([, h]) => h), ...(proof.length ? [VALID, BRANDS] : []), ...(decisions ? [DECIDED] : []), "Never claim", ...(card.length ? [] : [OPEN])].every(h => text.replace(/’/g, "'").includes(`## ${h}`)) && (!card.length || questionsOk(text));
  if (r.cut || !completeBrief(r.text)) r = await complete(c.env, { ...request, maxTokens: Math.max(16000, request.maxTokens), user: `${request.user}\n\nWrite every required section completely. Keep wording concise. Do not stop mid-section.` });
  if (r.cut || !completeBrief(r.text)) throw new Error("The Brief writer returned an incomplete brief. Nothing was saved. Try writing it again.");
  // Read the brief against the founder's decisions; write it once more if a line still goes against one. What is left is shown.
  const check = (md: string) => againstFounder(c, md, decisions).catch((e) => { console.warn("brief check skipped", String(e)); return [] as string[]; });
  let conflicts = await check(r.text);
  if (conflicts.length) {
    const fix = await complete(c.env, { ...request, maxTokens: Math.max(16000, request.maxTokens), user: `${request.user}\n\nYour last version went against the founder. Fix every one of these and write the whole brief again:\n${conflicts.map((x) => `- ${x}`).join("\n")}\n\nYour last version:\n${r.text}` });
    if (!fix.cut && completeBrief(fix.text)) { r = fix; conflicts = await check(r.text); }
  }
  // Videos and links are listed by code from what is saved for the episode, so none is dropped or made up.
  let refs = "";
  if (c.ep.key.startsWith("OAS-")) {
    const { findVideos, savedRefs } = await import("./tabbrief");
    await findVideos(c.env, c.ep.key).catch((e) => console.warn("video search", String(e).slice(0, 200)));
    const saved = (await savedRefs(c.env, c.ep.key)).filter((x) => !excludesContent(s, x));
    const words = r.text.replace(/,/g, ""), figs = (x: string) => (x.replace(/,/g, "").match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => n.length > 1 && !/^(19|20)\d\d$/.test(n));
    // A link already cited in a section above isn't listed a second time.
    const all = saved.filter((x) => !r.text.includes(x.src) && !proof.some((i) => i.url === x.src && !["gap", "objection", "video"].includes(i.kind) && !r.text.includes(i.url!) && !(figs(i.claim).length && figs(i.claim).every((n) => words.includes(n))))), above = saved.length - all.length, v = all.filter((x) => x.kind === "video"), l = all.filter((x) => x.kind === "link");
    // Nothing found is lost: a research item the writer left out is added here in its own words.
    const left = proof.filter((x) => !["gap", "objection", "video"].includes(x.kind) && !(x.url && r.text.includes(x.url)) && !(figs(x.claim).length && figs(x.claim).every((n) => words.includes(n))));
    if (left.length) refs += `\n\n## More from the research\n${left.map((x) => `- ${x.claim}${x.source ? ` · ${x.source}${x.year ? ` ${x.year}` : ""}` : ""}${x.confidence === "lead" ? " (lead, to verify)" : ""} · ${x.url || "no link saved"}`).join("\n")}`;
    refs += `\n\n## Videos and links\n${v.length} video${v.length === 1 ? "" : "s"} and ${l.length} link${l.length === 1 ? "" : "s"} saved for Assets${above ? `, plus ${above} already linked above` : ""}.\n${[...v.map((x) => `- Video: ${x.title} · ${x.src}`), ...l.map((x) => `- ${x.title}: ${x.why.length > 160 ? x.why.slice(0, 157).replace(/\s+\S*$/, "") + "…" : x.why} · ${x.src}`)].join("\n")}`;
  }
  return { histAt: s._at, md: omitExcluded(s,r.text.replace(/^```(?:markdown|md)?\s*|\s*```$/g, "").trim() + refs).trim(), at: Date.now(), ...(conflicts.length ? { conflicts } : {}) };
}

/** Runs the Brief writer for one episode and saves its file (02b-episode-brief.json). */
export async function runBriefWrite(env: Env, key: string) {
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  const out = await writeBrief({ env, ep, ch, note: "", get: (d) => getOutput(env, key, d) });
  await saveOutput(env, key, "briefwrite", "02b-episode-brief.json", out);
  return out;
}
