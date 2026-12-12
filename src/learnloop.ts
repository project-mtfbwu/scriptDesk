// The learning loop (Stability pipeline, phase 6; spec stage 13). One job: after a Stability episode is approved (the
// final approval of its production edition), propose updates to the episode's ICP sheet from what the episode learned:
// new audience language, whether the knowledge gap was confirmed or contradicted, fields the kept evidence now supports,
// and new questions for future episodes. It PROPOSES only: every proposal waits in the ICP Library until the founder
// accepts or dismisses it, and nothing is applied automatically.
//
// The model only reads and points; code decides, the same way the ICP researcher (phase 2) does:
// - only evidence the founder kept in this episode can be cited (active register items, Use cards)
// - a language phrase must be word for word in a kept "observed behaviour" item whose page was opened and whose group
//   is explicit (QC I2: never a buyer row, a snippet-only pain quote or an ungrouped item)
// - a status rises only from kept "observed behaviour" items (1–2 distinct pages: observed once; 3+: observed
//   repeatedly), never to Verified, never down, and never on a founder field; the owner's and their customers'
//   evidence never mix (OAS)
// - a contradicted gap becomes a conflict on the sheet (the founder resolves it as before), never a rewrite
// Cost: ONE Haiku call (exact room, no JSON retry), under a $0.03 worst-case cap.

import { complete, parseJson } from "./ai";
import { estimateUsd } from "./icpresearch";
import { ICP_FIELDS, ICP_STATUS, getSheet, saveSheet, stabilityRules, type IcpCard, type IcpEvidence, type IcpSheet, type IcpStatus } from "./icp";
import { keptCard } from "./stability";
import { keptBy, snapOf, type Snap } from "./desks2";
import { approvedPatternMd } from "./pattern";
import { getEpisode, getOutput } from "./store";
import type { EvItem, Register } from "./evidence";

export const LEARN_CAP = 0.03;
const MAX_OUT = 2500;
const FIELD_KEYS = new Set(ICP_FIELDS.map(([k]) => k));
const RANK: Record<string, number> = { hypothesis: 0, observed_once: 1, observed_repeatedly: 2, verified: 3, founder: 9 };

const str = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const squash = (t: unknown) => String(t ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const contains = (text: string, words: string) => { const p = squash(words); return p.length >= 3 && (" " + squash(text) + " ").includes(" " + p + " "); };
const urlKey = (u: string) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/$/, ""); } catch { return ""; } };
const isObs = (x: EvItem) => x.type === "observed behaviour";

export type Proposal = { id?: number; channel: string; sheet: number; episode: string; kind: "language" | "gap" | "status" | "question"; field: string; current: string; proposed: string; status_to: string; evidence: (IcpEvidence & { eid: string })[]; why: string; state?: string; dedupe: string; sheet_name?: string; created_at?: string };

/** The status kept observed evidence supports: 1–2 distinct pages observed once, 3+ observed repeatedly. */
export const statusFrom = (items: EvItem[]): IcpStatus | "" => { const n = new Set(items.filter(isObs).map((x) => urlKey(x.url)).filter(Boolean)).size; return n >= 3 ? "observed_repeatedly" : n >= 1 ? "observed_once" : ""; };
/** The evidence the loop may count (QC I2): kept, its page opened, typed observed behaviour, and with an explicit group.
 *  `opened` holds the ids whose page was read; `aud` maps the countable audience items to their group. */
export type Basis = { opened: Set<string>; aud: Map<string, "owner" | "customer"> };
const evOf = (x: EvItem, b: Basis, quote?: string): IcpEvidence & { eid: string } => {
  const g = b.aud.get(x.id);
  return { eid: x.id, quote: str(quote || x.finding, 300), url: x.url, date: x.checked, platform: x.source, who: g === "customer" ? "their customer" : "", group: g === "customer" ? "B" : "A",
    // Its real kind: "audience" only for opened audience evidence (the ICP editor counts that kind toward Observed).
    kind: g ? "audience" : /official|platform/.test(x.type) ? "official" : /press/.test(x.type) ? "press" : "research",
    ...(b.opened.has(x.id) ? {} : { snippet: true }) } as IcpEvidence & { eid: string };
};

