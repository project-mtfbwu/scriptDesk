// The Board ↔ Airtable. Each channel has one Airtable table (its link in the channel profile, else AIRTABLE_BASE /
// AIRTABLE_TABLE). Airtable owns the headline, context, show, slot, date and job: a pull copies them onto the
// episodes. The desk owns the episode key, stage, status, cost, script folder and title package: it writes those
// back. The one record the desk creates is an extra: an episode you start from Create episode gets its own row
// (headline, context, job, key, Source = Script Desk), unscheduled, for you to place in Airtable. Nothing is deleted.
//
// Column names are matched by name (Headline / Title / the primary field, Context / Notes, …). AIRTABLE_MAP (JSON)
// or the channel's airtable.map overrides any of them. A desk column the table doesn't have is skipped and listed
// on the Board, so you can add it in Airtable.

import { DESK_IDS } from "./desks";
import { costOf, createEpisode, getChannel, getEpisode, getOutput } from "./store";

export type Field = "key" | "title" | "context" | "show" | "slot" | "type" | "date" | "job" | "stage" | "status" | "cost" | "link" | "titles" | "approved";
type Map = Partial<Record<Field, string>>;
const OWNED: Field[] = ["title", "context", "show", "slot", "type", "date", "job"];
const DESK: Field[] = ["key", "stage", "status", "cost", "link", "titles", "approved"];
const ALIASES: Record<Field, string[]> = {
  title: ["Headline", "Title", "Topic"], context: ["Context", "Notes", "Brief", "Idea"], show: ["Show", "Series", "Format"],
  slot: ["Slot", "Week", "Pillar", "Theme"], type: ["Content Type", "Content type", "Type"], date: ["Date", "Publish date", "Post date", "Publish on", "Scheduled"], job: ["Job", "Goal", "Funnel"],
  // Desk columns only match their own names, so the desk never writes into a column of yours like "Status".
  key: ["Episode", "Episode key", "Desk key"], stage: ["Desk stage"], status: ["Desk status"], cost: ["Desk cost"],
  link: ["Script folder", "Final folder"], titles: ["Title package"], approved: ["Approved"],
};

type Cfg = { base: string; table: string; url: string; map: Map };
type Rec = { id: string; fields: Record<string, unknown> };
type AirtableStatus = { episode: string; stage: string; status: string; contentStatus: string; production: string };
export type Fresh = { airtable?: AirtableStatus; rec: string; key: string; n: number; title: string; context: string; show: string; slot: string; type: string; date: string; job: string };
/** Tag colours per column, as Airtable names them (e.g. "pinkBright"), for single and multiple select columns. */
type Colors = Partial<Record<"show" | "slot" | "type", Record<string, string>>>;
export type Board = { ready: boolean; table: string; url: string; synced: string; fresh: Fresh[]; links: Record<string, string>; eps: Record<string, Partial<Fresh>>; map: Map; missing: string[]; note: string; colors?: Colors; error?: string };

const API = (env: Env) => (env.AIRTABLE_API || "https://api.airtable.com").replace(/\/$/, "");
const boardKey = (ch: string) => `airtable/${ch}/board.json`;

export function parseUrl(u: string): { base: string; table: string } | null {
  const m = String(u).match(/(app[A-Za-z0-9]{14})\/(tbl[A-Za-z0-9]{14})/);
  return m ? { base: m[1], table: m[2] } : null;
}

function cfgOf(env: Env, ch: Record<string, any>): Cfg | null {
  if (!env.AIRTABLE_TOKEN) return null;
  const own = ch.airtable?.url ? parseUrl(ch.airtable.url) : null;
  // AIRTABLE_BASE / AIRTABLE_TABLE is OAS's table; any other channel needs its own link.
  const base = own?.base ?? (ch.key === "OAS" ? env.AIRTABLE_BASE : ""), table = own?.table ?? (ch.key === "OAS" ? env.AIRTABLE_TABLE : "");
  if (!base || !table) return null;
  let map: Map = {};
  try { map = { ...JSON.parse(env.AIRTABLE_MAP || "{}"), ...(ch.airtable?.map ?? {}) }; } catch { map = { ...(ch.airtable?.map ?? {}) }; }
  return { base, table, url: `https://airtable.com/${base}/${table}`, map };
}

