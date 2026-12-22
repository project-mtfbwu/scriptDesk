// Stage 2 desks: Structure, Flow & gaps (DeepSeek, Opus on ask), QA (code checks stay in the page, Haiku reads for
// voice and claims) and Packaging. They read your decisions and your script from the episode's History in R2, so
// they always see the latest version you saved. Shapes match the page's STRUCT_OPTS, DEVICE_BRIEF, GAPS and PACK.

import type { BriefApproval } from "./draft-handoff";
import type { StoryHandoff } from "./desks3";
import { voicesText } from "./leadread";
import { STORIES } from "./storyframes";
import { storyFromBrief } from "./story";
import flowPrompt from "../docs/prompts/flow-gaps.md";
import { lensFor } from "./lens";
import { approvedPatternMd, type Pattern } from "./pattern";
import { buildHooks } from "./hooks";
import { reviewScript } from "./review";
import { finalizePack } from "./finalize";
import { askJson, complete } from "./ai";
import { registerMd, type Register } from "./evidence";
import { researchDossierText, type Research } from "./investigate";
import { factUsed, noDraftStep, PLAIN, TRUTH, RESEARCH_SCOPE, isStab, exclusionRules, omitExcluded, excludesContent, approvedResearchBrief, briefText, draftText, channelText, dossierMd, episodeText, founderText, mine, researchLines, type Ctx, type DeskId } from "./desks";

const OPUS = "anthropic/claude-opus-5.5";

/** The page's story orders and opening devices (FRAMES, FRAME_BEATS, DEVICES). */
export const FRAMES: [string, string, string, string[]][] = [
  // CB templates (from avforge's creator study): each one runs inside What · Why · How · Sell. The founder picks one.
  ["cbopt", "CB Optimistic Explainer", "Most topics: a warm, curious explainer that solves one problem, reveals the bigger one, then gives the framework.", ["What · Warm entry and topic", "What · Where this goes", "Why · The problem, simply", "Why · Data and real life", "How · Solve it", "How · The bigger problem", "Sell · The framework", "Sell · Hopeful close"]],
  ["cbwonder", "CB Wonder Drop", "One striking, checked fact carries the episode: say it plainly, unpack it at the source, come back to it earned.", ["What · The striking fact, said plainly", "Why · Why it matters to you", "How · At the source: what it really says", "How · Your steps", "Sell · Back to the fact, now earned", "Sell · Where we come in"]],
  ["cbstake", "CB Personal Stake", "It affects the viewer now: the big picture made human through one real person, the founder as their proxy.", ["What · This affects you", "Why · The bigger picture", "Why · One real person", "How · What I'd do in your place", "Sell · Hopeful close and where we help"]],
  ["cbflip", "CB Misconception Flip", "A common belief that's wrong: state it fairly (the founder included), show the evidence, give the better model.", ["What · The belief, stated fairly", "Why · The evidence", "Why · Why the belief exists", "How · The better model", "Sell · Why it matters and where we help"]],
  ["cbfounder", "CB Founder Education", "A mistake people make every week: explain it simply, show a real example, give the framework.", ["What · The mistake people make", "Why · The simple explanation", "Why · A real example", "How · The steps", "Sell · The framework and the takeaway"]],
  ["cbloop", "CB Looping Deep Dive", "A question that opens new questions: each answer raises the next, until the pattern clicks.", ["What · The question", "Why · Simple answer, new question", "Why · The deeper answer", "How · The pattern that solves it", "Sell · The wonder and where we help"]],
  ["escal", "Shorts by Anjay · Escalation", "Needs at least two kinds of business to compare.", ["Hook + fix 1", "Escalation", "Fix 2", "Proof + desire", "Framework outro"]],
  ["anjay", "Shorts by Anjay", "Default OAS teaching format.", ["Framework", "Before → After", "Why it matters", "Who's doing it", "Outro"]],
  ["pas", "PAS", "Only when the Premise checker verified the problem for this viewer.", ["Problem", "Agitate", "Solve", "Proof", "Ask"]],
  ["bab", "BAB", "Offline → online change. Doesn't need a proven pain.", ["Before", "After", "Bridge", "Proof", "Ask"]],
  ["seven", "Seven-beat", "Teach one practical fix step by step.", ["What", "Why", "How + evidence", "Fix 1", "Escalation", "Fix 2", "Action"]],
  ["star", "STAR", "Needs a sourced case study (original source), India first.", ["Situation", "Task", "Action", "Result", "Ask"]],
  ["chain", "Causal chain", "Series and carousels.", ["Because", "Therefore", "But", "So", "Until", "Meaning"]],
  ["spine", "Pixar story spine", "A real person's journey, or an everyday routine the viewer lives.", ["Once upon a time", "Every day", "But one day", "Because of that", "Until finally"]],
  ["reverse", "Reverse engineering", "Needs a real, sourced outcome to start from (case, achiever or checked figure).", ["The outcome", "What it took", "The step before", "Where you are", "Your first step"]],
];
/** The teaching spine (every channel): the CB sets the opening beat and how it is told; the lesson underneath is the same.
 * Pain and future are not beats of their own: they make each teaching point relatable. */
export const SPINE = ["What · What it is", "What · Who it's for and where", "Why · The kinds and their catch", "How · Do it yourself", "How · Before → After", "Sell · Two paths: yourself or with help", "Sell · Your rule and the offer"];
for (const f of FRAMES) if (f[0].startsWith("cb")) f[3] = [f[3][0], ...SPINE];
FRAMES.push(...STORIES); // OAS: three ways to tell the approved Brief (see story.ts)

const DEVICES: [string, string, string][] = [
  ["imr", "In medias res", "High-awareness topics everyone has heard of: open mid-framework."],
  ["straight", "Straight power hook", "Medium-awareness topics: say the idea plainly in one strong line."],
  ["herring", "Red herring", "Low-awareness or new topics: features on top, emotion underneath."],
  ["mac", "MacGuffin", "Story-led episodes: one object or result carries it."],
  ["spine", "Pixar opening", "Story-led episodes with a routine the viewer lives: open on once upon a time / every day, then the turn."],
  ["reverse", "Outcome first", "When there's a real, sourced outcome: open on the result, then walk back to how."],
];

