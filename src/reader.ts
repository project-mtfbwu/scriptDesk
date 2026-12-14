// The page reader: one job. It opens a source page and returns its readable text, so a desk checks a claim
// against the page itself, not Google's two-line snippet.
// A plain fetch first (free, fast). Only when that is blocked (401/403/429/503), fails, or comes back nearly
// empty (a page built with JavaScript) does it open the page in Cloudflare's browser (Browser Rendering).
// One browser per desk run, reused for every page, closed by close(). Each browser open is logged in ai_usage.

import puppeteer from "@cloudflare/puppeteer";
import { istDay, liveStep } from "./util";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const THIN = 600; // fewer readable characters than this means the page is probably drawn by JavaScript

const clean = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>|<(nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/\s+/g, " ").trim();

export const fullUrl = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${url.replace(/^\/+/, "")}`);

export type Read = { text: string; via: "fetch" | "browser" | "none"; note?: string; cached?: string };

/* ---------- The shared page cache (Stability pipeline, phase 6; spec "R2 page cache by URL and date") ----------
   A page opened by a Stability desk is kept in R2 at pages/<sha256 of the URL>/<YYYY-MM-DD>.json, one capture per day,
   so a re-run, a re-check or another episode reads the same page for free, and the capture shows what the page said
   on the day its evidence was taken. It is reused only within the freshness window (the Library setting, 6 months by
   default). Only a Reader made with `cache` uses it, and only Stability desks pass that, so every other episode reads
   pages exactly as before. Tests write it to the local R2 only. */
type Capture = { url: string; at: string; limit: number; text: string; via: "fetch" | "browser" };
const DAY = 24 * 60 * 60 * 1000;
async function sha(text: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, "0")).join("");
}
export const pagePrefix = async (url: string) => `pages/${await sha(fullUrl(url.trim()))}/`;
/** The newest capture of this page within `days`, holding at least `limit` characters (or the whole page). */
export async function cachedPage(env: Env, url: string, limit: number, days: number): Promise<Read | null> {
  const prefix = await pagePrefix(url);
  const listed = await env.FILES.list({ prefix }).catch(() => null);
  const keys = (listed?.objects ?? []).map((o) => o.key).sort().reverse();
  for (const key of keys) {
    const day = key.slice(prefix.length, prefix.length + 10);
    if (Date.now() - Date.parse(`${day}T00:00:00Z`) > days * DAY) break; // older captures are older still
    const c = await (await env.FILES.get(key).catch(() => null))?.json<Capture>().catch(() => null);
    if (c?.text && (c.limit >= limit || c.text.length < c.limit)) return { text: c.text, via: c.via, cached: day };
  }
  return null;
}
async function keepPage(env: Env, url: string, limit: number, r: Read) {
  if (!r.text || r.via === "none") return;
  const at = new Date().toISOString();
  const c: Capture = { url, at, limit, text: r.text, via: r.via };
  await env.FILES.put(`${await pagePrefix(url)}${at.slice(0, 10)}.json`, JSON.stringify(c), { httpMetadata: { contentType: "application/json" } }).catch(() => {});
}

export class Reader {
  private browser: any = null;
  private browserFailed = "";
  opened = 0;
  private reads = new Map<string, Promise<Read>>();
  private browserAttempts = 0;
  // cache: the shared page cache (Stability desks only), reused for `days`.
  constructor(private env: Env, private episode = "", private budget: {deadline?:number; browserAttempts?:number; cache?:{days:number}} = {}) {}

  private remaining(max: number) {
    return Math.max(1,Math.min(max,(this.budget.deadline ?? Infinity) - Date.now()));
  }

  /** The page's readable text, up to `max` characters. Never throws: a page it can't open says why in `note`. */
  async read(url: string, max = 7000): Promise<Read> {
    const u = fullUrl(url.trim());
    const limit = Math.max(7000, max);
    const key = JSON.stringify([u, limit]);
    let read = this.reads.get(key);
    if (!read) {
      read = this.readCached(u, limit);
      this.reads.set(key, read);
    }
    const result = await read;
    return { ...result, text: result.text.slice(0, max) };
  }

  private async readCached(u: string, limit: number): Promise<Read> {
    const shared = this.budget.cache;
    if (!shared || !this.env.FILES) return this.readEpisode(u, limit);
    const hit = await cachedPage(this.env, u, limit, shared.days);
    if (hit) return hit;
    const result = await this.readEpisode(u, limit);
    if (!result.cached) await keepPage(this.env, u, limit, result);
    return result;
  }

  private async readEpisode(u: string, limit: number): Promise<Read> {
    if (!this.episode || !this.env.FILES) return this.readPage(u, limit);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([u, limit])));
    const id = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
    const key = `episodes/${this.episode}/source-cache/${id}.json`;
    const object = await this.env.FILES.get(key).catch(() => null);
    if (object && Date.now() - object.uploaded.getTime() < 6 * 60 * 60 * 1000) {
      const cached = await object.json<Read>().catch(() => null);
      if (cached?.text) return cached;
    }
    const result = await this.readPage(u, limit);
    if (result.text) await this.env.FILES.put(key, JSON.stringify(result)).catch(() => {});
    return result;
  }

  private async readPage(u: string, max: number): Promise<Read> {
    if (this.budget.deadline && Date.now() >= this.budget.deadline) return {text:"",via:"none",note:"Reference discovery time limit reached"};
    let why = "";
    const host = (() => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u.slice(0, 40); } })();
    await liveStep(this.env, `Opening ${host}`);
    try {
      const res = await fetch(u, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,*/*" }, redirect: "follow", signal: AbortSignal.timeout(this.remaining(12000)) });
      const type = res.headers.get("content-type") || "";
      if (res.ok && /pdf/i.test(type)) return { text: "", via: "none", note: "a PDF: open it by hand" };
      if (res.ok) {
        const text = clean((await res.text()).slice(0, 600_000));
        if (text.length >= THIN) return { text: text.slice(0, max), via: "fetch" };
        why = "the page is drawn by JavaScript";
      } else why = `HTTP ${res.status}`;
    } catch (e) {
      why = String((e as Error)?.message ?? e).slice(0, 80);
    }
    await liveStep(this.env, `Opening ${host} in the browser (${why})`);
    const b = await this.inBrowser(u, max);
    return b ?? { text: "", via: "none", note: `couldn't open (${why}${this.browserFailed ? `; browser: ${this.browserFailed}` : ""})` };
  }

  private async inBrowser(u: string, max: number): Promise<Read | null> {
    if (!(this.env as any).BROWSER || this.browserFailed) return null;
    if (this.browserAttempts >= (this.budget.browserAttempts ?? Infinity) || this.remaining(10000) < 1000) return null;
    this.browserAttempts++;
    if (!this.browser) {
      try {
        const launch = puppeteer.launch((this.env as any).BROWSER);
        let timer: ReturnType<typeof setTimeout> | undefined;
        let expired = false;
        try {
          this.browser = await Promise.race([launch,new Promise<never>((_,reject) => {
            timer = setTimeout(() => { expired = true; reject(new Error("Browser launch time limit reached")); },this.remaining(6000));
          })]);
        } finally {
          if (timer) clearTimeout(timer);
          if (expired) void launch.then(browser => browser.close()).catch(() => {});
        }
      } catch (e) {
        this.browserFailed = String((e as Error)?.message ?? e).slice(0, 80); // no browser this run; fetch only
        console.warn("reader browser launch", this.browserFailed);
        return null;
      }
      await this.env.DB?.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, 'browser/render', 'page reader', 1, 0, 0)")
        .bind(istDay(), this.episode).run().catch(() => {});
    }
    try {
      const page = await this.browser.newPage();
      try {
        await page.setUserAgent(UA);
        await page.goto(u, { waitUntil: "domcontentloaded", timeout: this.remaining(20000) });
        await new Promise((r) => setTimeout(r, this.remaining(1500))); // let the page draw itself
        const text = String(await page.evaluate(`(() => { const m = document.querySelector("article,main"), t = m ? m.innerText : ""; return t.length > 800 ? t : (document.body ? document.body.innerText : t); })()`)).replace(/\s+/g, " ").trim();
        this.opened++;
        return text ? { text: text.slice(0, max), via: "browser" } : null;
      } finally {
        await page.close().catch(() => {});
      }
    } catch (e) {
      console.warn("reader browser", u, String((e as Error)?.message ?? e).slice(0, 80)); // this page only
      return null;
    }
  }

  /** A PNG of the page's first screen, usernames blurred (they're real people). Null when the browser can't open it. */
  async shot(url: string): Promise<ArrayBuffer | null> {
    if (!(this.env as any).BROWSER || this.browserFailed) return null;
    if (!this.browser) {
      try { this.browser = await puppeteer.launch((this.env as any).BROWSER); }
      catch (e) { this.browserFailed = String((e as Error)?.message ?? e).slice(0, 80); return null; }
      await this.env.DB?.prepare("INSERT INTO ai_usage (day, episode, model, what, input_tokens, output_tokens, usd) VALUES (?, ?, 'browser/render', 'lead screenshot', 1, 0, 0)")
        .bind(istDay(), this.episode).run().catch(() => {});
    }
    try {
      const page = await this.browser.newPage();
      try {
        await page.setUserAgent(UA);
        await page.setViewport({ width: 900, height: 1200 });
        await page.goto(fullUrl(url), { waitUntil: "domcontentloaded", timeout: 20000 });
        await new Promise((r) => setTimeout(r, 2000));
        await page.evaluate(`(() => { const st = document.createElement("style"); st.textContent = 'a[href*="/user/"], a[href*="/u/"], [class*="author" i], [class*="username" i], [data-testid*="author" i], faceplate-tracker[noun="user_profile"], img[alt*="avatar" i] { filter: blur(6px) !important; }'; document.head.appendChild(st); })()`);
        const png = await page.screenshot({ type: "png" });
        return (png as Uint8Array).buffer.slice((png as Uint8Array).byteOffset, (png as Uint8Array).byteOffset + (png as Uint8Array).byteLength) as ArrayBuffer;
      } finally { await page.close().catch(() => {}); }
    } catch (e) {
      console.warn("reader shot", url, String((e as Error)?.message ?? e).slice(0, 80));
      return null;
    }
  }

  async close() {
    if (this.browser) await this.browser.close().catch(() => {});
    this.browser = null;
  }
}

/** The text a desk prompt shows for one page. */
export const readText = (r: Read) => (r.text ? r.text : `(${r.note || "couldn't open"})`);