export function airtableReady(env: Env): boolean {
  return !!(env.AIRTABLE_TOKEN && env.AIRTABLE_BASE && env.AIRTABLE_TABLE);
}

async function at(env: Env, c: Cfg, path: string, init: RequestInit = {}) {
  const r = await fetch(`${API(env)}/v0/${c.base}/${encodeURIComponent(c.table)}${path}`, { ...init, headers: { authorization: `Bearer ${env.AIRTABLE_TOKEN}`, "content-type": "application/json" } });
  if (!r.ok) throw new Error(`Airtable said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json<any>();
}

/** Every record, in the order of the given view (the table's first view, so row numbers match your grid). */
async function listAll(env: Env, c: Cfg, view?: string): Promise<Rec[]> {
  const out: Rec[] = [];
  let offset = "";
  for (let i = 0; i < 30; i++) {
    const d = await at(env, c, `?pageSize=100${view ? `&view=${encodeURIComponent(view)}` : ""}${offset ? `&offset=${encodeURIComponent(offset)}` : ""}`);
    out.push(...(d.records ?? []));
    if (!d.offset) break;
    offset = d.offset;
  }
  return out;
}

/** The table's name and columns (needs the token's schema.bases:read scope; null without it). */
async function schema(env: Env, c: Cfg): Promise<{ name: string; fields: string[]; primary: string; view?: string; choices: Record<string, Record<string, string>> } | null> {
  try {
    const r = await fetch(`${API(env)}/v0/meta/bases/${c.base}/tables`, { headers: { authorization: `Bearer ${env.AIRTABLE_TOKEN}` } });
    if (!r.ok) return null;
    const t = ((await r.json<any>()).tables ?? []).find((x: any) => x.id === c.table || x.name === c.table);
    if (!t) return null;
    const fields = (t.fields ?? []).map((f: any) => String(f.name));
    const choices: Record<string, Record<string, string>> = {};
    for (const f of t.fields ?? []) if (f.options?.choices) choices[f.name] = Object.fromEntries(f.options.choices.filter((x: any) => x.color).map((x: any) => [x.name, x.color]));
    return { name: t.name, fields, primary: (t.fields ?? []).find((f: any) => f.id === t.primaryFieldId)?.name ?? fields[0], view: (t.views ?? []).find((v: any) => v.type === "grid")?.id ?? t.views?.[0]?.id, choices };
  } catch { return null; }
}

/** Which column holds what. Without the schema, empty columns can't be seen, so desk columns use their first name and a
 *  write to a column that isn't there is dropped (see patch). */
function resolve(c: Cfg, names: string[] | null, primary: string | undefined): { map: Map; missing: string[] } {
  const lower = new Map((names ?? []).map((n) => [n.toLowerCase(), n]));
  const map: Map = {}, missing: string[] = [];
  for (const f of [...OWNED, ...DESK]) {
    const want = c.map[f] ? [c.map[f]!] : ALIASES[f];
    const hit = want.map((w) => lower.get(w.toLowerCase())).find(Boolean);
    if (hit) map[f] = hit;
    else if (f === "title" && primary) map[f] = primary;
    else if (!names) map[f] = want[0];
    else if (DESK.includes(f)) missing.push(want[0]);
  }
  return { map, missing };
}

const norm = (v: unknown): string =>
  v == null || typeof v === "boolean" ? "" : Array.isArray(v) ? v.map(norm).filter(Boolean).join(", ") : typeof v === "object" ? String((v as any).name ?? (v as any).text ?? (v as any).email ?? "") : String(v);
function day(v: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(v)) return v;
  const d = new Date(v);
  return isNaN(+d) ? v : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");
}
function owned(f: Record<string, unknown>, map: Map): Omit<Fresh, "rec" | "key" | "n"> {
  const g = (k: Field) => (map[k] ? norm(f[map[k]!]).trim() : "");
  return { title: g("title"), context: g("context"), show: g("show"), slot: g("slot"), type: g("type"), date: day(g("date")), job: g("job").toUpperCase() };
}

/** PATCH one record (or POST a new one when id is null). A column the table doesn't have (422 UNKNOWN_FIELD_NAME)
 *  is dropped and the rest is sent again. */
async function patch(env: Env, c: Cfg, id: string | null, fields: Record<string, unknown>, made?: { id?: string }): Promise<string[]> {
  const skipped: string[] = [];
  for (let i = 0; i < 8 && Object.keys(fields).length; i++) {
    const r = await fetch(`${API(env)}/v0/${c.base}/${encodeURIComponent(c.table)}`, { method: id ? "PATCH" : "POST", headers: { authorization: `Bearer ${env.AIRTABLE_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ records: [id ? { id, fields } : { fields }], typecast: true }) });
    if (r.ok) { if (made) made.id = (await r.json<any>()).records?.[0]?.id; return skipped; }
    const t = await r.text(), bad = t.match(/Unknown field name: \\?"([^"\\]+)/)?.[1];
    if (r.status === 422 && bad && bad in fields) { delete fields[bad]; skipped.push(bad); continue; }
    throw new Error(`Airtable didn't take it (${r.status}): ${t.slice(0, 200)}`);
  }
  return skipped;
}