type AngleRow = { id: string; name: string; line: string; note?: string };
export type DraftApproval = { blocks: { id: number; beat: string; name: string; md: string }[]; sources: { id: string; title: string; url: string; snippet?: string }[]; earlier?: { beat: string; md: string }[] };
export type Snap = { scriptScopeBrief?:string; scriptHandoffVersion?:number; _at?: number; approvedBrief?: BriefApproval; approvedDraft?: DraftApproval; research1Approval?: { reviewId: string; cards: {id: string; text: string; who?: string; evidence?: string; topic?: string; benefit?: string; desire?: string}[] }; storyHandoff?: StoryHandoff; knowledge?: { experience?: string; check?: string; exclude?: string }; picked?: string; add?: Record<string, any[]>; edit?: Record<string, Record<string, string>>; build?: Record<string, { use?: string; desk?: { name: string; line: string }; parts?: { part: string; name?: string; gap?: boolean; backs?: string[]; found?: string }[] }>; structure?: { frame?: string; device?: string; rungs?: string[] }; layout?: number[]; blocks?: Record<string, string[]>; defs?: Record<string, { name?: string }>; sel?: Record<string, string>; drop?: Record<string, boolean>; input?: string; version?: number; approvedPattern?: import("./pattern").ApprovedPattern; chosenHook?: { id: string; text: string; format?: string; at?: number }; stabDraft?: { at: number; sig: string; parts?: number; bridgeCap?: number; resource?: string; flags?: string[] }; bridgeCap?: number };

/** Your latest History step for this episode (what the page shows right now). */
export async function snapOf(c: Ctx): Promise<Snap> {
  const o = await c.env.FILES.get(`episodes/${c.ep.key}/history.json`);
  if (!o) return {};
  const h = (await o.json()) as { HIST?: { snap: Snap }[]; cur?: number };
  const H = h.HIST ?? [];
  const at = Math.min(h.cur ?? H.length - 1, H.length - 1);
  return { ...(H[at]?.snap ?? {}), _at: at }; // _at: which History step this read, so the page can tell what changed since
}

const md = (lines?: string[]) => (lines ?? []).join("\n\n");
export function scriptText(s: Snap): { text: string; blocks: { n: number; name: string; md: string }[] } {
  const blocks = (s.layout ?? []).map((n, i) => ({ n, name: s.defs?.[n]?.name || `Block ${i + 1}`, md: md(s.blocks?.[n]) }));
  return { blocks, text: blocks.map((b, i) => `### Block ${i + 1} · id ${b.n} · ${b.name}\n${b.md}`).join("\n\n") };
}
export async function dossier(c: Ctx): Promise<string> {
  // Only the facts the founder kept: skipped means skipped, so a skipped fact never reaches the story or the script.
  const [f, sn] = await Promise.all([c.get<{ facts?: { id: string; status: string; finding: string; claim?: string; from?: string }[] }>("fact"), snapOf(c)]);
  const sel = (sn as any).sel ?? {};
  return (f?.facts ?? []).filter((x) => factUsed(sel, x) && !sn.drop?.[`facts:${x.id}`] && x.status !== "Dropped" && !excludesContent(sn,x)).map((x) => `${x.id} [${x.status}] ${x.finding}`).join("\n").concat(noDraftStep(c.ep) ? (f?.facts ?? []).filter((x) => x.from === "brief" && x.status === "Dropped").map((x) => `\nThe source page disagrees with "${x.claim}". It says: ${x.finding}. Use the page's version or leave the figure out.`).join("") : "") || "(no facts kept)";
}
async function angleText(c: Ctx, s: Snap): Promise<string> {
  // The picked angle may be the desk's, one you added, one you edited, or one rebuilt from research (see anglebuild.ts).
  const a = await c.get<{ angles?: AngleRow[] }>("angle");
  const base = [...(a?.angles ?? []), ...((s.add?.angles ?? []) as AngleRow[])].find((x) => x.id === s.picked);
  if (!base) return "No angle picked yet.";
  const p = { ...base, ...(s.edit?.[`angles:${base.id}`] ?? {}) }, b = s.build?.[p.id];
  const v = b?.use === "desk" && b.desk ? b.desk : p;
  if (!b?.parts) return `Picked angle ${p.id} · ${v.name}: ${v.line}`;
  const backed = b.parts.filter((x) => !x.gap).map((x) => `${x.name ?? x.part} (${[...(x.backs ?? []), ...(x.found ? [x.found] : [])].join(", ")})`);
  const hyp = b.parts.filter((x) => x.gap).map((x) => x.name ?? x.part);
  return `Picked angle ${p.id} · ${v.name}: ${v.line}\nBuilt from research. Backed: ${backed.join("; ") || "nothing"}.${hyp.length ? ` No backing yet, so say these only as a hypothesis or the viewer's question, never as fact: ${hyp.join("; ")}.` : ""}`;
}

