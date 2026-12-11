import { askJson } from "./ai";
import { channelText, exclusionRules, excludesContent, founderKnowledge, omitExcluded, type Ctx } from "./desks";
import type { Snap } from "./desks2";
import { saveOutput } from "./store";
import { internshipScope, researchOnlyInternship } from "./brief-scope";
import { STORY_CONNECTION_FIELDS, storyConnections, type StoryConnection } from "./story-connection";

export type BriefApproval = { md: string; baseline: string; logline: string; kept?: string };
type Change = { area: string; before: string; after: string; draftAction: string };
type AnchoredAction = { anchor: string; text: string };
type HandoffPlan = { changes: Change[]; draftActions: string[]; openChecks: string[]; requiredTopics: string[]; storyConnections?: StoryConnection[] };
type ModelPlan = { changes?: Change[]; draftActions?: AnchoredAction[]; openChecks?: AnchoredAction[]; requiredTopics?: string[]; storyConnections?: StoryConnection[] };

export const DRAFT_NORTH_STAR = "Turn the approved episode Brief into a useful first story for the audience named in that Brief.";
export const DRAFT_HANDOFF_PROMPT = `You are the Brief → Draft handoff editor. The Draft's north star is: ${DRAFT_NORTH_STAR}
Compare the earlier plan with the editor-approved Brief. Prioritize their latest changes. Look for changes in audience, awareness, pain, desire, message, and the story direction. Use the audience and message explicitly approved in this episode over the channel defaults. The final written Brief is the only assignment. Earlier plans, cards, notes and channel profile explain what changed. A change in audience or awareness affects who is addressed and how much to explain. Keep the approved topic, setting, message, and any named paths or examples the Brief asks to cover. Change those only when the written Brief explicitly changes them. An approved broader audience is not evidence that the story should become generic.
Explain why the approved episode exists for the ICP. Give one to three connections: what it teaches → what that specific audience could gain from it and how → what they want underneath that gain. Ground each in the current Brief. Draft should make that reason felt in the story and keep unverified audience motivations tentative.
Return JSON {"changes":[{"area":"short label","before":"a short exact quote from the earlier plan, or empty","after":"a short exact quote from the approved Brief","draftAction":"what the writer should change"}],"draftActions":[{"anchor":"exact quote from the final written Brief","text":"one direction for the opening, sequence or explanation"}],"openChecks":[{"anchor":"exact quote from the final written Brief","text":"a verification question needed for the approved teaching"}],"requiredTopics":["up to four short topic or setting phrases quoted exactly from the final written Brief that the spoken story must name"],${STORY_CONNECTION_FIELDS}}.
Use at most six changes and four directions. Ground each change in "after" and each action or open check in an "anchor". Report only real changes. Prefer complete, meaningful topic phrases in requiredTopics. Choose phrasing the spoken script can naturally use. Never add a topic from the prior material. If no earlier plan exists, leave changes empty and write the assignment from the approved Brief. Give the Draft editor actionable instructions. Avoid inventing a new teaching point, audience segment, pain, or factual claim. Treat audience assumptions as questions or explanation cues. Never revive skipped or excluded material. The earlier plan is for comparison only. The Draft will receive the full approved Brief separately.`;

