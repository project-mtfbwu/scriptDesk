// Runs one desk for an episode and saves its file. Stage 1 desks are in desks.ts, stage 2 in desks2.ts.

import { noDraftStep, FILE, RUNNERS1, assertResearch2Handoff, checkClaims, excludesContent, type Ctx, type DeskId } from "./desks";
import { RUNNERS2, snapOf } from "./desks2";
import { RUNNERS3 } from "./desks3";
import { RUNNERS_T } from "./teach";
import { RUNNERS_W } from "./www";
import { requireCurrentHandoff } from "./brief-scope";
import { BOOST } from "./ai";
import { RUN_CTX } from "./util";
import { getChannel, getEpisode, getOutput, saveOutput } from "./store";
import { syncRegister } from "./evidence";
import { harvest } from "./libraries";
import { ensureTabBrief, tabOf } from "./tabbrief";
import { askAnjay } from "./askanjay";

/** Research desks whose items get evidence ids (E001…) in Stability mode. */
const EVIDENCE_DESKS = ["data", "buyer", "pain", "official", "case", "culture", "parallel", "counter", "fact"];
/** Stability mode only: refresh the episode's evidence register. A failure never fails the desk that just saved. */
async function registerAfter(env: Env, ep: { key: string; meta: Record<string, unknown> }, desk: string) {
  if (!(ep.meta as any)?.stability || !EVIDENCE_DESKS.includes(desk)) return;
  await syncRegister(env, ep.key).catch((e) => console.warn("evidence register", ep.key, String(e)));
}

/** Stability mode only (phase 6): the approved pattern goes into the channel's Pattern Library. In Stability mode the
 *  Story desk runs only after the founder approved the pattern (it refuses otherwise), so its save is that moment.
 *  (The dossier's kept research is saved by the Angle step itself, before the Pattern Builder runs.) Never fails the desk. */
async function libraryAfter(env: Env, ep: { key: string; meta: Record<string, unknown> }, desk: string) {
  if ((ep.meta as any)?.stability && desk === "struct") await harvest(env, ep.key, "pattern");
}

