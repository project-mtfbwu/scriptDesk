// The reuse libraries (Stability pipeline, phase 6; spec "Libraries (Cloudflare)" and "Research-heavy, in your setup").
// "Research once, deeply, then reuse." Four D1 tables, one job each:
// - evidence_items: every source item the founder kept when they OK'd the dossier (the Mechanism desk reads it)
// - case_library:   the Case hunter cases the founder kept (the Case hunter reads it)
// - metric_library: the KPI desk's metrics and test tool, read from the platform's own pages (the KPI desk reads it)
// - pattern_library: the pattern the founder approved at "you1" (the Pattern Builder reads it, as reference only)
//
// Rows are written ONLY from founder-approved data, at three moments, by code (no model call):
// - the dossier's OK (the Angle step runs the Pattern Builder in Stability mode only after it): kept evidence, cases, KPI
// - the pattern's approval (the Story desk runs only after it): the approved pattern
// - the episode's final approval: all of it again, so a later re-approval is caught (every write is an upsert)
// De-duplicated per channel by source URL plus claim. A row the founder removed on the Library screen stays removed.
//
// Reading: a desk gets the closest rows for its channel (never its own episode's), each with its checked date. A row
// older than the freshness window (a channel setting, 6 months by default) is "re-check": the desk re-reads its page
// when that's cheap (the page cache, or one plain fetch; at most 3 a desk), and only a confirmed row counts as fresh.
// A stale row that can't be confirmed is offered as a lead only. Library items still go through every honesty check
// of the desk that uses them, and still get an E-id in the episode's register.

import { getEpisode, getOutput } from "./store";
import { keptBy, snapOf, type Snap } from "./desks2";
import { approvedPatternMd, type Pattern } from "./pattern";
import { Reader } from "./reader";
import type { Register } from "./evidence";
import type { IcpCard } from "./icp";
import { hostOf } from "./util";

export const LIB_TABLES = ["evidence_items", "case_library", "metric_library", "pattern_library"] as const;
export type LibTable = (typeof LIB_TABLES)[number];
export const FRESH_MONTHS = 6;
const DAY = 24 * 60 * 60 * 1000;
const RECHECKS = 3;

/** The freshness window in months (Library setting `freshMonths` in the channel profile; 6 by default, 1–36). */
export const freshMonths = (ch: Record<string, any> | null | undefined) => Math.max(1, Math.min(36, Math.round(Number(ch?.freshMonths) || FRESH_MONTHS)));
export const freshDays = (ch: Record<string, any> | null | undefined) => freshMonths(ch) * 30;
export const today = () => new Date().toISOString().slice(0, 10);
export const isFresh = (checked: string, days: number) => /^\d{4}-\d{2}-\d{2}/.test(checked) && Date.now() - Date.parse(`${checked.slice(0, 10)}T00:00:00Z`) <= days * DAY;

