// The Brief writer: one job. It reads what the founder decided on the Brief and Premise check (Use, Skip, edits,
// comments) and writes the episode brief every later desk works from. Undecided cards count as Skip.
// It runs when the founder clicks "Write the brief"; the founder can edit the result before research starts.

import { complete } from "./ai";
import { snapOf } from "./desks2";
import { PLAIN, TRUTH, channelText, episodeText, founderKnowledge, exclusionRules, excludesContent, omitExcluded, type Ctx } from "./desks";
import { wwwOf, wwwLines } from "./www";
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
    .map((x) => { const e = edit[`brief:${x.id}`]?.value; return `- ${x.id}: ${e ?? x.value}${e != null && e !== x.value ? " [edited by the founder]" : ""}`; })
    .filter(line => !excludesContent(s,line));
  const prem = [...(p?.rows ?? []).map(([text, verdict, why], i) => ({ id: `P${i + 1}`, text, verdict, why })), ...(((s.add as any)?.premise ?? []) as any[])]
    .filter((x) => used("premise", x.id))
    .map((x) => ({ ...x, ...(edit[`premise:${x.id}`] ?? {}) }))
    .map((x) => `- ${x.id} [${x.verdict === "reject" ? "reject: never claim it" : x.verdict === "ok" ? "supported" : "needs evidence"}] ${x.text}${x.why ? ` (${x.why})` : ""}${x._added ? " [added by the founder]" : edit[`premise:${x.id}`] ? " [edited by the founder]" : ""}`);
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
  const request = {
    episode: c.ep.key, what: "brief writer", model: c.env.MODEL_WRITE, maxTokens: 6000,
    system: `You are the Brief writer. The founder went through the Brief and the Premise check and decided every card. Write the episode brief every later desk works from: one page, plain words, no list longer than five lines.
Sections, each a "## " heading:
## What · Why · How: the episode's direction exactly as the founder approved it (three lines: What, Why, How). Every section after it serves this direction.
## Who it's for: the persona, in the founder's words where they edited it.
${card.length ? `${STAB_SECTIONS.replace("{{customers}}", c.ep.channel === "OAS" ? " their customers make" : "")}
` : `## What they're stuck on: the problem this episode is about.
`}## The one message: the episode's lock, three lines: Niche (who it's for, one line) · Idea (the one explanation) · Message (the one takeaway, one sentence). One niche, one idea, one message: every later desk serves this lock and never splits it.
## Never claim: every rejected assumption, said as "Don't say …".
## Needs proof first: every "needs evidence" assumption and what proof would settle it.
## Founder’s firsthand experience: keep their observations attributed and within their stated scope when provided.
${card.length ? "" : `## What research must find: 3–5 questions Research 1 should answer, including the founder’s verification requests.
`}## Parked angles: good ideas in the kept cards that would split the lock (a second idea, a second audience, a second message), each one line, kept for a future episode. Skip this section if there are none. Never park something the founder's What · Why · How asks for.
Use only what the founder kept. Preserve their teaching, reasoning, ideas, audience, and intended outcome. ${exclusionRules(s)} Where the founder edited or commented, follow them over the desks. Never add a claim, number or name that isn't in the cards. ${TRUTH} ${PLAIN} ${mem ? " The founder's memory below says what they usually add to briefs: never add those as claims, but where this brief is missing one of those kinds, add it as a question under What research must find." : ""} Return only the brief in Markdown.${card.length ? `\n\n${stabilityRules(c.ep.channel)}\nThe ICP Reality card below is the founder's approved card (${b?.icp?.sheetName || "ICP sheet"}). Each line carries its evidence status in brackets: founder, hypothesis, observed_once, observed_repeatedly, verified, or conclusion (our strategic conclusion). Keep those labels in the brief. Never present a hypothesis as fact.` : ""}`,
    user: `${channelText(c.ch)}\n\n${omitExcluded(s,episodeText(c))}${dir ? `\n\nWhat · Why · How (the founder approved this direction):\n${dir}` : ""}\n\nBrief fields the founder kept:\n${rows.join("\n") || "(none)"}${card.length ? `\n\nICP Reality card the founder kept (${b?.icp?.sheetName || "ICP sheet"}):\n${card.join("\n")}` : ""}\n\nAssumptions the founder kept:\n${prem.join("\n") || "(none)"}\n\n${knowledge}${threads.length ? `\n\nThe founder's comments:\n${threads.join("\n")}` : ""}${mem ? `\n\n${mem}` : ""}`,
  };
  let r = await complete(c.env, request);
  const completeBrief = (text: string) => ["What · Why · How", "Who it's for", ...(card.length ? STAB_HEADINGS : ["What they're stuck on"]), "The one message", "Never claim", "Needs proof first", ...(card.length ? [] : ["What research must find"])].every(h => text.includes(`## ${h}`)) && (!card.length || questionsOk(text));
  if (r.cut || !completeBrief(r.text)) r = await complete(c.env, { ...request, maxTokens: 12000, user: `${request.user}\n\nWrite every required section completely. Keep wording concise. Do not stop mid-section.` });
  if (r.cut || !completeBrief(r.text)) throw new Error("The Brief writer returned an incomplete brief. Nothing was saved. Try writing it again.");
  return { histAt: s._at, md: omitExcluded(s,r.text.replace(/^```(?:markdown|md)?\s*|\s*```$/g, "")).trim(), at: Date.now() };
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