function keepCardDecisions(desk: DeskId, out: any, before: any, snap: { sel?: Record<string,string>; drop?: Record<string,boolean> }) {
  const sections: Partial<Record<DeskId,[string,string,string][]>> = {
    data: [["problem","problem","N"]],
    buyer: [["rows","buyer","B"],["editorial","problem","E"]],
    pain: [["pain","pain","PN"]],
    case: [["mentions.rows","leads","M"]],
    culture: [["refs","refs","R"]],
    parallel: [["parallels","refs","R"]],
    counter: [["counter","counter","X"]],
  };
  for (const [path,kind,prefix] of sections[desk] ?? []) {
    const [field,nested] = path.split(".");
    const container = nested ? out[field] : out, old = nested ? before?.[field] : before, key = nested || field;
    if (!Array.isArray(container?.[key]) || !Array.isArray(old?.[key])) continue;
    const previous = old[key] as any[];
    const signature = (row: any) => String(Array.isArray(row) ? row[1] : row.text ?? row.words ?? row.line ?? row.snippet ?? row.name ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
    const kept = (id: string) => !!(snap.sel?.[kind + ":" + id] || snap.drop?.[kind + ":" + id]);
    if (kind === "buyer") {
      // Buyer rows use positional IDs. Keep positions on refresh so a different quote cannot inherit a decision.
      const fresh = container[key] as string[][];
      const seen = new Set<string>();
      const identity = (row: string[]) => JSON.stringify([row[0], signature(row)]);
      const current = new Map(fresh.map(row => [identity(row), row]));
      const enriched = previous.map((row, index) => {
        const key = identity(row), match = current.get(key);
        if (match && !seen.has(key)) {
          seen.add(key);
          return match;
        }
        const id = `B${index + 1}`;
        if (out.reviewId === before?.reviewId && (out.revision === before?.revision || kept(id))) return row;
        const archived = [...row];
        archived[21] = "archived";
        return archived;
      });
      container[key] = [...enriched, ...fresh.filter(row => {
        const key = identity(row);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })];
      continue;
    }
    const taken = new Set<string>(), sigs = new Map(previous.map(row => [signature(row),row]));
    let next = Math.max(before?._cardIds?.[path] ?? (prefix === "R" && desk === "parallel" ? 100 : 0),...previous.map(row=>Number(String(row.id).slice(prefix.length)) || 0));
    const rows = [];
    for (const row of container[key]) {
      const oldRow = prefix === "E" ? previous.find(p=>p.id === row.id) : sigs.get(signature(row));
      const id = oldRow?.id ?? (prefix === "E" ? row.id : prefix + ++next);
      if (taken.has(id)) continue;
      taken.add(id);
      rows.push({...row,id});
    }
    const sameScope = (out.revision === undefined || out.revision === before?.revision) && out.reviewId === before?.reviewId;
    (out._cardIds ??= {})[path] = next;
    container[key] = [...rows,...previous.filter(row=>desk !== "data" && sameScope && kept(row.id) && !taken.has(row.id) &&
      (desk !== "parallel" || !row.hypothesisId || out.hypothesisIds.includes(row.hypothesisId)))];
  }
}

/** Returns a one-line summary for the run log. `opus` re-runs Flow & gaps on Opus and saves it next to DeepSeek's. */
export async function runDesk(env: Env, key: string, desk: DeskId, note = "", opus = false, researchFirst = false, checkHandoff = false): Promise<string> {
  const fn = RUNNERS1[desk] ?? RUNNERS2[desk] ?? RUNNERS3[desk] ?? RUNNERS_T[desk] ?? RUNNERS_W[desk];
  if (!fn) return `${desk} has no server desk`;
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  // "Rerun with 2× / 3× limit" gives every model call of this run more room, until the run waits for the founder.
  const boost = desk === "data" || desk === "buyer" || researchFirst ? 3 : Number((ep.meta as any)?.boost) || 1;
  if (boost > 1) BOOST.set(key, Math.min(boost, 3));
  const context: Ctx = { env, ep, ch, note, opus, researchFirst, get: d => getOutput(env,key,d) };
  const initialBrief = (await snapOf(context)).approvedBrief?.md ?? "";
  const parents: Partial<Record<DeskId, DeskId[]>> = {
    pain:["plan"],official:["plan"],case:["plan"],culture:["plan"],parallel:["plan"],counter:["plan"],
    news:["plan","pain","official","case","culture","parallel","counter"],
    struct:["news"],assets:["news","struct"],pack:["news","struct","assets"],
  };
  for (const parent of (parents[desk] ?? []).filter((p) => !noDraftStep(ep) || p === "struct" || p === "assets")) requireCurrentHandoff(initialBrief,await context.get(parent),parent);
  if (desk === "pack") {
    const snap = await snapOf(context);
    requireCurrentHandoff(initialBrief,{scopeBrief:snap.scriptScopeBrief,handoffVersion:snap.scriptHandoffVersion},"Script");
  }
  let out: any;
  const oas = key.startsWith("OAS-");
  try {
    // OAS: the tab's Helium brief (and the mother it builds on) is ready before the desk starts.
    if (oas && !desk.startsWith("you") && !(desk === "fact" && noDraftStep(ep))) {
      const tab = tabOf(desk);
      if (tab) { if (tab !== "brief") await ensureTabBrief(env, key, "brief"); await ensureTabBrief(env, key, tab); }
    }
    if (checkHandoff) await assertResearch2Handoff(context);
    out = await RUN_CTX.run({ episode: key, desk }, () => fn(context));
    if (checkHandoff) await assertResearch2Handoff(context);
  } catch (e) {
    // Ask Anjay card with full context; the error goes on exactly as before.
    if (oas) await askAnjay(env, key, desk, String(e)).catch(() => {});
    throw e;
  } finally { BOOST.delete(key); }
  if (["data","buyer","pain","case","culture","parallel","counter"].includes(desk)) {
    const [previous,snapshot] = await Promise.all([context.get(desk),snapOf(context)]);
    keepCardDecisions(desk,out,previous,snapshot);
    for (const key of ["problem","editorial","rows","facts","pain","cases","refs","parallels","counter"]) {
      if (Array.isArray(out[key])) {
        // Buyer rows and several card IDs address positions. Keep their slots stable.
        out[key] = out[key].flatMap((row: any) => !excludesContent(snapshot,row) ? [row] :
          desk === "buyer" && key === "rows" ? [Array.from({length:22},(_,i) => i === 21 ? "archived" : "")] : []);
      }
    }
    if (Array.isArray(out.mentions?.rows)) out.mentions.rows = out.mentions.rows.filter((row: any) => !excludesContent(snapshot,row));
  }
  const currentBrief = (await snapOf(context)).approvedBrief?.md ?? "";
  if (initialBrief !== currentBrief) throw new Error("The approved Brief changed during this run. Run this stage again with the latest Brief.");
  out.handoffVersion = 2;
  out.scopeBrief = currentBrief;
  const asOpus = false && opus; // Flow & gaps (and its Opus read) left with the Check step
  await saveOutput(env, key, asOpus ? "gapsOpus" : desk, asOpus ? "14-flow-gaps.opus.json" : FILE[desk]!, out);
  await registerAfter(env, ep, desk);
  await libraryAfter(env, ep, desk);
  const n = (k: string) => (Array.isArray(out[k]) ? out[k].length : 0);
  const sum = ({ brief: `${n("rows")} brief fields`, teach: out.stability ? "what they already know: a short note from the brief (Stability mode)" : `first draft: ${n("blocks")} blocks from ${n("sources")} web results`, premise: `${n("rows")} premises`, data: `${n("problem")} owner gaps`, buyer: `${n("rows")} buyer rows`, pain: `${n("pain")} pain points`, plan: `${Object.values(out.asks ?? {}).filter(Boolean).length} scouts aimed, ${n("claims")} claims to source`, official: `${n("facts")} official figures to check`, parallel: `${n("parallels")} parallels`, news: out.md ? `${String(out.md).split(/\s+/).filter(Boolean).length} words, ${new Set(String(out.md).match(/\[[A-Z]{1,2}\d+\]/g) ?? []).size} research cards cited` : String(out.note ?? "empty"), case: `${out.mentions?.rows?.length ?? 0} mentions`,
    culture: `${n("refs")} references`, counter: `${n("counter")} counterarguments`, fact: `${n("facts")} facts kept, ${out.dropped ?? 0} dropped`, angle: out.pattern ? `pattern: ${out.pattern.steps.length} steps, ${out.pattern.flags.length} flags` : `${n("angles")} angles`, struct: `awareness ${out.aware?.[0]}, options ready${out.hooks && !Array.isArray(out.hooks) ? (out.hooks.error ? "; hooks failed" : `; ${out.hooks.hooks.length} hooks, ${out.hooks.plan.parts.length} part${out.hooks.plan.parts.length > 1 ? "s" : ""} planned`) : ""}`,
    gaps: `${n("gaps")} suggestions${asOpus ? " (Opus)" : ""}`, qa: `${n("rows")} checks, ${(out.rows ?? []).filter((r: string[]) => r[1] === "fail").length} to fix`, pack: `${n("titles")} titles, ${n("thumbs")} thumbnails, ${n("hooks")} hooks${out.review ? (out.review.error ? "; review failed" : `; review: ${out.review.rows.filter((r: any) => r.verdict === "REVISE").length} to revise`) : ""}`, assets: `${n("items")} assets` } as Record<string, string>)[desk] ?? "done";
  return out.skipped ? `${sum} · ${out.skipped}` : sum;
}

/* ---------- Research it: one card, one scout, nothing renumbered ----------
   The scout searches only for that card and its finds are ADDED to the section with new ids (never replacing it),
   each marked "found for" the card. Facts it finds are checked right away and added after the Fact checker's list. */
export type Focus = { kind: string; id: string; text: string };
const LISTS: Record<string, { key: string; prefix: string; kind: string; nested?: string }> = {
  data: { key: "problem", prefix: "N", kind: "problem" },
  pain: { key: "pain", prefix: "PN", kind: "pain" },
  buyer: { key: "rows", prefix: "B", kind: "buyer" }, // rows are arrays: their id is their place (B1, B2…)
  case: { key: "rows", prefix: "M", kind: "leads", nested: "mentions" },
  culture: { key: "refs", prefix: "R", kind: "refs" },
  parallel: { key: "parallels", prefix: "R1", kind: "refs" },
  counter: { key: "counter", prefix: "X", kind: "counter" },
};
export const FOCUS_DESK: Record<string, DeskId> = { problem: "data", pain: "pain", buyer: "buyer", facts: "official", cases: "case", leads: "case", refs: "culture", parallels: "parallel", counter: "counter" };

export async function runFocus(env: Env, key: string, desk: DeskId, f: Focus): Promise<string> {
  const fn = RUNNERS1[desk];
  if (!fn) return `${desk} can't research a card`;
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  const note = `Research only this one card (${f.id}): "${f.text}". Find real sources and evidence for it: what backs it, what contradicts it, and who said it, with links. Bring back only new findings about this card, not what's already known.`;
  const c: Ctx = { env, ep, ch, note, focused:true, get: (d) => getOutput(env, key, d) };
  const snapshot = await snapOf(c);
  const card = `${f.kind === "parallels" ? "refs" : f.kind}:${f.id}`;
  if (snapshot.sel?.[card] === "skip" || snapshot.drop?.[card] || excludesContent(snapshot,f.text)) {
    return "Skipped card was left out of research.";
  }
  const boost = desk === "data" || desk === "buyer" ? 3 : Number((ep.meta as any)?.boost) || 1;
  if (boost > 1) BOOST.set(key, Math.min(boost, 3));
  let out: any;
  try { out = await RUN_CTX.run({ episode: key, desk }, () => fn(c)); } finally { BOOST.delete(key); }
  const tag = `${f.kind}:${f.id}`;
  let added = 0;
  // 1. The section's own cards: appended with fresh ids, marked found-for.
  const L = LISTS[desk];
  if (L) {
    const prev: any = (await getOutput<any>(env, key, desk)) ?? {};
    const box = L.nested ? (prev[L.nested] ||= { queries: [], rows: [] }) : prev;
    const have: any[] = box[L.key] ?? [];
    const fresh: any[] = (L.nested ? out?.[L.nested]?.[L.key] : out?.[L.key]) ?? [];
    const seen = new Set(have.map((x) => JSON.stringify(Array.isArray(x) ? x[1] : x.text ?? x.words ?? x.name ?? x.snippet ?? "").toLowerCase()));
    const found: Record<string, string> = (prev.found ||= {});
    let n = desk === "buyer" ? have.length : Math.max(0, ...have.map((x) => Number(String(x?.id ?? "").slice(L.prefix.length)) || 0));
    for (const x of fresh) {
      const sig = JSON.stringify(Array.isArray(x) ? x[1] : x.text ?? x.words ?? x.name ?? x.snippet ?? "").toLowerCase();
      if (seen.has(sig) || excludesContent(snapshot,x)) continue;
      seen.add(sig); n++; added++;
      const id = `${L.prefix}${n}`;
      have.push(Array.isArray(x) ? x : { ...x, id });
      found[`${L.kind}:${id}`] = tag;
    }
    box[L.key] = have;
    await saveOutput(env, key, desk, FILE[desk]!, prev);
  }
  // 2. Facts it found: checked now against their pages, then added after the Fact checker's list.
  const cands = ((out?.facts ?? []) as any[]).filter((x) => !excludesContent(snapshot,x) && /^https?:\/\/|^[\w-]+(\.[\w-]+)+(\/|$)/.test(String(x?.src ?? "").trim())).slice(0, 8).map((x) => ({ ...x, src: String(x.src).trim(), from: desk }));
  let facts = 0;
  if (cands.length) {
    const fo: any = (await getOutput<any>(env, key, "fact")) ?? { facts: [] };
    const known = new Set((fo.facts ?? []).map((x: any) => String(x.finding).slice(0, 80).toLowerCase()));
    const todo = cands.filter((x) => !known.has(String(x.finding).slice(0, 80).toLowerCase()));
    const { out: checked } = await RUN_CTX.run({ episode: key, desk: "fact" }, () => checkClaims(c, todo));
    let n = Math.max(0, ...(fo.facts ?? []).map((x: any) => Number(String(x.id).replace(/\D/g, "")) || 0));
    const found: Record<string, string> = (fo.found ||= {});
    for (const x of checked) { n++; facts++; (fo.facts ||= []).push({ id: `F${n}`, ...x }); found[`facts:F${n}`] = tag; }
    await saveOutput(env, key, "fact", FILE.fact!, fo);
  }
  if (added || facts) await registerAfter(env, ep, desk);
  return `${added + facts} found for ${f.id}${facts ? ` (${facts} checked fact${facts === 1 ? "" : "s"})` : ""}`;
}
