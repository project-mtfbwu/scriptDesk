// Ask Anjay for the old desk pipeline (OAS). When a desk fails, one Haiku call turns the error into a card the founder
// can answer: Retry, Add my data, Research this, or Skip. The founder's answers go to the library (kb_filings + REFS).
// R2 contract shared with src/tabbrief.ts:
//   episodes/<key>/tabbrief/founder.json = { items: TabItem[] }  (the founder's own data and "Research this" results;
//   every OAS desk reads it as part of its context).
//   episodes/<key>/askanjay/<desk>.json = { desk, error, at, status, card, action?, text?, answered_at? }

import { askJson } from "./ai";
import { getEpisode, getOutput } from "./store";
import { RUN_CTX } from "./util";

const CARD_MODEL = "anthropic/claude-haiku-5.5";
const HELIUM = "google/gemini-helium";

/** Desk id -> [name, job], copied (shortened) from the DESKS list in public/index.html. */
const DESK_INFO: Record<string, [string, string]> = {
  brief: ["Brief desk", "Persona (channel ICP by default), awareness, LEAD/SELL/SCALE, one message"],
  youwww: ["Your direction", "The founder approves or rewrites What, Why, How"],
  premise: ["Premise checker", "Every assumption judged with its own knowledge, kept facts, the library and Google: supported, needs evidence or reject"],
  youbrief: ["Your brief", "The founder fixes the logline, persona and message and keeps, fixes or drops each assumption"],
  teach: ["First draft", "The lesson written before research: the model teaches the topic from its own knowledge plus a quick Google search of the basics"],
  youdraft: ["Your first draft", "The founder reads and edits the first draft, then OKs it"],
  data: ["Problem scout", "Lane 1: what owners at this stage aren't doing, with checkable evidence"],
  buyer: ["Buyer-psychology scout", "Lane 2: how their customers actually decide, stage by stage, and why"],
  youinput: ["Anjay input", "The founder's own research and what they have in mind"],
  plan: ["Input planner", "Reads the founder's input with Research 1: what each Research 2 scout should look for, claims to source, pain points in their words"],
  pain: ["Pain scout", "Research 2: 3 pain points the viewer lives through, yours first, then quoted from real posts"],
  official: ["Official data scout", "Research 2: figures and rules from official and primary sources"],
  case: ["Case-study scout", "Research 2 proof: India first, then Asia, then global, original source only"],
  culture: ["Reference scout", "Lane 3: famous references and real-life parallels, India first"],
  parallel: ["Parallel finder", "Research 2: comic, hypothetical and sourced examples that explain a specific draft beat"],
  counter: ["Counterargument scout", "Research 2: the strongest objection, data that says otherwise, the limits, with the honest answer"],
  fact: ["Fact checker", "Checks both research phases: opens each source; verified, softened or dropped"],
  your2: ["Your Research 2 picks", "The founder marks Use, Skip or Edit on everything Research 2 found"],
  news: ["Dossier compiler", "The library of everything kept from both research rounds, the input and the founder's version"],
  youdossier: ["You OK the dossier", "The founder OKs the dossier or adds, changes or removes anything"],
  angle: ["Angle desk", "4-8 angles from the dossier, on the four-factor card"],
  you1: ["You pick the angle", "The founder picks an angle; hold if evidence is missing"],
  struct: ["Structure desk", "Opening device from topic awareness plus story order, each with a brief"],
  you3: ["You decide the story", "Research, device, order, references, free asset, CTA rungs"],
  assets: ["Assets lab", "Finds screenshots, images, videos, links and files for each story beat"],
  youassets: ["You pick the assets", "The founder previews, chooses or rejects assets"],
  writer: ["Writer", "Writes around the picked visuals from the dossier and story; cites the dossier only"],
  youedit: ["Your edit", "The founder edits the script in Markdown, then sends it to Final"],
  pack: ["Packaging desk", "8 headline styles, 3 thumbnails, 3 hooks"],
  you2: ["Final", "Export, ZIP, add to the final scripts folder, approve"],
};

type Card = { failed: string; why_it_matters: string; tried: string; have: string; missing: string; suggested: { action: "retry" | "add" | "research" | "skip"; why: string }; research_query: string };
export type AskRecord = { desk: string; error: string; at: string; status: "open" | "answered" | "skipped"; card: Card | null; action?: string; text?: string; answered_at?: string };

const askKey = (key: string, desk: string) => `episodes/${key}/askanjay/${desk}.json`;
const founderKey = (key: string) => `episodes/${key}/tabbrief/founder.json`;
const short = (v: unknown, n: number) => String(v ?? "").slice(0, n);

