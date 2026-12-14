// The ICP Library (Stability pipeline, phase 1). Two one-job workers and the sheet storage:
// - the ICP sheet drafter (spec stage 1): Haiku turns the founder's description of one sub-niche into a sheet.
//   Nothing is saved until the founder clicks Save; they edit every field first.
// - the ICP Reality card (spec stage 3): narrows one sheet to one episode. It runs inside the Brief step, and only
//   when the episode is in Stability mode (meta.stability), so every other episode works exactly as before.
// This file imports nothing from desks.ts (desks.ts imports it), so callers pass the channel and episode text in.

import { askJson } from "./ai";

/** Spec stage 0, the shared rules every Stability prompt carries, plus the channel's own rule. */
export function stabilityRules(channel: string): string {
  const ch = channel === "OAS" ? "OAS sells aggressively by default: a clear gain, a clear next step, said with confidence (never hype, never fear)."
    : channel === "PGS" ? "PGS is a knowledgeable friend (think Friends + How I Met Your Mother): warm, funny, honest, on the student's and parent's side."
    : "Follow the channel profile's voice.";
  return `Stability philosophy: people act to protect, maintain or elevate a reality they already live in. Start from that reality, never from what we sell. Our product is an optional vehicle for their achievement.
Truth: never invent premises, statistics, testimonials, quotes, cases, brands, results, dates or time spent researching.
Label every claim with what it is: official requirement · platform documentation · independent research (study, usability research) · observed behaviour (reviews, forums, comments) · brand's own account · press report · vendor or agency claim · founder observation · our strategic conclusion · hypothesis.
Know what a source proves. A brand's policy page proves what the brand says, not that saying it increases sales. A case proves one business did something; only a controlled comparison suggests the effect. A vendor claim is never proof on its own.
Never assume the audience is ignorant, failing or unhappy without evidence. Agree with what they do right before you expand it.
Desire before pain: a condition is a pain point only when it blocks something they actively want. Open from what they already know and have achieved, then what they want next. Never write "are you struggling" or open on their pain.
The audience is the protagonist. Never say credentials or years of experience on screen.
Optimistic stance: open on a real opportunity or a real gap they can close. A threat is a reason to act, never a scare.
Plain American English that a shop owner (OAS) or a student and parent (PGS) gets on first hearing. Explain the why. Never cut context only to make it shorter.
The founder's own method and wording outrank yours. ACOS voice: unchanged.
${ch}`;
}

/** The founder's ICP Reality Sheet (formula §3, 25 fields), plus the decision and customer fields of spec stage 1. In page order. */
export const ICP_FIELDS: [key: string, label: string, group: string][] = [
  ["icp", "ICP", "Who"], ["niche", "Niche", "Who"], ["sub_niche", "Sub-niche", "Who"], ["maturity", "Maturity", "Who"],
  ["current_existence", "Current existence", "Reality"], ["current_stability", "Current stability", "Reality"], ["stability_dependency", "Stability dependency", "Reality"],
  ["desired_stability", "Desired stability", "Reality"], ["objective", "Objective (protect · maintain · elevate)", "Reality"],
  ["decides", "Who decides", "Decision"], ["influences", "Who influences", "Decision"], ["trust", "What makes them trust a source", "Decision"],
  ["threats", "Threats", "Drivers"], ["pain_points", "Pain points", "Drivers"], ["human_desires", "Human desires", "Drivers"],
  ["stability_fomo", "Stability FOMO", "Drivers"], ["opportunity_fomo", "Opportunity FOMO", "Drivers"],
  ["existing_knowledge", "Existing knowledge", "Thinking"], ["existing_beliefs", "Existing beliefs", "Thinking"], ["existing_patterns", "Existing patterns", "Thinking"], ["failed_patterns", "Failed patterns", "Thinking"],
  ["knowledge_gaps", "Knowledge gaps", "Missing"], ["missing_patterns", "Missing patterns", "Missing"], ["execution_barriers", "Execution barriers", "Missing"],
  ["achievement", "Achievement", "Outcome"], ["recognition", "Recognition", "Outcome"], ["higher_stability", "Higher stability", "Outcome"],
  ["distribution", "Distribution (where they learn)", "Distribution"], ["audience_language", "Audience language", "Distribution"],
  // V2 deep ICP (F1 slots; P2 teaches the drafter and researcher to fill them). decision_journey is 5-8 thoughts, one per line.
  ["pain_logline", "Pain-point logline (the one line)", "Deep ICP"], ["pillar", "Desire pillar (one of the channel's three)", "Deep ICP"],
  ["desire_intensity", "Desire intensity (casual · active · urgent)", "Deep ICP"], ["exposure", "Exposure (how much of this they already see and hear)", "Deep ICP"],
  ["budget", "Budget (money and time they can spend)", "Deep ICP"], ["buying_motivation", "Buying motivation", "Deep ICP"],
  ["decision_journey", "Decision journey (the 5-8 thoughts they go through, one per line)", "Deep ICP"],
  ["their_customers", "Their customers (OAS only, kept separate)", "Their customers"],
];
const FIELD_KEYS = new Set(ICP_FIELDS.map(([k]) => k));

