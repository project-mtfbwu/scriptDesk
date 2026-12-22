// Targeted re-apply for Tab 1: when the founder changes something, only the items the change reaches are re-thought.
//
// 1. Impact: one call (no tools, no research) reads the change against the board and names the items it touches
//    directly. The code then follows the board's own links downstream (a KPI → the H-parts that cite it; a filing → every
//    item that points to it; any H-part or the lock → the story items), so nothing that depends on a change is missed and
//    nothing that doesn't is re-opened.
// 2. Update: the editor sees only those items (with their filings) and submits only those. The server copies every
//    other item over word for word, as it does locks, and ignores anything submitted for an untouched item.
// 3. Mismatch check: one call compares each changed item with the untouched ones and the lock, and proposes a fix for
//    each clash. The board waits in "review" until the founder accepts, edits or keeps each one; only then is it
//    ready, and only a ready board can be approved and handed to the next tab.

import { askJson } from "../ai";

export type Item = { id: string; kind: string; ref: any; links: string[] };
const STORY = ["fomo", "before_after", "headlines", "handoff"];

/** Every item on the board with its id and what it points to. */
export function itemsOf(b: any): Map<string, Item> {
  const m = new Map<string, Item>();
  if (b.lock) m.set("lock", { id: "lock", kind: "lock", ref: b.lock, links: [] });
  for (const h of b.hypothesis ?? []) m.set(String(h.id), { id: String(h.id), kind: "hypothesis", ref: h, links: [...(h.kpis ?? []), ...(h.filings ?? [])].map(String) });
  for (const k of b.kpis ?? []) m.set(String(k.id), { id: String(k.id), kind: "kpi", ref: k, links: (k.filings ?? []).map(String) });
  (b.parallels ?? []).forEach((p: any, i: number) => m.set(`P${i + 1}`, { id: `P${i + 1}`, kind: "parallel", ref: p, links: (p.filings ?? []).map(String) }));
  (b.objections ?? []).forEach((o: any, i: number) => m.set(`O${i + 1}`, { id: `O${i + 1}`, kind: "objection", ref: o, links: (o.filings ?? []).map(String) }));
  if (b.fomo_chain) m.set("fomo", { id: "fomo", kind: "story", ref: b.fomo_chain, links: [] });
  if (b.before_after) m.set("before_after", { id: "before_after", kind: "story", ref: b.before_after, links: [] });
  if (b.opportunity_headlines) m.set("headlines", { id: "headlines", kind: "story", ref: b.opportunity_headlines, links: [] });
  if (b.handoff) m.set("handoff", { id: "handoff", kind: "story", ref: b.handoff, links: [] });
  return m;
}

const line = (x: any) => String(x?.claim ?? x?.answer ?? x?.north_star ?? x?.objection ?? (x?.old ? `${x.old} → ${x.new}` : "")).slice(0, 200) || JSON.stringify(x).slice(0, 200);

/** The board as one short line per item, with links: what the impact and mismatch calls read. */
export function compact(b: any): string {
  return [...itemsOf(b).values()].map((it) => `${it.id} [${it.kind}${it.ref?.status ? `, ${it.ref.status}` : it.ref?.grade ? `, ${it.ref.grade}` : ""}] ${line(it.ref)}${it.links.length ? `  → ${it.links.join(", ")}` : ""}`).join("\n");
}

/** Follows the links downstream from what the change touches directly. Filing ids count as touched too (new data). */
export function downstream(b: any, direct: string[]): string[] {
  const all = itemsOf(b), hit = new Set(direct.filter((d) => all.has(d) || /^F\d+/i.test(d)));
  if (hit.has("lock")) { hit.add("H0"); hit.add("H4"); }
  for (let changed = true; changed;) {
    changed = false;
    for (const it of all.values()) if (!hit.has(it.id) && it.links.some((l) => hit.has(l))) { hit.add(it.id); changed = true; }
  }
  if ([...hit].some((h) => h === "lock" || /^H\d/.test(h))) for (const s of STORY) if (all.has(s)) hit.add(s);
  return [...hit].filter((h) => all.has(h));
}

export type Impact = { touched: { id: string; why: string }[]; research: string[]; note: string; expanded: string[] };

/** Step 1: which items the founder's change touches, and why. No tools, no research. */
export async function impactOf(env: Env, key: string, prev: any, change: string, model: string): Promise<Impact> {
  const r = await askJson<{ touched?: { id: string; why: string }[]; research?: string[]; note?: string }>(env, {
    episode: key, what: "Tab 1 impact", model, maxTokens: 4000,
    system: `You are the senior editor. The founder changed an input on a finished Tab 1 board. Decide which items the change touches DIRECTLY, and nothing else: an item is touched only if the change makes it wrong, weaker or incomplete. Don't list items that merely sit next to it; their dependants are found by the board's links afterwards. Name KPIs that need new research (only where the earlier filings can't answer the changed question). Answer only with JSON: {"touched":[{"id":"H3","why":"one line"}],"research":["O1"],"note":"one line on what stays as it is"}`,
    user: `The change:\n${change}\n\nThe board (id [kind, status] summary → links):\n${compact(prev)}`,
  });
  const direct = (r.touched ?? []).map((t) => String(t.id)).filter(Boolean);
  return { touched: r.touched ?? [], research: (r.research ?? []).map(String), note: String(r.note ?? ""), expanded: downstream(prev, direct) };
}

