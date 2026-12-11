const EMBED = "@cf/baai/bge-base-en-v1.5";
type Document = {kind:string; text:string};
type Manifest = {ids:string[]; documents?:string[]; indexed?:boolean};
const root = (channel: string, episode: string) => `journeys/${channel}/${episode}`;

/** Full approved documents live in R2. Vectorize stores searchable chunks pointing back to them. */
export async function saveJourney(env: Env, channel: string, episode: string, documents: Document[]) {
  const base = root(channel,episode);
  const prior = await env.FILES.get(base + "/manifest.json");
  const previous = prior ? await prior.json<Manifest>() : {ids:[]};
  const chunks: {id:string;kind:string;text:string;position:number}[] = [];
  for (const document of documents.filter(document=>document.text.trim())) {
    await env.FILES.put(`${base}/${document.kind}.json`,JSON.stringify({...document,episode,channel,saved:new Date().toISOString()}));
    for (let start = 0, position = 0; start < document.text.length; start += 1600, position++) {
      chunks.push({id:`j:${channel}:${episode}:${document.kind}:${position}`,kind:document.kind,text:document.text.slice(start,start + 1800),position});
    }
  }
  const ids: string[] = [];
  await env.FILES.put(base + "/manifest.json",JSON.stringify({
    ids:[...new Set([...previous.ids,...chunks.map(chunk=>chunk.id)])],
    documents:[...new Set([...(previous.documents ?? []),...documents.map(document=>document.kind)])],indexed:false,
  }));
  for (let start = 0; start < chunks.length; start += 24) {
    const batch = chunks.slice(start,start + 24);
    const vectors = await env.AI.run(EMBED as any,{text:batch.map(chunk=>chunk.text)} as any) as {data?:number[][]};
    if (vectors.data?.length !== batch.length) throw new Error("Journey embedding response was incomplete");
    await env.REFS.upsert(batch.map((chunk,i)=>({id:chunk.id,values:vectors.data![i],metadata:{channel,kind:"journey",episode,document:chunk.kind,position:chunk.position}})));
    ids.push(...batch.map(chunk=>chunk.id));
  }
  const removed = previous.ids.filter(id=>!ids.includes(id));
  if (removed.length) await env.REFS.deleteByIds(removed);
  await env.FILES.put(base + "/manifest.json",JSON.stringify({ids,documents:documents.map(document=>document.kind),indexed:true,saved:new Date().toISOString()}));
  return ids.length;
}

export async function recallJourney(env: Env, channel: string, about: string, selfKey?: string) {
  try {
    const vector = await env.AI.run(EMBED as any,{text:[about.slice(0,2000)]} as any) as unknown as {data:number[][]};
    const matches = await env.REFS.query(vector.data[0],{topK:6,returnMetadata:"all",filter:{channel:{$eq:channel},kind:{$eq:"journey"}}});
    const examples: string[] = [], seen = new Set<string>();
    for (const hit of matches.matches ?? []) {
      const metadata = hit.metadata;
      if (hit.score < 0.55 || !metadata || metadata.episode === selfKey) continue;
      const key = `${metadata.episode}/${metadata.document}/${metadata.position}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const manifest = await env.FILES.get(root(channel,String(metadata.episode)) + "/manifest.json");
      if (!manifest || !(await manifest.json<Manifest>()).indexed) continue;
      const object = await env.FILES.get(`${root(channel,String(metadata.episode))}/${metadata.document}.json`);
      if (!object) continue;
      const document = await object.json<Document>();
      const start = Number(metadata.position) * 1600;
      examples.push(`${metadata.episode} · ${metadata.document}\n${document.text.slice(start,start + 1800)}`);
      if (examples.length >= 3) break;
    }
    return examples.join("\n\n");
  } catch (error) {
    console.warn("Journey recall unavailable",String(error));
    return "";
  }
}

export async function forgetJourney(env: Env, channel: string, episode: string) {
  const base = root(channel,episode), object = await env.FILES.get(base + "/manifest.json");
  if (!object) return;
  const manifest = await object.json<Manifest & {documents?:string[]}>();
  if (manifest.ids.length) await env.REFS.deleteByIds(manifest.ids);
  for (const kind of manifest.documents ?? []) await env.FILES.delete(`${base}/${kind}.json`);
  await env.FILES.delete(base + "/manifest.json");
}
