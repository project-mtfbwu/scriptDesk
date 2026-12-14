// The evidence register (spec "Evidence records"), Stability mode only. One job: give every sourced research item of
// an episode a stable id, E001, E002 …, with what it supports and what it doesn't. The ids are never renumbered or
// reused: a rerun keeps an item's id when the same card points at the same source, and an item that disappears is
// marked "gone", never deleted, so a script that cites it still resolves. The register is its own desk output
// ("evidence"), not a run step: DESK_IDS and progress are untouched. Script and dossier citations use [E001] next
// to the existing [F7] / [C2] tags.

import { getOutput, saveOutput } from "./store";
import { evidenceType } from "./stability";
import { hostOf } from "./util";

export type EvItem = {
  id: string; key: string; kind: string; ref: string; desk: string; url: string; source: string; type: string;
  finding: string; supports: string; doesnt_support: string; intervention?: string; other?: string; group?: string;
  checked: string; status: "active" | "gone";
  /** Phase 6: the item came from the channel's reuse library; the date its page was last checked there. */
  lib?: string;
  /** Research v2: what kind of source and where ("apparel survey, US"), whether it supports / contradicts / limits the method, the round it was found in and the follow-up question that led to it. */
  category?: string; stance?: string; round?: number; foundWhile?: string;
};
export type Register = { items: EvItem[]; next: number; at: number };
type Cand = Omit<EvItem, "id" | "checked" | "status">;

const str = (v: unknown, max = 400) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** Fact sources are stored as "host · url"; everything else as a url. */
const urlOf = (v: unknown) => String(v ?? "").match(/https?:\/\/\S+/)?.[0] ?? "";
function sourceKey(raw: string): string {
  try { const u = new URL(raw); return u.hostname.replace(/^www\./, "").toLowerCase() + u.pathname.replace(/\/$/, "") + u.search; } catch { return ""; }
}
const sig = (t: unknown) => String(t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 60);

/** Every sourced item in the episode's research outputs. Items with no source (hypotheses) get no evidence id. */
export function candidates(o: Record<string, any>): Cand[] {
  const out: Cand[] = [];
  const add = (kind: string, ref: string, desk: string, x: any, url: string, finding: unknown, extra: Partial<Cand> = {}) => {
    if (!url || !sourceKey(url)) return;
    out.push({ key: ref ? `${kind}:${ref}|${sourceKey(url)}` : `${kind}|${sourceKey(url)}|${sig(finding)}`, kind, ref, desk, url, source: hostOf(url),
      type: evidenceType(x?.evidence_type, true), finding: str(finding), supports: str(x?.proves), doesnt_support: str(x?.doesnt_prove), ...(x?.group ? { group: str(x.group, 20) } : {}),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(String(x?.library ?? "")) ? { lib: String(x.library) } : {}), ...extra });
  };
  for (const x of o.buyer?.editorial ?? []) add("problem", x.id, "buyer", x, urlOf(x.src), x.text);
  (o.buyer?.rows ?? []).forEach((r: any[], i: number) => {
    if (!Array.isArray(r) || r[21] === "archived") return;
    add("buyer", `B${i + 1}`, "buyer", { evidence_type: r[23], proves: r[24], doesnt_prove: r[25], group: r[22] }, urlOf(r[0]), r[1]);
  });
  for (const x of o.pain?.pain ?? []) add("pain", x.id, "pain", x, urlOf(x.src), x.words);
  for (const x of o.fact?.facts ?? []) if (!x.ask && x.status !== "Dropped") add("facts", x.id, "fact", x, urlOf(x.src), x.finding);
  for (const x of o.case?.mentions?.rows ?? []) add("leads", x.id, "case", x, urlOf(x.src), [x.name, x.result || x.snippet].filter(Boolean).join(": "),
    { ...(x.changed ? { intervention: str(x.changed) } : {}), ...(x.other_changes ? { other: str(x.other_changes) } : {}) });
  for (const x of [...(o.culture?.refs ?? []), ...(o.parallel?.parallels ?? [])]) add("refs", x.id, x.mode === "Parallel" ? "parallel" : "culture", x, urlOf(x.proof), `${x.name}: ${x.line ?? ""}`);
  for (const x of o.counter?.counter ?? []) add("counter", x.id, "counter", x, urlOf(x.src), x.says || x.text);
  const m = o.data?.mechanism;
  // Snippet-only mechanism items are leads, not evidence: no id (QC I3).
  for (const x of m?.support ?? []) if (!x.lead) add("mechanism", "", "data", x, urlOf(x.src), x.claim);
  for (const x of m?.against ?? []) if (!x.lead) add("mechanism", "", "data", { ...x, evidence_type: x.evidence_type || "counter-evidence" }, urlOf(x.src), x.claim);
  // Research v2 (P6): only records whose passage our code confirmed. No card, so no ref: like the Mechanism desk's items they are always kept.
  for (const x of o.research?.records ?? []) if (x.status === "verified") add("research", "", "research", { evidence_type: x.source_type, proves: x.population, doesnt_prove: x.doesnt_prove }, urlOf(x.url), x.claim,
    { category: str(x.category, 100), stance: str(x.stance, 12), round: Number(x.round) || 1, ...(x.found_while ? { foundWhile: str(x.found_while, 200) } : {}) });
  const k = o.official?.kpi;
  for (const x of k?.metrics ?? []) add("kpi", "", "official", { evidence_type: "platform documentation", proves: `what ${x.name} measures and where to find it`, doesnt_prove: "that the change will improve it", library: x.library }, urlOf(x.src), `${x.name}: ${x.tells ?? ""}`);
  if (k?.experiment?.src) add("kpi", "", "official", { evidence_type: "platform documentation", proves: "that the platform offers this test and who can use it", doesnt_prove: "that a test will win", library: k.experiment.library }, urlOf(k.experiment.src), `${k.experiment.name}: ${k.experiment.tests ?? ""}`);
  return out;
}

