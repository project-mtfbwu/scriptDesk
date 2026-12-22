/**
 * Library and link lookups the live desks use (kept from the archived newsroom chain, archive/newsroom-v3/dossier.ts):
 * past script beats and approved library items close to a topic, and every link and video filed for an episode.
 */
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/**
 * Past script beats of this channel close to this topic, as text: "OAS-110 [hook] line". Read from the vector library
 * (kind script_beat), with the beat text from the vector's metadata or the episode's final script.json in R2.
 */
export async function pastBeats(env: Env, channel: string, episode: string, topic: string, n = 12): Promise<string> {
  try {
    const { embed } = await import("./tools");
    const vec = await embed(env, topic);
    if (!vec.length || !env.REFS) return "";
    // Filtered on kind (a metadata index on the REFS index), so research items can never crowd the beats out.
    const r = await env.REFS.query(vec, { topK: 20, returnMetadata: "all", namespace: channel, filter: { kind: "script_beat" } });
    const scripts = new Map<string, any>(), out: string[] = [];
    for (const m of r.matches) {
      const md = (m.metadata ?? {}) as Record<string, any>;
      if (!String(m.id).startsWith("script:") || md.episode === episode || m.score < 0.5 || out.length >= n) continue;
      let text = String(md.text ?? "");
      if (!text) {
        const ep = String(md.episode);
        if (!scripts.has(ep)) scripts.set(ep, await env.FILES.get(`final/${channel}/${ep}/script.json`).then((o) => o?.json<any>()).catch(() => null));
        text = scripts.get(ep)?.beats?.[Number(String(m.id).split(":").pop()) - 1]?.line ?? "";
      }
      if (text) out.push(`${md.episode} [${md.beat}] ${cut(text, 700)}`);
    }
    return out.join("\n");
  } catch (err) { console.warn("script library lookup failed", String(err).slice(0, 120)); return ""; }
}

/** The channel's approved library items close to this episode's topic, as text ("OAS-110/F3 [kind] claim <url>"), cited as kb ids. */
export async function libraryMatches(env: Env, e: { channel: string; title: string; context: string }, episode: string, max: number): Promise<string> {
  try {
    const { embed } = await import("./tools");
    const vec = await embed(env, `${e.title}. ${cut(e.context, 1200)}`);
    const r = vec.length && env.REFS ? await env.REFS.query(vec, { topK: 40, returnMetadata: "all" }) : { matches: [] as any[] };
    const rows: string[] = [];
    for (const m of r.matches) {
      const md = (m.metadata ?? {}) as Record<string, unknown>;
      if (md.channel !== e.channel || md.episode === episode || m.score < 0.55 || !String(m.id).startsWith("kb:")) continue;
      const f = await env.DB.prepare("SELECT episode, fid, kind, claim, url, expires FROM kb_filings WHERE vector_id = ? AND status = 'approved'").bind(m.id).first<any>();
      if (f && rows.length < max) rows.push(`${f.episode}/${f.fid} [${f.kind}${f.expires && f.expires < new Date().toISOString().slice(0, 10) ? ", stale: refresh" : ""}] ${cut(f.claim, 260)}${f.url ? ` <${f.url}>` : ""}`);
    }
    return rows.join("\n");
  } catch (err) { console.warn("library lookup failed", String(err).slice(0, 120)); return ""; }
}

/** Every link and video filed for an episode (all tabs), for the Assets tab and the references list. Dead links are kept but marked. */
export async function linksOf(env: Env, channel: string, episode: string) {
  const { results } = await env.DB.prepare("SELECT fid, kind, claim, url, grade, verified, tags, excerpt FROM kb_filings WHERE channel = ? AND episode = ? AND url != '' AND status != 'removed' ORDER BY fid").bind(channel, episode).all<any>();
  const seen = new Set<string>();
  return results.filter((r) => !seen.has(r.url) && seen.add(r.url)).map((r) => {
    const tags: string[] = (() => { try { return JSON.parse(r.tags); } catch { return []; } })();
    const video = tags.includes("video") || /youtube\.com|youtu\.be/.test(r.url);
    return { id: r.fid, kind: video ? "video" : tags.includes("maps") ? "maps" : "link", title: cut(r.claim, 160), src: r.url, grade: r.grade, verified: !!r.verified, dead: /dead or moved/.test(r.excerpt ?? ""), tags };
  });
}