async function saved(env: Env, ch: string): Promise<Board | null> {
  const o = await env.FILES.get(boardKey(ch));
  return o ? o.json<Board>() : null;
}

/** The Board as last pulled (the cron pulls every 15 minutes; Sync now pulls at once). */
export async function getBoard(env: Env, chKey = "OAS"): Promise<Board> {
  return (await saved(env, chKey)) ?? (await pull(env, chKey));
}

/** Reads the whole table: Airtable's headline and schedule go onto the episodes it's linked to; records with no
 *  episode yet come back as new headlines (they don't run until you press ▶). */
/** A channel can list only some rows: `airtable.only = {field, values}` (e.g. PGS shorts by Content Type). No filter keeps every row. */
function kept(fields: Record<string, unknown>, only?: { field: string; values: string[] }): boolean {
  if (!only?.field || !only.values?.length) return true;
  const v = fields[only.field], got = (Array.isArray(v) ? v : [v]).map((x) => String((x as any)?.name ?? x ?? "").trim().toLowerCase());
  return only.values.some((w) => got.includes(w.trim().toLowerCase()));
}

export async function pull(env: Env, chKey = "OAS"): Promise<Board> {
  const ch = await getChannel(env, chKey), c = cfgOf(env, ch), before = await saved(env, chKey);
  const b: Board = { ready: !!c, table: ch.airtable?.name ?? "table", url: c?.url ?? "", synced: new Date().toISOString(), fresh: [], links: {}, eps: {}, map: {}, missing: [], note: "" };
  if (!c) { b.note = env.AIRTABLE_TOKEN ? "No Airtable table is set for this channel." : "Airtable isn't connected: AIRTABLE_TOKEN isn't set."; return b; }
  const sch = await schema(env, c);
  let recs: Rec[];
  try { recs = await listAll(env, c, sch?.view); }
  catch (e) { return { ...(before ?? b), ready: true, url: c.url, error: String((e as Error).message ?? e).slice(0, 240) }; }
  const names = sch?.fields ?? null;
  const { map, missing } = resolve(c, names, sch?.primary);
  b.table = sch?.name ?? ch.airtable?.name ?? b.table; b.map = map; b.missing = missing;
  b.colors = {};
  for (const k of ["show", "slot", "type"] as const) if (map[k] && sch?.choices[map[k]!]) b.colors[k] = sch.choices[map[k]!];
  if (!names) b.note = "The token can't read the table's columns (schema.bases:read), so desk columns are tried by name.";

  const { results } = await env.DB.prepare("SELECT key, title, context, meta, at_rec FROM episodes WHERE channel = ?").bind(chKey).all<Record<string, any>>();
  const byKey = new Map(results.map((e) => [e.key, e])), byRec = new Map(results.filter((e) => e.at_rec).map((e) => [e.at_rec, e]));
  const writes: D1PreparedStatement[] = [], keyBack: [string, string][] = [];
  for (const [i, r] of recs.entries()) {
    const n = i + 1, o = owned(r.fields, map), key = map.key ? norm(r.fields[map.key]).trim() : "";
    if (!o.title) continue;
    const value = (field: Field) => norm(r.fields[map[field] ?? ""]).trim();
    const airtable: AirtableStatus = {
      episode:key, stage:value("stage"), status:value("status"), contentStatus:map.status === "Status" ? "" : norm(r.fields.Status).trim(),
      production:value("link"),
    };
    const e = byRec.get(r.id) ?? (key ? byKey.get(key) : undefined);
    if (!e && !kept(r.fields, ch.airtable?.only)) continue;
    if (!e) { b.fresh.push({ airtable, rec: r.id, key: new RegExp(`^${chKey}-\\d{3,4}$`).test(key) ? key : "", n, ...o }); continue; }
    b.links[e.key] = r.id;
    if (map.key && key !== e.key) keyBack.push([r.id, e.key]); // the row gets its episode key (PGS-103) once the column exists
    const meta = JSON.parse(e.meta || "{}"), next = { ...meta };
    for (const k of ["show", "slot", "type", "date", "job"] as const) if (o[k]) next[k] = o[k];
    b.eps[e.key] = { n, airtable, title: o.title, context: o.context, show: next.show, slot: next.slot, type: next.type, date: next.date, job: next.job };
    if (o.title !== e.title || o.context !== e.context || JSON.stringify(next) !== JSON.stringify(meta) || e.at_rec !== r.id)
      writes.push(env.DB.prepare("UPDATE episodes SET title = ?, context = ?, meta = json_patch(meta, json(?)), at_rec = ?, updated_at = datetime('now') WHERE key = ?").bind(o.title, o.context, JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k,v]) => ["show","slot","type","date","job"].includes(k) && v))), r.id, e.key));
  }
  // OAS: the KPI War Room table is the only truth. A link to any other row is retired (kept in meta.retired_airtable, data stays).
  if (chKey === "OAS" && recs.length) {
    const live = new Set(recs.map((r) => r.id));
    for (const e of results) if (e.at_rec && !live.has(e.at_rec)) {
      const meta = JSON.parse(e.meta || "{}");
      writes.push(env.DB.prepare("UPDATE episodes SET meta = ?, at_rec = NULL, updated_at = datetime('now') WHERE key = ?").bind(JSON.stringify({ ...meta, retired_airtable: [...new Set([...(meta.retired_airtable ? [].concat(meta.retired_airtable) : []), e.at_rec])] }), e.key));
    }
  }
  if (writes.length) await env.DB.batch(writes);
  for (const [rec, k] of keyBack.slice(0, 20)) await patch(env, c, rec, { [map.key!]: k }).catch((x) => console.warn("key write-back", k, String(x)));
  await env.FILES.put(boardKey(chKey), JSON.stringify(b), { httpMetadata: { contentType: "application/json" } });
  return b;
}

