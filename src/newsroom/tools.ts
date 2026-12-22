// Tab 1's tools: what the senior editor can do between thoughts. Each tool is cheap and logged; the model decides
// which to call. The data ladder (docs/prompts/newsroom-tab1.md §5) is the order it is told to use them in.
//
// Read-only rule: the founder's other channels (brainstorm, P24, Nilmek, think-bank, PGS strategy) are only ever
// queried. The only writes are this channel's own pending filings (kb_filings), approved later by the founder.

import { serperWebFull } from "../serper";
import { Reader, fullUrl } from "../reader";
import { quoteIn, numbersIn } from "../investigate";
import { hostOf, istDay } from "../util";
import { askJson } from "../ai";

const EMBED = "@cf/baai/bge-base-en-v1.5";

/** The founder's read-only canon: index binding → what it holds (shown to the model). */
export const CANON: Record<string, { binding: keyof Env; holds: string }> = {
  brainstorm: { binding: "CANON_BRAINSTORM", holds: "cross-project patterns, Human Nature master, psychology research" },
  p24: { binding: "CANON_P24", holds: "the founder's own voice-note transcripts and theory (P24 takes)" },
  nilmek: { binding: "CANON_NILMEK", holds: "Nilmek business-manual episodes and war-room plans" },
  thinkbank: { binding: "CANON_THINK", holds: "think-bank: default human behaviour, deep-thinking sources" },
  pgs: { binding: "CANON_PGS", holds: "PGS strategy decisions and audit findings" },
};

export type Filing = {
  id: string; kind: string; claim: string; excerpt?: string; url?: string; source_tier?: string; grade?: string;
  verified?: boolean; tags?: string[]; expires_months?: number | null; layer?: string; category?: string;
};

export type ToolCtx = {
  env: Env; channel: string; episode: string; version: number; reader: Reader;
  pages: Map<string, string>;            // url → text we read this run (verify_quote checks against these)
  counts: { searches: number; reads: number };
  limits: { searches: number; reads: number };
};

/** Tool definitions (Anthropic format). `strict` keeps inputs to the schema. */
export const TOOLS = [
  {
    name: "library_search",
    description: "Search this channel's own knowledge base: filings the founder approved in earlier episodes (facts, cases, parallels, objections, owner and customer voice) and the channel's references. Use first: reuse beats re-research. Results say when a figure expires.",
    input_schema: { type: "object", properties: { query: { type: "string", description: "What you need, in plain words." } }, required: ["query"], additionalProperties: false },
  },
  {
    name: "canon_search",
    description: "Search the founder's own canon, read-only: " + Object.entries(CANON).map(([k, v]) => `${k} (${v.holds})`).join("; ") + ". Use for the founder's patterns, psychology and own words. Cite the id it returns.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        sources: { type: "array", items: { type: "string", enum: Object.keys(CANON) }, description: "Which stores; leave empty for all." },
      },
      required: ["query"], additionalProperties: false,
    },
  },
  {
    name: "web_search",
    description: "Google search (India by default). Returns titles, links and snippets: leads to pick from, never evidence. Then read_page the 1–3 best. Budget: a few per KPI.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        recent: { type: "string", enum: ["any", "year", "month"], description: "Limit to the last year or month." },
        country: { type: "string", description: "Two-letter country code, default in." },
      },
      required: ["query"], additionalProperties: false,
    },
  },
  {
    name: "read_page",
    description: "Open a page (or a PDF) and read its text. Use on the results you picked, and to go from a press story to the original study. Returns the text; quote from it word for word.",
    input_schema: {
      type: "object",
      properties: {
        url: { type: "string" },
        need: { type: "string", description: "What you need from this page (the KPI and the kind of figure or quote). A reporter reads the whole page and brings back only the verified quotes for this." },
        full: { type: "boolean", description: "true only when you must read the page yourself (rare: costs much more)." },
      },
      required: ["url", "need"], additionalProperties: false,
    },
  },
  {
    name: "verify_quote",
    description: "Check that a sentence (at least 5 words, copied exactly) is on a page you read this run, and which numbers in it are on the page. Do this before grading anything a finding.",
    input_schema: { type: "object", properties: { url: { type: "string" }, quote: { type: "string" } }, required: ["url", "quote"], additionalProperties: false },
  },
  {
    name: "file",
    description: "File one piece of evidence for the board (a fact, case, parallel, objection, owner or customer voice, or canon pattern) so the board can point to it and later episodes can reuse it once the founder approves. Give it an id like F01.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string" },
        kind: { type: "string", enum: ["fact", "case", "parallel", "objection", "owner_voice", "customer_voice", "canon"] },
        claim: { type: "string", description: "What it shows, in one sentence." },
        excerpt: { type: "string", description: "The source's own words (verified), or empty." },
        url: { type: "string" },
        source_tier: { type: "string", enum: ["primary", "research", "press", "vendor", "forum", "llm", "canon", "library"] },
        grade: { type: "string", enum: ["finding", "lead"] },
        verified: { type: "boolean" },
        tags: { type: "array", items: { type: "string" }, description: "KPI ids (E1, P1…), hypothesis parts (H1…) and reuse tags." },
        category: { type: "string", description: "e.g. furniture retail India; empty for general psychology." },
        expires_months: { type: ["integer", "null"], description: "6–12 for category figures; null for psychology, canon, cases." },
      },
      required: ["id", "kind", "claim", "source_tier", "grade", "verified", "tags"], additionalProperties: false,
    },
  },
] as const;

