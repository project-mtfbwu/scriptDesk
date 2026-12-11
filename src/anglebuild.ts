// Angle build: an angle is a way to tell research the episode already has, not a source of new claims.
// "Use anyway" on a held angle, adding your own angle, or Check against research sends the angle plus the research the page
// shows (desk items and anything you added, minus skipped ones). The Angle desk maps the angle onto it: which items
// back each part. Only the parts nothing backs go to the scouts, one search each; what they find comes back as new
// research items (to verify), and the page adds them to the research tabs, tagged for the angle. A part still
// unbacked stays a hypothesis: the Writer is told so.

import { askJson } from "./ai";
import { PLAIN, TRUTH, briefText, channelText, episodeText, hitsText, search, type Ctx } from "./desks";
import { lensFor } from "./lens";

export type Kind = "facts" | "buyer" | "problem" | "cases" | "refs";
type Item = { id: string; text: string; status?: string };
export type BuildIn = { angle: { id: string; name: string; line: string; s?: number[]; note?: string }; research: Partial<Record<Kind, Item[]>> };
export type Part = { part: string; kind: Kind; backs: string[]; gap: boolean; ask?: string; add?: Record<string, string> | null; searched?: boolean };

/** The five parts every angle is checked on, and which research list backs each. */
export const PARTS: [string, Kind, string][] = [
  ["claim", "facts", "the core claim, backed by facts"],
  ["who", "buyer", "how the viewer actually behaves or talks about it"],
  ["break", "problem", "where it goes wrong"],
  ["proof", "cases", "someone who already did it"],
  ["image", "refs", "a metaphor, parallel or reference that carries it"],
];

const FIELDS: Record<Kind, string> = {
  facts: `{"finding": the fact exactly as the source says it (who, where, year), "src": url}`,
  buyer: `{"words": what a real person said, verbatim from the result, "source": url or site name, "mech": why they think this way, one plain line}`,
  problem: `{"text": where it goes wrong, one plain line, "evidence": which result shows it, "src": url}`,
  cases: `{"name": the person or business, "result": what they achieved as the source says it, "src": url}`,
  refs: `{"name": the film, person, brand or everyday thing, "line": how it mirrors the angle in one spoken line, "bridge": how it connects in one step}`,
};

export async function buildAngle(c: Ctx, b: BuildIn) {
  const a = b.angle, L = lensFor(c.ch);
  const lists = PARTS.map(([part, kind, what]) => `${part} (${what}) — ${kind}:\n${(b.research[kind] ?? []).slice(0, 25).map((x) => `${x.id}${x.status ? ` [${x.status}]` : ""} ${String(x.text).slice(0, 300)}`).join("\n") || "(none)"}`).join("\n\n");
  const map = await askJson<{ parts: { part: string; backs?: string[]; ask?: string }[]; desk: { name: string; line: string }; s: number[]; note?: string }>(c.env, {
    episode: c.ep.key, what: `angle build ${a.id}`, model: c.env.MODEL_WRITE, maxTokens: 1800,
    system: `You are the Angle desk. An angle is a way to tell research that already exists in a better story; it never adds claims. Map the founder's angle onto the episode's research. For each part, list the IDs that genuinely back it (only IDs from that part's list, up to 3). If nothing in the list backs it, return no IDs and an "ask": one short line saying what to search for to back exactly this part. Then write the desk's version of the angle: keep the founder's words and idea; sharpen only where the research supports it; never add numbers, names or claims that aren't in the items. Score it 0–3 each: Persona fit, Human desire, Proof (count backed parts; Verified facts weigh most), Commercial fit (does it open the channel's CTA).${L.angle} ${TRUTH} ${PLAIN}
Return JSON {"parts": [{"part": "claim"|"who"|"break"|"proof"|"image", "backs": ["F2"], "ask": ""}], "desk": {"name": 2–4 words, "line": one spoken sentence}, "s": [persona, desire, proof, commercial], "note": one line on what the angle rests on}.`,
    user: `${channelText(c.ch)}\n\n${episodeText(c)}\n${await briefText(c)}\n\nThe angle (${a.id}): ${a.name} — ${a.line}${a.note ? `\nIts note: ${a.note}` : ""}\n\nResearch, by part:\n${lists}`,
  });

  const parts: Part[] = PARTS.map(([part, kind]) => {
    const m = (map.parts ?? []).find((x) => x.part === part), ok = new Set((b.research[kind] ?? []).map((x) => x.id));
    const backs = [...new Set((m?.backs ?? []).map(String).filter((id) => ok.has(id)))].slice(0, 3);
    return { part, kind, backs, gap: !backs.length, ask: backs.length ? "" : String(m?.ask || PARTS.find((p) => p[0] === part)![2]).slice(0, 200) };
  });

  // Gaps: one search each (at most 3), then the single best item from the results only.
  await Promise.all(parts.filter((p) => p.gap).slice(0, 3).map(async (p) => {
    const { hits, skipped } = await search(c, `angle ${a.id} ${p.part}`, `${p.ask} (for the angle: ${a.line})`, 2);
    p.searched = true;
    if (skipped || !hits.length) return;
    const r = await askJson<{ item: Record<string, string> | null }>(c.env, {
      episode: c.ep.key, what: `angle ${a.id} gap ${p.part}`, model: c.env.MODEL_CHECK, maxTokens: 700,
      system: `You fill one gap in an angle from search results only. Return the single result that best backs this part, or null if none truly does. ${L.searchOrder} ${TRUTH}
Return JSON {"item": ${FIELDS[p.kind]} or null}.`,
      user: `Angle: ${a.name} — ${a.line}\nPart to back: ${p.ask}\n\nSearch results:\n${hitsText(hits)}`,
    }).catch(() => ({ item: null }));
    if (r.item && Object.values(r.item).some((v) => String(v ?? "").trim())) { p.add = Object.fromEntries(Object.entries(r.item).map(([k, v]) => [k, String(v ?? "").slice(0, 600)])); p.gap = false; }
  }));

  const backed = parts.filter((x) => !x.gap).length, proof = Math.min(3, Math.round((backed * 3) / parts.length));
  const s = (Array.isArray(map.s) ? map.s : []).slice(0, 4).map((n) => Math.max(0, Math.min(3, Math.round(Number(n) || 0))));
  const score = [s[0] ?? 2, s[1] ?? 2, proof, s[3] ?? 2];
  const gaps = parts.filter((x) => x.gap).map((x) => x.part);
  return {
    parts, score, hold: proof < 2,
    desk: { name: String(map.desk?.name || a.name).slice(0, 80), line: String(map.desk?.line || a.line).slice(0, 400) },
    note: `Built from research: ${backed} of ${parts.length} parts backed.${gaps.length ? ` Still a hypothesis: ${gaps.join(", ")}.` : ""}${map.note ? ` ${String(map.note).slice(0, 200)}` : ""}`,
  };
}
