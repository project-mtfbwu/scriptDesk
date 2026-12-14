// Founder memory: what the founder taught the desks, learned from every APPROVED episode, per channel.
// Saved when an episode is approved (R2 memory/<channel>/<key>.json + one Vectorize embedding in the REFS index,
// id "mem:<channel>:<key>"), plus a channel index (memory/<channel>/index.json) with the patterns and stats.
// Desks recall it: the First draft and the Writer get the closest approved scripts and the edit patterns, the Brief
// writer what the founder adds, the scouts the sources the founder keeps or skips, the Story desk the CB picks.
// Skipped cards only ever teach "what the founder avoids", never content.

import { askJson } from "./ai";
import { getEpisode, getOutput } from "./store";
import { researchLines, excludesContent } from "./desks";
import { saveJourney, recallJourney, forgetJourney } from "./journey-memory";
import { forgetExamples } from "./examples";

const EMBED = "@cf/baai/bge-base-en-v1.5";
const idxKey = (ch: string) => `memory/${ch}/index.json`;
const epKey = (ch: string, key: string) => `memory/${ch}/${key}.json`;

export type MemEp = {
  key: string; title: string; at: string; cb: string; lenCap: number; words: number;
  patterns: string[]; briefAdds: string[]; voice: string[];
  sources: { keep: Record<string, number>; skip: Record<string, number> };
  script: string; // the approved script, spoken text with beat names
  journeyIndexed?:boolean;
};
type Index = { episodes: Omit<MemEp, "script">[]; off?: Record<string, string[]> }; // off: patterns/brief adds the founder deleted

const SKIP_KINDS = new Set(["CTA"]);
const strip = (md: string) => md.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n").replace(/\*\*|\*/g, "").trim();
const words = (t: string) => t.replace(/\[[^\]]*\]/g, "").split(/\s+/).filter(Boolean).length;

/** Where a source sits, as the founder would think of it. */
export function sourceKind(src: string): string {
  const u = String(src ?? "").toLowerCase();
  if (!u) return "";
  if (/reddit\.com|quora\.com|facebook\.com|forum|community|discord/.test(u)) return "forums and social";
  if (/youtube\.com|youtu\.be/.test(u)) return "YouTube";
  if (/\.gov\b|\.gov\.|\.nic\.in|gov\.uk|europa\.eu|\.mil\b|ministry|embassy/.test(u)) return "government";
  if (/\.edu\b|\.ac\.[a-z]{2}\b|\.edu\.|universit|college/.test(u)) return "universities";
  if (/news|times|bbc|reuters|hindu|express|ndtv|guardian|forbes|cnbc|mint/.test(u)) return "news";
  return "blogs and guides";
}

async function embed(env: Env, text: string): Promise<number[] | null> {
  try { const r = (await env.AI.run(EMBED as any, { text: [text.slice(0, 2000)] } as any)) as { data?: number[][] }; return r.data?.[0] ?? null; } catch { return null; }
}

async function readIndex(env: Env, ch: string): Promise<Index> {
  const o = await env.FILES.get(idxKey(ch));
  return o ? ((await o.json()) as Index) : { episodes: [] };
}
const saveJson = (env: Env, k: string, v: unknown) => env.FILES.put(k, JSON.stringify(v), { httpMetadata: { contentType: "application/json" } });