/* ---------- Structure desk ---------- */
async function struct(c: Ctx) {
  if (noDraftStep(c.ep)) return storyFromBrief(c); // OAS: Story only reorganises the approved Brief
  const s = await snapOf(c);
  // Stability mode: the story orders tell the pattern the founder approved at "you1"; without one there is nothing to tell.
  const patternMd = isStab(c) ? approvedPatternMd(s, (await c.get<{ pattern?: Pattern }>("angle"))?.pattern) : "";
  if (isStab(c) && !patternMd) throw new Error("Approve the pattern first.");
  const [prem, cases] = await Promise.all([c.get<{ rows?: string[][] }>("premise"), c.get<{ mentions?: { rows?: { name: string; origin: string }[] } }>("case")]);
  // "Shorts by Anjay" orders are written for OAS; other channels don't get them.
  // The story is one CB template, picked by the founder; it carries the opening, so there are no devices to judge.
  const L = lensFor(c.ch), frames = FRAMES.filter((f) => f[0].startsWith("cb"));
  const ids = frames.map((f) => f[0]);
  const more = String((s as any).cbInput ?? "").trim();
  const [founder, facts, dos] = await Promise.all([founderText(c), dossier(c), dossierMd(c)]);
  const mv = String((s as any).myVersion ?? "").trim();
  // CTA rungs: the channel's own CTAs (c1…), plus comment-for-asset, follow and tag; lines written for this episode.
  const ctas = ((c.ch.ctas ?? []) as [string, string][]).filter((x) => Array.isArray(x) && x[1] && !/^\s*—|not used|to decide/i.test(x[1]));
  const rungIds = ["comment", ...ctas.map((_, i) => `c${i + 1}`), "follow", "tag"];
  const nx = await c.env.DB.prepare("SELECT title FROM episodes WHERE channel = ? AND key > ? ORDER BY key LIMIT 1").bind(c.ep.channel, c.ep.key).first<{ title: string }>().catch(() => null);
  const first = await c.env.DB.prepare("SELECT key FROM episodes WHERE channel = ? ORDER BY key LIMIT 1").bind(c.ep.channel).first<{ key: string }>().catch(() => null);
  const opener = first?.key === c.ep.key;
  type StoryReply = { belief?: string; flow?: Record<string, string[]>; aware: { level: string; why: string }; opts: Record<string, [string, string]>; preview?: Record<string, string[]>; loglines?: Record<string,string>; cta?: { kw?: string; next?: string; rungs?: Record<string, { line?: string; rec?: string[] }> } };
  const request = {
    episode: c.ep.key, what: "structure", model: c.env.MODEL_WRITE, maxTokens: 9000, whole: true, thinking:"disabled" as const,
    system: `You are the Structure desk. ${RESEARCH_SCOPE} ${exclusionRules(s)} No story order opens on fear or a threat: each shows the hopeful, opportunity-led version of the founder's draft. Every episode is a lesson first. The founder teaches the topic in one fixed order (the teaching spine): what it is → who it's for and where it applies → the kinds, as a numbered list, each with a real named example and its catch → how to do it yourself, as numbered steps → before → after → two paths, yourself or with help (what each takes, where doing it alone breaks, what to tell the help and 2–3 things to check) → the founder's rule and the offer. The CB template sets only the opening beat and how it is told (a mistake, a striking fact, a person's stake, a wrong belief, a question loop, a warm entry). The viewer's pain and the future they want are not beats: they make each teaching point relatable (open a point on their worry or wish, teach it, use verified facts or attributed cases for support, and use an approved everyday parallel to make the point recognizable). Follow the dossier’s Story material by beat. When helpful, carry both proof and a distinct relatable detail into the preview. An illustration cannot establish a factual claim.
Judge every CB template for this episode and write what this episode would say at each of its beats. For each template also write one logline, 25–40 words, describing this specific episode told that way: who wants what, the opening situation or question, what the story explores, and what the viewer gains. Draw on the approved dossier. Each logline should show the distinct story, using concrete approved details. Keep unsupported outcomes tentative.
Rules: Exactly one template is "rec": the one this episode's dossier carries best (a striking checked fact → Wonder Drop; a common wrong belief → Misconception Flip; a real person living it → Personal Stake; a question that opens questions → Looping Deep Dive; a mistake people make → Founder Education; otherwise Optimistic Explainer). The others are "fits" or "hold" (hold only when the dossier lacks what it needs: say what). No FOMO, no doom: tension is confusion resolved with clarity.
Topic awareness: High (everyone knows it), Medium, Low / new, or Story-led.
Words only, in the ${L.voiceOf} voice. The founder speaks as "I" but never states credentials, years or experience: authority shows only through what the script knows. ${opener ? "This is the channel's opening episode: early on, say plainly who is talking, what this channel does for the viewer, and why now (no years or credentials)." : "Plug the founder in subtly: at most one natural line on who is talking or why they care, never an introduction."}
Screenplay layer (attention), for every template:
- The lock: the brief's one niche, one idea, one message. No beat adds a second idea; a good point that would split it stays out.
- "belief": the one belief that keeps this viewer stuck (from the dossier's belief to break, or the wrong belief the draft corrects), said so the viewer can beat it. Tease it early as a question, reveal it mid-story, and show it can be beaten. It is a belief, never the viewer, never a threat: no "someone is stealing from you".
- "flow": for each beat, one short tag "STAGE · F|B · BRIDGE". STAGE is the awareness move (1 unaware, 2 problem aware, 3 solution aware, 4 product aware, 5 most aware), e.g. "1→2"; climb to 3–4 by the two-paths beat, never jump. F is front brain (a spike: a striking fact, contrast, fast information); B is back brain (a relatable pause, a feeling, a line that lands). Gold rule: a heavy F beat is always followed by a B beat. BRIDGE is how the beat hands off: question bridge, contrast turn, escalation, callback, open loop, reasoning step or beat. Keep one question open at every point. ${TRUTH} ${PLAIN}
Return JSON {"belief": "the belief to break, one line", "flow": {id: [one "STAGE · F|B · BRIDGE" tag per beat, same order and count as preview]} for EVERY template, "aware": {"level": "High"|"Medium"|"Low"|"Story-led", "why": one line}, "opts": {id: ["rec"|"fits"|"hold", "why it does or doesn't fit THIS episode, one line"]} for every id: ${ids.join(", ")}, "loglines": {id: "one episode-specific story logline for every template"}, "preview": {id: [one line per beat, in beat order: the template's opening beat, then the 7 spine beats]} for EVERY template, "assets": [2 free assets the ${L.viewer} could get for commenting, made from THIS episode's topic and research (a checklist, template, guide or calculator): {"name": with its format, "short": 2–4 words for the spoken CTA, "note": what's in it, one line, "rec": true on one only}], "cta": {"kw": the comment keyword for this episode, 1–2 words in capitals, "next": what the next episode is about in a few words${nx ? ` (next episode: "${nx.title}")` : ` ("" if unknown)`}, "rungs": {${rungIds.map((id) => `"${id}"`).join("|")}: {"line": the spoken CTA line for this episode, "rec": ["use"|"optional", why for this episode]}}}}.
CTA rungs run as one ladder, in this order: do it yourself (comment for the free checklist or workflow) → more information (follow) → want help (the channel's offer, e.g. connect with our experts). Write each line in that spirit: "Want to do it yourself? Comment {kw} and I'll send you the {asset}.", "For more on this, follow us.", "Want help with it? …". comment = comment the keyword to get the free asset (write "{asset}" and "{kw}" where they go); ${ctas.map(([j, t], i) => `c${i + 1} = ${j}: ${t}`).join("; ")}${ctas.length ? "; " : ""}follow = follow for the next episode (write "{next}" where the next-episode line goes); tag = ask them to tag or share when it works. Spoken lines only; a CTA the channel marks pending says so in rec.
Preview lines: what this episode says at that beat, max 25 words each, plain: the point, then the dossier card that backs it by id like [F2], [B3], [X1]. Use the real people and their words from the dossier (cases, buyer and pain quotes) where a beat needs a person. Where a beat needs a moment only the founder lived, end it with [your story: what kind of moment]; never invent one. A beat that needs proof the dossier doesn't have ends with [needs source].${mv ? " The founder wrote their own version of the script: lay their lines onto the beats in their order and keep their words." : ""}${more ? " The founder added input for the story: it comes first; put it where it belongs." : ""}
CB templates:\n${frames.map(([id, n, rule, beats]) => `- ${id} · ${n}: ${beats.join(" → ")} (${rule})`).join("\n")}`,
    user: `${channelText(c.ch)}\n\n${await briefText(c)}\n${await angleText(c, s)}\n\n${(await draftText(c, s)).replace("your job is to find what proves it, makes it real and catches attention", "each story order only shows how to tell THIS draft: its opening style and how the beats connect")}\n\nPremise check: ${JSON.stringify(mine(s,"premise",(prem?.rows ?? []).map(([text,verdict,why],i)=>({id:`P${i+1}`,text,verdict,why}))).filter(p=>s.sel?.[`premise:${p.id}`] === "use"))}\nCase leads: ${JSON.stringify(mine(s,"leads",cases?.mentions?.rows).filter(m=>s.sel?.[`leads:${m.id}`] === "use").map((m) => `${m.name} (${m.origin})`))}\nFacts the founder kept (cite only these, and the cards in the dossier):\n${facts}${dos && dos !== omitExcluded(s, s.approvedBrief?.md ?? "").trim() ? `\n\nThe approved dossier:\n${dos}` : "\n\nThe approved Episode brief above is the dossier: where these rules say dossier, read the brief. Its GTM section sets how the founder talks with the viewer: follow its position, what it leads with and its tone in every line."}${more ? `\n\nThe founder's input for the story (use it first):\n${more}` : ""}${mv ? `\n\nThe founder's own version of the script (the spine):\n${mv}` : ""}${founder ? `\n\n${founder}` : ""}${(v => v ? `\n\n${v}` : "")(await voicesText(c))}`,
  };
  if (patternMd) request.user += `\n\n${patternMd}\n(Stability mode: this approved pattern is the lesson. Every story order teaches these steps, in this order, with these examples; it adds no step and drops none.)`;
  let r = await askJson<StoryReply>(c.env, request);
  const missingPreviews = () => frames.filter(([id,,,beats]) => !Array.isArray(r.preview?.[id]) || r.preview[id].length !== beats.length || r.preview[id].some(line => typeof line !== "string" || !line.trim())).map(([id])=>id);
  if (missingPreviews().length) {
    const shape = Object.fromEntries(frames.map(([id,,,beats])=>[id,beats.map(beat=>`One spoken story line for ${beat}`)]));
    r = await askJson<StoryReply>(c.env, {...request,user:`${request.user}\n\nYour previous response did not include the required preview arrays for ${missingPreviews().join(", ")}. Return all required fields in one JSON object. The preview property must have exactly these IDs and eight nonempty strings per ID, in this shape: ${JSON.stringify(shape)}. Fill each string with this episode's actual spoken idea. Do not return template labels in place of story text.`});
  }
  if (missingPreviews().length) throw new Error(`Story response missing complete previews for ${missingPreviews().join(", ")}; returned preview keys: ${Object.keys(r.preview ?? {}).join(", ")}. Nothing was saved.`);
  const V = ["rec", "fits", "hold", "no"];
  // The model sometimes answers a bare verdict ("rec") or an object; a bare string used to show as one letter.
  const opts = Object.fromEntries(ids.map((id) => { const raw: any = r.opts?.[id], v = typeof raw === "string" ? [raw, ""] : Array.isArray(raw) ? raw : [raw?.verdict ?? raw?.v, raw?.why ?? raw?.line ?? ""];
    const vd = String(v[0] ?? "").toLowerCase(); return [id, [V.includes(vd) ? vd : "fits", String(v[1] ?? "")]]; }));
  // Exactly one CB is recommended; if the model marks none, the Optimistic Explainer is.
  const recs = ids.filter((id) => (opts as any)[id][0] === "rec");
  for (const id of recs.slice(1)) (opts as any)[id][0] = "fits";
  if (!recs.length && (opts as any).cbopt) (opts as any).cbopt[0] = "rec";
  const preview = Object.fromEntries(frames.filter(([id]) => Array.isArray(r.preview?.[id])).map(([id, , , beats]) => [id, beats.map((_, i) => omitExcluded(s,String(r.preview![id][i] ?? "")))]));
  // Never save a blank Story tab: no preview at all means the answer came back broken.
  if (!Object.keys(preview).length) throw new Error("structure: the answer came back without previews (cut off at the length limit), so nothing was saved");
  const assets = (Array.isArray((r as any).assets) ? (r as any).assets : []).slice(0, 3).map((a: any) => ({ name: String(a?.name ?? ""), short: String(a?.short ?? ""), note: String(a?.note ?? ""), rec: !!a?.rec })).filter((a: any) => a.name && !excludesContent(s,a));
  const cr = r.cta?.rungs ?? {};
  const cta = { kw: String(r.cta?.kw ?? "").toUpperCase(), next: String(r.cta?.next ?? ""), rungs: Object.fromEntries(rungIds.map((id, i) => [id, {
    name: id === "comment" ? "Comment for the free asset" : id === "follow" ? "Follow for the next episode" : id === "tag" ? "Tag or share when it works" : `${ctas[i - 1][0]}: ${ctas[i - 1][1]}`,
    line: omitExcluded(s,String(cr[id]?.line ?? "")), rec: Array.isArray(cr[id]?.rec) ? cr[id]!.rec!.map(String) : ["optional", ""] }])) };
  const loglines = Object.fromEntries(ids.filter(id => typeof r.loglines?.[id] === "string").map(id => [id,omitExcluded(s,r.loglines![id]).trim()]));
  const flow = Object.fromEntries(frames.filter(([id]) => Array.isArray(r.flow?.[id])).map(([id,,,beats]) => [id, beats.map((_, i) => String(r.flow![id][i] ?? "").slice(0,80))]));
  const out = { belief: omitExcluded(s,String(r.belief ?? "")).trim(), flow, loglines, aware: [String(r.aware?.level ?? "Medium"), String(r.aware?.why ?? "")], opts, devices: {}, preview, assets, cta, histAt: s._at };
  if (!patternMd) return out;
  // Stability mode (phase 4): the Hook Builder runs after the previews, on the approved pattern. A failed hook call
  // never costs the founder the CB previews: they are saved, and the hooks panel says to preview again.
  try { return { ...out, hooks: await buildHooks(c, s, patternMd) }; }
  catch (e) { return { ...out, hooks: { error: String((e as Error)?.message ?? e).slice(0, 300) } }; }
}

