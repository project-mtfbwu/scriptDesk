// First draft: the lesson, written before research. The model teaches the topic from its own knowledge plus a quick
// Google search of the basics (the way the channel's viewer would look it up). Research 1 and 2 then prove it and make
// it real (cases, stories, parallels, links), and the Writer's update pass tells it in the picked CB's pattern.

import { askJson } from "./ai";
import { briefToDraft, DRAFT_NORTH_STAR, missingDraftTopics } from "./draft-handoff";
import { storyConnectionText } from "./story-connection";
import { PLAIN, TRUTH, RESEARCH_SCOPE, exclusionRules, excludesContent, approvedResearchBrief, isStab, type Ctx, type DeskId } from "./desks";
import { keptCard } from "./stability";
import type { IcpCard } from "./icp";
import { serperWeb, type WebResult } from "./serper";
import { SPINE, snapOf } from "./desks2";
import { lensFor } from "./lens";
import { Reader } from "./reader";

/** The draft's beats: a relatable hook, then the teaching spine. The CB replaces the hook's style later. */
export const DRAFT_BEATS = ["What · The hook: their pain and desire", ...SPINE];

async function teach(c: Ctx) {
  // Stability mode (phase 3): no lesson before research. The lesson is built after research by the Pattern Builder.
  if (isStab(c)) return knownNote(c);
  const s = await snapOf(c), L = lensFor(c.ch), authority = (await approvedResearchBrief(c,s)).brief;
  const exclusions = exclusionRules(s);
  if (!authority.trim()) throw new Error("Approve a brief before writing the first draft.");
  const handoff = await briefToDraft(c,s,authority);
  const draftAssignment = [
    handoff.direction,
    handoff.audience && `Approved episode audience:\n${handoff.audience}`,
    handoff.message && `Approved message (make this the main point):\n${handoff.message}`,
    handoff.storyConnections?.length && `Why this story matters to the audience (make the link felt through a concrete moment or choice; treat audience motivations as possibilities):\n${storyConnectionText(handoff.storyConnections)}`,
    ...handoff.changes.map(x => `- ${x.area}: "${x.after}" → ${x.draftAction}`),
    ...handoff.draftActions.map(x => `- ${x}`),
    ...handoff.openChecks.map(x => `- Open check, only if needed by the story: ${x}`),
    ...(handoff.requiredTopics.length ? [`Name these approved topics in the spoken story: ${handoff.requiredTopics.map(topic => JSON.stringify(topic)).join(", ")}`] : []),
  ].filter(Boolean).join("\n");
  // The viewer's own searches, one per basic (not the scouts' official-first order): a balanced picture of the topic.
  const q = await askJson<{ topic?: string; queries: string[] }>(c.env, {
    episode: c.ep.key, what: "first draft: queries", model: c.env.MODEL_CHECK, maxTokens: 800,
    system: `You write up to four short Google searches the approved episode audience would use to understand the Brief. Name the core topic in 1–3 words. Use only the approved written Brief for topic and scope. When its audience has changed, retain the approved topic and setting. Cover what it is, how it delivers the promised outcome, and a practical next step when it serves the brief. Only look up requirements or eligibility when the brief needs them. Use plain words and omit site: operators. Return JSON {"topic": "…", "queries": ["…"]}.`,
    user: `${authority}\n\nDraft assignment:\n${draftAssignment}\n\n${RESEARCH_SCOPE}\n${exclusions}`,
  });
  const queries = (q.queries ?? []).map(String).filter(query => query && !excludesContent(s,query)).slice(0, 4), topic = String(q.topic ?? "").trim();
  const seen = new Set<string>(), hitsAll: WebResult[] = [];
  let skipped = c.env.SERPER_API_KEY ? "" : "SERPER_API_KEY isn't set, so nothing was searched.";
  if (!skipped) for (const qq of queries) { try { let k = 0; for (const h of await serperWeb(c.env, qq)) if (!seen.has(h.url) && k < 3 && !excludesContent(s,h)) { seen.add(h.url); hitsAll.push(h); k++; } } catch (e) { console.warn("serper", qq, String(e)); } }
  // Open the top pages so the draft reads the page, not the snippet.
  const reader = new Reader(c.env, c.ep.key), top = hitsAll.slice(0, 4);
  const reads = await Promise.all(top.map((h) => reader.read(h.url, 2500))).finally(() => reader.close());
  const hits = hitsAll.slice(0, 12);
  const web = hits.map((h, i) => `[W${i + 1}] ${h.title}\n${h.url}\n${i < top.length && reads[i].text ? `Page text (opened): ${reads[i].text}` : `Snippet: ${h.snippet}`}`).join("\n\n") || "(no search results)";
  const r = await askJson<{ blocks: { beat?: string; name?: string; md?: string }[] }>(c.env, {
    episode: c.ep.key, what: "first draft", model: c.env.MODEL_DRAFT, maxTokens: 4500, whole: true,
    system: `You write the first draft of a short-video lesson, in the ${L.voiceOf} voice, talking to the audience named in the approved episode Brief (one person talking to camera, fast and packed, never an essay). It is a lesson first: teach the topic so the viewer understands it and can act on it.
North star: ${DRAFT_NORTH_STAR} The approved written Brief is the complete editorial assignment. Follow the handoff where it explains how to apply a change in that Brief. Preserve every topic, setting, and message the Brief asks you to cover. Broadening the audience changes the framing and starting level. Preserve the approved topic even when a broader audience needs basic definitions before the examples. Use these beats as a scaffold. When the assignment calls for a different sequence, return blocks in that sequence using the closest supplied beat names. Omit a beat or part of it when it would pull the lesson into a different topic. ${RESEARCH_SCOPE}\n${exclusions}
${DRAFT_BEATS.map((b, i) => `${i + 1}. ${b}`).join("\n")}
How each beat works:
- The hook: open on the approved audience’s desire and the genuine opportunity. Use only tensions the Brief describes. Keep it specific without made-up dialogue or accounts.
- What it is: explain the approved topic simply. Use the level of detail the Brief calls for.
- Who it’s for, kinds, and next steps: include the options and examples the Brief calls for. Discuss eligibility, costs or providers only where the Brief assigns them a role.
- Before → After: use it when the approved Brief describes the situation and the change. Avoid making up typical behavior.
- Closing: return to the approved message and the next step it asks for. Include an offer only if the Brief calls for it.
Use search results as support for the approved story. Keep unverified claims within that assignment and mark them [confirm: what to check]. Use firsthand experience only if the approved Brief includes it.
Knowledge: use plain definitions to explain the approved teaching. Use supplied evidence for any new material detail about kinds, eligibility or steps. Keep unconfirmed in-scope details open. Any specific number, amount, limit, age, percentage, date or named rule must come from an opened source page, with its tag after it ([W3]). Search snippets are leads only; if you know one but the results don't show it, write the line and add "[confirm: what to check]" right after it. Name a real scheme, university or programme only when a supplied source supports it and it directly serves the brief. Where a moment only the founder lived would help, write "[your story: what kind of moment]".
Never say credentials or experience (years, how many students, "trust me", "as a counsellor"): the knowledge is the proof. Markdown allowed: **bold**, "- " lists. Length: 380–480 spoken words in all, never more than 500; one tight paragraph or list per beat. ${TRUTH} ${PLAIN}
Return JSON only: {"blocks": [{"beat": the beat name exactly as written above, "name": 2–4 word block name, "md": the block in Markdown}]}`,
    user: `APPROVED WRITTEN BRIEF:\n${authority}\n\nDRAFT ASSIGNMENT FROM THE BRIEF HANDOFF:\n${draftAssignment}\n\nSearch results (the basics, as the viewer would find them):\n${web}`,
  });
  const blocks = (r.blocks ?? []).filter((b) => b && typeof b.md === "string" && b.md.trim() && !excludesContent(s,b)).map((b) => ({ beat: String(b.beat ?? ""), name: String(b.name ?? b.beat ?? "Block").slice(0, 40), md: String(b.md).trim().replace(/\[W(\d+)\]/g, (tag, i) => reads[Number(i) - 1]?.text ? tag : `[confirm: check ${hits[Number(i) - 1]?.title || "the source for this line"}]`) }));
  if (!blocks.length) throw new Error("The first draft came back empty.");
  const missing = missingDraftTopics(blocks.map(b => b.md).join("\n"),handoff.requiredTopics);
  if (missing.length) throw new Error(`The First Draft left out approved topics: ${missing.join(", ")}. Redo First Draft from the approved Brief.`);
  return { at: Date.now(), handoff, topic, beats: DRAFT_BEATS, blocks, sources: hits.map((h, i) => ({ id: `W${i + 1}`, title: h.title, url: h.url, snippet:h.snippet })), queries, ...(skipped ? { skipped } : {}) };
}