/** Learns from one approved episode. Safe to run again: it replaces that episode's memory. */
export async function learnEpisode(env: Env, key: string, approved?: unknown): Promise<{ ok: boolean; note: string }> {
  const ep = await getEpisode(env, key);
  if (!ep) return { ok: false, note: "no episode" };
  const ch = ep.channel;
  const h = await env.FILES.get(`episodes/${key}/history.json`);
  if (!h) return { ok: false, note: "no history" };
  const { HIST, cur } = (await h.json()) as { HIST: { label: string; who: string; snapName?: string; snap: any }[]; cur?: number };
  const snap = (approved ?? HIST[cur ?? HIST.length - 1]?.snap ?? {}) as any;
  const textOf = (s: any) => (s?.layout ?? []).filter((m: number) => !(s.defs?.[m]?.tags ?? []).some((t: string) => SKIP_KINDS.has(t)))
    .map((m: number) => `## ${(s.defs?.[m]?.tags ?? [])[0] ?? ""} · ${s.defs?.[m]?.name ?? ""}\n${strip((s.blocks?.[m] ?? []).join("\n"))}`).join("\n\n");
  const final = textOf(snap);
  if (!final.trim()) return { ok: false, note: "no script" };
  // The first machine draft: the First draft desk's version, else the Writer's first draft.
  const firstH = HIST.find((x) => /First draft/.test(x.snapName ?? x.label)) ?? HIST.find((x) => x.who === "Writer" && /Draft v|Updated with research/.test(x.label));
  const first = firstH ? textOf(firstH.snap) : "";
  const bw = await getOutput<{ md?: string; at?: number }>(env, key, "briefwrite");
  const mineBrief = snap.ebrief && snap.ebrief.at === bw?.at ? String(snap.ebrief.md ?? "") : "";
  // Research picks: the kinds of sources kept and skipped (counts only; skipped cards never become content).
  const sel = (snap.sel ?? {}) as Record<string, string>, keep: Record<string, number> = {}, skip: Record<string, number> = {};
  const rows = new Map<string, any>();
  const walk = (o: any, d = 0) => { if (!o || typeof o !== "object" || d > 4) return; if (Array.isArray(o)) { for (const x of o) { if (x && typeof x === "object" && typeof x.id === "string" && !rows.has(x.id)) rows.set(x.id, x); walk(x, d + 1); } } else for (const v of Object.values(o)) walk(v, d + 1); };
  const { results } = await env.DB.prepare("SELECT data FROM desk_outputs WHERE episode = ?").bind(key).all<{ data: string }>().catch(() => ({ results: [] as { data: string }[] }));
  for (const r of results ?? []) { try { walk(JSON.parse(r.data)); } catch {} }
  for (const [k, v] of Object.entries(sel)) {
    if (v !== "use" && v !== "skip") continue;
    const id = k.slice(k.indexOf(":") + 1), r = rows.get(id), kind = sourceKind(r?.src ?? r?.url ?? r?.proof ?? r?.link ?? "");
    if (!kind) continue; const o = v === "use" ? keep : skip; o[kind] = (o[kind] ?? 0) + 1;
  }
  // What the founder changed: the strongest signal of how they think.
  let patterns: string[] = [], briefAdds: string[] = [], voice: string[] = [];
  try {
    const r = await askJson<{ patterns?: string[]; briefAdds?: string[]; voice?: string[] }>(env, {
      episode: key, what: "founder memory", model: env.MODEL_CHECK, maxTokens: 1500,
      system: `You study how a founder edits machine drafts, so the desks can write closer to them next time. Compare the first machine draft with the founder's approved script, and the brief the desk wrote with the founder's edited brief.
Return JSON {"patterns": up to 6 short, general rules about how the founder edits, as "You …" (e.g. "You cut the second example when one is enough", "You open on the parent's question, not a statistic"); only what the changes show, nothing about this topic's facts, "briefAdds": up to 4 short lines on what the founder adds to briefs beyond what the desks found (kinds of scope, data or angles, said generally), "voice": up to 3 short phrases the founder wrote themselves that show their voice (quote exactly)}. Empty lists when there's nothing to learn.`,
      user: `First machine draft:\n${(first || "(none)").slice(0, 6000)}\n\nApproved script:\n${final.slice(0, 6000)}\n\nBrief the desk wrote:\n${(bw?.md ?? "(none)").slice(0, 3000)}\n\nThe founder's edited brief:\n${(mineBrief || "(not edited)").slice(0, 3000)}`,
    });
    const clean = (a: unknown, n: number) => (Array.isArray(a) ? a : []).map((x) => String(x).trim()).filter(Boolean).slice(0, n);
    patterns = clean(r.patterns, 6); briefAdds = clean(r.briefAdds, 4); voice = clean(r.voice, 3);
  } catch (e) { console.warn("memory patterns skipped", String(e)); }
  const item: MemEp = { key, title: ep.title, at: new Date().toISOString(), cb: String(snap.structure?.frame ?? ""), lenCap: Number(snap.lenCap ?? 0), words: words(final), patterns, briefAdds, voice, sources: { keep, skip }, script: final };
  try {
    const outputs = await Promise.all(["data","buyer","fact","pain","case","culture","parallel","counter","news"].map(desk=>getOutput<any>(env,key,desk)));
    const [data,buyer,fact,pain,cases,culture,parallel,counter,news] = outputs;
    const research = researchLines(snap,{problem:[...(data?.problem ?? []),...(buyer?.editorial ?? [])],buyer:buyer?.rows,facts:fact?.facts,yours:fact?.yours,cases:cases?.cases,refs:[...(culture?.refs ?? []),...(parallel?.parallels ?? [])],counter:counter?.counter},true,true);
    const selectedPain = (pain?.pain ?? []).concat(snap.add?.pain ?? []).filter((row:any)=>snap.sel?.["pain:"+row.id] === "use" && !snap.drop?.["pain:"+row.id]).map((row:any)=>JSON.stringify({...row,...snap.edit?.["pain:"+row.id]}));
    const dossier = snap.dos?.at === news?.at ? snap.dos.md : news?.md;
    const skipped = new Set(Object.entries(snap.sel ?? {}).filter(([,choice])=>choice === "skip").map(([key])=>key.split(":")[1]));
    for (const [key,drop] of Object.entries(snap.drop ?? {})) if (drop) skipped.add(key.split(":")[1]);
    const cleanDossier = String(dossier ?? "").split(/\n\s*\n/).filter(paragraph=>![...paragraph.matchAll(/\[([A-Z]{1,2}\d+)\]/g)].some(match=>skipped.has(match[1]))).join("\n\n");
    const approvedDocuments = [
      {kind:"brief",text:snap.approvedBrief?.md || mineBrief || bw?.md || ""},
      {kind:"draft",text:(snap.approvedDraft?.blocks ?? []).map((block:any)=>block.md).join("\n\n")},
      {kind:"research",text:[...research,...selectedPain].join("\n\n")},
      {kind:"input",text:String(snap.input ?? "")},
      {kind:"dossier",text:cleanDossier},
      {kind:"story",text:JSON.stringify({story:snap.storyHandoff,assets:snap.assetHandoff?.visuals})},
      {kind:"script",text:final},
      {kind:"evolution",text:JSON.stringify({patterns,briefAdds,voice})},
    ].map(document => ({...document,text:String(document.text ?? "").split(/\n\s*\n/).filter(paragraph=>
      !excludesContent(snap,paragraph) && ![...paragraph.matchAll(/\[([A-Z]{1,2}\d+)\]/g)].some(match=>skipped.has(match[1]))
    ).join("\n\n")}));
    await saveJourney(env,ch,key,approvedDocuments);
    item.journeyIndexed = true;
  } catch (error) {
    item.journeyIndexed = false;
    console.warn("Approved journey indexing incomplete",String(error));
  }
  await saveJson(env, epKey(ch, key), item);
  const idx = await readIndex(env, ch), { script: _s, ...row } = item;
  idx.episodes = [row, ...idx.episodes.filter((x) => x.key !== key)].slice(0, 200);
  await saveJson(env, idxKey(ch), idx);
  const v = await embed(env, `${ep.title}\n${mineBrief || bw?.md || ""}\n${final}`);
  if (v) { try { await env.REFS.upsert([{ id: `mem:${ch}:${key}`, values: v, metadata: { channel: ch, kind: "episode", key, name: ep.title.slice(0, 120) } }]); } catch (e) { console.warn("memory index skipped", String(e)); } }
  return { ok: true, note: `${patterns.length} patterns, ${briefAdds.length} brief notes; journey ${item.journeyIndexed ? "indexed" : "indexing incomplete; retry learning"}` };
}