export async function embed(env: Env, text: string): Promise<number[]> {
  const r: any = await env.AI.run(EMBED as any, { text: [text.slice(0, 2000)] } as any);
  return r?.data?.[0] ?? [];
}

const short = (v: unknown, n = 600) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Runs one tool. Never throws: an error comes back as text the model can act on. */
export async function runTool(c: ToolCtx, name: string, input: any): Promise<string | any[]> {
  try {
    if (name === "library_search") return await librarySearch(c, String(input.query ?? ""));
    if (name === "canon_search") return await canonSearch(c, String(input.query ?? ""), Array.isArray(input.sources) ? input.sources : []);
    if (name === "web_search") {
      if (c.counts.searches >= c.limits.searches) return `Search budget for this run is used (${c.limits.searches}). Work with what you have, or put the rest in gaps.`;
      c.counts.searches++;
      const tbs = input.recent === "year" ? "qdr:y" : input.recent === "month" ? "qdr:m" : undefined;
      const r = await serperWebFull(c.env, String(input.query ?? ""), tbs);
      return JSON.stringify({
        results: r.results.slice(0, 10).map((x, i) => ({ n: i + 1, title: x.title, url: x.url, host: hostOf(x.url), date: x.date ?? "", snippet: x.snippet })),
        people_also_ask: r.peopleAlsoAsk.slice(0, 4).map((q) => q.question),
        searches_left: c.limits.searches - c.counts.searches,
      });
    }
    if (name === "read_page") {
      if (c.counts.reads >= c.limits.reads) return `Page budget for this run is used (${c.limits.reads}). Grade what you couldn't read as a lead.`;
      c.counts.reads++;
      return await readPage(c, String(input.url ?? ""), String(input.need ?? ""), input.full === true);
    }
    if (name === "verify_quote") {
      const url = fullUrl(String(input.url ?? "").trim()), quote = String(input.quote ?? "");
      const text = c.pages.get(url);
      if (text == null) return JSON.stringify({ on_page: false, why: "This page wasn't read in this run. read_page it first." });
      if (text === "<pdf>") return JSON.stringify({ on_page: null, why: "A PDF read as a document: check the quote against it yourself and mark verified only if it is there word for word." });
      const on = quoteIn(text, quote);
      const nums = numbersIn(quote);
      return JSON.stringify({ on_page: on, numbers_on_page: nums.filter((n) => text.replace(/,/g, "").includes(n)), numbers_missing: nums.filter((n) => !text.replace(/,/g, "").includes(n)) });
    }
    if (name === "file") return await fileIt(c, input as Filing);
    return `No tool called ${name}.`;
  } catch (e) {
    return `${name} failed: ${String((e as Error)?.message ?? e).slice(0, 300)}`;
  }
}