const str = (v: unknown, max = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const squash = (t: unknown) => String(t ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The same URL key the register uses: host + path (+ query), no "www.". */
export function urlKey(raw: unknown): string {
  try { const u = new URL(String(raw ?? "").match(/https?:\/\/\S+/)?.[0] ?? ""); return u.hostname.replace(/^www\./, "").toLowerCase() + u.pathname.replace(/\/$/, "") + u.search; } catch { return ""; }
}
/** De-duplication key: the source URL plus the claim. */
export const dedupeKey = (url: unknown, claim: unknown) => `${urlKey(url)}|${squash(claim).slice(0, 80)}`;

/* ---------- Relevance: plain word overlap (D1 only; no embedding call, $0) ---------- */
const STOP = new Set("that this with your their they them from have what when where which will would could should about into than then there these those were been being also only just very more most much many some such each other over under after before because while does doing done make made like your yours ours ourselves http https www com".split(" "));
export const terms = (t: unknown) => new Set(squash(t).split(" ").filter((w) => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)));
/** How many of the query's words the row shares, plus 2 when it comes from the same ICP sheet. */
export function score(q: Set<string>, rowText: string, sameSheet = false): number {
  let n = 0; for (const w of terms(rowText)) if (q.has(w)) n++;
  return n + (sameSheet ? 2 : 0);
}

/* ---------- Reading the libraries (desks call these before searching) ---------- */
export type LibRow = Record<string, any> & { id: number; checked: string; url: string; fresh: boolean; recheck?: boolean; rechecked?: boolean };
type Find = { channel: string; episode: string; sheet?: number | null; about: string; days: number; n: number; min?: number; where?: string; binds?: unknown[] };

async function find(env: Env, table: LibTable, f: Find, text: (r: Record<string, any>) => string): Promise<LibRow[]> {
  try {
    const { results } = await env.DB.prepare(`SELECT * FROM ${table} WHERE channel = ? AND removed = 0 AND episode != ?${f.where ? ` AND ${f.where}` : ""} ORDER BY id DESC LIMIT 400`)
      .bind(f.channel, f.episode, ...(f.binds ?? [])).all<Record<string, any>>();
    const q = terms(f.about);
    return results.map((r) => ({ r, s: score(q, text(r), f.sheet != null && r.sheet === f.sheet) }))
      .filter((x) => x.s >= (f.min ?? 2)).sort((a, b) => b.s - a.s || b.r.id - a.r.id).slice(0, f.n)
      .map(({ r }) => ({ ...r, fresh: isFresh(r.checked, f.days) } as LibRow));
  } catch (e) {
    // Migration 0016 not applied yet (or no D1): the desk simply searches as before.
    console.warn("library read", table, String(e).slice(0, 120));
    return [];
  }
}

/** Re-checks stale rows when it's cheap: the page cache, else ONE plain fetch (no browser, no search), at most 3 per
 *  call. A row whose words are still on the page gets the page's date as its new checked date and counts as fresh;
 *  otherwise it stays "re-check" and the desk treats it as a lead only. */
export async function recheck(env: Env, table: LibTable, rows: LibRow[], days: number, probe: (r: LibRow) => string): Promise<LibRow[]> {
  const stale = rows.filter((r) => !r.fresh).slice(0, RECHECKS);
  if (!stale.length) return rows;
  const reader = new Reader(env, "", { browserAttempts: 0, cache: { days } });
  try {
    await Promise.all(stale.map(async (r) => {
      const words = squash(probe(r));
      const page = words.length >= 3 ? await reader.read(r.url, 12000) : null;
      if (page?.text && (" " + squash(page.text) + " ").includes(" " + words + " ")) {
        const day = page.cached || today();
        await env.DB.prepare(`UPDATE ${table} SET checked = ?, updated_at = datetime('now') WHERE id = ?`).bind(day, r.id).run().catch(() => {});
        Object.assign(r, { checked: day, fresh: isFresh(day, days), rechecked: true });
      } else r.recheck = true;
    }));
  } finally { await reader.close(); }
  for (const r of rows) if (!r.fresh) r.recheck = true;
  return rows;
}

export const libraryCases = (env: Env, f: Omit<Find, "n"> & { n?: number }) => find(env, "case_library", { n: 3, ...f },
  (r) => `${r.brand} ${r.name} ${r.changed} ${r.tool} ${r.result} ${r.pattern} ${r.subniche}`).then((rows) => recheck(env, "case_library", rows, f.days, (r) => r.quote)); // no stored quote: stays a lead (QC M3)
// Metrics belong to the channel's platforms, not to a topic: every one is a candidate (closest and newest first); the
// KPI desk still keeps only what its own platform's pages name.
export const libraryMetrics = (env: Env, f: Omit<Find, "n"> & { n?: number }) => find(env, "metric_library", { n: 6, min: 0, ...f },
  (r) => `${r.platform} ${r.name} ${r.place} ${r.tells} ${r.step}`).then((rows) => recheck(env, "metric_library", rows, f.days, (r) => r.name));
export const libraryEvidence = (env: Env, f: Omit<Find, "n"> & { n?: number; types: string[] }) => find(env, "evidence_items",
  { n: 5, ...f, where: `evidence_type IN (${f.types.map(() => "?").join(",")}) AND excerpt != ''`, binds: f.types },
  (r) => `${r.claim} ${r.excerpt} ${r.proves} ${r.subniche}`).then((rows) => recheck(env, "evidence_items", rows, f.days, (r) => r.excerpt));
/** Patterns are the founder's own approved methods, not pages: nothing to re-check. */
export const libraryPatterns = (env: Env, f: Omit<Find, "n"> & { n?: number }) => find(env, "pattern_library", { n: 2, ...f },
  (r) => `${r.name} ${r.gap} ${r.summary} ${r.subniche}`);

/** A library row as a search result the desk reads like any other (its title says where it came from). */
export const libHit = (r: LibRow, title: string, snippet: string) => ({ title: `${title} (from library, checked ${r.checked}${r.fresh ? "" : ", re-check"})`, url: r.url, snippet, date: r.checked });

/* ---------- Writing the libraries (founder-approved data only) ---------- */
type Approved = { written: Written; env: Env; ep: { key: string; channel: string; meta: Record<string, any> }; snap: Snap; reg: Register | null; outs: Record<string, any>; sheet: number | null; subniche: string; pattern: string };

async function approvedOf(env: Env, key: string, snap?: Snap): Promise<Approved | null> {
  const ep = await getEpisode(env, key);
  if (!ep || !(ep.meta as any)?.stability) return null;
  const s = snap ?? await snapOf({ env, ep, ch: {}, note: "", get: (d) => getOutput(env, key, d) });
  const desks = ["evidence", "brief", "data", "buyer", "pain", "fact", "case", "official", "counter", "angle"];
  const outs = Object.fromEntries(await Promise.all(desks.map(async (d) => [d, await getOutput<any>(env, key, d)] as const)));
  const card = outs.brief?.icp as IcpCard | undefined;
  const sheet = Number((ep.meta as any).icp) || card?.sheetId || null;
  const subniche = str(card?.rows?.find((x) => x.key === "sub_niche")?.value || card?.sheetName || "", 200);
  const pattern = str(card?.rows?.find((x) => x.key === "candidate_pattern")?.value || outs.case?.hunter?.candidate || "", 400);
  return { written: {}, env, ep, snap: s, reg: outs.evidence, outs, sheet, subniche, pattern };
}

/** What one harvest pass wrote, per table (the dedupe keys), so the final approval can hide what's no longer kept. */
type Written = Partial<Record<LibTable, string[]>>;
const upsert = async (a: Approved, table: LibTable, row: Record<string, unknown>) => {
  const env = a.env;
  const cols = Object.keys(row);
  // A re-harvest refreshes the row's content and date and brings back a row an earlier final approval hid (removed = 2,
  // QC I3), but never a row the founder removed (removed = 1).
  const set = cols.filter((c) => !["channel", "dedupe"].includes(c)).map((c) => `${c} = excluded.${c}`).join(", ");
  const r = await env.DB.prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) ON CONFLICT (channel, dedupe) DO UPDATE SET ${set}, removed = 0, updated_at = datetime('now') WHERE ${table}.removed IN (0, 2)`)
    .bind(...cols.map((c) => row[c] ?? null)).run();
  (a.written[table] ??= []).push(String(row.dedupe));
  return r.meta.changes ? 1 : 0;
};

/** The dossier's kept evidence, kept cases and the KPI block. Only after the founder OK'd the dossier (snap.dos). */
async function harvestResearch(a: Approved): Promise<{ evidence: number; cases: number; metrics: number }> {
  const n = { evidence: 0, cases: 0, metrics: 0 };
  if (!(a.snap as any).dos?.md || !a.reg) return n;
  const keep = keptBy(a.snap, a.outs.fact?.facts);
  const base = { channel: a.ep.channel, episode: a.ep.key, sheet: a.sheet, subniche: a.subniche };
  // Verbatim words on the page, where the desk kept them, so a stale row can be re-checked later.
  const mech = [...(a.outs.data?.mechanism?.support ?? []), ...(a.outs.data?.mechanism?.against ?? [])];
  const pain = new Map<string, any>((a.outs.pain?.pain ?? []).map((x: any) => [x.id, x]));
  const facts = new Map<string, any>((a.outs.fact?.facts ?? []).map((x: any) => [x.id, x]));
  for (const x of a.reg.items) {
    if (x.status !== "active" || (x.ref && !keep(x.kind, x.ref))) continue;
    if (x.type === "illustration" || x.type === "hypothesis" || x.kind === "refs") continue; // a comparison teaches; it isn't evidence
    if (x.kind === "leads" || x.kind === "kpi") continue; // their own libraries, below
    // "Research once, deeply" (QC M4): buyer rows are never opened (snippets and inferences), and a fact counts only
    // once the Fact checker verified it on its page.
    if (x.kind === "buyer" || (x.kind === "facts" && facts.get(x.ref)?.status !== "Verified")) continue;
    // An excerpt (page words a later desk can match) only where the page was opened (QC B1): a Mechanism item that
    // isn't a lead, a pain quote "Found in real posts". Anything else is stored without one, so no desk reads it as a page.
    const m = x.kind === "mechanism" ? mech.find((m: any) => urlKey(m.src) === urlKey(x.url) && str(m.claim, 400) === x.finding) : null;
    const excerpt = m && !m.lead && m.opened !== false ? str(m.excerpt, 400)
      : x.kind === "pain" && pain.get(x.ref)?.status === "Found in real posts" ? str(pain.get(x.ref)?.words, 400) : "";
    n.evidence += await upsert(a, "evidence_items", { ...base, eid: x.id, kind: x.kind, url: x.url, source: x.source, evidence_type: x.type, claim: x.finding, excerpt, proves: x.supports, doesnt_prove: x.doesnt_support, grp: x.group ?? "", checked: x.lib || x.checked, dedupe: dedupeKey(x.url, x.finding) });
  }
  // Cases: the Case hunter's rows (they carry a class) that the founder kept, with their register id.
  for (const r of a.outs.case?.mentions?.rows ?? []) {
    // Only cases whose page was opened, tier 1–3 ("Original"), never a lead or a vendor claim (QC B1, M4).
    if (!r.class || !keep("leads", r.id) || r.origin !== "Original" || Number(r.tier) > 3) continue;
    const x = a.reg.items.find((i) => i.kind === "leads" && i.ref === r.id && i.status === "active");
    if (!x) continue;
    n.cases += await upsert(a, "case_library", { ...base, pattern: a.pattern, eid: x.id, url: x.url, source: hostOf(x.url), brand: str(r.brand, 200), name: str(r.name, 300), class: r.class, tier: Number(r.tier) || 4, evidence_type: x.type, changed: str(r.changed), tool: str(r.tool, 300), result: str(r.result), other_changes: str(r.other_changes), quote: str(r.quote, 300), country: str(r.country, 80), proves: x.supports, doesnt_prove: x.doesnt_support, checked: x.lib || x.checked, dedupe: dedupeKey(x.url, `${r.brand} ${r.changed}`) });
  }
  // The KPI block: read only from the platform's own pages, and always part of a Stability dossier.
  const k = a.outs.official?.kpi;
  const kid = (src: string, name: string) => a.reg!.items.find((i) => i.kind === "kpi" && urlKey(i.url) === urlKey(src) && i.finding.startsWith(`${name}:`) && i.status === "active");
  for (const m of k?.metrics ?? []) {
    const x = kid(m.src, m.name); if (!x) continue;
    n.metrics += await upsert(a, "metric_library", { channel: a.ep.channel, episode: a.ep.key, eid: x.id, platform: str(k.platform, 80), item: "metric", name: str(m.name, 200), place: str(m.where, 300), tells: str(m.tells), step: str(m.step, 40), url: x.url, source: x.source, evidence_type: x.type, proves: x.supports, doesnt_prove: x.doesnt_support, checked: x.lib || x.checked, dedupe: dedupeKey(x.url, m.name) });
  }
  const ex = k?.experiment, xe = ex?.src ? kid(ex.src, ex.name) : null;
  if (ex && xe) n.metrics += await upsert(a, "metric_library", { channel: a.ep.channel, episode: a.ep.key, eid: xe.id, platform: str(k.platform, 80), item: "experiment", name: str(ex.name, 200), place: str(ex.eligibility, 300), tells: str(ex.tests), step: "", url: xe.url, source: xe.source, evidence_type: xe.type, proves: xe.supports, doesnt_prove: xe.doesnt_support, checked: xe.lib || xe.checked, dedupe: dedupeKey(xe.url, ex.name) });
  return n;
}

/** The pattern the founder approved at "you1", in their words. Only when the approval is current. */
async function harvestPattern(a: Approved): Promise<number> {
  const P = a.outs.angle?.pattern as Pattern | undefined, md = approvedPatternMd(a.snap, P);
  if (!P || !md) return 0;
  const ids = [...new Set([...md.matchAll(/\bE\d{3,4}\b/g)].map((m) => m[0]))];
  const sources = ids.flatMap((id) => { const x = a.reg?.items.find((i) => i.id === id); return x ? [{ eid: id, url: x.url, type: x.type }] : []; });
  const approved = (a.snap as any).approvedPattern;
  return upsert(a, "pattern_library", { channel: a.ep.channel, episode: a.ep.key, name: str(approved?.name || P.pattern_name, 200), gap: str(P.knowledge_gap, 800), summary: str(P.summary, 1200), md: md.slice(0, 20000), sources: JSON.stringify(sources), url: sources[0]?.url ?? "", evidence_type: "our strategic conclusion", proves: "a method the founder approved for this sub-niche", doesnt_prove: "that it works for another sub-niche or gives a result: a proposed method, not a proven sequence", sheet: a.sheet, subniche: a.subniche, checked: today(), dedupe: `episode:${a.ep.key}` });
}

/** What was approved, into the libraries. `what`: "research" (dossier OK), "pattern" (pattern approved), or "all"
 *  (the final approval). Never throws: a library failure never fails a desk or an approval. */
export async function harvest(env: Env, key: string, what: "research" | "pattern" | "all", snap?: Snap): Promise<string> {
  try {
    const a = await approvedOf(env, key, snap);
    if (!a) return "";
    const r = what !== "pattern" ? await harvestResearch(a) : { evidence: 0, cases: 0, metrics: 0 };
    const p = what !== "research" ? await harvestPattern(a) : 0;
    const written = a.written;
    // The final approval is the founder's last word on what was kept (QC I3): this episode's rows that weren't written
    // in this pass are hidden (removed = 2; a later re-keep brings them back). Only for the parts that ran: the research
    // tables need the dossier OK and the register, the pattern table a current approval.
    let hidden = 0;
    if (what === "all") {
      const ran: LibTable[] = [...((a.snap as any).dos?.md && a.reg ? ["evidence_items", "case_library", "metric_library"] as LibTable[] : []), ...(approvedPatternMd(a.snap, a.outs.angle?.pattern) ? ["pattern_library"] as LibTable[] : [])];
      for (const t of ran) {
        const keys = written[t] ?? [];
        const res = await env.DB.prepare(`UPDATE ${t} SET removed = 2, updated_at = datetime('now') WHERE channel = ? AND episode = ? AND removed = 0${keys.length ? ` AND dedupe NOT IN (${keys.map(() => "?").join(", ")})` : ""}`)
          .bind(a.ep.channel, a.ep.key, ...keys).run();
        hidden += res.meta.changes ?? 0;
      }
    }
    return `library: ${r.evidence} evidence, ${r.cases} cases, ${r.metrics} metrics, ${p} pattern${hidden ? `, ${hidden} no longer kept` : ""}`;
  } catch (e) {
    console.warn("library harvest", key, what, String(e).slice(0, 200));
    return "";
  }
}

/* ---------- The Library screen ---------- */
const SHOW: Record<LibTable, string> = {
  evidence_items: "id, episode, eid, kind, url, source, evidence_type, claim, excerpt, proves, doesnt_prove, grp, subniche, checked",
  case_library: "id, episode, eid, url, source, brand, name, class, tier, evidence_type, changed, tool, result, other_changes, quote, country, proves, doesnt_prove, pattern, subniche, checked",
  metric_library: "id, episode, eid, platform, item, name, place, tells, step, url, source, evidence_type, proves, doesnt_prove, checked",
  pattern_library: "id, episode, name, gap, summary, md, sources, url, evidence_type, proves, doesnt_prove, subniche, checked",
};
export async function listLibrary(env: Env, channel: string, days: number) {
  const out: Record<string, unknown[]> = {};
  for (const t of LIB_TABLES) {
    try {
      const { results } = await env.DB.prepare(`SELECT ${SHOW[t]} FROM ${t} WHERE channel = ? AND removed = 0 ORDER BY id DESC LIMIT 300`).bind(channel).all<Record<string, any>>();
      out[t] = results.map((r) => ({ ...r, fresh: t === "pattern_library" || isFresh(r.checked, days) }));
    } catch { return null; } // migration 0016 not applied yet
  }
  return out;
}
/** The founder's Remove: the row stays (so a later harvest can't bring it back) but no desk reads it again. */
export async function removeLibraryItem(env: Env, channel: string, table: string, id: number): Promise<boolean> {
  if (!(LIB_TABLES as readonly string[]).includes(table)) return false;
  const r = await env.DB.prepare(`UPDATE ${table} SET removed = 1, updated_at = datetime('now') WHERE channel = ? AND id = ? AND removed = 0`).bind(channel, id).run();
  return !!r.meta.changes;
}