/** Which kept items had their page opened, and which of those are countable audience evidence, by group (QC I2):
 *  pain quotes "Found in real posts" (the Pain scout's roles are the ICP; on OAS a customer-like role is a customer),
 *  Mechanism items (only opened ones get an E-id) and KPI items are opened, cases only when "Original", facts only
 *  when Verified; buyer rows never (snippets and inferences). Audience = opened + observed behaviour + an explicit group
 *  (pain counts as its role's group); ungrouped items never count. */
export function basisOf(channel: string, items: EvItem[], o: { pain: any[]; cases: any[]; facts: any[] }): Basis {
  const pain = new Map(o.pain.map((x) => [x.id, x])), cases = new Map(o.cases.map((x) => [x.id, x])), facts = new Map(o.facts.map((x) => [x.id, x]));
  const opened = new Set<string>(), aud = new Map<string, "owner" | "customer">();
  for (const x of items) {
    const ok = x.kind === "pain" ? pain.get(x.ref)?.status === "Found in real posts" : x.kind === "mechanism" || x.kind === "kpi" ? true
      : x.kind === "leads" ? cases.get(x.ref)?.origin === "Original" : x.kind === "facts" ? facts.get(x.ref)?.status === "Verified" : false;
    if (!ok) continue;
    opened.add(x.id);
    if (!isObs(x)) continue;
    const g = x.group === "owner" || x.group === "customer" ? x.group
      : x.kind === "pain" ? (channel === "OAS" && /customer|buyer|shopper/i.test(String(pain.get(x.ref)?.who ?? "")) ? "customer" : "owner") : "";
    if (g) aud.set(x.id, g as "owner" | "customer");
  }
  return { opened, aud };
}

/** Turns the model's reply into proposals, by the rules above. Pure, so it can be tested. */
export function cleanProposals(raw: any, a: { channel: string; sheet: IcpSheet; episode: string; kept: Map<string, EvItem>; basis: Basis }): Proposal[] {
  const out: Proposal[] = [], sh = a.sheet, oas = a.channel === "OAS";
  const base = { channel: a.channel, sheet: sh.id, episode: a.episode };
  const ids = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map((x) => str(x, 8).toUpperCase()))].flatMap((id) => a.kept.get(id) ? [a.kept.get(id)!] : []);
  const cur = (k: string) => sh.fields[k] ? `${sh.fields[k].value} [${sh.fields[k].status}]` : "(empty)";
  const add = (p: Omit<Proposal, "channel" | "sheet" | "episode" | "dedupe">) => out.push({ ...base, ...p, dedupe: `${p.kind}|${p.field}|${squash(p.proposed).slice(0, 80)}|${p.status_to}` });
  // Language: exact words from a kept observed-behaviour item, not already on the sheet.
  const have = new Set(sh.language.map(squash));
  for (const l of (Array.isArray(raw?.language) ? raw.language : []).slice(0, 15)) {
    const phrase = str(l?.phrase, 200).replace(/^["“]|["”]$/g, ""), x = a.kept.get(str(l?.eid, 8).toUpperCase());
    const n = phrase.split(/\s+/).length;
    if (!x || !a.basis.aud.has(x.id) || n < 2 || n > 15 || !contains(x.finding, phrase) || have.has(squash(phrase))) continue;
    have.add(squash(phrase));
    add({ kind: "language", field: "", current: "", proposed: phrase, status_to: "", evidence: [evOf(x, a.basis, phrase)], why: `Said this way in ${x.id} (${x.source}).` });
  }
  // The gap: confirmed or contradicted only with kept evidence; "open" proposes nothing.
  const g = raw?.gap, gv = String(g?.verdict ?? "").toLowerCase(), gx = ids(g?.evidence);
  if ((gv === "confirmed" || gv === "refuted") && gx.length) {
    const f = sh.fields.knowledge_gaps, to = gv === "confirmed" ? statusFrom(gx.filter((x) => a.basis.aud.get(x.id) === "owner")) : "";
    const up = to && f && f.status !== "founder" && RANK[to] > (RANK[f.status] ?? 0) ? to : "";
    add({ kind: "gap", field: "knowledge_gaps", current: cur("knowledge_gaps"), proposed: gv, status_to: up, evidence: gx.slice(0, 6).map((x) => evOf(x, a.basis)), why: str(g?.why, 400) || (gv === "confirmed" ? "The kept evidence shows the gap." : "The kept evidence points the other way.") });
  }
  // Field statuses: only an upgrade, only from kept observed evidence of the right group, never a founder field.
  for (const fx of (Array.isArray(raw?.fields) ? raw.fields : []).slice(0, 10)) {
    const k = str(fx?.field, 40), f = sh.fields[k];
    if (!FIELD_KEYS.has(k) || !f || f.status === "founder" || (k === "their_customers" && !oas)) continue;
    // Never mixed (QC I2): the owner's fields only from the owner's opened words, their_customers only from customers'.
    const ev = ids(fx?.evidence).filter((x) => a.basis.aud.get(x.id) === (k === "their_customers" ? "customer" : "owner"));
    const to = statusFrom(ev);
    if (!to || RANK[to] <= (RANK[f.status] ?? 0)) continue;
    add({ kind: "status", field: k, current: cur(k), proposed: to, status_to: to, evidence: ev.slice(0, 6).map((x) => evOf(x, a.basis)), why: str(fx?.why, 400) });
  }
  // New questions for future episodes (new gaps, objections the pattern didn't answer): hypotheses, never findings.
  for (const q of (Array.isArray(raw?.questions) ? raw.questions : []).slice(0, 4)) {
    const t = str(q?.text, 300);
    if (t && !sh.questions.some((x) => squash(x) === squash(t))) add({ kind: "question", field: "", current: "", proposed: t, status_to: "", evidence: [], why: str(q?.why, 300) });
  }
  const seen = new Set<string>();
  return out.filter((p) => !seen.has(p.dedupe) && seen.add(p.dedupe));
}