/* ---------- Flow & gaps desk (prompt: docs/prompts/flow-gaps.md) ---------- */
async function gapsWith(c: Ctx, model: string, tag: string) {
  const s = await snapOf(c), sc = scriptText(s);
  if (!sc.blocks.length) return { gaps: [], note: "No script yet." };
  const fr = FRAMES.find((f) => f[0] === s.structure?.frame), dv = DEVICES.find((d) => d[0] === s.structure?.device);
  const st = await c.get<{ aware?: string[] }>("struct");
  const prompt = flowPrompt.slice(flowPrompt.indexOf("---") + 3)
    .replace("{{story_order}}", fr?.[1] ?? "not picked").replace("{{beats}}", fr?.[3].join(" → ") ?? "—")
    .replace("{{device}}", dv?.[1] ?? "not picked").replace("{{awareness}}", st?.aware?.[0] ?? "unknown").replace("{{rungs}}", (s.structure?.rungs ?? []).join(", ") || "none picked") + lensFor(c.ch).flow;
  const r = await askJson<{ gaps: any[] }>(c.env, {
    episode: c.ep.key, what: tag, model, maxTokens: 3000,
    system: `${prompt}\n\nUse the block id (the number after "id") for "block" and "from". For "replace", "find" must be copied exactly from that block. For "insert", give "at": "end", "before-last" or a paragraph number. Return JSON {"gaps": [ … ]}.`,
    user: `${await angleText(c, s)}\n\nScript v${s.version ?? 1}:\n${sc.text}\n\nDossier:\n${await dossier(c)}`,
  });
  const ok = new Set(sc.blocks.map((b) => b.n)), byN = new Map(sc.blocks.map((b) => [b.n, b.md]));
  const gaps = (r.gaps ?? []).map((g) => ({ ...g, block: Number(g.block), from: g.from != null ? Number(g.from) : undefined }))
    .filter((g) => ok.has(g.block) && ["insert", "replace", "move"].includes(g.op) && Array.isArray(g.options) && g.options.length)
    .filter((g) => g.op !== "replace" || byN.get(g.block)!.includes(String(g.find ?? "")) && g.find)
    .filter((g) => g.op !== "move" || ok.has(g.from))
    .slice(0, 6)
    .map((g, i) => ({ id: `${tag === "gaps" ? "G" : "O"}${i + 1}`, block: g.block, ...(g.from != null ? { from: g.from } : {}), type: String(g.type ?? "Flow"), issue: String(g.issue ?? ""), why: String(g.why ?? ""), op: g.op,
      ...(g.op === "insert" ? { at: g.at === "end" || g.at === "before-last" ? g.at : Number.isInteger(Number(g.at)) ? Number(g.at) : "end" } : {}), ...(g.op === "replace" ? { find: String(g.find) } : {}),
      options: g.options.slice(0, 2).map(String), ...(tag !== "gaps" ? { desk: "Sonnet 5.5" } : {}) }));
  return { gaps, version: s.version ?? 1 };
}
const gaps = (c: Ctx) => gapsWith(c, c.opus ? OPUS : c.env.MODEL_WRITE, c.opus ? "gapsOpus" : "gaps");