/** Evidence status on every field (formula §3). The drafter only uses the first two; research upgrades them (phase 2). */
export const ICP_STATUS = ["founder", "hypothesis", "observed_once", "observed_repeatedly", "verified", "commercial"] as const;
export type IcpStatus = (typeof ICP_STATUS)[number];
/** kind: who the source is (audience, research, official, press, founder); snippet: the quote was only in a search
 *  snippet, not on an opened page, so it is a lead and never raises a status (phase 2 QC I1). */
export type IcpEvidence = { quote?: string; url?: string; date?: string; platform?: string; who?: string; group?: string; kind?: string; snippet?: boolean };
export type IcpField = { value: string; status: IcpStatus; evidence?: IcpEvidence[] };
/** Evidence that disagrees with a sheet value (spec stage 2: "don't change it: add it under conflicts"). The founder resolves it. */
export type IcpConflict = { field: string; current: string; proposed: string; why: string; evidence: IcpEvidence[] };
export type IcpResearch = { at?: number; model?: string; usd?: number; queries?: string[]; pages?: number; open?: string[] };
export type IcpSheet = { id: number; channel: string; name: string; fields: Record<string, IcpField>; language: string[]; questions: string[]; conflicts: IcpConflict[]; research: IcpResearch; created_at?: string; updated_at?: string };

const str = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const strList = (v: unknown, n: number, max = 300) => (Array.isArray(v) ? v : []).map((x) => str(x, max)).filter(Boolean).slice(0, n);
const statusOf = (v: unknown): IcpStatus => (ICP_STATUS as readonly string[]).includes(String(v)) ? (v as IcpStatus) : "hypothesis";
/** Observed and verified are evidence statuses: without at least one evidence item they can't be saved (phase 1 QC M3). */
export const NEEDS_EVIDENCE: IcpStatus[] = ["observed_once", "observed_repeatedly", "verified", "commercial"];
/** Founder-owned statuses: research and the learning loop never change a field with one. "commercial" is our own
 *  inquiries, sales calls and conversions, set by the founder with a note (the evidence quote). */
export const isLocked = (s: string) => s === "founder" || s === "commercial";
const cleanEvidence = (v: unknown): IcpEvidence[] => (Array.isArray(v) ? v : []).slice(0, 12).map((e: any) => ({
  quote: str(e?.quote, 300), url: /^https?:\/\//i.test(str(e?.url, 500)) ? str(e?.url, 500) : "", date: str(e?.date, 40), platform: str(e?.platform, 80), who: str(e?.who, 120), group: str(e?.group, 4),
  ...(str(e?.kind, 20) ? { kind: str(e?.kind, 20) } : {}), ...(e?.snippet === true ? { snippet: true } : {}),
})).filter((e: IcpEvidence) => e.quote || e.url);

