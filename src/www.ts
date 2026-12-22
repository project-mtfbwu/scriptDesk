// What · Why · How: the episode's direction, drafted by the Brief desk and approved (or rewritten) by the founder
// before the Premise check runs. The Premise checker then judges every assumption with the best evidence it can get:
// its own knowledge, facts the founder kept in past episodes, the channel library, and a few Google searches.

import { askJson } from "./ai";
import { factUsed, PLAIN, TRUTH, briefText, channelText, episodeText, founderKnowledge, exclusionRules, excludesContent, omitExcluded, type Ctx, type DeskId } from "./desks";
import { snapOf } from "./desks2";
import { recallRefs } from "./library";
import { serperWeb, type WebResult } from "./serper";
import { getChannel, getEpisode, getOutput } from "./store";
import { hostOf } from "./util";
import { alignToEdits, type Aligned } from "./brief-align";

export type WWW = { what: string; why: string; how: string; ok?: boolean; at?: number; by?: string };

/** The direction as it stands: the founder's approved/edited version first, else the Brief desk's draft. */
export async function wwwOf(c: Ctx): Promise<WWW | null> {
  const s = (await snapOf(c)) as any;
  if (s?.www?.what) return s.www as WWW;
  const b = await c.get<{ www?: WWW }>("brief");
  return b?.www?.what ? b.www : null;
}
export const wwwLines = (w: WWW | null) => (w ? `- What this episode is about: ${w.what}\n- Why it matters to the viewer: ${w.why}\n- How we solve it: ${w.how}` : "");
export async function wwwText(c: Ctx): Promise<string> {
  const w = await wwwOf(c);
  return w ? `What · Why · How (${w.ok ? "approved by the founder: the episode's direction, follow it" : "the desk's draft"}):\n${wwwLines(w)}` : "";
}

export const WWW_RULES = `"www": {"what": what this episode is about, one or two sentences (the topic and what the viewer will learn), "why": why it matters to this viewer now: the desire and the opportunity first, then what stands in the way (the pain, said with facts), "how": how the episode solves it (the path it teaches, in order)}. Use the founder's own words and every point the founder added; never drop a point they made.`;

/** Drafts What · Why · How again from the cards as the founder left them (their edits win). */
export async function draftWww(c: Ctx): Promise<WWW> {
  const s = (await snapOf(c)) as any, b = await c.get<{ rows?: [string, string][] }>("brief");
  const ed = (k: string) => s?.edit?.[`brief:${k}`]?.value as string | undefined;
  const logline = s.sel?.["brief:Logline"] === "skip" || s.drop?.["brief:Logline"] ? "" : ed("Logline") ?? (b?.rows ?? []).find(([k]) => k === "Logline")?.[1] ?? "";
  // What we ask for (offer, CTA, job) is not the direction: it stays out, with its internal notes.
  const cards = (await briefText(c, false, false)).split("\n").filter((l) => !/^- (Logline|Offer|CTA|Strategy job)\b/.test(l)).map((l) => l.replace(/\s*\((?=[^)]*(?:verify|interpretation|calendar|slot))[^)]*\)/gi, "")).join("\n");
  const r = await askJson<{ www?: WWW }>(c.env, {
    episode: c.ep.key, what: "what why how", model: c.env.MODEL_CHECK, maxTokens: 900,
    system: `You are the Brief desk. Write the episode's direction (What · Why · How) from the founder's latest decisions, in this order of authority:
1. The founder's logline: the episode's main point. "What" restates what the logline says the episode shows (the part after "this episode shows" or "so that"), not who it is for or their doubt; the viewer's doubt belongs in "Why". "How" is the path to the logline's outcome.
2. The brief cards the founder kept, above all the lines marked as the founder's own words. Carry every point they make.
3. The headline and the first context: background only. Where they differ from 1 and 2, follow 1 and 2 and drop the older framing; never let them become the main point.
Never use cards the founder skipped (they are not given to you). Leave out offers, CTAs and internal notes ("to verify", calendar or slot notes). ${TRUTH} ${PLAIN} ${exclusionRules(s)} Return JSON {${WWW_RULES}}`,
    user: `1. THE FOUNDER'S LOGLINE (the main point):\n${omitExcluded(s,logline)}\n\n2. ${cards}\n\n3. Background (older than the founder's edits):\n${omitExcluded(s,episodeText(c))}\n\n${channelText(c.ch)}`,
  });
  const w = r.www ?? ({} as WWW);
  if (!String(w.what ?? "").trim()) throw new Error("What · Why · How came back empty.");
  return { what: String(w.what).trim(), why: String(w.why ?? "").trim(), how: String(w.how ?? "").trim(), at: Date.now(), by: "desk" };
}
export async function runWww(env: Env, key: string): Promise<Aligned> {
  const ep = await getEpisode(env, key);
  if (!ep) throw new Error(`no episode ${key}`);
  const ch = await getChannel(env, ep.channel);
  const c: Ctx = { env, ep, ch, note: "", get: (d) => getOutput(env, key, d) };
  // With founder edits, only what clashes with them changes; without any, it is drafted again from the kept cards.
  return (await alignToEdits(c)) ?? { www: await draftWww(c), clashes: [] };
}