export async function librarySearch(c: ToolCtx, q: string): Promise<string> {
  const out: any[] = [];
  const vec = await embed(c.env, q);
  if (vec.length && c.env.REFS) {
    const r = await c.env.REFS.query(vec, { topK: 10, returnMetadata: "all" });
    for (const m of r.matches) {
      const md = (m.metadata ?? {}) as Record<string, unknown>;
      if (md.channel && md.channel !== c.channel) continue;      // another channel's references: not ours
      if (m.score < 0.55) continue;
      if (String(m.id).startsWith("kb:")) {
        const row = await c.env.DB.prepare("SELECT fid, episode, kind, claim, excerpt, url, source_tier, grade, verified, tags, expires FROM kb_filings WHERE vector_id = ? AND status = 'approved'").bind(m.id).first<any>();
        if (row) out.push({ id: `${row.episode}/${row.fid}`, score: +m.score.toFixed(2), ...row, stale: !!row.expires && row.expires < istDay() });
      } else out.push({ id: m.id, score: +m.score.toFixed(2), kind: md.kind ?? "reference", from: md.episode ?? "", text: short(Object.entries(md).map(([k, v]) => `${k}: ${v}`).join("; "), 500) });
    }
  }
  // Words too, so an approved filing that isn't embedded yet is still found.
  const words = q.toLowerCase().split(/\W+/).filter((w) => w.length > 3).slice(0, 4);
  if (words.length) {
    const like = words.map(() => "lower(claim) LIKE ?").join(" OR ");
    const { results } = await c.env.DB.prepare(`SELECT fid, episode, kind, claim, excerpt, url, source_tier, grade, verified, tags, expires FROM kb_filings WHERE channel = ? AND status = 'approved' AND (${like}) LIMIT 8`)
      .bind(c.channel, ...words.map((w) => `%${w}%`)).all<any>();
    for (const row of results) if (!out.some((o) => o.id === `${row.episode}/${row.fid}`)) out.push({ id: `${row.episode}/${row.fid}`, ...row, stale: !!row.expires && row.expires < istDay() });
  }
  return out.length ? JSON.stringify(out.slice(0, 12)) : "Nothing in the library for this yet (it fills as episodes are approved). Go down the ladder.";
}

export async function canonSearch(c: ToolCtx, q: string, sources: string[]): Promise<string> {
  const vec = await embed(c.env, q);
  if (!vec.length) return "Couldn't embed the query.";
  const pick = (sources.length ? sources : Object.keys(CANON)).filter((s) => CANON[s]);
  const hits: any[] = [];
  await Promise.all(pick.map(async (s) => {
    const idx = c.env[CANON[s].binding] as unknown as VectorizeIndex | undefined;
    if (!idx) return;
    const r = await idx.query(vec, { topK: 4, returnMetadata: "all" }).catch(() => null);
    for (const m of r?.matches ?? []) {
      if (m.score < 0.55) continue;
      const md = (m.metadata ?? {}) as Record<string, unknown>;
      hits.push({ id: `${s}:${m.id}`, score: +m.score.toFixed(2), title: short(md.title ?? md.section ?? md.text ?? "", 140), text: short(md.excerpt ?? md.text ?? md.title ?? "", 700), where: short(md.r2_key ?? md.source_key ?? md.source ?? md.r2Key ?? "", 120), status: short(md.status ?? md.decisionState ?? "", 40) });
    }
  }));
  hits.sort((a, b) => b.score - a.score);
  return hits.length ? JSON.stringify(hits.slice(0, 10)) : "No close match in the canon.";
}