async function mapOf(env: Env, chKey: string): Promise<{ c: Cfg; map: Map } | null> {
  const ch = await getChannel(env, chKey), c = cfgOf(env, ch);
  if (!c) return null;
  const b = await saved(env, chKey);
  return { c, map: b?.map && Object.keys(b.map).length ? b.map : resolve(c, null, undefined).map };
}

/** Your edit on the Board (headline or context), written to Airtable first, then to the episode. */
export async function editField(env: Env, chKey: string, f: { key?: string; rec?: string; field: "title" | "context"; value: string }): Promise<{ ok: boolean; note: string }> {
  const m = await mapOf(env, chKey);
  if (!m) return { ok: false, note: "Airtable isn't connected for this channel." };
  const e = f.key ? await getEpisode(env, f.key) : null;
  const rec = f.rec ?? e?.at_rec ?? (await pull(env, chKey)).links[f.key ?? ""];
  if (!rec) return { ok: false, note: `${f.key} isn't linked to an Airtable record.` };
  const col = m.map[f.field];
  if (!col) return { ok: false, note: `No ${f.field} column found in Airtable.` };
  await patch(env, m.c, rec, { [col]: f.value });
  if (e) await env.DB.prepare(`UPDATE episodes SET ${f.field === "title" ? "title" : "context"} = ?, updated_at = datetime('now') WHERE key = ?`).bind(f.value, e.key).run();
  const b = await saved(env, chKey);
  if (b) {
    const n = b.fresh.find((x) => x.rec === rec); if (n) n[f.field] = f.value;
    if (e && b.eps[e.key]) b.eps[e.key]![f.field] = f.value;
    await env.FILES.put(boardKey(chKey), JSON.stringify(b), { httpMetadata: { contentType: "application/json" } });
  }
  return { ok: true, note: `${f.field === "title" ? "Headline" : "Context"} saved to Airtable.` };
}