/** Facts the founder kept (Use) in this channel's other episodes. */
async function pastFacts(env: Env, ch: string, self: string): Promise<{ tag: string; text: string; src: string }[]> {
  const { results } = await env.DB.prepare("SELECT o.episode, o.data FROM desk_outputs o JOIN episodes e ON e.key = o.episode WHERE e.channel = ? AND o.desk = 'fact' AND o.episode != ?").bind(ch, self).all<{ episode: string; data: string }>().catch(() => ({ results: [] as { episode: string; data: string }[] }));
  const out: { tag: string; text: string; src: string }[] = [];
  for (const r of results ?? []) {
    let facts: any[] = [];
    try { facts = JSON.parse(r.data)?.facts ?? []; } catch { continue; }
    const h = await env.FILES.get(`episodes/${r.episode}/history.json`);
    let sel: Record<string, string> = {};
    if (h) { try { const j = (await h.json()) as any; sel = j.HIST?.[j.cur ?? j.HIST.length - 1]?.snap?.sel ?? {}; } catch {} }
    for (const f of facts) if (f?.id && f.status === "Verified" && factUsed(sel, f) && f.finding) out.push({ tag: `past: ${r.episode} ${f.id}`, text: String(f.finding).slice(0, 300), src: String(f.src ?? "") });
  }
  return out.slice(0, 60);
}