/** The opening message of a targeted run: the change, the items to redo in full, the rest as read-only lines. */
export function targetedOpening(prev: any, change: string, imp: Impact, filings: any[], pages: string[]): string {
  const all = itemsOf(prev), redo = imp.expanded;
  const used = new Set(redo.flatMap((id) => all.get(id)?.links ?? []));
  return [
    `This is a targeted re-apply. The founder changed:\n${change}`,
    `Impact analysis: ${imp.touched.map((t) => `${t.id} (${t.why})`).join("; ") || "none named"}. Following the board's links, these items are open for you to update: ${redo.join(", ") || "none"}. ${imp.note}`,
    `Items to update (in full):\n${JSON.stringify(Object.fromEntries(redo.map((id) => [id, all.get(id)!.ref])), null, 1).slice(0, 30000)}`,
    `Their filings (reuse them; ids stay valid):\n${JSON.stringify(filings.filter((f) => used.has(f.fid)).map((f) => ({ id: f.fid, kind: f.kind, claim: f.claim, excerpt: f.excerpt, url: f.url, grade: f.grade })), null, 1).slice(0, 15000)}`,
    `Everything else stays exactly as it is (read-only, for context):\n${compact(prev).split("\n").filter((l) => !redo.includes(l.split(" ")[0])).join("\n")}`,
    pages.length ? `Pages already read in this episode (don't re-read unless the change needs something new from them):\n${pages.join("\n")}` : "",
    `Research only for: ${imp.research.join(", ") || "nothing (reason from the filings you have)"}. Library and canon first. When done, call submit_update with only the items listed as open, and say in \`changes\` what moved and why.`,
  ].filter(Boolean).join("\n\n");
}

/** Step 2's merge: only open items are taken from the update; the rest of the board is the earlier board, unchanged. */
export function mergeUpdate(prev: any, upd: any, open: string[]): { board: any; ignored: string[] } {
  const b = structuredClone(prev), ok = new Set(open), ignored: string[] = [];
  const take = (id: string, put: () => void) => { if (ok.has(id)) put(); else ignored.push(id); };
  if (upd.lock) take("lock", () => { b.lock = { ...b.lock, ...upd.lock }; });
  for (const h of upd.hypothesis ?? []) take(String(h.id), () => { b.hypothesis = (b.hypothesis ?? []).map((x: any) => x.id === h.id ? { ...x, ...h } : x); });
  for (const k of upd.kpis ?? []) take(String(k.id), () => { const i = (b.kpis ?? []).findIndex((x: any) => x.id === k.id); if (i < 0) b.kpis = [...(b.kpis ?? []), k]; else b.kpis[i] = { ...b.kpis[i], ...k }; });
  for (const p of upd.parallels ?? []) { const i = Number(String(p.id ?? "").replace(/\D/g, "")) - 1; if (i >= 0) take(`P${i + 1}`, () => { b.parallels[i] = { ...b.parallels[i], ...p, id: undefined }; }); }
  for (const o of upd.objections ?? []) { const i = Number(String(o.id ?? "").replace(/\D/g, "")) - 1; if (i >= 0) take(`O${i + 1}`, () => { b.objections[i] = { ...b.objections[i], ...o, id: undefined }; }); }
  if (upd.fomo_chain) take("fomo", () => { b.fomo_chain = upd.fomo_chain; });
  if (upd.before_after) take("before_after", () => { b.before_after = upd.before_after; });
  if (upd.opportunity_headlines) take("headlines", () => { b.opportunity_headlines = upd.opportunity_headlines; });
  if (upd.handoff) take("handoff", () => { b.handoff = upd.handoff; });
  if (Array.isArray(upd.gaps)) b.gaps = upd.gaps;                  // gaps are always the editor's latest view
  b.changes = Array.isArray(upd.changes) ? upd.changes : [];
  return { board: b, ignored };
}

export type Mismatch = { item: string; field: string; with: string; problem: string; fix: string; status: "open" | "accepted" | "kept" | "edited"; final?: string };

/** Step 3: does each changed item still agree with the rest of the board? Each clash comes with a proposed fix. */
export async function mismatchesOf(env: Env, key: string, board: any, changed: string[], model: string): Promise<Mismatch[]> {
  if (!changed.length) return [];
  const all = itemsOf(board);
  const r = await askJson<{ mismatches?: Omit<Mismatch, "status">[] }>(env, {
    episode: key, what: "Tab 1 mismatch check", model, maxTokens: 5000,
    system: `You are the senior editor checking a board after a targeted update, before it goes to the brief. For each CHANGED item, check it against the lock (North Star, CTA, scope) and the untouched items it relates to. A mismatch is a real contradiction or a broken chain (e.g. a new angle the North Star doesn't cover, a CTA the H6 steps don't lead to, a parallel whose job no longer matches, a hypothesis status its KPIs don't support). Not style. For each, propose the smallest fix: one text field of one item (the changed one or the untouched one) and its new value. Answer only with JSON: {"mismatches":[{"item":"H4","field":"claim","with":"lock","problem":"one line","fix":"the new full value of that field"}]}. Empty list if the board holds together.`,
    user: `Changed items (full):\n${JSON.stringify(Object.fromEntries(changed.filter((c) => all.has(c)).map((c) => [c, all.get(c)!.ref])), null, 1).slice(0, 30000)}\n\nThe whole board (id [kind, status] summary → links):\n${compact(board)}`,
  });
  return (r.mismatches ?? []).filter((x) => all.has(String(x.item)) && x.field && typeof x.fix === "string").slice(0, 10).map((x) => ({ ...x, item: String(x.item), status: "open" as const }));
}

/** Applies a resolved mismatch to its item's field. Only text fields of an existing item. */
export function applyFix(board: any, item: string, field: string, value: string): boolean {
  const it = itemsOf(board).get(item);
  if (!it || typeof it.ref !== "object" || Array.isArray(it.ref) || !/^[a-z_]{2,30}$/.test(field)) return false;
  if (it.ref[field] != null && typeof it.ref[field] !== "string") return false;
  it.ref[field] = value.slice(0, 3000);
  return true;
}