/** Keeps only the known fields, each as {value, status, evidence?}. Unknown keys and empty values are dropped. */
export function cleanFields(raw: unknown): Record<string, IcpField> {
  const out: Record<string, IcpField> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, any>)) {
    if (!FIELD_KEYS.has(k)) continue;
    const value = str(typeof v === "object" && v ? v.value : v, 1200);
    if (!value) continue;
    const evidence = cleanEvidence(v?.evidence);
    out[k] = { value, status: statusOf(v?.status), ...(evidence.length ? { evidence } : {}) };
  }
  return out;
}

/** The sheet as prompt text: one line per field, with its status, so every desk carries the label forward. */
export function sheetText(s: IcpSheet): string {
  return [`ICP sheet #${s.id}: ${s.name}`, ...ICP_FIELDS.filter(([k]) => s.fields[k]?.value).map(([k, label]) => `- ${k} (${label}) [${s.fields[k].status}]: ${s.fields[k].value}`),
    s.language.length ? `- language they use: ${s.language.join(" · ")}` : ""].filter(Boolean).join("\n");
}

/** Conflicts the founder hasn't resolved yet: only known fields, only with evidence. */
export function cleanConflicts(raw: unknown): IcpConflict[] {
  return (Array.isArray(raw) ? raw : []).slice(0, 30).flatMap((c: any) => {
    const field = str(c?.field, 40), evidence = cleanEvidence(c?.evidence);
    return FIELD_KEYS.has(field) && evidence.length ? [{ field, current: str(c?.current, 1200), proposed: str(c?.proposed, 1200), why: str(c?.why, 400), evidence }] : [];
  });
}
const cleanResearch = (r: any): IcpResearch => r && typeof r === "object" ? { at: Number(r.at) || undefined, model: str(r.model, 60), usd: Number(r.usd) || 0, queries: strList(r.queries, 20), pages: Number(r.pages) || 0, open: strList(r.open, 12) } : {};
const parse = (t: unknown, d: string) => { try { return JSON.parse(String(t || d)); } catch { return JSON.parse(d); } };

/* ---------- Storage (D1 icp_sheets) ---------- */
// conflicts and research come from migration 0014; a row read before it's applied just has none.
const fromRow = (r: Record<string, any>): IcpSheet => ({
  id: r.id, channel: r.channel, name: r.name, fields: cleanFields(JSON.parse(r.fields || "{}")), language: strList(JSON.parse(r.language || "[]"), 40),
  questions: strList(JSON.parse(r.questions || "[]"), 12), conflicts: cleanConflicts(parse(r.conflicts, "[]")), research: cleanResearch(parse(r.research, "{}")),
  created_at: r.created_at, updated_at: r.updated_at,
});

export async function listSheets(env: Env, channel: string): Promise<IcpSheet[]> {
  const { results } = await env.DB.prepare("SELECT * FROM icp_sheets WHERE channel = ? ORDER BY id").bind(channel).all<Record<string, any>>();
  return results.map(fromRow);
}

export async function getSheet(env: Env, channel: string, id: number): Promise<IcpSheet | null> {
  const r = await env.DB.prepare("SELECT * FROM icp_sheets WHERE channel = ? AND id = ?").bind(channel, id).first<Record<string, any>>();
  return r ? fromRow(r) : null;
}