/** The founder's source habits, for the scouts' search writer. No embedding: cheap enough for every search. */
export async function sourceHabits(env: Env, ch: string): Promise<string> {
  const idx = await readIndex(env, ch).catch(() => ({ episodes: [] } as Index));
  if (!idx.episodes.length) return "";
  const keep: Record<string, number> = {}, skip: Record<string, number> = {};
  for (const e of idx.episodes) { for (const [k, n] of Object.entries(e.sources?.keep ?? {})) keep[k] = (keep[k] ?? 0) + n; for (const [k, n] of Object.entries(e.sources?.skip ?? {})) skip[k] = (skip[k] ?? 0) + n; }
  const fmt = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(", ");
  if (!Object.keys(keep).length && !Object.keys(skip).length) return "";
  return `The founder's habits (from ${idx.episodes.length} approved episodes): keeps sources from ${fmt(keep) || "—"}; skips sources from ${fmt(skip) || "—"}. Search where the founder keeps finding what they use.`;
}

/** Everything a writing desk should know about how this founder works. `about` = headline + brief, for similarity. */
export async function memoryText(env: Env, ch: string, about: string, opts: { scripts?: number; selfKey?: string } = {}): Promise<string> {
  const idx = await readIndex(env, ch).catch(() => ({ episodes: [] } as Index));
  const eps = idx.episodes.filter((e) => e.key !== opts.selfKey);
  if (!eps.length) return "";
  const off = new Set([...(idx.off?.patterns ?? []), ...(idx.off?.briefAdds ?? [])]);
  const uniq = (a: string[]) => [...new Map(a.filter((x) => !off.has(x)).map((x) => [x.toLowerCase().replace(/\W+/g, " ").trim(), x])).values()];
  const patterns = uniq(eps.flatMap((e) => e.patterns ?? [])).slice(0, 10), adds = uniq(eps.flatMap((e) => e.briefAdds ?? [])).slice(0, 6), voice = uniq(eps.flatMap((e) => e.voice ?? [])).slice(0, 5);
  const cbs: Record<string, number> = {}; for (const e of eps) if (e.cb) cbs[e.cb] = (cbs[e.cb] ?? 0) + 1;
  // The closest approved scripts, by meaning.
  const close: MemEp[] = [];
  const n = opts.scripts ?? 2;
  if (n > 0) {
    const v = await embed(env, about);
    if (v) {
      try {
        const m = await env.REFS.query(v, { topK:20,returnMetadata:"all",filter:{channel:{$eq:ch},kind:{$eq:"episode"}} });
        for (const hit of m.matches ?? []) {
          if (close.length >= n || hit.metadata?.kind !== "episode" || hit.metadata?.channel !== ch || hit.metadata?.key === opts.selfKey || hit.score < 0.5) continue;
          const o = await env.FILES.get(epKey(ch, String(hit.metadata.key)));
          if (o) close.push(await o.json());
        }
      } catch (e) { console.warn("memory recall skipped", String(e)); }
    }
  }
  const journey = await recallJourney(env,ch,about,opts.selfKey);
  return [`How this founder works (learned from ${eps.length} approved episode${eps.length > 1 ? "s" : ""}; follow it unless this episode's brief says otherwise):`,
    journey && `Relevant approved journey excerpts (examples of prior thinking and storytelling; the current approved Brief governs this episode; facts need current sources):\n${journey}`,
    patterns.length && `How the founder edits drafts:\n${patterns.map((x) => `- ${x}`).join("\n")}`,
    adds.length && `What the founder adds to briefs beyond the desks:\n${adds.map((x) => `- ${x}`).join("\n")}`,
    voice.length && `The founder's own phrasing (voice, not content to copy):\n${voice.map((x) => `- “${x}”`).join("\n")}`,
    Object.keys(cbs).length && `Story orders the founder picked: ${Object.entries(cbs).map(([k, c]) => `${k} ×${c}`).join(", ")}.`,
    close.length && `The founder's closest approved scripts (for how they teach and sound; never reuse their facts without this episode's sources):\n${close.map((e) => `### ${e.key} · ${e.title}\n${e.script.slice(0, 1800)}`).join("\n\n")}`,
  ].filter(Boolean).join("\n\n");
}

/** The panel's view, and deleting what the founder doesn't want learned. */
export async function memoryList(env: Env, ch: string) { const idx = await readIndex(env, ch); return { episodes: idx.episodes, off: idx.off ?? {} }; }
export async function memoryForget(env: Env, ch: string, b: { episode?: string; pattern?: string; briefAdd?: string }) {
  const idx = await readIndex(env, ch);
  if (b.episode) { await forgetJourney(env,ch,b.episode); await forgetExamples(env,ch,b.episode); idx.episodes = idx.episodes.filter((e) => e.key !== b.episode); await env.FILES.delete(epKey(ch, b.episode)); try { await env.REFS.deleteByIds([`mem:${ch}:${b.episode}`]); } catch {} }
  idx.off ||= {};
  if (b.pattern) idx.off.patterns = [...new Set([...(idx.off.patterns ?? []), b.pattern])];
  if (b.briefAdd) idx.off.briefAdds = [...new Set([...(idx.off.briefAdds ?? []), b.briefAdd])];
  await saveJson(env, idxKey(ch), idx);
  return memoryList(env, ch);
}
