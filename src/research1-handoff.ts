import { askJson } from "./ai";
import { excludesContent, isStab, noDraftStep, omitExcluded, STAB_KNOWN_RULE, type Ctx } from "./desks";
import type { Snap } from "./desks2";
import { saveOutput } from "./store";
import { approvedWhat, internshipScope, researchOnlyInternship } from "./brief-scope";
import { STORY_CONNECTION_FIELDS, storyConnectionText, storyConnections, type StoryConnection } from "./story-connection";

type Assignment = { anchor: string; task: string };
type DraftChange = { beat: string; before: string; after: string; effect: string };
type ResearchPlan = { changes?: DraftChange[]; problem?: Assignment[]; audience?: Assignment[]; storyConnections?: StoryConnection[] };

export const RESEARCH1_HANDOFF_PROMPT = `You are the Draft → Research 1 handoff editor. Research 1's north star is to find the first evidence, audience decisions, pain, desire and gaps that help the kept draft deliver the approved Brief.
Read the full approved Brief and the kept Draft. The latest approved What and episode audience set the topic, setting, promise and ICP. A title, inherited rationale or kept Draft beat cannot narrow that scope. The Draft shows how the founder is telling it. Earlier wording explains the evolution only. Use it to make real before-and-after comparisons and leave it out of the assignment. Carry the editor's choices forward. Do not suggest a new angle, replace the teaching, or reintroduce removed draft blocks.
Suggest concrete claims, obstacles, missing evidence, and what the approved audience might want, already know, try, or decide. The hypothesis desk uses these suggestions before the editor chooses which to search. Include opportunities and successes. Use [confirm] lines as open checks. If a draft claim or hypothesis is unproven, assign a check and do not report it as fact.
Explain why the episode exists for its audience. Carry forward one to three links between the approved teaching, what the ICP could concretely gain through it, and the desire that makes the gain matter. Use the Brief → Draft links if still supported by the current Brief and kept Draft. If the draft lacks the link, use the approved Brief as the starting point and identify the gap in the research assignment. Treat each as a lead to test with the audience, including what could challenge it.
Return JSON {"changes":[{"beat":"kept beat name","before":"short exact quote from earlier wording for that kept beat","after":"short exact quote from its kept wording","effect":"what changes for Research 1"}],"problem":[{"anchor":"exact phrase from the approved Brief or kept Draft","task":"what evidence to look for"}],"audience":[{"anchor":"exact phrase from the approved Brief or kept Draft","task":"what to learn about the audience"}],${STORY_CONNECTION_FIELDS}}. At most four items per list, three story connections. Only include grounded assignments. If no earlier wording is provided, return an empty changes list.`;

export const BRIEF_DIRECT_RULE = `This episode has no Draft: the approved Brief hands over straight to Research 1. Take every assignment from the Brief's niche, its PMF hypothesis (which H still needs support), its GTM story beats, its objections and "What research must find". Anchor each one on an exact phrase from the approved Brief. Return an empty changes list. Never reopen a point the founder decided: look for support for it.`;

const canon = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
const contains = (text: string, phrase: string) => canon(phrase).length >= 12 && canon(text).includes(canon(phrase));

export async function draftToResearch1(c: Ctx, snap: Snap, parent: {brief: string; draft: string; beats: {beat: string; md: string}[]}) {
  const direct = !parent.draft.trim();
  if (!parent.brief.trim() || direct && !noDraftStep(c.ep)) return null;
  const {broader,direction} = internshipScope(parent.brief);
  const acceptsConnection = (row: StoryConnection) => contains(parent.brief,row.anchor) &&
    (!broader || !researchOnlyInternship.test(JSON.stringify(row))) && !excludesContent(snap,row);
  const inherited = storyConnections((await c.get<ResearchPlan>("drafthandoff"))?.storyConnections,acceptsConnection);
  const priorWhat = approvedWhat(omitExcluded(snap,snap.approvedBrief?.baseline ?? ""));
  const currentWhat = approvedWhat(parent.brief);
  const briefChange = priorWhat && currentWhat && priorWhat !== currentWhat ? { before:priorWhat, after:currentWhat } : null;
  // Only earlier wording for blocks that survived the Draft approval can be compared.
  const earlier = (snap.approvedDraft?.earlier ?? []).map(b => ({
    ...b, md:omitExcluded(snap,b.md).split("\n").filter(line => !line.trim().startsWith("//")).join("\n"),
  })).filter(b => b.md.trim());
  const input = [
    `Approved Brief:\n${parent.brief}`,
    direction && `Effective scope for the handoff:\n${direction}`,
    !direct && `Kept Draft, in the editor’s wording:\n${isStab(c) ? "(Stability mode: what they already know: context for research, not the lesson.)\n" : ""}${parent.beats.map(b => `## ${b.beat}\n${b.md}`).join("\n\n")}`,
    inherited.length && `Brief → Draft story connections to check against the current approved material:\n${storyConnectionText(inherited)}`,
    briefChange && `Previous What, for comparison only:\n${briefChange.before}`,
    earlier.length && `Earlier wording for the same kept beats, for comparison only:\n${earlier.map(b => `## ${b.beat}\n${b.md}`).join("\n\n")}`,
  ].filter(Boolean).join("\n\n");
  const system = isStab(c) ? `${RESEARCH1_HANDOFF_PROMPT}\n${STAB_KNOWN_RULE}` : direct ? `${RESEARCH1_HANDOFF_PROMPT}\n${BRIEF_DIRECT_RULE}` : RESEARCH1_HANDOFF_PROMPT;
  const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(system + input));
  const revision = Array.from(new Uint8Array(hash), value => value.toString(16).padStart(2,"0")).join("");
  const saved = await c.get<{ revision: string; changes: DraftChange[]; problem: Assignment[]; audience: Assignment[]; storyConnections?: StoryConnection[] }>("research1handoff");
  if (saved?.revision === revision) return saved;
  const reply = await askJson<ResearchPlan>(c.env, {
    episode:c.ep.key, what:direct ? "brief → research 1 handoff" : "draft → research 1 handoff", model:c.env.MODEL_CHECK,
    maxTokens:4000, whole:true, system, user:input,
  });
  const assignments = (rows?: Assignment[]) => (Array.isArray(rows) ? rows : []).filter(row =>
    row && typeof row.anchor === "string" && typeof row.task === "string" && row.task.trim() &&
    (!broader || !researchOnlyInternship.test(row.anchor + " " + row.task)) &&
    !excludesContent(snap,row) && (contains(parent.brief,row.anchor) || contains(parent.draft,row.anchor))
  ).slice(0,4);
  const changes = (Array.isArray(reply.changes) ? reply.changes : []).filter(row =>
    row && typeof row.beat === "string" && typeof row.before === "string" && typeof row.after === "string" &&
    typeof row.effect === "string" && !excludesContent(snap,row) && earlier.some(beat => beat.beat === row.beat && contains(beat.md,row.before)) &&
    parent.beats.some(beat => beat.beat === row.beat && contains(beat.md,row.after))
  ).slice(0,4);
  const connections = storyConnections(reply.storyConnections,acceptsConnection);
  const out = { revision, direction, briefChange, changes, problem:assignments(reply.problem), audience:assignments(reply.audience), storyConnections:connections.length ? connections : inherited };
  await saveOutput(c.env,c.ep.key,"research1handoff","02d-draft-to-research1.json",out);
  return out;
}