/** Called by runDesk when an OAS desk fails: writes an Ask Anjay card with full context. Never throws. */
export async function askAnjay(env: Env, key: string, desk: string, error: string): Promise<void> {
  try {
    const [name, job] = DESK_INFO[desk] ?? [desk, ""];
    const ep = await getEpisode(env, key).catch(() => null);
    const last = await getOutput<unknown>(env, key, desk).catch(() => null);
    let briefs = "";
    try {
      const list = await env.FILES.list({ prefix: `episodes/${key}/tabbrief/`, limit: 10 });
      for (const o of list.objects.slice(0, 6)) {
        const t = await env.FILES.get(o.key).then((x) => x?.text()).catch(() => null);
        if (t) briefs += `\n[${o.key.split("/").pop()}] ${t.slice(0, 1500)}`;
      }
    } catch { /* no tab briefs yet */ }
    const card = await RUN_CTX.run({ episode: key, desk: "askanjay" }, () => askJson<Card>(env, {
      episode: key, what: "ask anjay card", model: CARD_MODEL, maxTokens: 2500,
      system: `You are Ask Anjay. A desk in the founder's script pipeline failed. Turn the failure into one short card the founder can act on, in plain words (no jargon, no stack traces). Say exactly what is missing and a Google query that would close it. Return ONLY JSON: {"failed": what failed in plain words, "why_it_matters": why it matters for this episode, "tried": what the desk tried, "have": what it already has, "missing": exactly what is missing, "suggested": {"action": "retry" | "add" | "research" | "skip", "why": one line}, "research_query": a Google query that would close the gap}. Use "retry" for a one-off glitch or timeout, "add" when only the founder can supply it, "research" when a search can find it, "skip" when the episode can go on without it.`,
      user: `Desk: ${name} (${desk}). Job: ${job}\n\nError:\n${short(error, 1500)}\n\nEpisode: ${ep?.title ?? key}\nContext: ${short(ep?.context, 1500)}\n\nThe desk's last saved output:\n${last ? short(JSON.stringify(last), 3000) : "(none)"}\n\nTab brief files:${briefs || " (none)"}`,
    })).catch(() => null);
    const rec: AskRecord = { desk, error: short(error, 2000), at: new Date().toISOString(), status: "open", card: card ? {
      failed: short(card.failed, 400), why_it_matters: short(card.why_it_matters, 500), tried: short(card.tried, 500), have: short(card.have, 500), missing: short(card.missing, 500),
      suggested: { action: (["retry", "add", "research", "skip"] as const).includes(card.suggested?.action as any) ? card.suggested.action : "retry", why: short(card.suggested?.why, 300) },
      research_query: short(card.research_query, 300) } : null };
    await env.FILES.put(askKey(key, desk), JSON.stringify(rec), { httpMetadata: { contentType: "application/json" } });
  } catch (x) { console.warn("askAnjay failed", key, desk, String(x)); }
}

/** Open cards for an episode. */
export async function openCards(env: Env, key: string): Promise<AskRecord[]> {
  const list = await env.FILES.list({ prefix: `episodes/${key}/askanjay/`, limit: 100 });
  const out: AskRecord[] = [];
  for (const o of list.objects) {
    const r = await env.FILES.get(o.key).then((x) => x?.json<AskRecord>()).catch(() => null);
    if (r?.status === "open" && r.card) out.push(r);
  }
  return out;
}

export async function getCard(env: Env, key: string, desk: string): Promise<AskRecord | null> {
  return env.FILES.get(askKey(key, desk)).then((x) => x?.json<AskRecord>() ?? null).catch(() => null);
}

export async function closeCard(env: Env, key: string, desk: string, status: "answered" | "skipped", action: string, text: string): Promise<void> {
  const r = await getCard(env, key, desk);
  if (!r) return;
  await env.FILES.put(askKey(key, desk), JSON.stringify({ ...r, status, action, text: short(text, 4000), answered_at: new Date().toISOString() }), { httpMetadata: { contentType: "application/json" } });
}

type Item = { id: string; kind: string; claim: string; source: string; url?: string; year?: string | number; confidence: string };

/** Appends items to the founder's R2 file the desks read. */
export async function appendFounderItems(env: Env, key: string, items: Item[]): Promise<void> {
  const cur = await env.FILES.get(founderKey(key)).then((o) => o?.json<{ items?: Item[] }>()).catch(() => null);
  await env.FILES.put(founderKey(key), JSON.stringify({ items: [...(cur?.items ?? []), ...items] }), { httpMetadata: { contentType: "application/json" } });
}

async function embedAndUpsert(env: Env, channel: string, key: string, fid: string, kind: string, text: string): Promise<string> {
  const emb: any = await env.AI.run("@cf/baai/bge-base-en-v1.5" as any, { text: [text.slice(0, 2000)] } as any);
  const id = `kb:${channel}:${key}:${fid}`;
  await env.REFS.upsert([{ id, values: emb.data[0], namespace: channel, metadata: { channel, episode: key, kind, category: "founder" } }]);
  return id;
}

