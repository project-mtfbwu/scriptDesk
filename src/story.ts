// The OAS Story desk. The approved Brief is the master copy: this desk adds no angle, lesson or formula of its own.
// First pass: how each framework would open this Brief, for yapping, FOMO and opportunity. The founder picks one of each.
// Second pass, for that pair only: the screenplay and the nine-beat pre-script the Writer develops.
import { askJson } from "./ai";
import { briefText, channelText, exclusionRules, omitExcluded, excludesContent, PLAIN, TRUTH, type Ctx } from "./desks";
import { dossier, snapOf } from "./desks2";
import { lensFor } from "./lens";
import { PULLS, SCREENPLAY, STORIES, STORY_BEATS, WAYS } from "./storyframes";

type Beat = { say?: string; connects?: string };
type Opening = { headline?: string; logline?: string; open?: string; runs?: string[] };
type Openings = {
  pulls?: Record<string, { headline?: string; runs?: string[]; why?: string; best?: string }>; rec?: string; openings?: Record<string, Record<string, Opening>>;
  missing?: { need?: string; why?: string }[]; aware?: { level?: string; why?: string };
  assets?: { name?: string; short?: string; note?: string; rec?: boolean }[];
  cta?: { kw?: string; next?: string; rungs?: Record<string, { line?: string; rec?: string[] }> };
};
type Told = { screenplay?: Record<string, string>; beats?: Beat[] };
/** The page asks for one pair with this note (see writeStory in the page). */
const ONE = /^Write the pre-script: (st_[a-z]+_[a-z]+)$/;