/** Saves a new sheet (no id) or replaces one of this channel's sheets. Only the founder's Save calls this. */
export async function saveSheet(env: Env, channel: string, b: { id?: number; name?: string; fields?: unknown; language?: unknown; questions?: unknown; conflicts?: unknown; research?: unknown }): Promise<IcpSheet> {
  const name = str(b.name, 120);
  if (!name) throw new Error("Name the sub-niche first.");
  // Observed or verified with no evidence is saved as a hypothesis (the editor warns first; this is the backstop).
  const fields = cleanFields(b.fields);
  for (const f of Object.values(fields)) if (NEEDS_EVIDENCE.includes(f.status) && !f.evidence?.length) f.status = "hypothesis";
  const vals = [name, JSON.stringify(fields), JSON.stringify(strList(b.language, 40)), JSON.stringify(strList(b.questions, 12)), JSON.stringify(cleanConflicts(b.conflicts)), JSON.stringify(cleanResearch(b.research))];
  if (b.id) {
    const r = await env.DB.prepare("UPDATE icp_sheets SET name = ?, fields = ?, language = ?, questions = ?, conflicts = ?, research = ?, updated_at = datetime('now') WHERE channel = ? AND id = ?").bind(...vals, channel, b.id).run();
    if (!r.meta.changes) throw new Error(`No ICP sheet ${b.id} on ${channel}.`);
    return (await getSheet(env, channel, b.id))!;
  }
  const r = await env.DB.prepare("INSERT INTO icp_sheets (channel, name, fields, language, questions, conflicts, research) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id").bind(channel, ...vals).first<{ id: number }>();
  return (await getSheet(env, channel, r!.id))!;
}

export async function deleteSheet(env: Env, channel: string, id: number): Promise<boolean> {
  const r = await env.DB.prepare("DELETE FROM icp_sheets WHERE channel = ? AND id = ?").bind(channel, id).run();
  return !!r.meta.changes;
}

/* ---------- 1. ICP sheet drafter (spec stage 1, Haiku) ---------- */
export async function draftSheet(env: Env, channel: string, chText: string, f: { name: string; about: string }) {
  const keys = ICP_FIELDS.map(([k]) => k).filter((k) => channel === "OAS" || k !== "their_customers");
  const r = await askJson<{ sheet?: Record<string, any>; research_questions?: string[] }>(env, {
    episode: `icp:${channel}`, what: "ICP sheet draft", model: env.MODEL_CHECK, maxTokens: 6500,
    system: `${stabilityRules(channel)}

You are the ICP sheet drafter for ${channel}. The founder described one sub-niche of their audience. Draft its ICP sheet using the founder's Stability & Existence formula. Write what the founder said as "founder". Everything you infer is "hypothesis", phrased so research can check it.
Start from the reality this person lives in, not from what ${channel} sells.
Fields:
WHO: icp · niche · sub_niche (the situation that sets them apart) · maturity (OAS: revenue stage, team, channels, budget readiness; PGS: qualification, year, scores stage, funding situation)
REALITY: current_existence · current_stability (already established) · stability_dependency (what keeps it working) · desired_stability (what next; it may be to keep what they have) · objective: protect | maintain | elevate (say for which area; it can be protect in one, elevate in another)
DECISION: decides (owner alone, partner, family, parent and student) · influences (dealer, CA, agent, friends abroad, seniors) · trust (what makes them trust a source)
DRIVERS: threats · pain_points · human_desires (1–3 from: security, wealth, freedom, recognition, status, belonging, achievement, confidence, happiness, show-off, control, growth) · stability_fomo (what they could lose) · opportunity_fomo (what they could miss)
THINKING: existing_knowledge (what they already know that is valid) · existing_beliefs (what they think works) · existing_patterns (what they do today) · failed_patterns (what they tried that didn't work)
MISSING: knowledge_gaps (2–4 candidates) · missing_patterns (2–4 candidates, each a usable method) · execution_barriers
OUTCOME: achievement (success in their own terms) · recognition (whose approval matters, if anyone) · higher_stability (what becomes possible next)
DISTRIBUTION: distribution (where they look for patterns today: platform → mechanism → community → trusted source, for example dealer WhatsApp groups, YouTube, Reddit, agents, seniors abroad) · audience_language (words and questions they likely use; hypothesis until research finds them)
DEEP ICP (V2): pain_logline (one line: what they want and can't yet do, built from a desire, never "they struggle") · pillar (exactly one of the channel's desire pillars listed in the channel text; if none is listed, leave it out) · desire_intensity (casual | active | urgent, and the sign that says so) · exposure (how much of this topic they already see: ads, content, peers, sales calls) · budget (money and time they can spend, only what the founder said or a hypothesis marked as such) · buying_motivation (what makes them pay: gain, protect, status, fear of missing out as opportunity) · decision_journey (5–8 thoughts they go through before buying, one per line, in their own order, for example: they notice a change · they want to benefit · they learn what they know · they explore options · they try something · they feel unsure · they look for expertise · they decide). Write a journey step as founder only if the founder described it; otherwise it is a hypothesis. Never invent a quote or a figure here.
${channel === "OAS" ? "THEIR CUSTOMERS (kept separate): their_customers: who buys from them and how those buyers decide\n" : ""}Keep each value to one or two plain lines. Don't diagnose them or tell them how they feel. Don't make them a beginner unless the founder said so. Never invent numbers, names or quotes; if the founder gave none, leave numbers out.
Return JSON {"sheet": {field: {"value": "...", "status": "founder"|"hypothesis"}}, "research_questions": ["what to check, max 8"]} using exactly these field keys: ${keys.join(", ")}.`,
    user: `${chText}\n\nSub-niche: ${f.name}\n\nThe founder's description:\n${f.about}`,
  });
  // A fresh draft can only be "founder" or "hypothesis": observed and verified come from research, never from a draft.
  const fields = cleanFields(r.sheet);
  for (const v of Object.values(fields)) if (v.status !== "founder") v.status = "hypothesis";
  if (channel !== "OAS") delete fields.their_customers;
  return { name: f.name, fields, language: [] as string[], questions: strList(r.research_questions, 8) };
}