export const approvedBriefSection = (brief: string, title: string) => {
  const lines = brief.split("\n");
  const start = lines.findIndex(line => line.trim().toLowerCase() === `## ${title.toLowerCase()}`);
  if (start < 0) return "";
  const end = lines.findIndex((line, index) => index > start && /^#{1,2}\s/.test(line));
  return lines.slice(start + 1,end < 0 ? undefined : end).join("\n").trim();
};

const canonical = (text: string) => text.normalize("NFKC").replace(/\s+/g," ").trim().toLowerCase();
const quotedIn = (quote: string, text: string) => !!quote && canonical(text).includes(canonical(quote));
const words = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();

/** Check the specific names the handoff carried forward from the Brief. */
export function missingDraftTopics(draft: string, required: string[]): string[] {
  const spoken = " " + words(draft.split("\n").filter(line => !line.trim().startsWith("//")).join(" ")) + " ";
  return required.filter(topic => !spoken.includes(" " + words(topic) + " "));
}

export async function briefToDraft(c: Ctx, snap: Snap, authority: string) {
  const generated = snap.approvedBrief ? null : await c.get<{ md?: string }>("briefwrite");
  const baseline = omitExcluded(snap,snap.approvedBrief?.baseline ?? generated?.md ?? "").trim();
  const earlier = baseline && !canonical(authority).includes(canonical(baseline)) ? baseline : "";
  const audience = approvedBriefSection(authority,"Who it's for");
  const message = approvedBriefSection(authority,"The one message");
  const knowledge = omitExcluded(snap,founderKnowledge(snap));
  const inherited = omitExcluded(snap,snap.approvedBrief?.kept ?? "").trim();
  const exclusions = exclusionRules(snap);
  const {broader,direction} = internshipScope(authority);
  const input = [
    `Approved Brief (this is the authority):\n${authority}`,
    direction,
    audience && `Approved episode audience:\n${audience}`,
    message && `Approved episode message:\n${message}`,
    inherited && `Full approved cards inherited by the Brief:\n${inherited}`,
    knowledge,
    earlier && `Earlier plan, for comparison only:\n${earlier}`,
    `Channel defaults, for background:\n${channelText(c.ch)}`,
    exclusions,
    c.note && `Editor instruction for this run:\n${c.note}`
  ].filter(Boolean).join("\n\n");

  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(DRAFT_HANDOFF_PROMPT + input));
  const revision = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join("");
  const saved = await c.get<HandoffPlan & { revision: string; audience: string; message: string; direction: string }>("drafthandoff");
  if (saved?.revision === revision) return saved;
  const out = await askJson<ModelPlan>(c.env, {
    episode:c.ep.key, what:"brief → draft handoff", model:c.env.MODEL_CHECK, maxTokens:4000, whole:true,
    system:DRAFT_HANDOFF_PROMPT, user:input,
  });
  const usable = (value: unknown) => typeof value === "string" && value.trim() && !excludesContent(snap,value);
  const inTopic = (value: string) => !broader || !researchOnlyInternship.test(value);
  const lines = (value?: AnchoredAction[]) => (Array.isArray(value) ? value : [])
    .filter(row => row && usable(row.anchor) && usable(row.text) && inTopic(row.anchor + " " + row.text) && quotedIn(row.anchor,authority))
    .slice(0,4).map(row => row.text);
  const requiredTopics = [...new Set((Array.isArray(out.requiredTopics) ? out.requiredTopics : [])
    .filter(topic => usable(topic) && inTopic(topic) && words(topic).length >= 4 && words(topic).split(" ").length <= 6 && quotedIn(topic,authority)))].slice(0,4);
  const changes = (Array.isArray(out.changes) && earlier ? out.changes : []).filter(change =>
    change && usable(change.area) && usable(change.after) && usable(change.draftAction) && inTopic(change.after + " " + change.draftAction) && quotedIn(change.after,authority)
  ).slice(0,6).map(change => ({
    area:change.area, after:change.after, draftAction:change.draftAction,
    before:usable(change.before) && quotedIn(change.before,earlier) ? change.before : "",
  }));
  const connections = storyConnections(out.storyConnections,row => quotedIn(row.anchor,authority) && !excludesContent(snap,row) && inTopic(JSON.stringify(row)));
  const result = { revision, audience, message, direction, changes, draftActions:lines(out.draftActions), openChecks:lines(out.openChecks), requiredTopics, storyConnections:connections };
  if (!result.direction && !result.changes.length && !result.draftActions.length) throw new Error("The Brief handoff came back without a Draft assignment. Redo First Draft.");
  await saveOutput(c.env,c.ep.key,"drafthandoff","02c-brief-to-draft.json",result);
  return result;
}