/* ---------- Stability mode: "What they already know", not a first draft ----------
   The old first draft is a whole lesson written before research, from the model's own knowledge: in Stability mode
   that would decide the teaching before the evidence exists (spec: "teach" becomes the Pattern Builder and moves to
   after research). So the step stays (DESK_IDS, progress, the "youdraft" stop and Research 1's handoff all keep
   working) but it writes one short block, by code and with no model call: what the audience already knows and does,
   taken from the approved brief's "What they already know and do" (phase 1), else from the card lines the founder
   kept. The founder edits it and OKs it as before; research reads it as context, never as the lesson. */
export const KNOWN_BEAT = "What they already know";
async function knownNote(c: Ctx) {
  const s = await snapOf(c), brief = (await approvedResearchBrief(c, s)).brief;
  if (!brief.trim()) throw new Error("Approve a brief before writing the first draft.");
  const m = brief.match(/^##\s*What they already know and do[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  const card = keptCard((await c.get<{ icp?: IcpCard }>("brief"))?.icp, s).filter((x) => ["existing_pattern", "valid_part", "current_existence"].includes(x.key));
  const md = m?.[1].trim() || card.map((x) => `- **${x.label}** [${x.status}]: ${x.value}`).join("\n")
    || "The brief doesn't say yet what they already know and do. Write it here in your words: what they do today, and what works about it.";
  return { at: Date.now(), stability: "note", topic: "", beats: [KNOWN_BEAT], blocks: [{ beat: KNOWN_BEAT, name: KNOWN_BEAT, md }], sources: [], queries: [] };
}

export const RUNNERS_T: Partial<Record<DeskId, (c: Ctx) => Promise<Record<string, any>>>> = { teach };
