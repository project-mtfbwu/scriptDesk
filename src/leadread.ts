// The Lead reader: one job. When the founder marks a lead from search (a Reddit thread, a forum post, an article)
// Use, it opens the page and brings back what's really there: the poster's exact words, where and when it was posted,
// what it shows, and whether it's a first-person account. It also saves a screenshot (usernames blurred) as an asset.
// These are real people's words, never facts: later desks may quote them ("one student on Reddit said…"), never cite them as data.

import { askJson } from "./ai";
import { Reader } from "./reader";
import { getOutput, saveOutput } from "./store";
import { TRUTH, excludesContent, type Ctx } from "./desks";
import { snapOf } from "./desks2";

export type Lead = { id: string; name?: string; src: string; snippet?: string };
export type LeadRead = { kind: string; where: string; date: string; engagement: string; shows: string; firstPerson: boolean; quotes: { text: string; by: string }[]; shot?: string; via: string; note?: string; at: number };

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const flat = (t: string) => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/** Reddit gives the post and its top comments as JSON, which is cleaner than the page and rarely blocked. */
async function redditText(url: string): Promise<string | null> {
  const m = url.match(/^https?:\/\/(?:www\.|old\.|new\.)?reddit\.com(\/r\/[^/]+\/comments\/[^/?#]+)/i);
  if (!m) return null;
  try {
    let d: any[] | null = null;
    for (const host of ["www", "old"]) { // old.reddit sometimes answers when www doesn't
      const r = await fetch(`https://${host}.reddit.com${m[1]}/.json?limit=8&raw_json=1`, { headers: { "user-agent": UA, accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(12000) }).catch(() => null);
      if (r?.ok && /json/i.test(r.headers.get("content-type") || "")) { d = (await r.json().catch(() => null)) as any[] | null; if (d) break; }
    }
    if (!d) return null;
    const p = d?.[0]?.data?.children?.[0]?.data;
    if (!p) return null;
    const when = p.created_utc ? new Date(p.created_utc * 1000).toISOString().slice(0, 10) : "";
    const comments = (d?.[1]?.data?.children ?? []).map((c: any) => c?.data).filter((c: any) => c?.body && c.body !== "[deleted]")
      .slice(0, 6).map((c: any) => `Comment (${c.score ?? "?"} points): ${String(c.body).slice(0, 900)}`);
    return `Reddit post in r/${p.subreddit} · posted ${when} · ${p.score ?? "?"} points · ${p.num_comments ?? "?"} comments\nTitle: ${p.title}\nPost: ${String(p.selftext || "(link post, no text)").slice(0, 3000)}\n\n${comments.join("\n\n")}`;
  } catch { return null; }
}

/** Reads each lead, keeps only quotes that are really on the page, and saves a screenshot next to the episode's assets. */
export async function readLeads(c: Ctx, leads: Lead[]): Promise<Record<string, LeadRead>> {
  const reader = new Reader(c.env, c.ep.key), out: Record<string, LeadRead> = {};
  try {
    for (const L of leads.slice(0, 6)) {
      const url = String(L.src || "").trim();
      if (!/^https?:\/\//.test(url)) { out[L.id] = { kind: "Unknown", where: "", date: "", engagement: "", shows: "", firstPerson: false, quotes: [], via: "none", note: "no link to open", at: Date.now() }; continue; }
      const rd = await redditText(url);
      const page = rd ? { text: rd, via: "reddit" } : await reader.read(url, 6000);
      // A block or "are you human" page is not the post: say so instead of reading the block page.
      if (page.text && page.text.length < 2500 && /blocked by network security|verify (that )?you are (a )?human|are you a robot|whoa there|access denied|enable javascript and cookies/i.test(page.text)) {
        out[L.id] = { kind: "Unknown", where: new URL(url).hostname.replace(/^www\./, ""), date: "", engagement: "", shows: L.snippet ?? "", firstPerson: false, quotes: [], via: "none", note: "the site blocked the reader; open it yourself and add the words with Edit", at: Date.now() };
        continue;
      }
      let shot: string | undefined;
      const png = page.text ? await reader.shot(url) : null;
      if (png && png.byteLength > 2000) {
        shot = `lead-${L.id.replace(/[^\w-]/g, "")}.png`;
        await c.env.FILES.put(`final/${c.ep.channel}/${c.ep.key}/assets/${shot}`, png, { httpMetadata: { contentType: "image/png" }, customMetadata: { from: url.slice(0, 500), by: "lead reader" } });
      }
      if (!page.text) { out[L.id] = { kind: "Unknown", where: "", date: "", engagement: "", shows: L.snippet ?? "", firstPerson: false, quotes: [], shot, via: "none", note: (page as any).note || "couldn't open the page", at: Date.now() }; continue; }
      const r = await askJson<{ kind?: string; where?: string; date?: string; engagement?: string; shows?: string; firstPerson?: boolean; quotes?: { text?: string; by?: string }[] }>(c.env, {
        episode: c.ep.key, what: "lead reader", model: c.env.MODEL_CHECK, maxTokens: 1500,
        system: `You are the Lead reader. You get the text of one web page a search found for this episode. Say what is really on it.
Quotes: copy up to 3 short passages (at most 30 words each) word for word from the page text, the ones that best show what the person lived through or decided. Never reword, join or fix them. Leave out usernames and anything that names a private person. ${TRUTH}
Return JSON {"kind": "Reddit post"|"Forum post"|"News article"|"Blog post"|"Official page"|"Other", "where": the site or subreddit, "date": as the page shows it or "", "engagement": points, comments or replies as the page shows them or "", "shows": what it shows, one plain line, "firstPerson": true only when the poster lived it themselves, "quotes": [{"text", "by": "poster"|"commenter"|"author"}]}.`,
        user: `Episode: ${c.ep.title}\nLead: ${L.name ?? ""}\nLink: ${url}\n\nPage text:\n${page.text}`,
      });
      const hay = flat(page.text);
      const quotes = (r.quotes ?? []).map((q) => ({ text: String(q.text ?? "").trim(), by: String(q.by ?? "poster") })).filter((q) => q.text && hay.includes(flat(q.text))).slice(0, 3); // only words that are really on the page
      out[L.id] = { kind: String(r.kind ?? "Other"), where: String(r.where ?? ""), date: String(r.date ?? ""), engagement: String(r.engagement ?? ""), shows: String(r.shows ?? ""), firstPerson: !!r.firstPerson, quotes, shot, via: page.via, at: Date.now(), ...(quotes.length < (r.quotes ?? []).length ? { note: "dropped a quote that wasn't word for word on the page" } : {}) };
    }
  } finally { await reader.close(); }
  const prev = (await getOutput<{ reads?: Record<string, LeadRead> }>(c.env, c.ep.key, "leadread" as any))?.reads ?? {};
  const reads = { ...prev, ...out };
  await saveOutput(c.env, c.ep.key, "leadread", "11b-lead-reads.json", { reads });
  return reads;
}

/** The leads the founder marked Use, as lines for the Angle desk, Story and the Newsroom. Real words, never facts. */
export async function voicesText(c: Ctx): Promise<string> {
  const [s, cs, lr] = await Promise.all([snapOf(c), c.get<any>("case"), c.get<any>("leadread" as any)]);
  const reads: Record<string, LeadRead> = lr?.reads ?? {}, sel = s.sel ?? {}, edit = (s.edit ?? {}) as Record<string, any>;
  const rows = [...((cs?.mentions?.rows ?? []) as any[]), ...(((s.add as any)?.leads ?? []) as any[])].map((m) => ({ ...m, ...(edit[`leads:${m.id}`] ?? {}) })).filter((m) => sel[`leads:${m.id}`] === "use" && !(s as any).drop?.[`leads:${m.id}`] && !excludesContent(s,m,reads[m.id]));
  if (!rows.length) return "";
  const lines = rows.map((m) => {
    const r = reads[m.id];
    const head = `${m.id} [voice from the web · ${r?.kind || m.type || "page"}${r?.where ? `, ${r.where}` : ""}${r?.date ? `, ${r.date}` : ""}${r?.firstPerson ? " · first-person" : ""}${r ? "" : " · not opened yet"}]`;
    const q = (r?.quotes ?? []).map((x) => `“${x.text}” (${x.by})`).join(" ");
    return `${head} ${edit[`leads:${m.id}`]?.snippet || r?.shows || m.snippet || m.name}${q ? ` · their words: ${q}` : ""} · ${m.src}`;
  });
  return `Voices from the web the founder kept (real people's words, not facts: quote them as "one student on Reddit said…", never as data or a number; cite by id):\n${lines.join("\n")}`;
}
