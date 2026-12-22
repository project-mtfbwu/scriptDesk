import { prepTabBrief } from "./tabbrief";
import { impact, mismatchCheck, openMismatches, readReapply, saveBaseline, saveReapply } from "./reapply2";
// One episode run as a Cloudflare Workflow: each desk is a step (it retries on its own, and a re-run picks up where
// it was). The run stops at the first "your turn" step, or after this desk when you press Pause.
// `only` re-runs one desk ("Ask again" with your note) without moving the episode.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { DESK_IDS, SERVER, fillBriefRows, noDraftStep, research1ProofApproved, type DeskId } from "./desks";
import { pushQuiet } from "./airtable";
import { runDesk, runFocus, type Focus } from "./run";
import { snapOf } from "./desks2";
import { runInputRead } from "./inputread";
import { needsNiche, startOver, suggestNiches } from "./niche";
import { event, getChannel, getEpisode, getOutput, setRun } from "./store";

export type RunParams = { key: string; only?: DeskId; note?: string; opus?: boolean; focus?: Focus; reapply?: { change: string }; redo?: { niche: string; keep?: string[] }; fill?: string[]; fresh?: boolean };
const STEP = { retries: { limit: 2, delay: "20 seconds", backoff: "exponential" }, timeout: "10 minutes" } as const;

/** Desks whose findings the Fact checker turns into facts and cases: asking one again re-runs the Fact checker after it. */
const FEEDS_FACTS: DeskId[] = ["buyer", "official", "case", "culture", "parallel"];
const RESEARCH_2: DeskId[] = ["pain", "official", "case", "culture", "parallel", "counter", "fact"];
type Ask = { desk: DeskId; note: string; focus?: Focus };
/** Errors a desk marks as never to be retried by the workflow (each retry would be another capped paid call). */
const NO_RETRY = /\[no retry\]/;

export class EpisodeWorkflow extends WorkflowEntrypoint<Env, RunParams> {
  async run(ev: WorkflowEvent<RunParams>, step: WorkflowStep) {
    // Only add cards an older brief is missing: the run itself doesn't move.
    const { key: k, fill, fresh } = ev.payload;
    if (fill?.length) return step.do("fill brief cards", STEP, async () => {
      const ep = await getEpisode(this.env, k); if (!ep) throw new Error(`no episode ${k}`);
      return (await fillBriefRows({ env: this.env, ep, ch: await getChannel(this.env, ep.channel), note: "", get: (d) => getOutput(this.env, k, d) }, fill, fresh)).map(([x]) => x);
    });
    const out = await this.main(ev, step);
    // "Ask … again" sent while desks were running waits in the episode's queue; run each now, in order.
    const { key } = ev.payload, env = this.env, id = ev.instanceId;
    if ((out as any).stopped || (out as any).failed) return out;
    for (let i = 0; i < 6; i++) {
      const next = await step.do(`queue ${i}`, async () => {
        const e = await getEpisode(env, key); if (!e || e.run_id !== id) return null;
        const q = ((e.meta as any).askq ?? []) as Ask[]; if (!q.length) return null;
        await env.DB.prepare("UPDATE episodes SET meta = json_set(meta, '$.askq', json(?)) WHERE key = ?").bind(JSON.stringify(q.slice(1)), key).run();
        await setRun(env, key, { run_status: "running", run_note: `${q[0].desk} asked again` });
        return { ask: q[0], was: e.run_status === "running" ? "idle" : e.run_status };
      });
      if (!next) break;
      await this.ask(step, key, next.ask.desk, next.ask.note, false, `q${i}`, next.ask.focus);
      await step.do(`queue ${i} settle`, async () => { const e = await getEpisode(env, key); if (e?.run_id === id) await setRun(env, key, { run_status: next.was, run_note: `${next.ask.desk} asked again` }); });
    }
    return out;
  }

