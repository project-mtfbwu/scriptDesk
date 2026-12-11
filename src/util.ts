import { AsyncLocalStorage } from "node:async_hooks";
/** Date in India (IST, UTC+5:30) as YYYY-MM-DD. */
export function istDay(d = new Date()): string {
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/** "15 Nov" style date for activity lines. */
export function shortDate(iso: string): string {
  const d = new Date(iso.includes("T") || iso.endsWith("Z") ? iso : iso.replace(" ", "T") + "Z");
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" });
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

const SUFFIX = /\b(private|pvt|limited|ltd|llp|inc|co|company|india|technologies|technology|tech|solutions|labs?)\b\.?/g;

/** The key that joins signals to one company card: lower case, no legal suffixes or punctuation. */
export function companyKey(name: string): string {
  const k = name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(SUFFIX, " ").replace(/\s+/g, " ").trim();
  return k || name.toLowerCase().trim();
}

/** Lead score: Fit gate × (Moment + Timing) ÷ 20 × min(1, Reach ÷ Effort), out of 100. */
export function leadScore(c: { fit: number; mom: number; time: number; reach: number; effort: number }): number {
  return Math.round(c.fit * (c.mom + c.time) / 20 * Math.min(1, c.reach / Math.max(1, c.effort)) * 100);
}

export const clamp = (n: unknown, lo: number, hi: number, dflt: number) => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt;
};

/** Which episode a desk run is for, so calls that don't take it (web search) still log against it. */
export const RUN_CTX = new AsyncLocalStorage<{ episode: string; desk?: string }>();

/** Live progress: what the working desk is doing right now ("Searching Google: …", "Opening gov.uk"). The page polls it.
    At most one write per episode every 800 ms; never fails the desk. */
const lastLive = new Map<string, number>();
export async function liveStep(env: Env, text: string, episode?: string) {
  const ctx = RUN_CTX.getStore(), ep = episode || ctx?.episode;
  if (!ep || !env.DB) return;
  const now = Date.now();
  if (now - (lastLive.get(ep) ?? 0) < 800) return;
  lastLive.set(ep, now);
  await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.live', json(?)) WHERE key = ?")
    .bind(JSON.stringify({ t: text.slice(0, 160), desk: ctx?.desk ?? "", at: now }), ep).run().catch(() => {});
}
