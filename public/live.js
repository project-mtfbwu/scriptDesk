/* Script Desk live adapter (stage 1). The page is the prototype unchanged; this file swaps its demo data for the
   server's and sends your actions to the API:
   - episodes, channel, desk outputs (brief → angle) and History come from /api/bootstrap,
   - every History step is saved to R2 (debounced),
   - Play / Pause / Stop / Redo run the episode's Workflow; the page polls while desks run,
   - "Ask … again" re-runs that desk with your note,
   - New episode creates it on the server and starts the desks.
   Stage 2: Structure, Flow & gaps (+ Opus), QA and Packaging run on the server; the page's own model calls (Writer
   drafts after Make script, Polish, the parallel check) go to /api/…/sample.
   Stage 3: the Assets lab and your @ asks search for real; Add to final scripts folder saves to R2; Approve writes to
   Airtable when it's connected; every reference you mark Use goes to the channel's References library.
   Board: the channel's Airtable table (/api/board). Sync now pulls it, ▶ on a new headline makes the episode, and
   your headline and context edits are written to Airtable. */
(() => {
  const DEMO = new Set(EPISODES.map((e) => e.key));
  sampleLibFor = (k) => DEMO.has(k);
  parBankOk = () => DEMO.has(state.ep); QA_EMPTY = (k) => !DEMO.has(k); // suggested blocks: a live episode never gets the prototype's sample script
  const KIND_DESK = { brief: "brief", premise: "premise", facts: "official", problem: "data", pain: "pain", buyer: "buyer", cases: "case", refs: "culture", culture: "culture", parallels: "parallel", counter: "counter", dossier: "news", angles: "angle" };
  let SERVERD = ["brief", "premise", "teach", "data", "buyer", "plan", "pain", "official", "case", "culture", "parallel", "counter", "fact", "angle", "struct", "news", "pack", "assets"];
  const stage1 = (e) => SERVERD.includes(DESKS[e.progress]?.id);
  const PACKS = {}, QAX = {}, opusWait = {}, PACK0 = clone(PACK);
  packMatches = e => DEMO.has(e.key) || PACKS[e.key]?.script === ES.layout.map((n,i)=>"### Block " + (i+1) + " · id " + n + " · " + (ES.defs?.[n]?.name || "Block " + (i+1)) + "\n" + (ES.blocks?.[n] || []).join("\n\n")).join("\n\n");
  const seen = {}; // key -> outputs' updated_at map, to know when to reload
  const historyRevision = {}, historyWrites = {};

  const api = async (path, opts = {}) => {
    const r = await fetch("/api" + path + (path.includes("?") ? "&" : "?") + "ch=" + state.ch, { ...opts, headers: { "content-type": "application/json", ...(opts.headers || {}) }, body: opts.body && JSON.stringify(opts.body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "HTTP " + r.status);
    return d;
  };
  const fail = (e) => toast(String(e.message || e));

  /* ---------- Data in ---------- */
  window.SAMPLE_KEYS = DEMO; // only example episodes show the "sample rows" note
  function hydrate(key, out) {
    const fresh = !DEMO.has(key);
    if (fresh) { // never show another episode's demo rows on a live episode
      BRIEFS[key] ||= []; ANGLE_SETS[key] ||= []; MENTIONS[key] ||= { queries: [], rows: [] }; GAPS[key] ||= []; OPUS_GAPS[key] ||= []; ASSET_LAB[key] ||= [];
      RESEARCH[key] ||= { premise: [], facts: [], problem: [], pain: [], buyer: [], cases: [], refs: [], counter: [] };
    }
    if (!out) return;
    const episode = EPISODES.find(e => e.key === key);
    if (episode) episode._scopeOutputs = {...(episode._scopeOutputs || {}),...Object.fromEntries(Object.entries(out).map(([desk,value]) => [desk,{handoffVersion:value?.handoffVersion,scopeBrief:value?.scopeBrief}]))};
    if (episode) episode._researchDone = ["data","buyer","pain","official","case","culture","parallel","counter"].filter(desk => out[desk]);
    const R = (RESEARCH[key] ||= {});
    if (out.brief?.rows) BRIEFS[key] = out.brief.rows;
    if (out.brief?.www) WWW[key] = out.brief.www;
    if (out.brief?.icp) ICP_CARD[key] = out.brief.icp; // Stability mode only: the ICP Reality card
    // Stability mode only (phase 2): the evidence register, the Mechanism desk, the KPI desk and the Case hunter.
    if (out.evidence?.items) EV_REG[key] = out.evidence;
    if (out.data) { if (out.data.mechanism) MECH[key] = out.data.mechanism; else delete MECH[key]; }
    if (out.official) { if (out.official.kpi) KPI[key] = out.official.kpi; else delete KPI[key]; }
    if (out.case) { if (out.case.hunter) HUNTER[key] = out.case.hunter; else delete HUNTER[key]; }
    if (out.premise?.rows) R.premise = out.premise.rows;
    if (out.data?.problem || out.buyer?.editorial) R.problem = [...(out.data?.problem || (R.problem || []).filter(x => !/^E\d+$/.test(x.id))), ...(out.buyer?.editorial || (R.problem || []).filter(x => /^E\d+$/.test(x.id)))];
    if (out.buyer?.rows) R.buyer = out.buyer.rows;
    if (out.pain?.pain) R.pain = out.pain.pain;
    R.painBrief = out.pain?.brief || null;
    if (out.case) { R.cases = out.case.cases || []; MENTIONS[key] = out.case.mentions || { queries: [], rows: [] }; }
    if (out.culture?.discovery) REF_DISCOVERY[key] = out.culture.discovery;
    if (out.culture?.refs || out.parallel?.parallels) R.refs = [...(out.culture?.refs || (R.refs || []).filter((x) => x.mode !== "Parallel")), ...(out.parallel?.parallels || (R.refs || []).filter((x) => /^R1\d\d$/.test(x.id)))];
    if (out.fact?.facts) R.facts = out.fact.facts;
    if (out.counter?.counter) R.counter = out.counter.counter;
    if (out.angle) { if (out.angle.pattern) PATTERN[key] = out.angle.pattern; else delete PATTERN[key]; } // Stability mode only (phase 3)
    if (out.angle?.angles) { ANGLE_SETS[key] = out.angle.angles; if (typeof out.angle.input === "string") ANGLE_INPUT[key] = out.angle.input.trim(); ANGLE_FLAGS[key] = out.angle.inputFlags || []; }
    if (fresh) CTA_EP[key] ||= {};
    if (out.struct?.cta) CTA_EP[key] = out.struct.cta;
    if (out.struct?.opts) { ASSETS_BY[key] = [...(out.struct.assets || []).map((a, i) => ({ id: "a" + (i + 1), name: a.name, short: a.short, note: a.note, rec: !!a.rec })), NO_ASSET]; STRUCT_OPTS[key] = out.struct.opts; DEVICE_BRIEF[key] = out.struct.devices || {}; TOPIC_AWARE[key] = out.struct.aware; STRUCT_PREVIEW[key] = out.struct.preview || {}; STORY_LOGLINES[key] = out.struct.loglines || {}; STRUCT_FLOW[key] = out.struct.flow || {}; STRUCT_BELIEF[key] = out.struct.belief || ""; }
    if (out.gaps?.gaps) GAPS[key] = out.gaps.gaps;
    if (out.gapsOpus?.gaps) OPUS_GAPS[key] = out.gapsOpus.gaps;
    if (out.qa?.rows) QAX[key] = out.qa;
    if (out.pack?.titles) PACKS[key] = out.pack;
    // Stability mode only (phase 4): the Hook Builder rides on the Story desk's output, the QC review on Packaging's.
    if (out.struct) { if (out.struct.hooks) HOOKS[key] = out.struct.hooks; else delete HOOKS[key]; }
    if (out.pack) { if (out.pack.review) REVIEW[key] = out.pack.review; else delete REVIEW[key]; }
    if (out.pack) { if (out.pack.finalize) FINALIZE[key] = out.pack.finalize; else delete FINALIZE[key]; } // Stability mode only (phase 5)
    if (out.assets?.items) ASSET_LAB[key] = out.assets.items;
    if (out.inputread) INPUT_READ[key] = out.inputread;
    if (out.briefwrite && typeof out.briefwrite.md === "string") EBRIEF[key] = out.briefwrite;
    SEARCH_NOTE[key] = Object.fromEntries(["data", "buyer", "pain", "official", "case", "culture", "parallel", "counter"].filter((d) => out[d] && out[d].skipped).map((d) => [d, out[d].skipped]));
    if (out.plan) PLAN[key] = out.plan;
    if (out.leadread?.reads) LEAD_READS[key] = out.leadread.reads;
    if (out.fact?.yours) FACT_YOURS[key] = out.fact.yours;
    FOUND_FOR[key] = Object.assign({}, ...["data", "pain", "buyer", "case", "culture", "parallel", "counter", "fact"].map((d) => out[d]?.found || {}));
    if (out.data) R1_REVIEW[key] = out.data.reviewId;
    if (out.buyer) { R1_PROOF[key] = out.buyer.reviewId; R1_LEADS[key] = out.buyer.sourceLeads || []; }
    if (out.data) { BRIEF_AT[key] = out.data.histAt; if (out.data.handoff) RESEARCH_HANDOFF[key] = out.data.handoff; }
    if (out.angle) ANGLE_AT[key] = out.angle.histAt; if (out.struct) STRUCT_AT[key] = out.struct.histAt; if (out.assets) ASSET_AT[key] = { at: out.assets.histAt, from: out.assets.from || "script" };
    if (out.news && typeof out.news.md === "string") DOSSIER[key] = out.news;
    if (out.teach?.blocks) TEACH[key] = out.teach;
    if (out.drafthandoff) DRAFT_HANDOFF[key] = out.drafthandoff;
    if (out.research1handoff) RESEARCH1_ASSIGNMENT[key] = out.research1handoff;
  }
  const RUNMAP = { idle: "idle", running: "running", pausing: "pausing", paused: "paused", stopped: "stopped", waiting: "waiting", done: "done", failed: "stopped" };
  function setRunState(e, st, cost) {
    const r = runOf(e), was = r.status;
    r.status = RUNMAP[st] || "idle";
    if (cost != null) r.cost = cost;
    const d = r.status === "running" || r.status === "pausing" ? DESKS[e.progress]?.id : null;
    if (d !== r.desk) { r.desk = d; r.deskStart = Date.now(); }
    if (r.status !== "idle" && !r.started) r.started = Date.now();
    return was !== r.status;
  }

  const connectionState = document.getElementById("connection-state");
  if (connectionState) connectionState.textContent = "Connecting to Script Desk…";
  let booted = false;
  async function boot() {
    let d;
    const want = state.ch;
    try { d = await api("/bootstrap"); } catch (e) {
      if (connectionState) connectionState.textContent = booted ? "Live connection interrupted" : "Demo data · connection unavailable";
      toast("Live data didn't load: " + e.message);
      return;
    }
    if (want !== state.ch) return; // switched channel while loading
    SERVERD = d.server || SERVERD;
    // Channels added in the app (Add channel) join the sidebar; each channel's lens drives its prompts and words.
    for (const c of d.channels || []) if (!CHANNELS[c.key]) { CHANNELS[c.key] = { key: c.key, name: c.name, northStar: "", position: "", message: "", voice: "", icp: [], notIcp: [], ctas: [], formulas: [] };
      CH_STORE[c.key] = { eps: [], atNew: [], board: { table: "Not connected", url: "", synced: "—", auto: "every 15 min", filter: "all", tags: [], colors: {}, sync: {} } }; }
    if (d.lens) { PAGE_LENS[state.ch] = d.lens; applyChannel(state.ch); }
    if (Array.isArray(d.blocks)) { BLOCK_LIB_USER.length = 0; BLOCK_LIB_USER.push(...d.blocks); } // your saved blocks, this channel
    const { key: _k, ...ch } = d.channel || {};
    Object.assign(CHANNEL, ch);
    const local = Object.fromEntries(EPISODES.map((e) => [e.key, e]));
    EPISODES.length = 0;
    for (const s of d.episodes) {
      const { run_status, run_note, context, ...rest } = s;
      const e = Object.assign(local[s.key] || {}, rest, { context });
      EPISODES.push(e);
      hydrate(e.key, d.outputs[e.key]);
      setRunState(e, run_status);
      if (run_status === "failed") { e._fail = run_note; e._boost = Number(rest.boost) || 1; } else delete e._fail;
    }
    for (const [key, h] of Object.entries(d.hist || {})) {
      historyRevision[key] = h.revision;
      if (!Array.isArray(h.HIST) || !h.HIST.length) continue;
      const c = Math.min(h.cur ?? h.HIST.length - 1, h.HIST.length - 1);
      STORE[key] = { HIST: h.HIST, cur: c, ES: clone(h.HIST[c].snap) };
      if (key === curKey) ({ HIST, cur, ES } = STORE[key]);
    }
    if (!d.serper && !booted) toast("SERPER_API_KEY isn't set: the scouts will run without web search.");
    booted = true;
    if (connectionState) connectionState.textContent = "Live workspace · episode history is saved";
    route();
    EPISODES.forEach((e) => { if (["running", "pausing"].includes(runOf(e).status)) poll(e); });
  }

  /* ---------- History out ---------- */
  const pending = {};
  function save(key) {
    clearTimeout(pending[key]);
    pending[key] = setTimeout(() => {
      writeHistory(key).catch((x) => toast("History not saved: " + x.message));
    }, 1200);
  }
  /** Saves now (before a desk reads your script from History). */
  function flush(key) {
    clearTimeout(pending[key]);
    return writeHistory(key);
  }
  function writeHistory(key) {
    const s = key === curKey ? { HIST, cur } : STORE[key], e = EPISODES.find(x => x.key === key);
    if (!s || !e) return Promise.resolve();
    const body = { HIST:s.HIST, cur:s.cur, progress:e.progress, meta:{stage:e.stage,gate:e.gate} };
    const write = (historyWrites[key] || Promise.resolve()).catch(()=>{}).then(async ()=>{
      const result = await api(`/episodes/${key}/history`, {method:"PUT",body:{...body,revision:historyRevision[key] ?? null}});
      historyRevision[key] = result.revision;
      return result;
    });
    historyWrites[key] = write;
    return write;
  }
  persistHandoff = flush;
  const _commit = commit, _jump = jump;
  commit = function (...a) { const k = curKey; _commit.apply(this, a); save(k); };
  jump = function (...a) { const k = curKey; _jump.apply(this, a); save(k); };

  /* ---------- Run controls ---------- */
  const polls = {};
  function poll(e) {
    if (polls[e.key]) return;
    const tick = async () => {
      try {
        const s = await api(`/episodes/${e.key}/status`);
        const moved = s.progress !== e.progress;
        e.progress = s.progress;
        e._live = s.live; e._events = s.events;
        const changed = setRunState(e, s.run_status, s.cost) || moved;
        if (!changed && state.ep === e.key) {
          const screen = document.querySelector("#vcr .vcr-screen");
          if (screen) {
            const deck = document.createElement("template");
            deck.innerHTML = vcrDeck(e);
            screen.replaceWith(deck.content.querySelector(".vcr-screen"));
          }
          document.querySelectorAll("[data-secrun]").forEach((el) => {
            const [k, p, desk] = el.dataset.secrun.split("|");
            el.outerHTML = secRunHTML(e, k, Number(p), desk) || `<div data-secrun="${k}|${p}" hidden></div>`;
          });
        }
        if (s.run_status !== "failed" && e._fail) { delete e._fail; if (state.ep === e.key) render(); }
        const sig = JSON.stringify(s.outputs);
        if (sig !== seen[e.key]) {
          const was = seen[e.key] ? JSON.parse(seen[e.key]) : {}; seen[e.key] = sig;
          const o = await api(`/episodes/${e.key}`); hydrate(e.key, o.outputs);
          if (opusWait[e.key] && s.outputs.gapsOpus && s.outputs.gapsOpus !== was.gapsOpus) { delete opusWait[e.key]; if (state.ep === e.key) commit("Opus added its notes", "Final review · Opus", (x) => { x.opusAsked = true; }); }
          if (state.ep === e.key) render();
        }
        if (changed) {
          const ph = PHASES.find((x) => x.desks.includes(DESKS[e.progress]?.id));
          if (ph) e.stage = ({ brief: "brief", draft: "brief", research: "research", input: "research", research2: "research", angle: "angle", story: "angle", dossier: "draft", script: "draft", check: "qa", assets: "qa", approve: "qa" })[ph.id] || e.stage;
          e.gate = youTurn(e) ? "wait" : "run";
          render();
          if (s.run_status === "failed") { e._fail = s.run_note; render(); toast(`${e.key} stopped. The tab says why.`); }
          else if (s.run_status === "waiting" && state.ep === e.key) toast(epLabel(e));
          else if (s.run_status === "paused" && /stage 2/.test(s.run_note)) toast(`${e.key}: ${DESKS[e.progress]?.name} comes in stage 2. Stage 1 runs Brief to Angle.`);
        }
        if (!["running", "pausing"].includes(s.run_status)) { delete polls[e.key]; return; }
      } catch (x) { console.warn(x); }
      polls[e.key] = setTimeout(tick, 3000);
    };
    polls[e.key] = setTimeout(tick, 1500);
  }
  const later = (e) => toast(`${DESKS[e.progress]?.name || "This desk"} comes in stage 2. Stage 1 runs Brief to Angle for real.`);

  runPlay = function (e, quiet) {
    const r = runOf(e);
    if (e.progress >= DESKS.length) { if (!quiet) toast(e.key + " is approved. Use Redo to run it again."); return; }
    if (r.status === "running") return;
    if (youTurn(e)) { r.status = "waiting"; render(); if (!quiet) toast(epLabel(e) + ". Play carries on after you decide."); return; }
    if (!stage1(e)) { if (!quiet) later(e); return; }
    setRunState(e, "running"); render();
    flush(e.key).then(() => api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "play" } })).then(() => poll(e)).catch((x) => { setRunState(e, "stopped"); render(); fail(x); });
  };
  runStep = function (e) { runPlay(e, true); };
  /* Your decisions (angle pick, Done, check it) hand over to the server desks: save History first, then run. */
  const _advance = advance;
  advance = function (e, upto) {
    if (!stage1(e)) return _advance(e, upto);
    setRunState(e, "running"); render();
    flush(e.key).then(() => api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "play" } })).then(() => poll(e)).catch((x) => { setRunState(e, "stopped"); render(); fail(x); });
  };
  runPause = function (e) {
    const r = runOf(e); if (r.status !== "running") return;
    r.status = "pausing"; render();
    api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "pause" } }).catch(fail);
  };
  runStop = function (e) {
    const r = runOf(e); if (!["running", "pausing", "paused", "waiting"].includes(r.status)) return;
    const was = r.desk; setRunState(e, "stopped"); if (!youTurn(e)) e.gate = "wait"; render();
    api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "stop" } }).then(() => { if (was && state.ep === e.key) toast(`Stopped. ${DESKS[deskIdx(was)].name}'s half-done work was thrown away; earlier desks are kept.`); }).catch(fail);
  };
  runRedo = function (e, phaseId, note) {
    const ph = PHASES.find((x) => x.id === phaseId); if (!ph) return;
    const from = deskIdx(ph.desks[0]);
    e.progress = from; e.stage = ({ brief: "brief", draft: "brief", research: "research", input: "research", research2: "research", angle: "angle", story: "angle", dossier: "draft", script: "draft", check: "qa", assets: "qa", approve: "qa" })[ph.id] || e.stage;
    setRunState(e, SERVERD.includes(ph.desks[0]) ? "running" : "idle");
    if (state.ep === e.key) commit(`Redo from ${ph.name}${note ? ` with my note: ${note.slice(0, 60)}` : ""}`, "You", () => {}); else render();
    flush(e.key).then(() => api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "redo", from, note: note || "" } })).then((d) => { if (d.id) poll(e); else later(e); }).catch(fail);
  };
  /** The failure card's rerun: from the desk that failed, with 2× or 3× the length limit when that was the reason. */
  function failRerun(e, boost) {
    const from = e.progress, d = DESKS[from];
    delete e._fail; e._boost = boost > 1 ? boost : 1;
    setRunState(e, "running");
    if (state.ep === e.key) commit(`Rerun ${d?.name || "the desk"}${boost > 1 ? ` with ${boost}× the limit` : ""}`, "You", () => {}); else render();
    flush(e.key).then(() => api(`/episodes/${e.key}/run`, { method: "POST", body: { op: "redo", from, note: "", ...(boost > 1 ? { boost } : {}) } })).then((r) => { if (r.id) poll(e); else later(e); }).catch(fail);
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-failrerun]"); if (!b) return;
    const e = EPISODES.find((x) => x.key === state.ep); if (e) failRerun(e, Number(b.dataset.failrerun) || 1);
  });
  /** Research it: the card goes to the scout that owns its section, in focused mode (it adds, never replaces). */
  window.researchCard = function (kind, id) {
    const e = EPISODES.find((x) => x.key === state.ep); if (!e || DEMO.has(e.key)) return toast("Research it works on live episodes.");
    const x = list(kind).find((y) => y.id === id); if (!x) return;
    RES_ASKED[`${e.key}:${kind}:${id}`] = true;
    flush(e.key).catch(() => {}).then(() => api(`/episodes/${e.key}/research`, { method: "POST", body: { kind, id, text: cardText(kind, x), parallel: x.mode === "Parallel" } }))
      .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = d.desk; render(); toast(d.queued ? `Queued: ${id} is researched as soon as the desk working now finishes.` : `${DESKS[deskIdx(d.desk)].name} is researching ${id}. What it finds is added, marked Found for ${id}.`); poll(e); })
      .catch((err) => { delete RES_ASKED[`${e.key}:${kind}:${id}`]; render(); fail(err); });
  };
  document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-research]"); if (!b) return; ev.stopPropagation(); const [k, id] = b.dataset.research.split("|"); window.researchCard(k, id); }, true);
  /** A line the Writer marked "needs research": the Official data scout searches only for it (focused, so it adds facts
   *  and never renumbers the ones you picked). Its finds are marked Found for the gap; then you rewrite that block. */
  window.researchGap = function (n, text) {
    const e = EPISODES.find((x) => x.key === state.ep); if (!e || DEMO.has(e.key)) return toast("Research it works on live episodes.");
    const id = `GAP${n}`;
    GAP_ASKED[`${e.key}:${n}:${text}`] = true;
    flush(e.key).catch(() => {}).then(() => api(`/episodes/${e.key}/research`, { method: "POST", body: { kind: "facts", id, text } }))
      .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = d.desk; render(); toast(d.queued ? "Queued: researched as soon as the desk working now finishes." : `The Official data scout is researching it. New facts are marked Found for ${id}; then click Rewrite this block.`); poll(e); })
      .catch((err) => { delete GAP_ASKED[`${e.key}:${n}:${text}`]; render(); fail(err); });
  };
  /** A fact added with no link: the Official data scout searches for it (the Fact checker checks what it finds right after). */
  window.askForFact = function (text) {
    const e = EPISODES.find((x) => x.key === state.ep); if (!e) return;
    const note = `Find official data for: ${text}`;
    flush(e.key).catch(() => {}).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk: "official", note } }))
      .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = "official"; render(); toast(d.queued ? "Queued: the Official data scout searches for it when the desk working now finishes." : "The Official data scout is searching for it. The Fact checker checks what it finds."); poll(e); })
      .catch(fail);
  };
  /** A fact added (or edited) with a link: the Fact checker opens it. */
  document.addEventListener("submit", () => setTimeout(() => {
    const e = EPISODES.find((x) => x.key === state.ep); if (!e || DEMO.has(e.key)) return;
    const Y = FACT_YOURS[e.key] || {}, todo = list("facts").filter((f) => f._added && !f.ask && f.src && !Y[f.id] && !(window.FACT_ASKED ||= {})[e.key + ":" + f.id]);
    if (!todo.length) return;
    todo.forEach((f) => (window.FACT_ASKED[e.key + ":" + f.id] = true));
    flush(e.key).catch(() => {}).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk: "fact", note: "" } }))
      .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = "fact"; render(); toast(`The Fact checker is opening the link for ${todo.map((f) => f.id).join(", ")}.`); poll(e); }).catch(fail);
  }, 60));
  /** Lead reader: every lead you mark Use is opened once (exact words, where and when, a screenshot). */
  function readLeads(key, ids) {
    const rows = list("leads").filter((m) => ids.includes(m.id) && /^https?:\/\//.test(m.src || ""));
    if (!rows.length) return;
    rows.forEach((m) => (LEAD_READING[key + ":" + m.id] = true)); render();
    flush(key).catch(() => {}).then(() => api(`/episodes/${key}/leadread`, { method: "POST", body: { leads: rows.map((m) => ({ id: m.id, name: m.name, src: m.src, snippet: m.snippet })) } }))
      .then((d) => { LEAD_READS[key] = d.reads || LEAD_READS[key]; const n = rows.filter((m) => d.reads?.[m.id]?.quotes?.length).length; toast(`Read ${rows.length} lead${rows.length === 1 ? "" : "s"}${n ? `: ${n} with words worth quoting` : ""}.`); })
      .catch(fail).finally(() => { rows.forEach((m) => delete LEAD_READING[key + ":" + m.id]); render(); });
  }
  function readNewLeads() {
    const key = state.ep; if (!key || DEMO.has(key)) return;
    const R = LEAD_READS[key] || {}, ids = list("leads").filter((m) => selOf("leads", m.id) === "use" && !R[m.id] && !LEAD_READING[key + ":" + m.id]).map((m) => m.id);
    if (ids.length) readLeads(key, ids.slice(0, 6));
  }
  document.addEventListener("click", (ev) => {
    const r = ev.target.closest("[data-leadread]");
    if (r) { readLeads(state.ep, [r.dataset.leadread]); return; }
    if (ev.target.closest("[data-sel],[data-selall]")) setTimeout(readNewLeads, 0);
  });
  document.addEventListener("submit", () => setTimeout(readNewLeads, 50)); // a lead you add or edit is marked Use
  runResume = function () {
    EPISODES.forEach((e) => { const r = RUN[e.key]; if (r && r.status === "waiting" && !youTurn(e) && !e._adv && DESKS[e.progress]) { if (stage1(e)) runPlay(e, true); else r.status = "idle"; } });
  };

  /* ---------- Ask a desk again ---------- */
  const _rescout = openRescout;
  openRescout = function (kind, deskId) {
    _rescout(kind, deskId);
    const desk = deskId || KIND_DESK[kind], f = document.getElementById("rform"), e = EPISODES.find((x) => x.key === state.ep);
    if (!f || !desk || !e) return;
    f.addEventListener("submit", (ev) => {
      ev.preventDefault(); ev.stopImmediatePropagation();
      const note = f.querySelector("textarea").value.trim(), name = DESKS[deskIdx(desk)].name;
      document.getElementById("scrim")?.remove();
      commit(`Asked ${name}: ${note.length > 48 ? note.slice(0, 46) + "…" : note}`, "You", (s) => { (s.threads["scout-" + kind] ||= []).push({ who: "You", t: now(), text: note }); });
      flush(e.key).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk, note } }))
        .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = desk; render(); toast(d.queued ? `Queued: ${name} runs as soon as the desk that's working now finishes.` : `${name} is working on it.${["data", "buyer", "official", "case", "culture", "parallel"].includes(desk) ? " The Fact checker checks what it finds right after." : ""}`); poll(e); })
        .catch(fail);
    }, { capture: true });
  };

  /* ---------- Something changed since a desk ran: ask it again with your latest research and input ---------- */
  refreshDesk = function (e, desks) {
    if (!e || REFRESHING[e.key + desks]) return; const list_ = String(desks).split(","), desk = list_[0], name = list_.map((d) => DESKS[deskIdx(d)]?.name || d).join(" and ");
    REFRESHING[e.key + desks] = true; render();
    const note = "Update from the founder's latest brief, research picks, additions, edits and input.";
    // Several desks (Research 1 = Problem + Buyer scouts): the first runs now, the rest queue behind it.
    flush(e.key).then(() => list_.reduce((p, d) => p.then((first) => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk: d, note } }).then((r) => first ?? r)), Promise.resolve(undefined)))
      .then((d) => { setRunState(e, "running"); if (!d.queued) runOf(e).desk = desk; toast(d.queued ? `Queued: ${name} updates as soon as the desk working now finishes.` : `${name} is updating from your latest.`); poll(e); })
      .catch(fail).finally(() => { setTimeout(() => { delete REFRESHING[e.key + desks]; render(); }, 4000); });
  };

  /* ---------- Comments: "Request change" sends your note to the desk that made the item ---------- */
  const THREAD_DESK = { premise: "premise", fact: "fact", buyer: "buyer", case: "case", angle: "angle", struct: "struct", culture: "culture", title: "pack", craft: "gaps", opus: "gaps", qa: "qa", pain: "pain", problem: "data" };
  const _act = act;
  act = function (kind) {
    const k = state.thread, box = document.getElementById("reply"), text = (box?.value || "").trim(), e = EPISODES.find((x) => x.key === state.ep);
    const desk = THREAD_DESK[k.slice(0, k.indexOf("-"))];
    if (kind !== "changes" || !text || !e || !desk || !SERVERD.includes(desk)) return _act(kind);
    const info = itemInfo(k), name = DESKS[deskIdx(desk)]?.name || info.desk;
    commit(`Asked for a change on ${info.title}`, "You", (s) => { s.reviews[k] = "changes"; (s.threads[k] ||= []).push({ who: "You", t: now(), text }); });
    flush(e.key).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk, note: `Change requested on ${info.title}: ${text}` } }))
      .then((d) => {
        commit(`${name} took your note`, name, (s) => { (s.threads[k] ||= []).push({ who: name, t: now(), text: d.queued ? "Queued: I redo this with your note as soon as the desk working now finishes. The cards update when I'm done." : "Redoing this with your note now. The cards update when I'm done; the old version stays in History." }); });
        setRunState(e, "running"); if (!d.queued) runOf(e).desk = desk; render(); poll(e);
      }).catch(fail);
  };

  /* ---------- The page's model calls go to the server (Writer → DeepSeek, Fact checker → Haiku, complex → Opus) ---------- */
  const ask = async (input, opts = {}, asJson) => {
    const prompt = typeof input === "string" ? input : (input || []).map((m) => m.content).join("\n\n");
    const d = await api(`/episodes/${state.ep || curKey}/sample`, { method: "POST", body: { prompt, tier: opts.modelTier, json: !!asJson } });
    if (asJson && d.value == null) throw { code: "bad_json", message: "The answer wasn't valid JSON." };
    return asJson ? d.value : { text: d.text, truncated: false };
  };
  const shim = (input, opts) => ask(input, opts, false);
  shim.json = (input, opts) => ask(input, opts, true);
  shim.limits = async () => ({ images: false });
  sampler = shim;

  /* Make script: the blocks you already wrote stay as they are; the Writer drafts the rest from each beat, one by one. */
  const _write = writeFromBlocks;
  writeFromBlocks = function (e, auto) {
    _write(e, auto);
    const todo = ES.layout.filter((n) => /\n\nWrite here\.$/.test(mdOf(ES.blocks[n] || [])) && def(n).brief);
    if (!todo.length) return;
    (async () => {
      for (const [i, n] of todo.entries()) {
        if (state.ep !== e.key || !ES.layout.includes(n)) break;
        toast(`Writer: drafting ${i + 1} of ${todo.length} (${def(n).name})`);
        await draftBlock(n, def(n).brief, { name: def(n).name });
      }
      if (state.ep === e.key) toast("Writer finished. Edit anything, then Done, check it.");
    })();
  };

  /* Ask Opus too: Opus reads the same script with the same prompt; its notes land next to DeepSeek's. */
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-askopus],[data-autoopus]"); if (!t) return;
    if (t.hasAttribute("data-autoopus")) { setTimeout(() => api("/channel", { method: "PUT", body: { autoOpus: !!CHANNEL.autoOpus } }).catch(fail), 0); return; }
    ev.stopImmediatePropagation(); ev.preventDefault();
    const e = EPISODES.find((x) => x.key === state.ep); if (!e) return;
    commit("Asked Opus for a second opinion", "You", () => {});
    flush(e.key).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk: "gaps", opus: true } }))
      .then(() => { opusWait[e.key] = true; setRunState(e, "running"); runOf(e).desk = "gaps"; render(); toast("Opus is reading it."); poll(e); }).catch(fail);
  }, true);

  /* Packaging and the Haiku half of QA are per episode on the live desk. */
  const _pack = tabPackage;
  tabPackage = function () { Object.assign(PACK, PACKS[state.ep] || (DEMO.has(state.ep) ? PACK0 : { titles: [], thumbs: [], hooks: [] })); return _pack(); };
  const _qa = qaComputed;
  qaComputed = function () {
    const q = QAX[state.ep]; if (!q?.rows?.length) return _qa();
    return _qa() + `<div class="panel" style="margin-top:14px"><div class="panel-h"><h2 class="grow">QA read on v${q.version}</h2><span class="model">Haiku 5.5</span></div><div class="panel-b">${q.rows.map(([k, v, w]) => `<div class="check"><span>${esc(k)}</span><span class="end"><span class="pill ${v === "pass" ? "ok" : "bad"}">${v === "pass" ? "Pass" : "Fix"}</span></span><small>${esc(w)}</small></div>`).join("")}</div></div>`;
  };

  /* ---------- Stage 3 ---------- */
  const curEp = () => EPISODES.find((x) => x.key === state.ep);
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-askassets],[data-findask],[data-finalsave],[data-approve],[data-sync-production],[data-sel]"); if (!t) return;
    const e = curEp(); if (!e) return;

    // Every reference you mark Use is saved to the channel's References library (after the page records your choice).
    if (t.dataset.sel) {
      const [kind, id, v] = t.dataset.sel.split("|"); if (kind !== "refs" || v !== "use") return;
      setTimeout(() => { if (selOf("refs", id) !== "use") return; const ref = live("refs").find((x) => x.id === id);
        if (ref) api("/library/refs", { method: "POST", body: { episode: e.key, ref } }).catch((x) => console.warn("library", x)); }, 0);
      return;
    }
    ev.stopImmediatePropagation(); ev.preventDefault();

    if (t.hasAttribute("data-askassets")) {
      askForm("Ask the Assets lab for more", [["note", "What should it look for?", "e.g. more streetwear pages that sell the story", true]], "Send").then((v) => {
        if (!v) return;
        commit(`Asked the Assets lab: ${v.note.slice(0, 46)}`, "You", (s) => { (s.threads["scout-assets"] ||= []).push({ who: "You", t: now(), text: v.note }); });
        flush(e.key).then(() => api(`/episodes/${e.key}/rescout`, { method: "POST", body: { desk: "assets", note: v.note } }))
          .then(() => { setRunState(e, "running"); runOf(e).desk = "assets"; render(); toast("The Assets lab is looking."); poll(e); }).catch(fail);
      });
    } else if (t.dataset.findask) {
      const [id, k, w] = t.dataset.findask.split("|"), raw = decodeURIComponent(k), what = decodeURIComponent(w);
      if (raw === "parallel") { state.findingAsk = id; render(); return void setTimeout(() => { state.findingAsk = null; commit(`Reference scout found parallels for: ${what.slice(0, 40)}`, "Reference scout", (s) => { (s.askFound ||= {})[id] = parallelOptions(what); }); }, 0); }
      const a = { id, raw, kind: askKind(raw, what), what };
      state.findingAsk = id; render(); toast("Looking for: " + what.slice(0, 50));
      flush(e.key).catch(() => {}).then(() => api(`/episodes/${e.key}/find`, { method: "POST", body: { kind: a.kind, what } })).then((d) => {
        const found = (d.items || []).map((o, i) => ({ ...o, id: `${id}-f${i + 1}`, rec: i === 0 ? "use" : "optional", ask: id }));
        const own = askOptions(a).filter((o) => /To shoot|To make/.test(o.status)).map((o) => ({ ...o, why: o.why.replace(/\s*\(Preview sample[^)]*\)/, ""), rec: found.length ? "optional" : o.rec }));
        const opts = [...found, ...own];
        state.findingAsk = null;
        commit(`Assets lab found ${found.length} for: ${what.slice(0, 40)}`, "Assets lab", (s) => { (s.askFound ||= {})[id] = [...((s.askFound[id] || []).filter((o) => (s.assetSel || {})[o.id] === "use")), ...opts.filter((o) => !((s.askFound[id] || []).some((x) => x.id === o.id)))]; });
        if (d.note) toast(d.note);
      }).catch((x) => { state.findingAsk = null; render(); fail(x); });
    } else if (t.hasAttribute("data-finalsave") || t.hasAttribute("data-approve") || t.hasAttribute("data-sync-production")) {
      if (t.disabled || APPROVING.has(e.key)) return;
      const finalize = t.hasAttribute("data-approve"), retry = t.hasAttribute("data-sync-production");
      if (finalize && (e.progress < deskIdx("you2") || !packMatches(e))) return;
      const version = ES.version, start = cur, picks = chosenAssets(), pack = PACKS[e.key] || (DEMO.has(e.key) ? PACK0 : null);
      const files = retry ? undefined : {
        "script.md": scriptMD(false), "script-with-notes.md": scriptMD(true), "sources.md": sourcesMD(),
        "references.md": refsMD(), "assets.md": assetsMD(),
        "assets.csv": "id,kind,title,for,status,link\n" + picks.map(a => [a.id,a.kind,a.title,a.for,a.status,a.src].map(v => '"' + String(v || "").replace(/"/g,'""') + '"').join(",")).join("\n"),
        "package.md": "# Package\n\n## Titles\n" + (pack?.titles || []).map(x=>"- " + x[0]).join("\n") + "\n\n## Thumbnail text\n" + (pack?.thumbs || []).map(x=>"- " + x).join("\n") + "\n\n## Spoken hooks\n" + (pack?.hooks || []).map(x=>"- " + x).join("\n") + "\n"
      };
      APPROVING.add(e.key);
      render();
      (async () => {
        if (!retry) await flush(e.key);
        if (!retry && (state.ep !== e.key || cur !== start)) throw new Error("This episode changed. Review it again before saving.");
        const items = picks.filter(fileUrlOf).map(a=>({id:a.id,url:fileUrlOf(a),title:a.title}));
        const assets = !retry && items.length ? await api("/episodes/" + e.key + "/assetfiles", {method:"POST",body:{items}}) : {saved:[],skipped:[]};
        if (!retry && (state.ep !== e.key || cur !== start)) throw new Error("This episode changed. Review it again before saving.");
        if (assets.skipped.length) {
          files["assets.md"] += "\n## Files to collect separately\n\n" + assets.skipped.map(a=>"- " + a.id + " · " + a.why).join("\n") + "\n";
        }
        const out = await api("/episodes/" + e.key + (finalize || retry ? "/approve" : "/final"), {method:"POST",body:retry ? {edition:e.production?.id} : {version,revision:historyRevision[e.key],files,assets:assets.saved.map(a=>a.name)}});
        if (out.edition) {
          e.production = {...out.edition,synced:out.airtable?.ok};
          e.progress = DESKS.length; e.stage = "approved"; e.gate = "pass"; setRunState(e,"done");
          if (finalize && state.ep === e.key && cur === start) commit("Approved production v" + version,"You",()=>{});
          toast(out.airtable?.ok ? out.airtable.note : "Production saved. " + (out.airtable?.note || "Airtable sync is pending."));
        } else {
          if (state.ep === e.key && cur === start) commit("Saved working export v" + version,"You",s=>{s.finalSaved=true;});
          toast("Saved a working export. Approve to create the production edition.");
        }
      })().catch(fail).finally(()=>{APPROVING.delete(e.key); render();});
    }
  }, true);

  /* ---------- New episode ---------- */
  let draft = null;
  document.addEventListener("submit", (ev) => {
    if (ev.target.id !== "cform") return;
    const v = (id) => document.getElementById(id)?.value ?? "";
    draft = { title: v("f-head").trim(), context: v("f-ctx").trim(), job: v("f-job") };
  }, true);
  simulate = function (e) {
    const b = { ...(draft || { title: e.title }), key: e.key }; draft = null;
    hydrate(e.key); e.context = b.context;
    setRunState(e, "running");
    api("/episodes", { method: "POST", body: b }).then((d) => {
      if (d.airtable) toast(d.airtable);
      if (d.key !== e.key) { STORE[d.key] = STORE[e.key]; delete STORE[e.key]; hydrate(d.key); if (curKey === e.key) curKey = d.key; e.key = d.key; go("episode", d.key); }
      poll(e);
    }).catch((x) => { setRunState(e, "stopped"); render(); fail(x); });
  };

  /* Asset files: the server downloads chosen files into the final folder; for the ZIP the page then reads them back. */
  assetFiles = async (A, blobs) => {
    const key = state.ep, d = await api(`/episodes/${key}/assetfiles`, { method: "POST", body: { items: A.map((a) => ({ id: a.id, url: fileUrlOf(a), title: a.title })) } });
    const files = blobs ? await Promise.all((d.saved || []).map(async (f) => ({ ...f, blob: await (await fetch(`/api/episodes/${key}/assetfile?ch=${encodeURIComponent(state.ch)}&name=${encodeURIComponent(f.name)}`)).blob() }))) : [];
    return { ...d, files };
  };

  /* Input reader: saves your input first (the server reads History), then reads it back. */
  writeBriefFor = async (key) => { await flush(key); return (await api(`/episodes/${key}/briefwrite`, { method: "POST" })).brief; };
  readInput = async (key) => { await flush(key); return (await api(`/episodes/${key}/inputread`, { method: "POST" })).read; };
  saveBlockLib = (b) => api("/blocks", { method: "POST", body: { block: { id: b.id, name: b.name, tags: b.tags, md: b.md, ep: state.ep } } }).catch(fail);

  /* Angle build: the Angle desk maps the angle onto this episode's research and scouts only the gaps. */
  angleBuilder = (a, research) => flush(state.ep).catch(() => {}).then(() => api(`/episodes/${state.ep}/anglebuild`, { method: "POST", body: { angle: a, research } }));

  /* ---------- Board ↔ Airtable ---------- */
  const boardTime = (iso) => iso ? new Intl.DateTimeFormat("en-GB", {
    day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"
  }).format(new Date(iso)) : "never";
  function applyBoard(b) {
    const m = b.map || {};
    BOARD.tags = [[m.type ? "type" : "slot", m.type || m.slot || "Slot"], ["show", m.show || "Show"]];
    BOARD.colors = b.colors || {};
    BOARD.table = b.table || "table"; BOARD.url = b.url || "https://airtable.com"; BOARD.synced = boardTime(b.synced); BOARD.links = b.links || {}; BOARD.auto = "every 15 min";
    BOARD.context ||= {};
    BOARD.missing = b.error ? [] : b.missing || [];
    BOARD.warn = b.error ? "Last sync failed: " + b.error : b.missing?.length ? `The desk can't write its status into Airtable: the table has no ${b.missing.join(", ")} column${b.missing.length > 1 ? "s" : ""}.` : b.note || "";
    for (const e of EPISODES) {
      const a = b.eps?.[e.key]; if (a) Object.assign(e, Object.fromEntries(Object.entries(a).filter(([, v]) => v)), { context: a.context ?? e.context });
      e.n = a?.n;
      e.airtable = a?.airtable;
      BOARD.context[e.key] = e.context || "";
      if (BOARD.sync[e.key] !== "pending") BOARD.sync[e.key] = b.links?.[e.key] || e.airtableRecord ? "linked" : "desk";
    }
    AT_NEW.length = 0; AT_NEW.push(...(b.fresh || []));
  }
  /* Creates the desk columns the channel's Airtable table is missing, then syncs and writes each episode's status. */
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest("[data-atcols]") || BOARD.addingCols) return;
    BOARD.addingCols = true; render();
    api("/board/columns", { method: "POST" })
      .then((r) => { toast(r.note); return loadBoard(false); })
      .catch(fail).finally(() => { BOARD.addingCols = false; render(); });
  });
  async function loadBoard(sync) {
    const ch = state.ch;
    try { const b = await api(sync ? "/board/sync" : "/board", sync ? { method: "POST" } : {}); if (ch !== state.ch) return; applyBoard(b); render(); return b; }
    catch (x) { BOARD.warn = "Airtable: " + x.message; render(); }
  }
  AT_NEW.length = 0; Object.keys(BOARD.sync).forEach((k) => delete BOARD.sync[k]);
  setInterval(() => loadBoard(false), 15 * 60 * 1000);

  document.addEventListener("click", (ev) => {
    const t = ev.target.closest("[data-bsync],[data-bstart],[data-btable]"); if (!t) return;
    ev.stopImmediatePropagation(); ev.preventDefault();
    if (t.hasAttribute("data-bsync")) {
      toast("Syncing with Airtable…");
      loadBoard(true).then((b) => b && toast(b.error ? "Sync failed: " + b.error : `Synced: ${Object.keys(b.links || {}).length} linked episodes, ${(b.fresh || []).length} new headline${(b.fresh || []).length === 1 ? "" : "s"}.`));
    } else if (t.hasAttribute("data-btable")) {
      const u = prompt("Paste this channel's Airtable table link (airtable.com/app…/tbl…)", BOARD.url); if (!u) return;
      api("/channel", { method: "PUT", body: { airtableUrl: u.trim() } }).then(() => loadBoard(true)).then(() => toast("Table changed. The Board syncs with it from now on.")).catch(fail);
    } else if (t.dataset.bstart) {
      const n = AT_NEW[+t.dataset.bstart]; if (!n) return;
      t.disabled = true; toast("Making the episode…");
      api("/board/start", { method: "POST", body: { rec: n.rec } })
        .then(async (d) => { await boot(); await loadBoard(false); toast(`${d.key} created from Airtable. Desks are running; the key is written back to the record.`); })
        .catch((x) => { t.disabled = false; fail(x); });
    }
  }, true);

  document.addEventListener("change", (ev) => {
    const a = ev.target.dataset?.bedit, b = ev.target.dataset?.bnew; if (!a && !b) return;
    ev.stopImmediatePropagation();
    const [id, field] = (a || b).split("|"), value = ev.target.value.trim();
    if (b) {
      const n = AT_NEW[+id]; if (!n || n[field] === value) return;
      if (field === "title" && !value) { ev.target.value = n.title; return; }
      api("/board/edit", { method: "PUT", body: { rec: n.rec, field, value } }).then((d) => { n[field] = value; toast(d.note); }).catch((x) => { ev.target.value = n[field]; fail(x); });
      return;
    }
    const e = EPISODES.find((x) => x.key === id); if (!e) return;
    const old = field === "title" ? e.title : e.context || "";
    if (value === old || (field === "title" && !value)) { ev.target.value = old; return; }
    BOARD.sync[id] = "pending"; render();
    api("/board/edit", { method: "PUT", body: { key: id, field, value } })
      .then((d) => { if (field === "title") e.title = value; else { e.context = value; BOARD.context[id] = value; } BOARD.sync[id] = "synced"; render(); toast(d.note); })
      .catch((x) => { BOARD.sync[id] = "error"; render(); fail(x); });
  }, true);

  /* Channel setup: save the profile or How the desks think, draft them with Haiku, add a channel. */
  chApi = {
    save: (b) => api("/channel", { method: "PUT", body: b }),
    draft: (about) => api("/channel/draft", { method: "POST", body: { about } }),
    reload: () => boot().then(() => render()),
    add: async (v) => { const d = await api("/channels", { method: "POST", body: v }); await boot(); switchChannel(d.key); state.chTab = "profile"; render(); return d.key; },
  };

  /* Founder memory: the channel panel, Forget, and what the Writer reads for an episode. */
  // Save your latest card edits first: the server drafts from the saved history.
  /* Stability pipeline: the channel's ICP Library, Stability mode per episode, and the ICP Reality card. */
  icpApi = {
    list: () => api("/icp").then((d) => { ICP_LIB[state.ch] = d; return d; }),
    draft: (b) => api("/icp/draft", { method: "POST", body: b }).then((d) => d.draft),
    save: (b) => {
      // Only attach the original source to the unchanged starter excerpt.
      const origin = document.querySelector("#icp-priority")?.sourceField;
      const field = b.fields?.audience_language;
      if (!b.id && origin && field?.value === origin.value && !field.evidence?.length) {
        field.evidence = origin.evidence;
      }
      return api("/icp", { method: "PUT", body: b }).then((d) => d.sheet);
    },
    del: (id) => api(`/icp/${id}`, { method: "DELETE" }),
    setMode: (key, b) => api(`/episodes/${key}/stability`, { method: "PUT", body: b }),
    card: (key) => flush(key).then(() => api(`/episodes/${key}/icpcard`, { method: "POST" })).then((d) => d.icp),
    research: (b) => api("/icp/research", { method: "POST", body: b }).then((d) => d.result),
    decide: (id, accept) => api(`/icp/proposals/${id}`, { method: "POST", body: { accept } }),
  };
  /* Stability pipeline (phase 6): the channel's reuse libraries. */
  libApi = {
    load: () => api("/libraries"),
    remove: (table, id) => api(`/libraries/${table}/${id}`, { method: "DELETE" }),
    setFresh: (months) => api("/channel", { method: "PUT", body: { profile: { freshMonths: months } } }),
  };
  /* Stability pipeline (phase 5): the Headline Intelligence Desk. Airtable is read only; "airtable" is the founder's button. */
  hlApi = {
    load: () => api("/headlines"),
    record: (rec) => api(`/headlines/record?rec=${encodeURIComponent(rec)}`),
    run: (b) => api("/headlines/run", { method: "POST", body: b }),
    update: (id, b) => api(`/headlines/${id}`, { method: "PUT", body: b }).then((d) => d.candidate),
    develop: (id) => api(`/headlines/${id}/develop`, { method: "POST" }),
    airtable: (id) => api(`/headlines/${id}/airtable`, { method: "POST", body: { confirm: true } }),
  };
  // Only the new-sheet dialog. Never select a starter automatically or replace a user's draft.
  document.addEventListener("click", (event) => {
    if (!event.target.closest('[data-icpedit="new"]')) return;
    const form = document.querySelector("#icpform"), lib = ICP_LIB[state.ch];
    if (!form || !lib?.starters?.length || form.querySelector("#icp-priority")) return;
    const questions = form.querySelector("#icp-q");
    const prompts = lib.decisionQuestions || [];
    if (!questions.value) questions.value = prompts.join("\n");
    const label = document.createElement("label");
    label.textContent = "Start with a decision · hypotheses for review";
    const select = document.createElement("select");
    select.id = "icp-priority";
    select.add(new Option("Custom ICP — start blank", ""));
    lib.starters.forEach((s,i) => select.add(new Option(s.rank + ". " + s.name, String(i))));
    label.append(select);
    form.querySelector("#icp-name").closest("label").before(label);
    const guide = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = "Why does this choice matter?";
    guide.append(title);
    for (const q of prompts) {
      const line = document.createElement("p");
      line.textContent = q;
      guide.append(line);
    }
    label.after(guide);
    select.onchange = () => {
      const item = lib.starters[select.value];
      if (!item) return;
      if (questions.value !== prompts.join("\n") || [...form.querySelectorAll("input,textarea")].some(el => el !== questions && !["checkbox","radio"].includes(el.type) && el.value.trim())) {
        select.value = "";
        toast("Your draft is preserved. Start a blank sheet to use a starter.");
        return;
      }
      form.querySelector("#icp-name").value = item.name;
      for (const [key, field] of Object.entries(item.fields)) {
        const input = form.querySelector('[data-icpv="' + key + '"]');
        if (input) {
          input.value = field.value;
          form.querySelector('[data-icps="' + key + '"]').value = "hypothesis";
        }
      }
      questions.value = [...item.questions,...prompts].join("\n");
      select.sourceField = item.fields.audience_language;
      const link = document.createElement("a");
      link.href = item.account.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = item.account.role + " · Read public account ↗";
      const limit = document.createElement("p");
      limit.textContent = item.account.limit;
      guide.append(link,limit);
      select.disabled = true;
      guide.open = true;
    };
  });

  const loadIcp = () => icpApi.list().then(() => render()).catch(() => { ICP_LIB[state.ch] = null; });
  loadIcp();
  wwwApi = { redraft: (key) => flush(key).then(() => api(`/episodes/${key}/www`, { method: "POST" })).then((d) => d.www) };
  restartApi = (key) => api(`/episodes/${key}/restart`, { method: "POST" });
  attentionApi = (key) => flush(key).then(() => api(`/episodes/${key}/attention`, { method: "POST" })).then((d) => d.attention);
  memApi = {
    load: () => api("/memory").then((d) => { MEMORY[state.ch] = d; if (state.chTab === "profile") render(); return d; }),
    forget: (b) => api("/memory/forget", { method: "POST", body: b }),
    recall: (key) => api(`/episodes/${key}/memory`).then((d) => d.text || ""),
  };
  memApi.load().catch(() => {});

  /* Switching channel loads that channel's episodes and Board from the server. */
  const _switch = switchChannel;
  switchChannel = function (k, quiet) {
    const was = state.ch; _switch(k, quiet); if (state.ch === was) return;
    AT_NEW.length = 0; delete HL_DATA[state.ch]; delete LIB_DATA[state.ch]; render();
    boot().then(() => { memApi.load().catch(() => {}); loadIcp(); return loadBoard(false); }).then(() => loadBoard(true));
  };

  boot().then(() => loadBoard(false)).then(() => loadBoard(true));
})();