/* ---------- Premise checker ---------- */
async function premise(c: Ctx) {
  const s = await snapOf(c);
  const knowledge = omitExcluded(s,founderKnowledge(s));
  const dir = omitExcluded(s,await wwwText(c)), brief = await briefText(c, false, false);
  // 1) The assumptions, and searches for the ones knowledge and past research may not settle.
  const a = await askJson<{ assumptions: string[]; queries: string[] }>(c.env, {
    episode: c.ep.key, what: "premise: assumptions", model: c.env.MODEL_CHECK, maxTokens: 1200,
    system: `You are the Premise checker. List only assumptions needed by the founder-approved What · Why · How and kept brief cards. Do not generate adjacent topics or new theories. What · Why · How and every kept card are already decided by the founder: never list one again as an assumption, in the same or other words, and never question whether it is right. List only a separate factual claim they lean on (a number, a trend, how people behave) that comes with no source, plus claims the founder wants checked. Each claim once. Return up to 8 short statements; an empty list is right when everything is decided or sourced. Keep firsthand observations attributed and generate searches only for claims that go beyond what the founder observed. Then write up to 4 short Google searches that would find real evidence for the assumptions that need outside proof (numbers, trends, how the viewer does it today). Plain words, no site: operators. ${exclusionRules(s)} Return JSON {"assumptions": ["…"], "queries": ["…"]}.`,
    user: `${dir}\n\n${brief}\n\n${knowledge}`,
  });
  const assumptions = (a.assumptions ?? []).map(String).filter(x => x && !excludesContent(s,x)).slice(0, 8), queries = (a.queries ?? []).map(String).filter(x => x && !excludesContent(s,x)).slice(0, 4);
  // Nothing left to check: every point is decided or already has its source.
  if (!assumptions.length) return { rows: [], queries: [], sources: [], past: 0 };
  // 2) Evidence from everywhere: past kept facts, the channel library, fresh searches.
  const [past, lib] = await Promise.all([pastFacts(c.env, c.ep.channel, c.ep.key), recallRefs(c.env, `${c.ep.title}\n${dir}`, c.ep.channel, 6)]);
  const seen = new Set<string>(), hits: WebResult[] = [];
  if (c.env.SERPER_API_KEY) for (const q of queries) { try { let k = 0; for (const h of await serperWeb(c.env, q)) if (!seen.has(h.url) && k < 3 && !excludesContent(s,h)) { seen.add(h.url); hits.push(h); k++; } } catch (e) { console.warn("serper", q, String(e)); } }
  const web = hits.slice(0, 12).map((h, i) => `[W${i + 1}] ${h.title} · ${h.url}${h.date ? ` (${h.date})` : ""}\n${h.snippet}`).join("\n\n") || "(no search results)";
  const pastTxt = past.filter(x => !excludesContent(s,x)).map((p) => `[${p.tag}] ${p.text}${p.src ? ` · ${hostOf(p.src)}` : ""}`).join("\n") || "(none yet)";
  const libTxt = lib.filter(x => !excludesContent(s,x)).map((r: any) => `[lib: ${r.name}] ${String(r.why ?? r.line ?? r.note ?? "").slice(0, 200)}`).join("\n") || "(none)";
  // 3) The verdicts, with the best evidence for each.
  const r = await askJson<{ rows: [string, string, string, string][] }>(c.env, {
    episode: c.ep.key, what: "premise", model: c.env.MODEL_CHECK, maxTokens: 2200,
    system: `You are the Premise checker. Judge each assumption with the best evidence you can get, from any of these: your own knowledge (common knowledge and how things generally work), facts the founder kept in past episodes, the channel library, and the search results. Mark each:
- "ok" for an attributed firsthand observation [founder], or ordinary background and supported context with a source tag. Search snippets and model knowledge are leads for specific checkable claims, not independent verification.
- "evidence" when it may be true but nothing here proves it; say what data would prove it (Research 1–2 will look),
- "reject" when it is unfair to the viewer, a stat nobody can source, a claim the episode must never make, or fear-selling or doom framing (the channel never sells fear).
${exclusionRules(s)} Any specific number, percentage, amount or date needs a [past: …] or [W#] source; from your knowledge alone it is "evidence" with "[confirm]". ${TRUTH}
Return JSON {"rows": [[assumption, "ok"|"evidence"|"reject", one line of why, the source tag or ""]]}, one row per assumption, in the order given.`,
    user: `Assumptions:\n${assumptions.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\n${dir}\n\nFacts the founder kept in past episodes:\n${pastTxt}\n\nChannel library:\n${libTxt}\n\nSearch results:\n${web}\n\n${knowledge}`,
  });
  const urlOf = (tag: string) => { const m = tag.match(/W(\d+)/); return m ? hits[+m[1] - 1]?.url ?? "" : ""; };
  const rows = (r.rows ?? []).filter((x) => Array.isArray(x) && x.length >= 3).map(([t, v, w, s]) => {
    const tag = String(s ?? "").replace(/^\[|\]$/g, "").trim(), url = urlOf(tag);
    return [String(t), ["ok", "evidence", "reject"].includes(String(v)) ? String(v) : "evidence", `${String(w)}${tag ? ` [${tag}${url ? ` · ${hostOf(url)}` : ""}]` : ""}`];
  });
  return { rows, queries, sources: hits.slice(0, 12).map((h, i) => ({ id: `W${i + 1}`, title: h.title, url: h.url })), past: past.length, ...(c.env.SERPER_API_KEY ? {} : { skipped: "SERPER_API_KEY isn't set, so nothing was searched." }) };
}

export const RUNNERS_W: Partial<Record<DeskId, (c: Ctx) => Promise<Record<string, any>>>> = { premise };