/** Gives new items the next free ids, keeps every old id, and marks missing items "gone". Pure, so it can be tested. */
export function assign(before: Register | null, cands: Cand[], day: string): Register {
  const reg: Register = { items: (before?.items ?? []).map((x) => ({ ...x })), next: before?.next ?? 1, at: Date.now() };
  const byKey = new Map(reg.items.map((x) => [x.key, x]));
  const seen = new Set<string>();
  for (const c of cands) {
    if (seen.has(c.key)) continue;
    seen.add(c.key);
    const old = byKey.get(c.key);
    if (old) { Object.assign(old, c, { status: "active" }); continue; }
    // A library item keeps the date its page was last checked, not today: it wasn't re-read for this episode.
    const item: EvItem = { ...c, id: `E${String(reg.next++).padStart(3, "0")}`, checked: c.lib || day, status: "active" };
    reg.items.push(item);
    byKey.set(c.key, item);
  }
  for (const x of reg.items) if (!seen.has(x.key)) x.status = "gone";
  return reg;
}

const RESEARCH_DESKS = ["data", "buyer", "pain", "fact", "case", "official", "culture", "parallel", "counter", "research"];

/** Rebuilds the episode's register from its research outputs. Called after a research desk saves, Stability mode only. */
export async function syncRegister(env: Env, key: string): Promise<Register> {
  const pairs = await Promise.all(RESEARCH_DESKS.map(async (d) => [d, await getOutput<any>(env, key, d)] as const));
  const before = await getOutput<Register>(env, key, "evidence");
  const reg = assign(before, candidates(Object.fromEntries(pairs)), new Date().toISOString().slice(0, 10));
  await saveOutput(env, key, "evidence", "09-evidence-register.json", reg);
  return reg;
}

/** E-ids whose card the founder skipped or removed: a citation of one is as rejected as the card itself. */
export function rejectedEvidence(reg: Register | null, rejected: Set<string>): string[] {
  return (reg?.items ?? []).filter((x) => x.ref && rejected.has(x.ref)).map((x) => x.id);
}

/** The register as a dossier section: the kept cards' evidence plus the Mechanism and KPI desks' sources. Built by
 *  code from the register, so no id or source is ever written by a model. */
export function registerMd(reg: Register | null, kept: (kind: string, ref: string) => boolean): string {
  const rows = (reg?.items ?? []).filter((x) => x.status === "active" && (!x.ref || kept(x.kind, x.ref)));
  if (!rows.length) return "";
  const by = (x: EvItem) => x.kind === "mechanism" ? "Mechanism desk" : x.kind === "kpi" ? "KPI desk" : x.kind === "research" ? "Research v2" : x.ref;
  return `## Evidence register\n${rows.map((x) => `- [${x.id}] ${x.stance === "contradicts" ? "CONTRADICTS · " : x.stance === "limits" ? "LIMIT · " : ""}${x.type}${x.category ? ` (${x.category})` : ""} · ${x.source} · ${by(x)}: ${x.finding}${x.intervention ? ` · changed: ${x.intervention}` : ""}${x.other ? ` · also changed: ${x.other}` : ""}${x.foundWhile ? ` · found while following up on: ${x.foundWhile}` : ""}${x.supports ? ` · supports: ${x.supports}` : ""}${x.doesnt_support ? ` · does not support: ${x.doesnt_support}` : ""} · ${x.lib ? `from library (checked ${x.lib})` : `checked ${x.checked}`} · ${x.url}`).join("\n")}`;
}