/** ▶ on a new headline: make the episode from the record and write its key back. The caller starts the run. */
export async function startFromRecord(env: Env, chKey: string, rec: string): Promise<string> {
  const m = await mapOf(env, chKey);
  if (!m) throw new Error("Airtable isn't connected for this channel.");
  const r = (await at(env, m.c, `/${encodeURIComponent(rec)}`)) as Rec;
  const o = owned(r.fields, m.map), wanted = m.map.key ? norm(r.fields[m.map.key]).trim() : "";
  if (!o.title) throw new Error("That record has no headline.");
  const key = await createEpisode(env, { channel: chKey, key: wanted, title: o.title, context: o.context, at_rec: rec, meta: { show: o.show || "To decide", slot: o.slot || "Not linked", type: o.type, date: o.date || "Not scheduled", job: ["LEAD", "SELL", "SCALE"].includes(o.job) ? o.job : "TBD" } });
  if (m.map.key) await patch(env, m.c, rec, { [m.map.key]: key }).catch((e) => console.warn("key write-back", String(e)));
  const b = await saved(env, chKey);
  if (b) { b.fresh = b.fresh.filter((x) => x.rec !== rec); b.links[key] = rec; await env.FILES.put(boardKey(chKey), JSON.stringify(b), { httpMetadata: { contentType: "application/json" } }); }
  return key;
}

/** Create episode on the desk: the episode gets its own Airtable row, unscheduled, so you can place it there. */
export async function addExtra(env: Env, chKey: string, key: string, f: { title: string; context: string; job: string }): Promise<string> {
  const m = await mapOf(env, chKey);
  if (!m) return "Airtable isn't connected, so this episode is on the desk only.";
  const fields: Record<string, unknown> = { Source: "Script Desk" }, put = (k: Field, v: string) => { if (m.map[k] && v) fields[m.map[k]!] = v; };
  put("title", f.title); put("context", f.context); put("key", key);
  if (["LEAD", "SELL", "SCALE"].includes(f.job)) put("job", f.job);
  const made: { id?: string } = {};
  await patch(env, m.c, null, fields, made);
  if (!made.id) return "Airtable didn't return the new row.";
  await env.DB.prepare("UPDATE episodes SET at_rec = ? WHERE key = ?").bind(made.id, key).run();
  const b = await saved(env, chKey);
  if (b) { b.links[key] = made.id; await env.FILES.put(boardKey(chKey), JSON.stringify(b), { httpMetadata: { contentType: "application/json" } }); }
  return "Added to Airtable as an extra, unscheduled. Place it in the schedule there.";
}

const PHASE: [string, string[]][] = [["Brief", ["brief","youwww","premise","youbrief"]], ["First draft", ["teach","youdraft"]], ["Research 1", ["data","buyer"]], ["Anjay input", ["youinput"]], ["Research 2", ["plan","pain","official","case","culture","parallel","counter","fact","your2"]], ["Dossier", ["news","youdossier"]], ["Story", ["angle","you1","struct","you3"]], ["Assets", ["assets","youassets"]], ["Script", ["writer","youedit"]], ["Final", ["pack","you2"]]];
const WORD: Record<string, string> = { idle: "Not running", running: "Running", pausing: "Pausing", paused: "Paused", stopped: "Stopped", waiting: "Waiting on you", done: "Approved", failed: "Failed" };