/** The founder's answer goes to the library: an approved kb_filings row + a vector, and the founder.json file. */
let seq = 0;
export async function fileFounderAnswer(env: Env, key: string, text: string, source: string, skipFile = false): Promise<void> {
  const claim = String(text ?? "").trim().slice(0, 2000);
  if (!claim) return;
  const ep = await getEpisode(env, key);
  if (!ep) return;
  const fid = `F-${Date.now()}${seq++ % 100 ? "-" + (seq % 100) : ""}`;
  try {
    await env.DB.prepare(`INSERT INTO kb_filings (channel, episode, fid, kind, layer, category, claim, excerpt, url, source_tier, grade, verified, tags, expires, status)
        VALUES (?, ?, ?, 'founder_insight', 'episode', 'founder', ?, ?, '', 'founder', 'finding', 1, '[]', NULL, 'approved')
        ON CONFLICT (channel, episode, fid) DO NOTHING`).bind(ep.channel, key, fid, claim, short(source, 200)).run();
    const vid = await embedAndUpsert(env, ep.channel, key, fid, "founder_insight", `founder_insight: ${claim}`);
    await env.DB.prepare("UPDATE kb_filings SET vector_id = ?, updated_at = datetime('now') WHERE channel = ? AND episode = ? AND fid = ?").bind(vid, ep.channel, key, fid).run();
  } catch (x) { console.warn("fileFounderAnswer library failed", key, String(x)); }
  if (skipFile) return;
  try {
    const cur = await env.FILES.get(founderKey(key)).then((o) => o?.json<{ items?: Item[] }>()).catch(() => null);
    if (!(cur?.items ?? []).some((i) => i.claim === claim)) await appendFounderItems(env, key, [{ id: `F-A${(cur?.items?.length ?? 0) + 1}`, kind: "fact", claim, source: "Founder", confidence: "high" }]);
  } catch (x) { console.warn("fileFounderAnswer founder.json failed", key, String(x)); }
}

/** The Anjay input step: files the founder's input text once per distinct text. Never throws. */
export async function fileFounderInput(env: Env, key: string, text: string): Promise<void> {
  try {
    const claim = String(text ?? "").trim().slice(0, 2000);
    if (!claim) return;
    const ep = await getEpisode(env, key);
    if (!ep) return;
    const seen = await env.DB.prepare("SELECT 1 FROM kb_filings WHERE channel = ? AND episode = ? AND kind = 'founder_insight' AND claim = ? LIMIT 1").bind(ep.channel, key, claim).first();
    if (seen) return;
    await fileFounderAnswer(env, key, claim, "Anjay input");
  } catch (x) { console.warn("fileFounderInput failed", key, String(x)); }
}

/** "Research this": one grounded Helium call; the findings are appended to founder.json and filed. Returns the new items. */
export async function researchForCard(env: Env, key: string, query: string): Promise<Item[]> {
  const ep = await getEpisode(env, key);
  const r = await RUN_CTX.run({ episode: key, desk: "askanjay" }, () => askJson<{ items?: Partial<Item>[] }>(env, {
    episode: key, what: "ask anjay research", model: HELIUM, maxTokens: 6000, grounding: true,
    system: `You are a researcher with live Google Search. Find real, checkable findings for the question. Never invent a source or a figure. Return ONLY JSON: {"items": [{"id": "r1", "kind": "fact"|"case"|"quote"|"figure", "claim": one plain sentence, "source": publisher or site name, "url": the page url, "year": year, "confidence": "high"|"medium"|"low"}]} with at most 8 items.`,
    user: `Episode: ${ep?.title ?? key}\nContext: ${short(ep?.context, 1200)}\n\nResearch this:\n${short(query, 1000)}`,
  }));
  const cur = await env.FILES.get(founderKey(key)).then((o) => o?.json<{ items?: Item[] }>()).catch(() => null);
  let n = (cur?.items ?? []).filter((i) => /^F-R\d+$/.test(i.id)).length;
  const items: Item[] = (r.items ?? []).filter((i) => i?.claim).slice(0, 8).map((i) => ({
    id: `F-R${++n}`, kind: short(i.kind || "fact", 20), claim: short(i.claim, 600), source: short(i.source, 200), url: short(i.url, 500), year: i.year, confidence: short(i.confidence || "medium", 10) }));
  if (items.length) {
    await appendFounderItems(env, key, items);
    for (const i of items) await fileFounderAnswer(env, key, `${i.claim} (${i.source}${i.year ? ", " + i.year : ""}${i.url ? " " + i.url : ""})`, "Ask Anjay research", true).catch(() => {});
  }
  return items;
}