/* ---------- 3. ICP Reality card (spec stage 3, Haiku) ---------- */
/** The card's fields, in the order the founder reads them. `from` says which sheet field a value may draw from. */
export const CARD_FIELDS: [key: string, label: string][] = [
  ["current_existence", "Current existence"], ["current_stability", "Current stability"], ["desired_stability", "Desired stability"],
  ["objective", "Objective"], ["fomo", "FOMO"], ["existing_pattern", "Existing pattern"], ["valid_part", "Valid part"],
  ["knowledge_gap", "Knowledge gap"], ["candidate_pattern", "Candidate pattern"], ["desire", "Desire"], ["higher_stability", "Higher stability"],
  // V2 (P3): the channel pillar this episode serves, the 3-5 thoughts of the sheet's decision journey that matter here,
  // and where the script starts: from the headline, or solution-first (what an offer makes possible, and for whom).
  ["pillar", "Pillar"], ["journey", "Journey (this episode)"], ["start", "Start from"],
];
/** The sheet fields each card field may take its status from. Citing any other field gives "hypothesis". */
const CARD_FROM: Record<string, string[]> = {
  current_existence: ["current_existence"], current_stability: ["current_stability", "stability_dependency"],
  desired_stability: ["desired_stability"], objective: ["objective"], fomo: ["stability_fomo", "opportunity_fomo"],
  existing_pattern: ["existing_patterns", "existing_beliefs"], knowledge_gap: ["knowledge_gaps", "missing_patterns"],
  desire: ["human_desires"], higher_stability: ["higher_stability", "achievement"], pillar: ["pillar"], journey: ["decision_journey"],
};
export type CardRow = { id: string; key: string; value: string; status: IcpStatus | "conclusion"; from: string };
export type IcpCard = { sheetId: number | null; sheetName: string; rows: CardRow[]; split: string; none: string; failed?: boolean; at: number };

/** Builds the card for one episode. `pick` is the sheet the founder chose (meta.icp); without one, the desk picks
 *  from the channel's sheets, or says none fits. Each value's status is the status of the sheet field it came from:
 *  the card can never claim more certainty than the sheet has. */