const REPORTER = "anthropic/claude-haiku-5.5";
const REPORTER_SYSTEM = `You are a newsroom reporter. You read one source for the senior editor and bring back only what they asked for.
Rules: copy quotes word for word from the source (whole sentences, at least 8 words); never paraphrase inside a quote; never add a number that isn't in the source.
Say what kind of source it is and whether it is the original or quotes someone else (then give the original's name and link if the page has it).
If the page doesn't have what was asked, say so plainly. Answer only with JSON:
{"source_type":"primary|peer-reviewed|research firm|vendor or sponsored|press|forum|other","published":"date or empty","original":true,"cites":[{"name":"","url":""}],"quotes":[{"quote":"","numbers":[""],"shows":"what it shows for the need, one line"}],"missing":"what the page doesn't have, or empty","note":"sample, date, definitions or bias the editor should know"}`;

export async function readPage(c: ToolCtx, url0: string, need: string, full: boolean): Promise<string | any[]> {
  const url = fullUrl(url0.trim());
  // PDFs: the reader can't parse them, so the reporter reads the PDF as a document.
  if (/\.pdf($|\?)/i.test(url) || await isPdf(url)) {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!res?.ok) return `Couldn't open the PDF (${res ? `HTTP ${res.status}` : "no answer"}).`;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 3_000_000) return "The PDF is over 3 MB (too costly to read whole); find a page that quotes the figure, read that, and grade it a lead.";
    let bin = ""; const b = new Uint8Array(buf);
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    const doc = { type: "document", source: { type: "base64", media_type: "application/pdf", data: btoa(bin) } };
    if (full) { c.pages.set(url, "<pdf>"); return [{ type: "text", text: `PDF from ${hostOf(url)}. Quote it word for word.` }, doc]; }
    const r = await askJson<any>(c.env, { episode: c.episode, what: "Tab 1 reporter: PDF", model: REPORTER, maxTokens: 3000, system: REPORTER_SYSTEM,
      user: [{ type: "text", text: `Editor needs: ${need}\nSource: ${url}` }, doc] as any }).catch((e) => ({ error: String(e).slice(0, 200) }));
    c.pages.set(url, "<pdf>");
    return JSON.stringify({ url, read_by: "reporter (PDF: quotes not machine-checked; treat as verified only if the reporter marks the original)", ...r });
  }
  const r = await c.reader.read(url, 60000);
  if (!r.text) return `Couldn't read ${hostOf(url)}: ${r.note ?? "no text"}. Try another source, or grade what the snippet said as a lead.`;
  c.pages.set(url, r.text);
  if (full) return `Page: ${url} (via ${r.via})\n\n${r.text.slice(0, 12000)}`;
  const rep = await askJson<any>(c.env, { episode: c.episode, what: "Tab 1 reporter: page", model: REPORTER, maxTokens: 3000, system: REPORTER_SYSTEM,
    user: `Editor needs: ${need}\nSource: ${url}\n\n<page>\n${r.text.slice(0, 60000)}\n</page>` }).catch((e) => ({ error: String(e).slice(0, 200) }));
  // The reporter's quotes are checked against the page here: a quote that isn't on the page is dropped and said so.
  const quotes = Array.isArray(rep?.quotes) ? rep.quotes : [];
  const flat = r.text.replace(/,/g, "");
  const checked = quotes.slice(0, 8).map((q: any) => ({ ...q, verified: quoteIn(r.text, String(q.quote ?? "")), numbers_on_page: numbersIn(String(q.quote ?? "")).every((n) => flat.includes(n)) }));
  const dropped = checked.filter((q: any) => !q.verified).length;
  return JSON.stringify({ url, host: hostOf(url), ...rep, quotes: checked.filter((q: any) => q.verified), ...(dropped ? { dropped_unverified_quotes: dropped } : {}) });
}

