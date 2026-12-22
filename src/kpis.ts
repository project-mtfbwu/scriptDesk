/**
 * Per-episode KPIs and the format/framework pick (founder, 2026-12-22: "I asked to add KPIs per episode, and whatever
 * KPIs we're adding … should be highlighted and added to R2 and vector").
 *
 * When the founder approves the Brief (and again at Final), the Brief's "KPIs" and "Format and framework" rows, as the
 * founder left them (their edit wins; a Skip files nothing), are saved to R2 and to the vector library (kinds "kpi" and
 * "framework", in the channel's own namespace). The next episode on a close topic gets them back in its Brief prompt,
 * so the newsroom's KPI and framework registry grows with every approved episode.
 */
import { getOutput } from "./store";
import { embed } from "./newsroom/tools";

const LABELS = { kpi: "KPIs", framework: "Format and framework" } as const;
const EMBED = "@cf/baai/bge-base-en-v1.5";
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** The founder's latest History snapshot (what the page shows now). */
async function snapOfKey(env: Env, key: string): Promise<any> {
  const h = await env.FILES.get(`episodes/${key}/history.json`).then((o) => o?.json<{ HIST?: { snap: any }[]; cur?: number }>()).catch(() => null);
  const H = h?.HIST ?? [];
  return H[Math.min(h?.cur ?? H.length - 1, H.length - 1)]?.snap ?? {};
}

/** A Brief row as the founder left it: their edit wins, Skip or Remove gives "". */
function rowAsLeft(snap: any, rows: [string, string][], label: string): string {
  const id = `brief:${label}`;
  if (snap?.sel?.[id] === "skip" || snap?.drop?.[id]) return "";
  const edited = snap?.edit?.[id]?.value;
  return String(edited ?? rows.find(([k]) => k === label)?.[1] ?? "").trim();
}

export type EpisodeKpis = { key: string; channel: string; title: string; at: string; kpis: string[]; framework: string };

/** Saves the episode's KPIs and framework to R2 and the vector library. Idempotent: the same ids are overwritten. */
export async function fileKpis(env: Env, key: string, channel: string, title: string): Promise<EpisodeKpis | null> {
  const brief = await getOutput<{ rows?: [string, string][] }>(env, key, "brief");
  if (!brief?.rows?.length) return null;
  const snap = await snapOfKey(env, key);
  const kpis = rowAsLeft(snap, brief.rows, LABELS.kpi).split(/\n+/).map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim()).filter((l) => l.length > 8);
  const framework = rowAsLeft(snap, brief.rows, LABELS.framework);
  if (!kpis.length && !framework) return null;
  const rec: EpisodeKpis = { key, channel, title, at: new Date().toISOString(), kpis, framework };
  const body = JSON.stringify(rec, null, 1), meta = { httpMetadata: { contentType: "application/json" } };
  await Promise.all([env.FILES.put(`episodes/${key}/kpis.json`, body, meta), env.FILES.put(`library/${channel}/kpis/${key}.json`, body, meta)]);
  if (env.REFS) {
    const docs = [...kpis.map((t, i) => ({ id: `kpi:${channel}:${key}:${i + 1}`, kind: "kpi", text: t })),
      ...(framework ? [{ id: `fw:${channel}:${key}`, kind: "framework", text: framework }] : [])];
    for (let i = 0; i < docs.length; i += 20) {
      const chunk = docs.slice(i, i + 20);
      const emb: any = await env.AI.run(EMBED as any, { text: chunk.map((d) => `${title}. ${d.kind}: ${d.text}`.slice(0, 2000)) } as any);
      await env.REFS.upsert(chunk.map((d, j) => ({ id: d.id, values: emb.data[j], namespace: channel,
        metadata: { channel, episode: key, kind: d.kind, category: "registry", text: d.text.slice(0, 3000) } })));
    }
    // KPIs the founder has since removed from this episode leave the library too.
    const stale = Array.from({ length: 40 }, (_, i) => `kpi:${channel}:${key}:${i + 1}`).slice(kpis.length);
    await env.REFS.deleteByIds(stale).catch(() => {});
  }
  return rec;
}

/** KPIs and framework picks of past episodes on a close topic, as prompt text ("" when none). */
export async function pastKpis(env: Env, channel: string, episode: string, topic: string): Promise<string> {
  try {
    if (!env.REFS) return "";
    const vec = await embed(env, topic);
    if (!vec.length) return "";
    const lines: string[] = [];
    for (const kind of ["framework", "kpi"]) {
      const r = await env.REFS.query(vec, { topK: kind === "kpi" ? 15 : 5, returnMetadata: "all", namespace: channel, filter: { kind } });
      for (const m of r.matches) {
        const md = (m.metadata ?? {}) as Record<string, any>;
        if (md.episode === episode || m.score < 0.5 || !md.text) continue;
        lines.push(`${md.episode} [${kind}] ${cut(md.text, 400)}`);
      }
    }
    return lines.join("\n");
  } catch (err) { console.warn("past KPIs lookup failed", String(err).slice(0, 120)); return ""; }
}
