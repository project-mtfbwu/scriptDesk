// Secrets, set with `wrangler secret put` (not in wrangler.jsonc, so `wrangler types` doesn't list them).
interface Env {
  /** Serper (Google web results). The same key as Scout Desk and Prospect Desk. Without it the scouts search nothing and say so. */
  SERPER_API_KEY?: string;
  /** Pexels (free stock photos and clips for the Assets lab). Without it the lab uses Openverse, which needs no key. */
  PEXELS_API_KEY?: string;
  /** Unsplash (free photos). Optional, same as Scout Desk. */
  UNSPLASH_ACCESS_KEY?: string;
  /** YouTube Data API (clips). Optional; without it clips come from Google Videos. */
  YOUTUBE_API_KEY?: string;
  /** Airtable personal access token for the Board sync and the status write-back. Without it the Board says so and the desks still run. */
  AIRTABLE_TOKEN?: string;
  /** Only for local tests against a fake Airtable; the real API when unset. */
  AIRTABLE_API?: string;
  /** "1" turns the login off (local testing only). */
  OPEN_ACCESS?: string;
}

// docs/prompts/*.md are bundled as text (wrangler.jsonc "rules"), so the prompt files stay the one source.
declare module "*.md" {
  const text: string;
  export default text;
}
declare module "*.html" {
  const text: string;
  export default text;
}
declare module "*/live.js" {
  const text: string;
  export default text;
}