/* ---------- QA desk: the page runs the code checks; Haiku reads the words ---------- */
async function qa(c: Ctx) {
  const s = await snapOf(c), sc = scriptText(s);
  if (!sc.blocks.length) return { rows: [] };
  const r = await askJson<{ rows: [string, string, string][] }>(c.env, {
    episode: c.ep.key, what: "qa", model: c.env.MODEL_CHECK, maxTokens: 1500,
    system: `You are the QA desk. Read the spoken script (lines starting // are notes, not spoken). Check only these, one row each:
1. ${lensFor(c.ch).voiceCheck}
2. "Words only": fail on camera, shot, B-roll or on-screen directions in spoken lines.
3. "Every claim is cited": fail on a number, study, brand result or "most/all" claim with no [F#]/[C#]/[R#] tag. Quote the line.
4. "One message": the script sells one idea.
5. "Plain words": ${lensFor(c.ch).plainWho}.
Never rewrite. Return JSON {"rows": [[check, "pass"|"fail", one line, quoting the line when it fails]]}.`,
    user: `${await briefText(c)}\n\nScript v${s.version ?? 1}:\n${sc.text}`,
  });
  return { rows: (r.rows ?? []).filter((x) => Array.isArray(x)).map(([k, v, w]) => [String(k), v === "fail" ? "fail" : "pass", String(w ?? "")]), version: s.version ?? 1 };
}