export async function storyFromBrief(c: Ctx) {
  const s = await snapOf(c), snap = s as any, L = lensFor(c.ch);
  if (!s.approvedBrief?.md) throw new Error("Approve the brief first: Story is made from it.");
  const [brief, facts, cards] = await Promise.all([briefText(c), dossier(c), c.get<{ rows?: [string, string][] }>("brief")]);
  const card = (k: string) => String(snap.edit?.[`brief:${k}`]?.value ?? cards?.rows?.find((r) => r[0] === k)?.[1] ?? "").trim();
  const top = [["Niche", String((c.ep.meta as any)?.niche?.text ?? "").trim()], ["Logline", card("Logline")], ["Owner's desire", card("Owner's desire")], ["Buyer's desire", card("Buyer's desire")]]
    // A brief written before GTM had its own section still gets the founder's way of talking.
    .concat(/^## .*\bGTM\b/m.test(s.approvedBrief.md) ? [] : [["GTM: how the founder talks with the viewer", card("GTM (how we tell it)")]])
    .filter(([, v]) => v).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  const moment = String(snap.storyCards?.moment ?? "").trim();
  const more = String(snap.cbInput ?? "").trim(), own = String(snap.myVersion ?? "").trim();
  const ctas = ((c.ch.ctas ?? []) as [string, string][]).filter((x) => Array.isArray(x) && x[1] && !/^\s*—|not used|to decide/i.test(x[1]));
  const rungIds = ["comment", ...ctas.map((_, i) => `c${i + 1}`), "follow", "tag"];
  const nx = await c.env.DB.prepare("SELECT title FROM episodes WHERE channel = ? AND key > ? ORDER BY key LIMIT 1").bind(c.ep.channel, c.ep.key).first<{ title: string }>().catch(() => null);

  const rules = `The Brief is finished and approved. Your only job is to reorganise it into a story: you invent no angle, lesson, theory, step, problem or formula, and you leave none of the founder's choices out. ${exclusionRules(s)}
The niche and the logline are WHAT we are telling. The beats are HOW we tell it. The North Star is how it connects the viewer's desire with the opportunity gap and the FOMO point the founder selected.
FOMO here is a real shift with an open door, said calmly: never doom, never blame, never "you are falling behind". Obey the Brief's "Never claim" list, and ignore any list of things research must still find.
"To verify" facts were kept by the founder: use them. In spoken lines name the source in two or three words ("BCG says") and move on. Never say research notes out loud: no "to be verified", "vendor case", "self-reported", "proxy", "it is a lead", "sample size", "that is their figure". Where a figure is not about India or covers one group, one natural phrase is enough ("in the US", "among Gen Z"). Never ask for proof and never write a needs-source mark.
${moment ? "The founder gave a real moment: use it, in their words, where it does the most." : "The founder has not given a real moment yet: never invent one or fake a person."}
The founder speaks as "I", in the ${L.voiceOf} voice, and never states credentials or years. ${TRUTH} ${PLAIN}`;
  const material = `${channelText(c.ch)}\n\nWhat we are telling (the founder's cards):\n${top}\n\n${brief}\n\nThe facts the founder kept (cite only these ids):\n${facts}${moment ? `\n\nA real moment from the founder:\n${moment}` : ""}${more ? `\n\nThe founder's input for this story (it comes first; put it where it belongs):\n${more}` : ""}${own ? `\n\nThe founder's own version of the script (keep their lines and words):\n${own}` : ""}`;
  const base = { episode: c.ep.key, what: "structure", model: c.env.MODEL_WRITE, maxTokens: 16000, whole: true, thinking: "disabled" as const };

  /** The screenplay and the pre-script for one pair of picks. */
  const tell = async (id: string) => {
    const story = STORIES.find((x) => x[0] === id); if (!story) throw new Error(`structure: no story called ${id}`);
    const [, p, w] = id.split("_"), pull = PULLS.find((x) => x[0] === p)!, way = WAYS.find((x) => x[0] === w)!;
    const mine = (snap.storyCards?.[id] ?? {}) as Record<string, string>, lines = (snap.storyEdit?.[id] ?? {}) as Record<string, string>;
    const cast = SCREENPLAY.filter(([k]) => String(mine[k] ?? "").trim()).map(([k, n]) => `- ${n}: ${mine[k].trim()}`).join("\n");
    const edits = Object.entries(lines).map(([i, x]) => `- beat ${Number(i) + 1}: ${x}`).join("\n");
    const request = { ...base,
      system: `You are the Story desk. ${rules}

The founder picked how to tell it:
- What pulls the viewer in · ${pull[1]}: ${pull[2]}
- The framework · ${way[1]}: ${way[2]}
Both must be felt in every beat, not only in the hook.

First read the screenplay out of the Brief: every film has a logline, a hero, what they want and why, a villain, a fight and a change. Find them in the Brief, never make them up, and put them the way this pull and this framework need them:
${SCREENPLAY.map(([k, n, d]) => `- "${k}" · ${n}: ${d}.`).join("\n")}
Then tell it like a film: let the viewer side with the hero early, through something small and human the Brief gives you. Make the villain felt before the answer comes. Put emotion first, then the story, then the information. Let one beat cause the next (because of that, but, so), and change the beat when the thought changes. The end mirrors the opening.

The nine beats, in this order. The framework changes how each is told, never the order:
${STORY_BEATS.map(([n, job], i) => `${i + 1}. ${n}: ${job}.`).join("\n")}

Each beat is a pre-script: the lines the founder would say, ready for the Writer to develop. No labels, no notes about what the beat should do, and never name the framework.
- Take each beat from its own part of the Brief. Use the founder's own sentences for the FOMO point, the gap and the message; smooth the grammar, keep the meaning.
- Say each idea and each figure once, in the beat where it does the most work. A later beat may point back to it, never retell it.
- Carry all the kept facts and every brand that serves the niche, most of them in the validation beat. Tell them as things that happened to people, never as a list of studies: two figures that make the same point go in one sentence. Name each brand, what it did and what came of it, then the small version this viewer can do. Put the fact's id right after its claim, like [F2].
- Teach exactly the founder's steps, in their order and their words. Add no step.
- Follow the Brief's GTM: the founder's position, what they lead with, their tone and the one ask.
- No word limit. Tell it in full; shortening is a later step.
For each beat give "connects": in a few words, which desire, FOMO point or opportunity it serves.

Return JSON only: {"screenplay": {${SCREENPLAY.map(([k]) => `"${k}"`).join(", ")}: one or two plain lines each}, "beats": [exactly 9 of {"say": "the spoken lines", "connects": ""}]}`,
      user: `${material}${cast ? `\n\nScreenplay cards the founder wrote (final; repeat them as they are):\n${cast}` : ""}${edits ? `\n\nBeats the founder rewrote (final; make the beats around them flow into them):\n${edits}` : ""}`,
    };
    const good = (x: Told) => x.beats?.length === STORY_BEATS.length && x.beats.every((b) => String(b?.say ?? "").trim());
    let x = await askJson<Told>(c.env, request);
    if (!good(x)) x = await askJson<Told>(c.env, { ...request, user: `${request.user}\n\nYour last answer did not have exactly nine beats with spoken lines in every "say". Return the whole JSON again.` });
    if (!good(x)) throw new Error("structure: the answer came back without the nine beats, so nothing was saved");
    return { play: Object.fromEntries(SCREENPLAY.map(([k]) => [k, omitExcluded(s, String(x.screenplay?.[k] ?? "")).trim()])), beats: x.beats!.map((b) => omitExcluded(s, String(b.say)).trim()), flow: x.beats!.map((b) => String(b.connects ?? "").trim()) };
  };
  const withStory = (out: any, id: string, x: Awaited<ReturnType<typeof tell>>) => ({ ...out, plays: { ...out.plays, [id]: x.play }, preview: { ...out.preview, [id]: x.beats }, flow: { ...out.flow, [id]: x.flow } });

  const picked = String(s.structure?.frame ?? ""), one = ONE.exec(c.note)?.[1], prev = await c.get<any>("struct");
  // Only the pair just picked, on top of what this same Brief already has. A changed Brief starts over.
  if (one && prev?.kind === "brief-story" && prev.scopeBrief === s.approvedBrief.md) return { ...withStory(prev, one, await tell(one)), histAt: s._at };

  const first = askJson<Openings>(c.env, { ...base,
    system: `You are the Story desk. ${rules}

The founder first picks what pulls the viewer in, then the framework that tells it. Show how THIS Brief would open for each pair, so the founder can choose. The full story is written after they pick.
What pulls the viewer in:
${PULLS.map(([id, n, d]) => `- ${id} · ${n}: ${d}`).join("\n")}
Frameworks:
${WAYS.map(([id, n, d]) => `- ${id} · ${n}: ${d}`).join("\n")}
The founder chooses from this preview alone, so it must show real pieces of the script, never a description of the technique. For each pair write "headline": the story in 4 to 9 words; "open": the first one or two lines the founder would say; "runs": exactly 4 short headlines, 3 to 9 words each, of what happens in order: after the hook, the middle, the turn, the ending; and "logline": one line on what the viewer goes through. Be concrete: use this Brief's shift, gap, steps, facts and brands. The three pulls must sound clearly different, and so must the frameworks. "reverse" needs a real result from the Brief.
For each pull give "headline", the episode in 4 to 9 words told that way; "runs", exactly 3 short headlines of what happens in that version; "why", one line on what it does for this episode, and "best", the framework that carries it best here. "rec": the one pull you would pick.
"missing": what a strong screenplay needs and the Brief does not have (a real moment, a person, a line someone said, a number for the change). Name each one and say what it would add. Empty if nothing is missing.
"aware": how aware the viewer already is of the topic. "assets": 2 free assets made from this episode's steps. "cta": the spoken lines for the CTA rungs, as one ladder: do it yourself (comment for the free asset) → more information (follow) → want help (the channel's offer). In them write "{asset}" and "{kw}" where the asset and keyword go, and "{next}" for the next episode. ${ctas.map(([j, x], i) => `c${i + 1} = ${j}: ${x}`).join("; ")}. A CTA the channel marks pending says so in rec.

Return JSON only: {"rec": ${PULLS.map((x) => `"${x[0]}"`).join("|")}, "pulls": {${PULLS.map((x) => `"${x[0]}"`).join(", ")}: each {"headline": "", "runs": ["", "", ""], "why": "", "best": ${WAYS.map((x) => `"${x[0]}"`).join("|")}}}, "openings": {${PULLS.map((x) => `"${x[0]}"`).join(", ")}: each {${WAYS.map((x) => `"${x[0]}"`).join(", ")}: each {"headline": "", "open": "", "runs": ["", "", "", ""], "logline": ""}}}, "missing": [{"need": "", "why": ""}], "aware": {"level": "High"|"Medium"|"Low", "why": ""}, "assets": [{"name": "with its format", "short": "2–4 words", "note": "what is in it", "rec": true on one only}], "cta": {"kw": "1–2 words in capitals", "next": "the next episode in a few words${nx ? `: ${nx.title.replace(/"/g, "'")}` : ", or empty"}", "rungs": {${rungIds.map((id) => `"${id}"`).join(", ")}: each {"line": "", "rec": ["use"|"optional", "why"]}}}}`,
    user: `${material}${c.note && !one ? `\n\nThe founder's note for this pass:\n${c.note}` : ""}`,
  });
  // Written again with a pair already picked: its story is rewritten too, at the same time.
  const id = one ?? (STORIES.some((x) => x[0] === picked) ? picked : ""), [r, told] = await Promise.all([first, id ? tell(id) : null]);
  const at = (p: string, w: string) => r.openings?.[p]?.[w] ?? {}, ready = STORIES.map((x) => x[0]).filter((x) => { const [, p, w] = x.split("_"); return String(at(p, w).logline ?? "").trim() && String(at(p, w).open ?? "").trim(); });
  // Never save a blank Story tab.
  if (!ready.length) throw new Error("structure: the answer came back without the openings, so nothing was saved");
  const best = (p: string) => { const w = r.pulls?.[p]?.best ?? ""; return ready.includes(`st_${p}_${w}`) ? w : ready.find((x) => x.startsWith(`st_${p}_`))?.split("_")[2] ?? ""; };
  const pull = PULLS.some((x) => x[0] === r.rec) && best(r.rec!) ? r.rec! : ready[0].split("_")[1], top1 = `st_${pull}_${best(pull)}`;
  const each = (f: (x: Opening) => string) => Object.fromEntries(ready.map((x) => { const [, p, w] = x.split("_"); return [x, f(at(p, w))]; }));
  const say = (x: unknown) => omitExcluded(s, String(x ?? "")).trim(), steps = (x: unknown) => (Array.isArray(x) ? x : []).map(say).filter(Boolean).slice(0, 5);
  const out = {
    kind: "brief-story",
    pulls: Object.fromEntries(PULLS.map(([p]) => [p, { headline: say(r.pulls?.[p]?.headline), runs: steps(r.pulls?.[p]?.runs), why: String(r.pulls?.[p]?.why ?? "").trim(), best: best(p), rec: p === pull }])),
    openings: Object.fromEntries(ready.map((x) => { const [, p, w] = x.split("_"), o = at(p, w); return [x, { headline: say(o.headline), open: say(o.open), runs: steps(o.runs) }]; })),
    loglines: each((x) => omitExcluded(s, String(x.logline ?? "")).trim()),
    opts: Object.fromEntries(ready.map((x) => [x, [x === top1 ? "rec" : "fits", ""]])),
    plays: {}, preview: {}, flow: {}, // filled for the pairs the founder picks; flow = what each beat connects to
    missing: (Array.isArray(r.missing) ? r.missing : []).map((m) => ({ need: String(m?.need ?? "").trim(), why: String(m?.why ?? "").trim() })).filter((m) => m.need).slice(0, 6),
    aware: [String(r.aware?.level ?? "Medium"), String(r.aware?.why ?? "")], devices: {},
    assets: (Array.isArray(r.assets) ? r.assets : []).slice(0, 3).map((a) => ({ name: String(a?.name ?? ""), short: String(a?.short ?? ""), note: String(a?.note ?? ""), rec: !!a?.rec })).filter((a) => a.name && !excludesContent(s, a)),
    cta: { kw: String(r.cta?.kw ?? "").toUpperCase(), next: String(r.cta?.next ?? ""), rungs: Object.fromEntries(rungIds.map((id, i) => [id, {
      name: id === "comment" ? "Comment for the free asset" : id === "follow" ? "Follow for the next episode" : id === "tag" ? "Tag or share when it works" : `${ctas[i - 1][0]}: ${ctas[i - 1][1]}`,
      line: omitExcluded(s, String(r.cta?.rungs?.[id]?.line ?? "")), rec: Array.isArray(r.cta?.rungs?.[id]?.rec) ? r.cta!.rungs![id].rec!.map(String) : ["optional", ""] }])) },
    histAt: s._at,
  };
  return id && told ? withStory(out, id, told) : out;
}