/** Writes the desk's side to the episode's record: key, stage, status, cost, and (when there) script folder, title package, approved date. */
export async function pushStatus(env: Env, key: string, extra: { link?: string; approved?: boolean; date?: string; titles?: string[] } = {}): Promise<{ ok: boolean; note: string }> {
  const e = await getEpisode(env, key);
  if (!e) return { ok: false, note: `No episode ${key}.` };
  const m = await mapOf(env, e.channel);
  if (!m) return { ok: false, note: "Airtable isn't connected yet, so nothing was written there." };
  let rec = e.at_rec;
  if (!rec && m.map.key) {
    const d = await at(env, m.c, `?maxRecords=2&filterByFormula=${encodeURIComponent(`{${m.map.key}} = '${key}'`)}`);
    if (d.records?.length === 1) { rec = d.records[0].id; await env.DB.prepare("UPDATE episodes SET at_rec = ? WHERE key = ?").bind(rec, key).run(); }
  }
  if (!rec) return { ok: false, note: `${key} isn't linked to an Airtable record.` };
  const desk = DESK_IDS[e.progress], done = e.progress >= DESK_IDS.length;
  const phase = done ? "Approved" : PHASE.find(([, d]) => d.includes(desk as string))?.[0] ?? "Brief";
  const pack = await getOutput<{ titles?: [string, string][] }>(env, key, "pack");
  const f: Record<string, unknown> = {}, put = (k: Field, v: unknown) => { if (m.map[k] && v !== undefined && v !== "") f[m.map[k]!] = v; };
  put("key", key);
  put("stage", phase);
  put("status", WORD[done ? "done" : e.run_status] ?? e.run_status);
  put("cost", Math.round((await costOf(env, key)) * 1000) / 1000);
  const titles = extra.titles ?? pack?.titles?.map(t => t[0]);
  put("titles", titles?.length ? titles.join("\n") : undefined);
  put("link", extra.link);
  if (extra.approved) {
    if (!m.map.link) return { ok: false, note: "Airtable is missing the Script folder or Final folder field." };
    put("approved", extra.date || new Date().toISOString().slice(0, 10));
  }
  const skipped = await patch(env, m.c, rec, f);
  if (extra.approved && skipped.includes(m.map.link!)) return { ok: false, note: "Airtable did not save the production link. Check the Script folder field." };
  return { ok: true, note: `Airtable updated: ${key} is ${phase} · ${f[m.map.status ?? ""] ?? ""}${skipped.length ? ` (no ${skipped.join(", ")} column)` : ""}.` };
}

/** Approve: status, title package, script folder and the approved date. */
export function writeApproval(env: Env, f: { key: string; link: string; date: string; titles: string[] }) {
  return pushStatus(env, f.key, { link: f.link, approved: true, date: f.date, titles: f.titles });
}

/** Never lets Airtable trouble stop a run. */
export const pushQuiet = (env: Env, key: string, extra?: { link?: string; approved?: boolean }) =>
  pushStatus(env, key, extra).then((r) => r.note).catch((e) => `Airtable skipped: ${String(e).slice(0, 160)}`);

/** The desk columns, as created in a table that doesn't have them yet (Airtable field types). */
const DESK_TYPES: Record<string, { type: string; options?: Record<string, unknown>; description: string }> = {
  key: { type: "singleLineText", description: "Script Desk episode key, e.g. PGS-103. Written by the desk." },
  stage: { type: "singleLineText", description: "Which Script Desk stage the episode is at. Written by the desk." },
  status: { type: "singleLineText", description: "Running, waiting for you, done… Written by the desk." },
  cost: { type: "number", options: { precision: 3 }, description: "AI and search cost so far, in USD. Written by the desk." },
  link: { type: "url", description: "The final script folder. Written by the desk on approval." },
  titles: { type: "multilineText", description: "Title options from the Packaging desk." },
  approved: { type: "date", options: { dateFormat: { name: "iso" } }, description: "The day the script was approved." },
};