  /** One desk again with your note; a research scout is followed by the Fact checker so new facts and cases show up. */
  async ask(step: WorkflowStep, key: string, only: DeskId, note: string, opus: boolean, tag = "", focus?: Focus) {
    const env = this.env;
    // Research it: the scout searches for one card and adds what it finds; its facts are checked inside the same step.
    if (focus) {
      await step.do(`${only} research ${focus.id}${tag}`, STEP, async () => {
        await event(env, key, only, "started", `Research it: ${focus.id}`);
        await event(env, key, only, "done", await runFocus(env, key, only, focus));
      });
      return;
    }
    for (const d of (FEEDS_FACTS.includes(only) ? [only, "fact"] : [only]) as DeskId[]) {
      if (key.startsWith("OAS-")) await step.do(`${d} tab brief${tag}`, STEP, () => prepTabBrief(env, key, d));
      const res = await step.do(`${d} again${tag}`, STEP, async () => {
        await event(env, key, d, "started", d === only ? (note ? `Asked again: ${note}` : "Asked again") : `Checking what the ${only} desk found`);
        try {
          const sum = await runDesk(env, key, d, d === only ? note : "", opus, d === "fact" && (only === "data" || only === "buyer"));
          await event(env, key, d, "done", sum);
        } catch (error) {
          // A capped paid desk (the Pattern Builder, Stability mode) marks its errors "[no retry]": a step retry would be a
          // second paid call. Every other error is rethrown and retried exactly as before.
          if (NO_RETRY.test(String(error))) { await event(env, key, d, "failed", String(error)); return { noRetry: String(error) }; }
          throw error;
        }
        return null;
      });
      // Fails the same way a retried-out step does, only without the paid retries.
      if (res?.noRetry) throw new Error(res.noRetry);
    }
  }

