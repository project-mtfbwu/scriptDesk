// OAS Script Desk Worker: the page (static assets) and its API. Desk runs happen in the EpisodeWorkflow.

import { accessEmail, isLocal } from "./access";
import { pullAll } from "./airtable";
import { handleApi } from "./api";
import { json } from "./util";
import indexHtml from "../public/index.html";
import tab1Html from "../public/tab1.html";
import liveJs from "../public/live.js";

/** The pages, served from the Worker bundle: always the version this deploy was built from. */
const PAGES: Record<string, [string, string]> = {
  "/": [indexHtml, "text/html; charset=utf-8"], "/index.html": [indexHtml, "text/html; charset=utf-8"],
  "/tab1.html": [tab1Html, "text/html; charset=utf-8"], "/live.js": [liveJs, "application/javascript; charset=utf-8"],
};

export { EpisodeWorkflow } from "./workflow";
export { Tab1Workflow } from "./newsroom/tab1";

export default {
  async fetch(req, env, ctx): Promise<Response> {
    const url = new URL(req.url);
    const page = PAGES[url.pathname];
    if (page) return new Response(page[0], { headers: { "content-type": page[1], "cache-control": "no-cache" } });
    if (!url.pathname.startsWith("/api/")) {
      // The page and live.js always ask the server first, so a deploy shows on the next load (no stale tab).
      const r = await env.ASSETS.fetch(req);
      if (!/^\/($|index\.html$|live\.js$|tab1\.html$)/.test(url.pathname)) return r;
      const h = new Headers(r.headers); h.set("cache-control", "no-cache");
      const contentType = h.get("content-type");
      if (contentType && /^(text\/html|(?:text|application)\/javascript)(?:\s*;|$)/i.test(contentType) && !/;\s*charset=/i.test(contentType)) {
        h.set("content-type", `${contentType}; charset=utf-8`);
      }
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    }
    const me = (await accessEmail(req, env)) ?? (isLocal(req) ? "local dev" : null) ?? (env.OPEN_ACCESS === "1" ? "open (no login)" : null);
    if (url.pathname === "/api/auth") return json({ configured: !!(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD), local: isLocal(req), me });
    if (!me) return json({ error: "Sign in through Cloudflare Access." }, 401);
    try {
      return await handleApi(req, env, ctx, me);
    } catch (e) {
      console.error("api error", e);
      return json({ error: "Something went wrong on the server. The error is in the Worker logs." }, 500);
    }
  },
  // Every 15 minutes: pull each channel's Airtable table, so new headlines show on the Board.
  async scheduled(_ev, env, ctx) {
    ctx.waitUntil(pullAll(env));
  },
} satisfies ExportedHandler<Env>;