/** Creates the desk columns a channel's table is missing (needs the token's schema.bases:write), then syncs and writes
 *  every linked episode's status into them. Your own columns are never touched. */
export async function addDeskColumns(env: Env, chKey: string): Promise<{ ok: boolean; made: string[]; failed: string[]; note: string }> {
  const ch = await getChannel(env, chKey), c = cfgOf(env, ch);
  if (!c || !env.AIRTABLE_TOKEN) return { ok: false, made: [], failed: [], note: "Airtable isn't connected for this channel." };
  const sch = await schema(env, c);
  if (!sch) return { ok: false, made: [], failed: [], note: "The Airtable token can't read this table's columns. Give it the schema.bases:read permission." };
  const { missing } = resolve(c, sch.fields, sch.primary), byName = Object.fromEntries(DESK.map((f) => [c.map[f] ?? ALIASES[f][0], f]));
  const made: string[] = [], failed: string[] = [];
  for (const name of missing) {
    const t = DESK_TYPES[byName[name]];
    if (!t) continue;
    const r = await fetch(`${API(env)}/v0/meta/bases/${c.base}/tables/${c.table}/fields`, { method: "POST", headers: { authorization: `Bearer ${env.AIRTABLE_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ name, ...t }) });
    if (r.ok) { made.push(name); continue; }
    const why = (await r.text()).slice(0, 200);
    if (r.status === 401 || r.status === 403) return { ok: false, made, failed: [name, ...missing.filter((m) => m !== name && !made.includes(m))], note: `Airtable said no (${r.status}). Give the token the schema.bases:write permission for this base, then try again.` };
    failed.push(`${name} (${why})`);
  }
  await pull(env, chKey);
  const { results } = await env.DB.prepare("SELECT key FROM episodes WHERE channel = ? AND at_rec IS NOT NULL").bind(chKey).all<{ key: string }>();
  for (const e of results) await pushQuiet(env, e.key);
  return { ok: !failed.length, made, failed, note: missing.length ? `${made.length ? `Added ${made.join(", ")}.` : ""}${failed.length ? ` Couldn't add ${failed.join("; ")}.` : ""} ${results.length} linked episode${results.length === 1 ? "" : "s"} written.`.trim() : "Every desk column is already there." };
}

export async function pullAll(env: Env) {
  const { results } = await env.DB.prepare("SELECT key FROM channels").all<{ key: string }>();
  for (const r of results) await pull(env, r.key).catch((e) => console.warn("airtable pull", r.key, String(e)));
}

/* ---------- The Headline Desk (Stability pipeline, phase 5): read only, plus one founder-only write ----------
   The desk reads the rows from the last pull (R2), never pulls itself (a pull writes episode keys back), and reads one
   record's fields with a plain GET. It writes to Airtable only from writeCandidateRow, which only the founder's
   "Write to Airtable" button calls (api.ts, with confirm: true): it adds a NEW row and never touches the original. */

/** The rows of the last pull, read only: new headlines and the ones already linked to an episode. */
export async function boardRows(env: Env, chKey: string): Promise<{ ready: boolean; note: string; synced: string; rows: { rec: string; n: number; title: string; context: string; key: string }[] }> {
  const b = await saved(env, chKey);
  if (!b) return { ready: false, note: env.AIRTABLE_TOKEN ? "No Airtable pull saved yet. Sync the Board first." : "Airtable isn't connected here (no AIRTABLE_TOKEN). Paste a headline instead.", synced: "", rows: [] };
  const rows = [
    ...b.fresh.map((f) => ({ rec: f.rec, n: f.n, title: f.title, context: f.context, key: String((f as any).key ?? "") })),
    ...Object.entries(b.links).map(([key, rec]) => ({ rec, n: Number(b.eps[key]?.n) || 1e6, title: String(b.eps[key]?.title ?? ""), context: String(b.eps[key]?.context ?? ""), key })),
  ].filter((r) => r.title).sort((a, z) => a.n - z.n);
  return { ready: b.ready, note: b.note || b.error || "", synced: b.synced, rows };
}

/** Formula §8: the Airtable input contract. Each label lists the column names it may have; the first one found wins. */
export const RECORD_FIELDS: [label: string, names: string[]][] = [
  ["Headline / Topic", ["Headline", "Title", "Topic"]],
  ["Parent Show / Editorial Category", ["Parent Show", "Show", "Editorial Category", "Series"]],
  ["Audience Group / Niche", ["Audience Group", "Niche", "Audience Group / Niche"]],
  ["Persona", ["Persona", "Target Persona"]],
  ["Message", ["Message"]],
  ["Human Desire", ["Human Desire", "Desire"]],
  ["Buyer Pain / Trigger", ["Buyer Pain", "Trigger", "Buyer Pain / Trigger", "Pain"]],
  ["Connection / Proof", ["Connection / Proof", "Connection", "Proof"]],
  ["Official Sources & Validation", ["Official Sources & Validation", "Official Sources", "Validation"]],
  ["Platform Tags", ["Platform Tags", "Platform"]],
  ["Awareness Stage", ["Awareness Stage", "Awareness"]],
  ["Offer / Commercial Service", ["Offer", "Commercial Service"]],
  ["CTA", ["CTA"]],
  ["Research & Editorial Notes / Audience Fit", ["Research & Editorial Notes", "Editorial Notes", "Audience Fit", "Context", "Notes"]],
];
export type SourceRecord = { id: string; table: string; channel: string; headline: string; revision: string; fields: Record<string, string> };

/** One record, read only (a GET). A column the table doesn't have is "unknown", never invented. */
export async function readRecord(env: Env, chKey: string, rec: string): Promise<SourceRecord | null> {
  const m = await mapOf(env, chKey);
  if (!m) return null;
  const r = (await at(env, m.c, `/${encodeURIComponent(rec)}`)) as Rec & { createdTime?: string };
  const lower = new Map(Object.keys(r.fields ?? {}).map((k) => [k.toLowerCase(), k]));
  const pick = (names: string[]) => { for (const n of names) { const k = lower.get(n.toLowerCase()); const v = k ? norm(r.fields[k]).trim() : ""; if (v) return v; } return ""; };
  const fields = Object.fromEntries(RECORD_FIELDS.map(([label, names]) => [label, pick(names).slice(0, 1500) || "unknown"]));
  const headline = m.map.title ? norm(r.fields[m.map.title]).trim() : fields["Headline / Topic"];
  // Airtable has no revision number; a "Last modified" column is used when the table has one.
  const revision = pick(["Last modified", "Last Modified", "Modified", "Revision"]) || (r.createdTime ? `created ${r.createdTime}` : "unknown");
  return { id: r.id, table: (await saved(env, chKey))?.table ?? m.c.table, channel: chKey, headline: headline === "unknown" ? "" : headline, revision, fields };
}

/** The founder's explicit write-back: a NEW row (Source = Headline Desk), unscheduled. The original record is never
 *  changed. Only api.ts's "/headlines/:id/airtable" route calls this, and only with the founder's confirm. */
export async function writeCandidateRow(env: Env, chKey: string, f: { headline: string; context: string }): Promise<{ ok: boolean; rec?: string; note: string }> {
  const m = await mapOf(env, chKey);
  if (!m) return { ok: false, note: "Airtable isn't connected for this channel, so nothing was written." };
  const fields: Record<string, unknown> = { Source: "Headline Desk" };
  if (m.map.title) fields[m.map.title] = f.headline;
  if (m.map.context && f.context) fields[m.map.context] = f.context;
  const made: { id?: string } = {};
  const skipped = await patch(env, m.c, null, fields, made);
  if (!made.id) return { ok: false, note: "Airtable didn't return the new row." };
  return { ok: true, rec: made.id, note: `Added to Airtable as a new row, unscheduled${skipped.length ? ` (no ${skipped.join(", ")} column)` : ""}. The original record is unchanged.` };
}
