// Episode storage: D1 for the rows the page lists, R2 for the episode folder (01-brief.json …) and History.

export type Episode = { key: string; channel: string; title: string; context: string; meta: Record<string, unknown>; progress: number; run_id: string | null; run_status: string; run_note: string; at_rec?: string | null };

export async function getEpisode(env: Env, key: string): Promise<Episode | null> {
  const r = await env.DB.prepare("SELECT * FROM episodes WHERE key = ?").bind(key).first<Record<string, any>>();
  return r ? { ...(r as Episode), meta: JSON.parse(r.meta || "{}") } : null;
}

export async function costOf(env: Env, key: string): Promise<number> {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_usage WHERE episode = ?").bind(key).first<{ usd: number }>();
  return r?.usd ?? 0;
}

/** A new episode row. A wanted key that's taken or malformed gets the next free OAS-### instead. */
export async function createEpisode(env: Env, f: { channel?: string; key?: string; title: string; context?: string; meta?: Record<string, unknown>; at_rec?: string | null }): Promise<string> {
  const ch = f.channel ?? "OAS";
  let key = new RegExp(`^${ch}-\\d{3,4}$`).test(String(f.key)) ? String(f.key) : "";
  if (!key || (await getEpisode(env, key))) {
    const r = await env.DB.prepare("SELECT MAX(CAST(SUBSTR(key, ?) AS INTEGER)) AS n FROM episodes WHERE key LIKE ?").bind(ch.length + 2, `${ch}-%`).first<{ n: number | null }>();
    key = `${ch}-${(r?.n ?? 100) + 1}`;
  }
  const meta = { stage: "brief", show: "To decide", slot: "Not linked", date: "Not scheduled", job: "TBD", aware: "Brief desk decides", gate: "run", order: 2, ...(f.meta ?? {}) };
  await env.DB.prepare("INSERT INTO episodes (key, channel, title, context, meta, progress, at_rec) VALUES (?, ?, ?, ?, ?, 0, ?)")
    .bind(key, ch, f.title.slice(0, 200), String(f.context ?? "").slice(0, 4000), JSON.stringify(meta), f.at_rec ?? null).run();
  return key;
}

/** The channel a request names (?ch= or body.ch), if it exists. */
export async function channelExists(env: Env, key: string): Promise<boolean> {
  return !!(await env.DB.prepare("SELECT 1 FROM channels WHERE key = ?").bind(key).first());
}

export async function getChannel(env: Env, key: string): Promise<Record<string, any>> {
  const r = await env.DB.prepare("SELECT key, name, profile FROM channels WHERE key = ?").bind(key).first<Record<string, any>>();
  return r ? { key: r.key, name: r.name, ...JSON.parse(r.profile || "{}") } : { key, name: key };
}

export async function setRun(env: Env, key: string, f: { progress?: number; run_id?: string | null; run_status?: string; run_note?: string }) {
  const sets: string[] = [], vals: unknown[] = [];
  for (const [k, v] of Object.entries(f)) if (v !== undefined) { sets.push(`${k} = ?`); vals.push(v); }
  if (!sets.length) return;
  await env.DB.prepare(`UPDATE episodes SET ${sets.join(", ")}, updated_at = datetime('now') WHERE key = ?`).bind(...vals, key).run();
}

export async function saveOutput(env: Env, ep: string, desk: string, file: string, data: unknown) {
  const body = JSON.stringify(data);
  await env.DB.prepare("INSERT INTO desk_outputs (episode, desk, data, file) VALUES (?, ?, ?, ?) ON CONFLICT (episode, desk) DO UPDATE SET data = excluded.data, file = excluded.file, updated_at = datetime('now')")
    .bind(ep, desk, body, file).run();
  await env.FILES.put(`episodes/${ep}/${file}`, body, { httpMetadata: { contentType: "application/json" } });
  if (["drafthandoff","research1handoff","plan","news","struct","assets"].includes(desk)) {
    await env.FILES.put(`episodes/${ep}/handoffs/${desk}/${Date.now()}-${crypto.randomUUID()}.json`,body,{httpMetadata:{contentType:"application/json"}});
  }
}

export async function getOutput<T>(env: Env, ep: string, desk: string): Promise<T | null> {
  const r = await env.DB.prepare("SELECT data FROM desk_outputs WHERE episode = ? AND desk = ?").bind(ep, desk).first<{ data: string }>();
  return r ? (JSON.parse(r.data) as T) : null;
}

export async function event(env: Env, ep: string, desk: string, what: string, note = "") {
  await env.DB.prepare("INSERT INTO run_events (episode, desk, what, note) VALUES (?, ?, ?, ?)").bind(ep, desk, what, note.slice(0, 500)).run().catch(() => {});
}
