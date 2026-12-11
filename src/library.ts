// The channel References library: every reference you mark Use is kept (R2 JSON + a Vectorize embedding), so the
// Reference scout can recall your best ones in later episodes before it searches. If the Vectorize index doesn't
// exist yet, saving and recall quietly do nothing.

const EMBED = "@cf/baai/bge-base-en-v1.5"; // 768 dimensions, the index's size

type Ref = { id?: string; name: string; type?: string; mode?: string; line?: string; bridge?: string; then?: string; now?: string; proof?: string; fit?: string };
export type LibRef = Ref & { key: string; episode: string; saved: string };

const keyOf = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "ref";
const textOf = (r: Ref) => [r.name, r.type, r.mode, r.then && r.now ? `${r.then} → ${r.now}` : "", r.line, r.bridge].filter(Boolean).join(". ");

async function embed(env: Env, texts: string[]): Promise<number[][]> {
  const r = (await env.AI.run(EMBED as any, { text: texts } as any)) as { data?: number[][] };
  return r.data ?? [];
}

/** Saves one reference you marked Use. Same name in another episode = the same library entry, updated. */
export async function saveRef(env: Env, episode: string, ref: Ref, channel = "OAS"): Promise<{ key: string; indexed: boolean }> {
  const key = keyOf(ref.name), item: LibRef = { ...ref, key, episode, saved: new Date().toISOString() };
  await env.FILES.put(`library/${channel}/refs/${key}.json`, JSON.stringify(item), { httpMetadata: { contentType: "application/json" } });
  try {
    const [v] = await embed(env, [textOf(ref)]);
    await env.REFS.upsert([{ id: `${channel}:${key}`, values: v, metadata: { channel, kind:"reference", key, name: ref.name.slice(0, 120), mode: String(ref.mode ?? ""), episode } }]);
    return { key, indexed: true };
  } catch (e) {
    console.warn("library index skipped", String(e));
    return { key, indexed: false };
  }
}

/** The library's closest references to this episode, for the Reference scout. Empty when the index isn't there. */
export async function recallRefs(env: Env, about: string, channel = "OAS", k = 5): Promise<LibRef[]> {
  try {
    const [v] = await embed(env, [about.slice(0, 2000)]);
    const m = await env.REFS.query(v, { topK:k, returnMetadata:"all", filter:{channel:{$eq:channel},kind:{$eq:"reference"}} });
    const out: LibRef[] = [];
    for (const hit of m.matches ?? []) {
      if (hit.score < 0.55 || hit.metadata?.channel !== channel || !hit.metadata?.key || hit.metadata?.kind && hit.metadata.kind !== "reference") continue;
      const o = await env.FILES.get(`library/${channel}/refs/${hit.metadata.key}.json`);
      if (o) out.push(await o.json());
      if (out.length >= k) break;
    }
    return out;
  } catch (e) {
    console.warn("library recall skipped", String(e));
    return [];
  }
}

export async function listRefs(env: Env, channel = "OAS"): Promise<LibRef[]> {
  const l = await env.FILES.list({ prefix: `library/${channel}/refs/`, limit: 500 });
  return (await Promise.all(l.objects.map(async (o) => (await env.FILES.get(o.key))?.json<LibRef>()))).filter(Boolean) as LibRef[];
}

/* ---------- Block library: blocks you save with "Save to library", per channel (R2 JSON) ---------- */
export type LibBlock = { id: string; name: string; tags: string[]; md: string; src: string; ep?: string; saved?: string };
const blocksKey = (channel: string) => `library/${channel}/blocks.json`;
export async function listBlocks(env: Env, channel: string): Promise<LibBlock[]> {
  const o = await env.FILES.get(blocksKey(channel));
  return o ? ((await o.json()) as LibBlock[]) : [];
}
export async function saveBlock(env: Env, channel: string, b: Partial<LibBlock>, del = false): Promise<LibBlock[]> {
  const all = (await listBlocks(env, channel)).filter((x) => x.id !== b.id);
  if (!del && b.md && b.name) all.unshift({ id: String(b.id || "U" + Date.now()), name: String(b.name).slice(0, 80), tags: (b.tags ?? []).map(String).slice(0, 8), md: String(b.md).slice(0, 6000), src: `Saved · ${b.ep ?? ""}`.trim(), ep: b.ep, saved: new Date().toISOString() });
  await env.FILES.put(blocksKey(channel), JSON.stringify(all.slice(0, 300)), { httpMetadata: { contentType: "application/json" } });
  return all;
}
