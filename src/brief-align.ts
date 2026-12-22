// The founder's edits win (founder, 2026-12-22). The desk drafts the Logline and What · Why · How before the founder
// edits any card, so an edit can leave them saying the old thing. This rewrites only what clashes with the edits and
// says what changed, so the page can show it before the brief is written.
import { askJson } from "./ai";
import { PLAIN, TRUTH, exclusionRules, omitExcluded, type Ctx } from "./desks";
import { snapOf } from "./desks2";
import { wwwOf, type WWW } from "./www";
import { wwhOf } from "./niche";

export type Clash = { where: string; was: string; now: string };
export type Aligned = { www: WWW; logline?: string; clashes: Clash[] };

/** The Brief cards in the founder's own words. A Logline the desk matched to an edit (by: "desk") is not one of them. */
export function founderEdits(s: any, rows: [string, string][]): { id: string; value: string }[] {
  const base = new Map(rows);
  return Object.entries((s?.edit ?? {}) as Record<string, any>).filter(([k, v]) => k.startsWith("brief:") && typeof v?.value === "string" && v.value.trim() && v.by !== "desk")
    .map(([k, v]) => ({ id: k.slice(6), value: String(v.value) }))
    .filter((x) => x.value !== base.get(x.id) && s?.sel?.[`brief:${x.id}`] !== "skip" && !s?.drop?.[`brief:${x.id}`]);
}

export async function alignToEdits(c: Ctx): Promise<Aligned | null> {
  const s = (await snapOf(c)) as any, b = await c.get<{ rows?: [string, string][] }>("brief"), now = await wwwOf(c);
  const edits = founderEdits(s, b?.rows ?? []);
  if (!edits.length || !now) return null;
  const mineLog = edits.some((x) => x.id === "Logline"), noLog = s?.sel?.["brief:Logline"] === "skip" || s?.drop?.["brief:Logline"];
  const logline = String(s?.edit?.["brief:Logline"]?.value ?? (b?.rows ?? []).find(([k]) => k === "Logline")?.[1] ?? "");
  const r = await askJson<{ www?: WWW; logline?: string; clashes?: Clash[] }>(c.env, {
    episode: c.ep.key, what: "brief: match the founder's edits", model: c.env.MODEL_WRITE, maxTokens: 3000,
    system: `You are the Brief editor. The founder edited some Brief cards. Their edits are final decisions. The Logline and What · Why · How were drafted earlier and may still say the older thing.
Compare them with the edits. Where they say something different (a different list of steps or essentials, order, audience, message or promise), rewrite that part so it says exactly what the founder's edit says, naming the founder's own items in the founder's order. Never merge the older items back in as extra steps, and never argue with the edit. Leave wording that doesn't clash as it is. An edit that only shortens or trims a card is a choice of what to keep, not a new message.
${now.by === "you" || wwhOf(c.ep.meta) ? "The founder also wrote What · Why · How by hand: change only the words a newer edit contradicts." : ""}
${exclusionRules(s)} ${TRUTH} ${PLAIN}
Return JSON {"clashes": [{"where": "Logline"|"What"|"Why"|"How", "was": the older point in under 25 words, "now": what it says after the edit in under 25 words}], "logline": the full Logline after your changes, "www": {"what": "…", "why": "…", "how": "…"}}. No clash: an empty list and the texts unchanged.`,
    user: `THE FOUNDER'S EDITS (final):\n${edits.map((x) => `## ${x.id}\n${omitExcluded(s, x.value)}`).join("\n\n")}\n\nLOGLINE${mineLog ? " (the founder's own words: return it unchanged)" : ""}:\n${omitExcluded(s, logline)}\n\nWHAT · WHY · HOW:\n- What: ${now.what}\n- Why: ${now.why}\n- How: ${now.how}`,
  });
  const w = r.www ?? ({} as WWW), t = (v: unknown, old: string) => String(v ?? "").trim() || old;
  const clashes = (Array.isArray(r.clashes) ? r.clashes : []).filter((x) => x && x.where && x.now && !((mineLog || noLog) && x.where === "Logline"))
    .map((x) => ({ where: String(x.where), was: String(x.was ?? ""), now: String(x.now) })).slice(0, 8);
  const hit = (k: string) => clashes.some((x) => x.where.toLowerCase() === k);
  // Only a part with a named clash changes, so nothing is rewritten without the founder seeing it.
  return {
    www: { what: hit("what") ? t(w.what, now.what) : now.what, why: hit("why") ? t(w.why, now.why) : now.why, how: hit("how") ? t(w.how, now.how) : now.how, at: Date.now(), by: now.by ?? "desk" },
    ...(hit("logline") && t(r.logline, "") ? { logline: t(r.logline, "") } : {}), clashes,
  };
}

/** Reads the finished brief against the founder's decisions. Returns each line that still goes against one of them. */
export async function againstFounder(c: Ctx, md: string, decisions: string): Promise<string[]> {
  if (!decisions.trim()) return [];
  const r = await askJson<{ conflicts?: { line?: string; decision?: string }[] }>(c.env, {
    episode: c.ep.key, what: "brief: check against the founder's edits", model: c.env.MODEL_CHECK, maxTokens: 1200,
    system: `You check an episode brief against the founder's final decisions. List every line of the brief that contradicts a decision, replaces the founder's items with other items, tells the desks not to say what the founder decided, or asks the founder to prove or sign off a decision. A brief that adds sourced detail in support, or asks research to find support for a decision, is fine. Return JSON {"conflicts": [{"line": short quote from the brief, "decision": the founder's decision it goes against}]}, or an empty list.`,
    user: `THE FOUNDER'S DECISIONS:\n${decisions}\n\nTHE BRIEF:\n${md}`,
  });
  return (Array.isArray(r.conflicts) ? r.conflicts : []).filter((x) => x?.line).map((x) => `"${String(x.line).slice(0, 240)}" goes against: ${String(x.decision ?? "").slice(0, 240)}`).slice(0, 8);
}