  async main(ev: WorkflowEvent<RunParams>, step: WorkflowStep) {
    const { key, only, note = "", opus = false, focus } = ev.payload;
    const env = this.env, id = ev.instanceId;
    // The episode's Airtable record gets the new stage and status whenever the run stops or moves on. Never fails the run.
    const toAirtable = (tag: string) => step.do(`airtable ${tag}`, () => pushQuiet(env, key));
    // Redo from a niche: this run takes the episode over, backs it up, clears it and starts from the Brief.
    if (ev.payload.redo) {
      const { niche, keep } = ev.payload.redo;
      await step.do("take over", async () => { const e = await getEpisode(env, key); if (!e) throw new Error(`no episode ${key}`); if (e.run_id && e.run_id !== id) await (await env.RUN.get(e.run_id)).terminate().catch(() => {}); await setRun(env, key, { run_id: id, run_status: "running", run_note: "Starting over from the niche" }); });
      await step.do("start over", () => startOver(env, key, "You", { niche, keep }));
    }

    // OAS Research 2 re-apply: only the desks the founder's change reaches, then the mismatch check.
    const re = ev.payload.reapply;
    if (re) {
      // Which Research 2 desks the change reaches (Haiku reads, no research).
      const desks = await step.do("impact", STEP, async () => {
        const ds = await impact(env, key, re.change);
        await saveReapply(env, key, { at: new Date().toISOString(), change: re.change, desks: ds, mismatches: [], state: ds.length ? "running" : "nothing" });
        await setRun(env, key, { run_note: ds.length ? `Re-applying your change: ${ds.map((d) => d.desk).join(", ")}` : "Nothing in Research 2 needed re-running" });
        return ds.map((d) => d.desk as DeskId);
      });
      if (!desks.length) { await step.do("settle", async () => { const e = await getEpisode(env, key); if (e?.run_id === id) await setRun(env, key, { run_status: "idle", run_note: "Nothing in Research 2 needed re-running" }); }); return { reapply: [] }; }
      const ran = new Set<string>();
      for (const [n, d] of desks.entries()) {
        if (d === "fact" && ran.has("fact")) continue;
        await this.ask(step, key, d, `The founder changed this; redo your part so it follows the change:\n${re.change}`, false, `r${n}`);
        ran.add(d); if (FEEDS_FACTS.includes(d)) ran.add("fact");
      }
      await step.do("mismatch check", STEP, async () => {
        const r = await readReapply(env, key);
        const mismatches = await mismatchCheck(env, key, [...ran], re.change);
        if (r) await saveReapply(env, key, { ...r, mismatches, state: mismatches.length ? "review" : "done" });
        await saveBaseline(env, key);
        return mismatches.length;
      });
      await step.do("settle", async () => { const e = await getEpisode(env, key); if (e?.run_id === id) await setRun(env, key, { run_status: "idle", run_note: "Re-applied your change" }); });
      return { reapply: [...ran] };
    }

    if (only) {
      await this.ask(step, key, only, note, opus, "", focus);
      await step.do("settle", async () => { const e = await getEpisode(env, key); if (e?.run_id === id && !((e.meta as any).askq ?? []).length) await setRun(env, key, { run_status: "idle", run_note: `${only} asked again` }); });
      return { only };
    }

    for (let i = 0; i < 40; i++) {
      // Read where the episode is and whether Pause or Stop was pressed.
      const at = await step.do(`where ${i}`, async () => {
        const e = await getEpisode(env, key);
        return e ? { progress: e.progress, status: e.run_status, mine: e.run_id === id } : null;
      });
      if (!at || !at.mine || at.status === "stopped") return { stopped: true };
      if (at.status === "pausing") { await step.do(`pause ${i}`, () => setRun(env, key, { run_status: "paused", run_note: "Paused" })); await toAirtable(`pause ${i}`); return { paused: true }; }
      const desk = DESK_IDS[at.progress];
      // OAS: one episode, one niche. The founder picks it before any desk runs.
      if (at.progress === 0 && key.startsWith("OAS-")) {
        const need = await step.do(`niche ${i}`, STEP, async () => {
          const e = await getEpisode(env, key);
          if (!e || !needsNiche(e)) return false;
          if (!((e.meta as any).niches ?? []).length) { await setRun(env, key, { run_note: "niche" }); await suggestNiches(env, key).catch((x) => console.warn("niches", key, String(x))); }
          return true;
        });
        if (need) { await step.do(`wait niche ${i}`, () => setRun(env, key, { run_status: "waiting", run_note: "niche" })); await toAirtable("wait niche"); return { waiting: "niche" }; }
      }
      if (!desk) { await step.do("finished", () => setRun(env, key, { run_status: "done", run_note: "Approved" })); await toAirtable("done"); return { done: true }; }
      // OAS: the approved Brief is the master copy. Its sources are checked, then it goes straight to Story (founder, 2026-12-22).
      if (at.progress >= DESK_IDS.indexOf("teach") && at.progress <= DESK_IDS.indexOf("you1")) {
        const go = await step.do(`brief to story ${i}`, async () => {
          const e = await getEpisode(env, key); if (!e || !noDraftStep(e)) return "no";
          const s = await snapOf({ env, ep: e, ch: {}, note: "", get: (d) => getOutput(env, key, d) });
          if (!s.approvedBrief?.md?.trim()) { await setRun(env, key, { progress: DESK_IDS.indexOf("youbrief") }); return "brief"; }
          await setRun(env, key, { run_note: "fact" }); await event(env, key, "fact", "started", "Checking the brief's sources");
          return "yes";
        });
        if (go === "brief") continue;
        if (go === "yes") {
          try {
            const sum = await step.do("check the brief's sources", STEP, () => runDesk(env, key, "fact"));
            await step.do("to story", async () => {
              await event(env, key, "fact", "done", sum);
              const e = await getEpisode(env, key); if (e?.run_id === id && e.progress === at.progress) await setRun(env, key, { progress: DESK_IDS.indexOf("struct") });
            });
          } catch (err) {
            await step.do("sources failed", async () => { await event(env, key, "fact", "failed", String(err)); await setRun(env, key, { run_status: "failed", run_note: `fact: ${String(err).slice(0, 200)}` }); });
            return { failed: "fact" };
          }
          continue;
        }
      }
      if (desk === "buyer") {
        const approved = await step.do(`research 1 approval ${i}`, async () => {
          const ep = await getEpisode(env,key);
          if (!ep) return false;
          const picks = await research1ProofApproved({env,ep,ch:{},note:"",get:d=>getOutput(env,key,d)});
          if (picks) return true;
          await setRun(env,key,{run_status:"waiting",run_note:"research1-hypotheses"});
          return false;
        });
        if (!approved) {
          await toAirtable("wait research 1 hypotheses");
          return { waiting:"research1-hypotheses" };
        }
      }
      if (desk.startsWith("you") || desk === "writer") { await step.do(`wait ${desk}`, async () => { await setRun(env, key, { run_status: "waiting", run_note: desk }); await env.DB.prepare("UPDATE episodes SET meta = json_remove(meta, '$.runNote', '$.boost') WHERE key = ?").bind(key).run(); }); await toAirtable(`wait ${desk}`); return { waiting: desk }; }
      if (!SERVER.includes(desk)) { await step.do(`later ${desk}`, () => setRun(env, key, { run_status: "paused", run_note: `${desk} comes in stage 3` })); await toAirtable(`later ${desk}`); return { later: desk }; }

      // OAS: the Dossier waits until every mismatch card from a Research 2 re-apply is decided.
      if (desk === "news" && key.startsWith("OAS-")) {
        const open = await step.do(`mismatches ${i}`, async () => (await openMismatches(env, key)).length);
        if (open) { await step.do(`wait mismatches ${i}`, () => setRun(env, key, { run_status: "waiting", run_note: `Decide the ${open} mismatch card${open > 1 ? "s" : ""} in Research 2 first` })); return { waiting: "mismatches" }; }
      }
      await step.do(`${desk} start`, async () => { await setRun(env, key, { run_note: desk }); await event(env, key, desk, "started"); });
      try {
        // OAS: the tab's Helium brief (and the mother) gets its own step and 10-minute budget, so the desk's step never shares it
        if (key.startsWith("OAS-")) await step.do(`${desk} tab brief`, STEP, () => prepTabBrief(env, key, desk));
        const result = await step.do(desk, STEP, async () => {
          const ep = await getEpisode(env, key);
          try {
            return { summary: await runDesk(env, key, desk, String(((ep?.meta as any) ?? {}).runNote ?? ""), false, false, RESEARCH_2.includes(desk)) };
          } catch (error) {
            // Retrying the identical token cap repeats paid work without fixing capacity.
            if (/length limit|cut off|max_tokens/i.test(String(error)) || NO_RETRY.test(String(error))) return { capacityError: String(error) };
            throw error;
          }
        });
        if ("capacityError" in result) throw new Error(result.capacityError);
        const sum = result.summary;
        if (desk === "buyer") {
          await step.do("verify first-pass sources", STEP, () => runDesk(env, key, "fact", "", false, true));
        }
        // The channel switch "Ask Opus automatically in Check" adds Opus's notes to every Flow & gaps run.
        // Anjay input: the Input reader says back what it understood and the way forward, once the angles exist. Never fails the run.
        if (desk === "angle") await step.do("input reader", async () => { try { const r = await runInputRead(env, key); return r.took.length ? "read back" : "no input"; } catch (e) { console.warn("input reader", String(e)); return "skipped"; } });
        // OAS: what Research 2 has seen becomes the baseline for the next re-apply.
        if (desk === "fact" && key.startsWith("OAS-")) await step.do(`research 2 baseline ${i}`, () => saveBaseline(env, key).catch((e) => console.warn("baseline", String(e))));
        await step.do(`${desk} done`, async () => {
          await event(env, key, desk, "done", sum);
          const e = await getEpisode(env, key);
          if (e?.run_id === id && e.progress === at.progress) await setRun(env, key, { progress: at.progress + 1 });
        });
        await toAirtable(`${desk} ${i}`);
      } catch (err) {
        await step.do(`${desk} failed`, async () => { await event(env, key, desk, "failed", String(err)); await setRun(env, key, { run_status: "failed", run_note: `${desk}: ${String(err).slice(0, 200)}` }); });
        await toAirtable(`failed ${desk}`);
        return { failed: desk };
      }
    }
    return { loop: true };
  }
}