/* ---------- Packaging desk ---------- */
async function pack(c: Ctx) {
  const s = await snapOf(c), sc = scriptText(s);
  // Stability mode (phase 5): Packaging is the Headline Desk in Finalize mode (finalize.ts), not the 7 fixed styles.
  if (isStab(c)) return stabPack(c, s, sc);
  const request = {
    episode: c.ep.key, what: "packaging", model: c.env.MODEL_WRITE, maxTokens: 4500, whole: true, thinking: "disabled" as const,
    system: `You are the Packaging desk. ${RESEARCH_SCOPE} ${exclusionRules(s)} Write 8 title options, 3 thumbnail texts and 3 spoken hooks for this short. Titles are alternatives for the SAME approved episode, not new story assignments. Thumbnail and spoken hook complement the headline rather than repeating it verbatim.
Titles: keep the founder's working headline first and unchanged. Then produce one option for each of these seven labeled styles, in this order:
1. Benefit + curiosity: the useful payoff and a specific unanswered question.
2. Practical opportunity: one concrete change the viewer can try.
3. Curiosity gap: reveal the topic and stakes, withhold the explanation that this script actually delivers. Do not give away the full answer/list in the title. No empty 'you won't believe' bait.
4. Reverse belief: explicitly contrast two ideas (for example 'X needs Y, not just Z') using the script's supported alternative, rather than merely asking a question. Do not invent what most people believe or claim the opposite without support.
5. XDA-style practical explainer: concrete, conversational, useful discovery or 'why/how' headline; Use an impersonal how/why title. Do not use first-person experience claims such as 'I tried', 'I reordered' or 'I stopped'. No invented product test.
6. Founder case / viral mechanism: 'This founder ... by doing ...' only when the final script actually names the founder, action and supported result. Say 'went viral' only if that result is explicitly sourced in the script. Otherwise use an honest founder/owner playbook question or opportunity ('How [ICP] can ...') tied to this lesson; do not invent a person or result.
7. Founder playbook / secrets: reveal a specific tactic the script teaches, framed around the viewer's desire. 'This founder shares...' requires that actual disclosure in the script; otherwise use 'The ... playbook' or 'What ... can teach you'. Never fabricate a secret, exclusive access or attribution.
Never put style names, editorial disclaimers or 'Playbook alternative' inside the headline text; those belong only in its note. Never tease a test, experiment or measured result unless the script documents it. Aim for 6–14 words per generated title. Each must promise something the final script pays off. Label each note with its style and, where a case/secret premise lacks evidence, say 'Playbook alternative · no verified founder result/disclosure'. Do not revive skipped ideas, change the ICP, invent numbers, guarantee outcomes or turn an illustration into evidence. Thumbnails: 2–4 words, caps. Hooks: one spoken line each, from the script's idea, in the founder's voice.
${TRUTH} ${PLAIN} Return JSON {"titles": [[title, short note e.g. "Your direction · 9 words"]], "thumbs": [..], "hooks": [..]}.`,
    user: `${omitExcluded(s,episodeText(c))}\n${await briefText(c)}\n${await angleText(c, s)}\n\nScript:\n${omitExcluded(s,sc.text) || "(no script yet)"}`,
  };
  type PackageReply = { titles: [string, string][]; thumbs: string[]; hooks: string[] };
  const readyTitles = (r: PackageReply) => r.titles?.length === 8 && r.titles.every(t => Array.isArray(t) && typeof t[0] === "string" && t[0].trim() && !/^I(?:['’]m|['’]ve|['’]d|\s)/i.test(t[0]) && !/use only if|otherwise replace|only use if/i.test(String(t[1] ?? "")));
  let r = await askJson<PackageReply>(c.env, request);
  if (!readyTitles(r)) r = await askJson<PackageReply>(c.env, {...request, system: request.system + "\nQUALITY REPAIR: The previous package contained missing slots or a conditional/first-person headline. Return exactly eight ready-to-use titles. No first-person title, hypothetical claim of a completed experiment, or use-only-if disclaimer. Use an impersonal how/why title for XDA and honest playbook alternatives for unsupported founder claims."});
  if (!readyTitles(r)) throw new Error("Packaging needs eight ready-to-use headlines without conditional experience claims. Please retry Packaging.");
  return { script: sc.text, titles: (r.titles ?? []).filter(x => !excludesContent(s,x)).slice(0, 8).map((t) => (Array.isArray(t) ? [String(t[0]), String(t[1] ?? "")] : [String(t), ""])), thumbs: (r.thumbs ?? []).filter(x => !excludesContent(s,x)).slice(0, 3).map(String), hooks: (r.hooks ?? []).filter(x => !excludesContent(s,x)).slice(0, 3).map(String) };
}
/** Packaging in Stability mode: Finalize (phase 5), then the independent QC review (phase 4, spec stage 11). The review
 *  only suggests; a failed review never blocks the packaging (it is saved with the error, and "Review again" reruns it). */
async function stabPack(c: Ctx, s: Snap, sc: ReturnType<typeof scriptText>) {
  const fin = await finalizePack(c, s, sc);
  if (!fin.script) return fin; // no script yet: a plain note, no model call, no review
  const out = { ...fin, titles: fin.titles.filter(x => !excludesContent(s,x)), thumbs: fin.thumbs.filter(x => !excludesContent(s,x)), hooks: fin.hooks.filter(x => !excludesContent(s,x)) };
  try { return { ...out, review: await reviewScript(c, s, sc) }; }
  catch (e) { return { ...out, review: { error: String((e as Error)?.message ?? e).slice(0, 300), at: Date.now() } }; }
}

/* ---------- Dossier compiler (the Newsroom): the library of everything the founder kept ----------
   It runs right after the Research 2 picks, before any angle or story: the approved knowledge every later desk works
   from (Angle, Story, Assets, Writer). Skipped cards never go in; only rejected premises do, as "never say". */
async function news(c: Ctx) {
  const s = await snapOf(c), sel = s.sel ?? {}, L = lensFor(c.ch);
  const [fa, dat, buy, cs, cu, pa, pn, pl, co, prem] = await Promise.all([c.get<any>("fact"), c.get<any>("data"), c.get<any>("buyer"), c.get<any>("case"), c.get<any>("culture"), c.get<any>("parallel"), c.get<any>("pain"), c.get<any>("plan"), c.get<any>("counter"), c.get<{ rows?: string[][] }>("premise")]);
  const lines = researchLines(s, { facts: fa?.facts, problem: [...(dat?.problem ?? []), ...(buy?.editorial ?? [])], buyer: buy?.rows, cases: cs?.cases, refs: [...(cu?.refs ?? []), ...(pa?.parallels ?? [])], counter: co?.counter, yours: fa?.yours }, true, true); // the full card, every field
  const pains = mine(s, "pain", pn?.pain).filter((x: any) => x._added || sel[`pain:${x.id}`] === "use").map((x: any) => `${x.id ?? ""} [${x.status ?? "Hypothesis"}] ${x.who ?? ""}: "${x.words}" · when: ${x.moment ?? ""} · costs: ${x.cost ?? ""}${x.responseQuote ? ` · what they tried: "${x.responseQuote}"` : ""}${x.basisLine ? ` · a likely feeling, not anyone's words; based on: "${x.basisLine}" (${x.src})` : ""}${x._added ? " [added by the founder]" : ""}`);
  const pb = pn?.brief, painBrief = pb ? [pb.knot?.length ? `Deepest knot (synthesis): ${pb.knot.join(" / ")}` : "", pb.desires?.length ? `What they want: ${pb.desires.map((x: any) => x.text).join(" | ")}` : "", pb.hooks?.length ? `Hook bank, their phrasing (paraphrased): ${pb.hooks.map((x: any) => x.text).join(" | ")}` : "", pb.scenes?.length ? `That's-me scenes: ${pb.scenes.map((x: any) => x.text).join(" | ")}` : "", pb.belief ? `The belief to break: ${pb.belief.text}` : ""].filter(Boolean).join("\n") : "";
  // Leads you marked Use, as the Lead reader read them (voices, not facts).
  const voices = await voicesText(c);
  const never = mine(s, "premise", (prem?.rows ?? []).map(([text, verdict, why], i) => ({ id: `P${i + 1}`, text, verdict, why }))).filter((x: any) => x.verdict === "reject" && sel[`premise:${x.id}`] === "use").map((x: any) => `- ${x.text}`);
  const input = String(s.input ?? "").trim(), mv = String((s as any).myVersion ?? "").trim();
  const layers = pl?.input === input ? (pl.layers ?? []).filter((layer: unknown) => !excludesContent(s,layer)).map((l: {gap: string; bridge: string}) => `- ${l.gap} → ${l.bridge}`).join("\n") : "";
  const keptDraft = await draftText(c,s);
  // Stability mode (phase 2): evidence ids for the kept cards, plus the Mechanism and KPI desks, reach the dossier.
  const stab = isStab(c) ? await stabDossier(c, s, dat, fa?.facts) : null;
  if (!lines.length && !pains.length && !voices && !s.knowledge?.experience && !input && !mv && !keptDraft) return { md: "", note: "Nothing is marked Use yet. Pick what you want in Research 1 and Research 2, then make the dossier.", histAt: s._at, at: Date.now() };
  const md = await complete(c.env, {
    episode: c.ep.key, what: "newsroom", model: c.env.MODEL_WRITE, maxTokens: 20000,
    system: `You are the Dossier compiler. Make this the enriched Brief for the story desks. Preserve the approved Brief's North Star and what the founder wants to teach. Add the useful changes from Anjay input and the evidence and relatable examples marked Use from Research 1 and 2. ${RESEARCH_SCOPE} Read every kept draft beat and attach each approved finding to the beat it helps. Preserve the full teaching and all approved material that serves it. Leave the story order and actual script to the next desks. ${exclusionRules(s)}
Write in Markdown with exactly these "## " headings, in this order, each heading only its short name (the words after the colon below say what goes in it; never copy them into the heading). Skip a section only when nothing given belongs in it:
## What the founder wants to say: the approved lesson, who it's for, the one message, and the founder's direction, in the founder's words. Keep any new audience discovery step as editorial direction. Define the option before comparing or recommending it when the founder says the audience may be unfamiliar with it.
## The founder's own thinking: their input and their own version of the script, labelled as theirs (observations and opinions, not sourced facts). Keep their words.
## Who the ${L.viewer} is: what they want, what tips their choice, why they act, wait or pass, and what they did next. Keep each decision-maker's role and each account distinct. Separate reported outcomes from intentions and interpretations, and distinguish what happened afterwards from what caused it. Include their pain in their own words, when it happens, what it costs, and what they report trying. Add the Pain scout's brief here: the belief to break, what they want, and the hook bank (their phrasing, paraphrased). A pain marked "a likely feeling" is a data-based hypothesis: keep it framed as likely, with what it rests on. Put any unverified pain-and-workaround hypothesis in Open questions. It can inform an explicitly imagined scene, never a claim about usual behavior.
## Facts and data: every fact with its id in square brackets like [F7], exactly what it says, its source and date, and how solid it is (verified, to verify, the founder's note).
## Cases and voices: attribute each outcome to its actual reporter. Label self-reported posts and provider case studies. Direct quotes require checked original text; use snippets and editorial inferences only as leads.
## References and parallels: each with its line, its bridge to the ${L.viewer}, and where it breaks. Keep fictional and hypothetical illustrations framed as such. For sourced examples, use only details backed by a checked fact card and preserve the source's attribution. Put unchecked factual details under Open questions.
## Story material by beat: for each kept beat that has relevant approved material, name the point and why this audience would care; cite a verified fact or attributed observation that earns that point when available; then give a relatable parallel, concrete lived detail, or specific case when available and explain what the audience recognizes in it. Refer back to card IDs. Keep the comparison and proof distinct. A beat may need one or both. Leave the gap visible when the material cannot earn a claim. Keep an approved parallel tied to where it actually helps, with the spoken idea and the matched decision or trade-off.
## Counterarguments: each objection or contradicting point with the honest answer.
${stab ? STAB_DOSSIER : ""}## Never say: the rejected premises (given below), said as "Don't say …".
## Open questions: what we still don't know, claims with no proof yet, and what proof would settle them.
Cite every card by its id in brackets like [F2], [B3], [PN1], [M2], [R4], [X1]. Long, full paragraphs and short lists are both fine; keep each card's real details (who, where, when, the exact number, its source). Never invent facts, figures, quotes or names. ${TRUTH} ${PLAIN} Return only the dossier in Markdown.`,
    user: `${channelText(c.ch)}\n\n${await briefText(c)}\n\n${keptDraft}\n\n${s.knowledge?.experience ? `Founder firsthand experience, attributed and scoped: ${s.knowledge.experience}\n\n` : ""}Anjay input (the founder’s own research and direction):\n${input || "(none)"}${pl?.direction && pl.input === input ? `\nInput planner's read of the direction: ${pl.direction}` : ""}${layers ? `\nNew steps from Anjay input (editorial direction):\n${layers}` : ""}${mv ? `\n\nThe founder's own version of the script (their thinking; keep its words):\n${mv}` : ""}\n\nPain the ${L.viewer} lives through (kept):\n${pains.join("\n") || "(none)"}${painBrief ? `\n\nThe Pain scout's brief (built from its search results; synthesis, not quotes):\n${painBrief}` : ""}\n\nResearch the founder kept, every field (cite by id):\n${lines.join("\n") || "(none)"}${voices ? `\n\n${voices}` : ""}\n\nRejected premises (never say):\n${never.join("\n") || "(none)"}${stab?.text ? `\n\n${stab.text}` : ""}`,
  });
  if (md.cut) throw new Error(`Dossier was cut off at the length limit (${md.room} tokens). Nothing was saved; rerun with more room.`);
  const body = omitExcluded(s,cleanHeads(md.text.replace(/^```(?:markdown|md)?\s*|\s*```$/g, "").trim())).trim();
  // The register section is written by code from the register, so no evidence id or source is ever made up.
  return { histAt: s._at, md: stab?.register ? `${body.replace(/\n## Evidence register\b[\s\S]*?(?=\n## |$)/, "").trim()}\n\n${stab.register}` : body, at: Date.now() };
}

const STAB_DOSSIER = `## Why it could work: the Mechanism desk's reading of the evidence, labelled as our strategic conclusion, each supporting or contradicting source with its evidence id, and when it fails.
## How they check it worked: the KPI desk's metrics, where to find them, the platform's own test tool and the decision rule against their own baseline, exactly as named, with evidence ids. Never a benchmark or a "good" number.
`;
/** Stability mode: the evidence ids of what the founder kept, the Mechanism and KPI desks' output, and the register section. */
/** Which cards the founder kept: Use (or added by hand), not removed, and never a fact the Fact checker dropped.
 *  The dossier, the Pattern Builder and the reuse libraries (phase 6) all use this one rule. */
export function keptBy(s: Snap, facts?: any[]) {
  const sel = s.sel ?? {}, add = (s.add ?? {}) as Record<string, any[]>;
  const kept = (kind: string, ref: string) => sel[`${kind}:${ref}`] === "use" || (add[kind] ?? []).some((x: any) => x?.id === ref);
  // Fact sources are also F-cards; a fact the Fact checker dropped is never kept.
  const dropped = new Set((facts ?? []).filter((f: any) => f.status === "Dropped").map((f: any) => f.id));
  return (kind: string, ref: string) => kept(kind, ref) && !(kind === "facts" && dropped.has(ref)) && !s.drop?.[`${kind}:${ref}`];
}
export async function stabDossier(c: Ctx, s: Snap, dat: any, facts?: any[]) {
  const [reg, off, rs] = await Promise.all([c.get<Register>("evidence"), c.get<any>("official"), (c.ep.meta as any)?.research === "v2" ? c.get<Research>("research") : null]);
  const keep = keptBy(s, facts);
  const ids = (reg?.items ?? []).filter((x) => x.status === "active" && x.ref && keep(x.kind, x.ref)).map((x) => `${x.ref} → [${x.id}]`);
  const m = dat?.mechanism, k = off?.kpi;
  // One source page can back several items (a metric and the test tool), so an id is found by page and by what it says.
  const idOf = (kind: string, src: string, said: string) => reg?.items.find((r) => r.kind === kind && r.url === src && r.finding.startsWith(String(said ?? "").replace(/\s+/g, " ").trim().slice(0, 40)))?.id ?? "no id";
  const mech = m?.mechanism ? `Mechanism desk (our reading of the evidence, not a finding): ${m.mechanism}\n${(m.support ?? []).filter((x: any) => !x.lead).map((x: any) => `- supports [${idOf("mechanism", x.src, x.claim)}] ${x.evidence_type}: ${x.claim} (proves: ${x.proves || "—"}; does not prove: ${x.doesnt_prove || "—"})`).join("\n")}\n${(m.against ?? []).filter((x: any) => !x.lead).map((x: any) => `- against [${idOf("mechanism", x.src, x.claim)}] ${x.claim}`).join("\n")}${m.fails_when?.length ? `\nFails when: ${m.fails_when.join(" · ")}` : ""}${m.our_conclusion ? `\nOur strategic conclusion: ${m.our_conclusion}` : ""}` : "";
  const kid = (src: string, name: string) => idOf("kpi", src, name);
  const kpi = k?.metrics?.length || k?.experiment ? `KPI desk (${k.platform || "the platform"}'s own pages only):\n${(k.metrics ?? []).map((x: any) => `- [${kid(x.src, x.name)}] ${x.name}${x.where ? ` (${x.where})` : ""}: ${x.tells}${x.step ? ` · funnel step: ${x.step}` : ""}`).join("\n")}${k.experiment ? `\n- test tool [${kid(k.experiment.src, k.experiment.name)}] ${k.experiment.name}: ${k.experiment.tests}${k.experiment.eligibility ? ` · eligibility: ${k.experiment.eligibility}` : ""}${k.experiment.duration ? ` · duration: ${k.experiment.duration}` : ""}` : ""}\nWhen they can't use the test tool: ${k.manual_rule}\nDecision rule: ${k.decision_rule}${k.limits?.length ? `\nWhat these numbers can't tell them: ${k.limits.join(" · ")}` : ""}` : "";
  const text = [ids.length ? `Evidence ids (cite them next to the card id, like [B3][E004]; the register at the end lists them):\n${ids.join("\n")}` : "", mech, researchDossierText(rs, reg), kpi].filter(Boolean).join("\n\n");
  return { text, register: registerMd(reg, keep) };
}
/** "## Facts and data: every fact with its id…" → "## Facts and data" (the model sometimes copies the section's instructions). */
export const cleanHeads = (md: string) => md.replace(/^(##\s+[^:\n]{2,60}):[^\n]*$/gm, "$1");

export const RUNNERS2: Partial<Record<DeskId, (c: Ctx) => Promise<Record<string, any>>>> = { struct, news, pack };