async function isPdf(url: string): Promise<boolean> {
  const h = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(6000) }).catch(() => null);
  return /pdf/i.test(h?.headers.get("content-type") ?? "");
}

export async function fileIt(c: ToolCtx, f: Filing): Promise<string> {
  const id = String(f.id ?? "").trim().slice(0, 12);
  if (!id || !f.claim) return "A filing needs an id and a claim.";
  // A finding needs a verified excerpt or a primary/research source with a URL; otherwise it is filed as a lead.
  const grade = f.grade === "finding" && (f.verified || f.source_tier === "canon" || f.source_tier === "library") ? "finding" : "lead";
  const months = typeof f.expires_months === "number" && f.expires_months > 0 ? Math.min(36, f.expires_months) : null;
  const expires = months ? istDay(new Date(Date.now() + months * 30 * 864e5)) : null;
  const layer = f.kind === "canon" ? "canon" : f.kind === "case" ? "case" : f.category ? "category" : "episode";
  await c.env.DB.prepare(`INSERT INTO kb_filings (channel, episode, fid, kind, layer, category, claim, excerpt, url, source_tier, grade, verified, tags, expires, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      ON CONFLICT (channel, episode, fid) DO UPDATE SET kind = excluded.kind, layer = excluded.layer, category = excluded.category, claim = excluded.claim,
        excerpt = excluded.excerpt, url = excluded.url, source_tier = excluded.source_tier, grade = excluded.grade, verified = excluded.verified,
        tags = excluded.tags, expires = excluded.expires, updated_at = datetime('now') WHERE kb_filings.status != 'approved'`)
    .bind(c.channel, c.episode, id, String(f.kind), layer, short(f.category, 80), short(f.claim, 600), short(f.excerpt, 1200), short(f.url, 500),
      String(f.source_tier ?? ""), grade, f.verified ? 1 : 0, JSON.stringify((f.tags ?? []).slice(0, 12)), expires).run();
  return grade === f.grade ? `Filed ${id} (${grade}).` : `Filed ${id} as a lead: a finding needs a verified excerpt (verify_quote) or the canon.`;
}

export function fullUrlOf(u?: string): string {
  const t = String(u ?? "").trim();
  return /^https?:\/\/[^\s]+\.[^\s]+/.test(t) ? t : "";
}

/** A remembered link is live when it answers 2xx/3xx (HEAD, then GET for servers that refuse HEAD). Free: no search. */
export async function linkLive(u: string): Promise<boolean> {
  for (const method of ["HEAD", "GET"]) {
    const r = await fetch(u, { method, redirect: "follow", signal: AbortSignal.timeout(6000), headers: { "user-agent": "Mozilla/5.0" } }).catch(() => null);
    if (r && r.status < 400) return true;
    if (r && r.status !== 405 && r.status !== 403) return false;
  }
  return false;
}

/** Lower is better: government and regulators, then research and journals, then established press; vendors, blogs and forums last. */
export function tierOf(url: string): number {
  const h = hostOf(url);
  if (/\.gov\.in$|\.nic\.in$|\.gov$|rbi\.org\.in|mospi|data\.gov|worldbank|imf\.org|oecd/.test(h)) return 0;
  if (/\.edu|\.ac\.in|jstor|springer|sciencedirect|sagepub|wiley|informs|nber|ssrn|doi\.org|nielsen|kantar|deloitte|mckinsey|bcg|pwc|kpmg|ey\.com|bain|redseer|mintel|gwi|statista|ibef/.test(h)) return 1;
  if (/economictimes|livemint|business-standard|thehindu|hindustantimes|indianexpress|moneycontrol|financialexpress|reuters|bloomberg|forbesindia|yourstory|inc42|entrackr/.test(h)) return 2;
  if (/reddit|quora|youtube|instagram|facebook|medium|blogspot|wordpress/.test(h)) return 4;
  return 3;
}