export async function icpCard(env: Env, a: { episode: string; channel: string; chText: string; epText: string; pick?: number | null }): Promise<IcpCard> {
  const all = await listSheets(env, a.channel);
  const chosen = a.pick ? all.find((s) => s.id === Number(a.pick)) : undefined;
  const offered = chosen ? [chosen] : all.slice(0, 6);
  const empty = (none: string): IcpCard => ({ sheetId: chosen?.id ?? null, sheetName: chosen?.name ?? "", rows: [], split: "", none, at: Date.now() });
  if (!offered.length) return empty(`${a.channel} has no ICP sheets yet. Add one in the channel profile's ICP Library, then make the card again.`);
  const r = await askJson<{ sheet?: number | null; none?: string; fields?: Record<string, { value?: string; from?: string }>; split?: string }>(env, {
    episode: a.episode, what: "ICP Reality card", model: env.MODEL_CHECK, maxTokens: 2500,
    system: `${stabilityRules(a.channel)}

You are the ICP Reality desk. The episode starts from the founder's headline and their context (an Airtable row field that is missing is "unknown", never invented).
${chosen ? "The founder picked the ICP sheet below. If it truly doesn't fit this headline, say so in \"none\" and why." : "Pick the ICP sheet this episode serves (or say none fits and why, in \"none\")."} Then narrow it to this one episode:
- current_existence, current_stability, desired_stability: the sheet's lines, narrowed to this episode
- objective: protect | maintain | elevate (one), and in which area
- fomo: stability | opportunity | none, with the sheet line that supports it
- existing_pattern: the ONE thing they already do that this episode meets (quote the sheet)
- valid_part: what is genuinely right about it (the script will agree with it)
- knowledge_gap: the ONE missing relationship or dimension
- candidate_pattern: the method the headline points to (a candidate only; the Pattern Builder develops and tests it later)
- desire: the ONE human desire that makes the gain matter
- higher_stability: what opens up after
- pillar: the ONE desire pillar of the channel (listed in the channel text) this episode serves; if the sheet has a "pillar" line, narrow it
- journey: the 3-5 thoughts from the sheet's decision_journey that this episode meets, in order, one per line. Open with what they already know and have achieved, never their pain. If the sheet has no decision_journey, say "no journey on the sheet yet" and cite no field
- start: "headline" (the usual) or "solution-first: what <offer from the channel's offer catalog> makes possible, and for whom". Choose solution-first only when the headline or the founder's context points at an offer; never invent an offer
One ICP, one sub-niche, one gap, one method. If the headline needs two, say so in "split" and suggest the split.
Use only what the sheet says. For every field give "from": the sheet field key the value comes from (for example "existing_patterns"). Narrow the sheet line; never add to it. If you add anything the sheet doesn't say, cite no field. Keep each value to one or two plain lines.
Return JSON {"sheet": the sheet id number or null, "none": "" or why no sheet fits, "fields": {field: {"value": "...", "from": "sheet field key"}}, "split": ""}.`,
    user: `${a.chText}\n\n${a.epText}\n\n${offered.map(sheetText).join("\n\n")}`,
  });
  // Only a sheet the model was shown counts; with the founder's pick, the model's only other answer is "none".
  const sheet = chosen ?? offered.find((s) => s.id === Number(r.sheet)) ?? (offered.length === 1 ? offered[0] : undefined);
  if (!sheet || str(r.none)) return { ...empty(str(r.none) || "The desk didn't pick a sheet."), sheetId: sheet?.id ?? null, sheetName: sheet?.name ?? "" };
  const rows = CARD_FIELDS.flatMap(([key, label]) => {
    const f = r.fields?.[key], value = str(f?.value, 600);
    if (!value) return [];
    const from = (CARD_FROM[key] ?? []).includes(str(f?.from, 40)) ? str(f?.from, 40) : "";
    // The candidate pattern is always a hypothesis; the valid part is our conclusion; everything else carries its source's status.
    const status: CardRow["status"] = key === "candidate_pattern" ? "hypothesis" : key === "valid_part" ? "conclusion" : from && sheet.fields[from] ? sheet.fields[from].status : "hypothesis";
    return [{ id: label, key, value, status, from }];
  });
  return { sheetId: sheet.id, sheetName: sheet.name, rows, split: str(r.split, 600), none: "", at: Date.now() };
}