const PROMPT = (channel: string) => `24P: Learning loop (Stability mode, after the episode was approved).
${stabilityRules(channel)}
The episode is approved. From the evidence the founder kept (below, with ids) and the approved pattern, propose updates to the episode's ICP sheet. The founder approves each before the sheet changes; propose only what the kept evidence shows.
- "language": exact phrases the audience used, copied word for word from an evidence line below, each with the id it comes from. Only from "observed behaviour" lines.
- "gap": was the knowledge gap on the card confirmed or contradicted by the kept evidence? "confirmed" | "refuted" | "open", with the ids that show it and one plain line why. When unsure, "open".
- "fields": sheet fields the kept observed evidence now supports (field key, ids, why). Code decides the status; never claim one. The owner's evidence and their customers' evidence never mix.
- "questions": up to 4 new knowledge gaps for future episodes, or objections the pattern didn't answer, as questions (hypotheses, never findings).
Never invent a phrase, an id or a finding. Plain American English.
Return JSON only: {"language": [{"phrase", "eid"}], "gap": {"verdict", "why", "evidence": ["E…"]}, "fields": [{"field", "evidence": ["E…"], "why"}], "questions": [{"text", "why"}]}.`;

/** Proposes the ICP sheet updates for one approved Stability episode and stores them (open). Never applies any. */
export async function proposeIcpUpdates(env: Env, key: string, snap?: Snap): Promise<{ ok: boolean; note: string; proposals: number }> {
  const ep = await getEpisode(env, key);
  if (!ep || !(ep.meta as any)?.stability) return { ok: false, note: "Not a Stability episode.", proposals: 0 };
  if ((ep.meta as any).stage !== "approved") return { ok: false, note: "Only approved episodes are learned from.", proposals: 0 };
  const get = <T,>(d: string) => getOutput<T>(env, key, d);
  const [brief, reg, fact, angle, painOut, caseOut] = await Promise.all([get<{ icp?: IcpCard }>("brief"), get<Register>("evidence"), get<any>("fact"), get<any>("angle"), get<any>("pain"), get<any>("case")]);
  const sheetId = Number((ep.meta as any).icp) || brief?.icp?.sheetId || 0;
  const sheet = sheetId ? await getSheet(env, ep.channel, sheetId) : null;
  if (!sheet) return { ok: false, note: "This episode has no ICP sheet in the library, so there's nothing to update.", proposals: 0 };
  const s = snap ?? await snapOf({ env, ep, ch: {}, note: "", get: (d) => getOutput(env, key, d) });
  const keep = keptBy(s, fact?.facts);
  const kept = new Map((reg?.items ?? []).filter((x) => x.status === "active" && (!x.ref || keep(x.kind, x.ref)) && x.type !== "illustration").map((x) => [x.id, x] as const));
  if (!kept.size) return { ok: true, note: "No kept evidence to learn from.", proposals: 0 };
  const basis = basisOf(ep.channel, [...kept.values()], { pain: painOut?.pain ?? [], cases: caseOut?.mentions?.rows ?? [], facts: fact?.facts ?? [] });
  const card = keptCard(brief?.icp, s);
  const evText = [...kept.values()].map((x) => `- [${x.id}] ${x.type}${basis.aud.has(x.id) ? ` · ${basis.aud.get(x.id) === "customer" ? "their customers" : "the owner"}` : ""}${basis.opened.has(x.id) ? "" : " · snippet or inference (not read on its page)"} · ${x.source}: ${x.finding}`).join("\n");
  const sys = PROMPT(ep.channel);
  const userOf = (n: number) => [`Episode ${key}: ${ep.title}`,
    `The ICP sheet "${sheet.name}" (status in brackets):\n${ICP_FIELDS.filter(([k]) => sheet.fields[k]?.value).map(([k]) => `- ${k} [${sheet.fields[k].status}]: ${sheet.fields[k].value}`).join("\n")}\n- language already on the sheet: ${sheet.language.join(" · ") || "(none)"}`,
    card.length ? `The ICP Reality card the founder approved:\n${card.map((x) => `- ${x.label} [${x.status}]: ${x.value}`).join("\n")}` : "",
    approvedPatternMd(s, angle?.pattern).slice(0, 6000),
    `The evidence the founder kept (cite only these ids):\n${evText.slice(0, n)}`].filter(Boolean).join("\n\n");
  let n = 30000, user = userOf(n);
  while (estimateUsd(env.MODEL_CHECK, sys.length + user.length, MAX_OUT, env.MODEL_CHECK) > LEARN_CAP && n > 3000) { n = Math.floor(n * 0.7); user = userOf(n); }
  if (estimateUsd(env.MODEL_CHECK, sys.length + user.length, MAX_OUT, env.MODEL_CHECK) > LEARN_CAP) return { ok: false, note: "Budget guard: too much to read under the cap. Nothing ran.", proposals: 0 };
  const r = await complete(env, { episode: key, what: "learning loop", model: env.MODEL_CHECK, maxTokens: MAX_OUT, exact: true, system: sys, user });
  const raw = r.cut ? null : parseJson<any>(r.text);
  if (!raw) return { ok: false, note: `The learning loop's answer ${r.cut ? "was cut off" : "wasn't valid JSON"}. Nothing was proposed.`, proposals: 0 };
  const props = cleanProposals(raw, { channel: ep.channel, sheet, episode: key, kept, basis });
  let saved = 0;
  for (const p of props) {
    const res = await env.DB.prepare("INSERT OR IGNORE INTO icp_proposals (channel, sheet, episode, kind, field, current, proposed, status_to, evidence, why, dedupe) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(p.channel, p.sheet, p.episode, p.kind, p.field, p.current, p.proposed, p.status_to, JSON.stringify(p.evidence), p.why, p.dedupe).run();
    saved += res.meta.changes ? 1 : 0;
  }
  return { ok: true, note: `${saved} proposal${saved === 1 ? "" : "s"} for "${sheet.name}" wait in the ICP Library.`, proposals: saved };
}

const fromRow = (r: Record<string, any>): Proposal => ({ ...r, evidence: (() => { try { return JSON.parse(r.evidence || "[]"); } catch { return []; } })() } as Proposal);
/** The open proposals of a channel, newest first. [] before migration 0016 is applied. */
export async function listProposals(env: Env, channel: string): Promise<Proposal[]> {
  try {
    const { results } = await env.DB.prepare("SELECT p.*, s.name AS sheet_name FROM icp_proposals p JOIN icp_sheets s ON s.id = p.sheet AND s.channel = p.channel WHERE p.channel = ? AND p.state = 'open' ORDER BY p.id DESC LIMIT 100").bind(channel).all<Record<string, any>>();
    return results.map(fromRow);
  } catch { return []; }
}

/** The founder's decision on one proposal. Accept applies it to the sheet (by the same rules, checked again now);
 *  Dismiss only closes it. */
export async function decideProposal(env: Env, channel: string, id: number, accept: boolean): Promise<{ sheet?: IcpSheet }> {
  const r = await env.DB.prepare("SELECT * FROM icp_proposals WHERE channel = ? AND id = ? AND state = 'open'").bind(channel, id).first<Record<string, any>>();
  if (!r) throw new Error("No such open proposal.");
  const p = fromRow(r);
  const close = (state: string) => env.DB.prepare("UPDATE icp_proposals SET state = ?, decided_at = datetime('now') WHERE id = ? AND state = 'open'").bind(state, id).run();
  if (!accept) { await close("dismissed"); return {}; }
  const sh = await getSheet(env, channel, p.sheet);
  if (!sh) throw new Error("The sheet is gone.");
  const ev = p.evidence.map(({ eid: _e, ...x }) => x);
  const addEv = (k: string) => { const f = sh.fields[k]; const urls = new Set((f.evidence ?? []).map((x) => `${x.url}|${squash(x.quote)}`)); f.evidence = [...(f.evidence ?? []), ...ev.filter((x) => !urls.has(`${x.url}|${squash(x.quote)}`))].slice(0, 12); };
  const raise = (k: string, to: string) => { const f = sh.fields[k]; if (to && (ICP_STATUS as readonly string[]).includes(to) && f.status !== "founder" && RANK[to] > (RANK[f.status] ?? 0)) f.status = to as IcpStatus; };
  if (p.kind === "language") { if (!sh.language.some((x) => squash(x) === squash(p.proposed))) sh.language = [...sh.language, p.proposed]; if (sh.language.length > 40) throw new Error("The sheet already has 40 phrases. Remove one first."); }
  else if (p.kind === "question") { if (!sh.questions.some((x) => squash(x) === squash(p.proposed))) { if (sh.questions.length >= 12) throw new Error("The sheet already has 12 research questions. Remove one first."); sh.questions = [...sh.questions, p.proposed]; } }
  else if (p.kind === "gap" && p.proposed === "refuted") {
    const f = sh.fields.knowledge_gaps;
    sh.conflicts = [...sh.conflicts, { field: "knowledge_gaps", current: f?.value ?? "", proposed: f?.value ?? "", why: `From ${p.episode}: ${p.why}`, evidence: ev }];
  } else {
    const f = sh.fields[p.field];
    if (!f) throw new Error("That field is empty on the sheet now. Dismiss this one.");
    if (f.status === "founder") throw new Error("That field is yours (Founder): the learning loop never changes it. Dismiss this one.");
    addEv(p.field); raise(p.field, p.status_to);
  }
  const sheet = await saveSheet(env, channel, sh);
  await close("accepted");
  return { sheet };
}

/** Everything a Stability episode's final approval teaches (phase 6), in the background of the approve route:
 *  the reuse libraries (all of it again; upserts), the founder's hook verdicts and corrections into journey memory,
 *  and the ICP sheet proposals. Each part fails alone and never touches the approval. Off mode: nothing runs. */
export async function afterApproval(env: Env, key: string, snap: Snap | undefined): Promise<void> {
  const ep = await getEpisode(env, key);
  if (!ep || !(ep.meta as any)?.stability) return;
  const { harvest } = await import("./libraries");
  const { examplesOf, saveExamples } = await import("./examples");
  const lib = await harvest(env, key, "all", snap);
  let ex = "";
  try {
    const struct = await getOutput<any>(env, key, "struct");
    const s = snap ?? await snapOf({ env, ep, ch: {}, note: "", get: (d) => getOutput(env, key, d) });
    const r = await saveExamples(env, ep.channel, key, examplesOf(key, s, struct?.hooks?.hooks ?? []));
    ex = `examples: ${r.saved}${r.indexed ? "" : " (not indexed)"}`;
  } catch (e) { console.warn("examples failed", key, String(e).slice(0, 160)); }
  const loop = await proposeIcpUpdates(env, key, snap).catch((e) => ({ note: `learning loop failed: ${String(e).slice(0, 160)}` }));
  console.log("stage 13", key, [lib, ex, loop.note].filter(Boolean).join(" · "));
}
