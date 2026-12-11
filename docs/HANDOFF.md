# Script Desk: handoff

**For:** an AI assistant (e.g. ChatGPT) or developer taking over this project.
**State as of:** 2026-11-27.

Read this whole file before changing anything. The last part, "How the founder works", matters as much as the code.

---

## Live QA update · 27 November 2026

OAS-109 is a fresh, unscheduled QA episode, “Your Website Needs to Sell, Not Just Look Good”. The live end-to-end test reached saved Final v4 through the normal UI, including Packaging. Production approval/final Airtable sync and approved-journey vector learning were not executed. ZIP download did not return a usable file through browser automation; export remains unverified. This proves this OAS run, not every possible channel.

Verified so far through the normal UI and saved outputs
- Approved Brief edits reached the Draft handoff with before/after changes and topic → benefit → desire connections.
- The edited Draft opening and seven kept blocks reached Research 1. One skipped block was absent from the draft payload.
- Research 1 generated 28 hypotheses, seven per pain/awareness, desire, outcome and topic relevance. The user gate selected seven before proof search.
- Anjay input → Research 2 planner carried the full approved Brief, kept draft, 13 selected Research 1 cards and the exact input. New mobile-layout direction was preserved.
- Research 2 produced new checked retailer-policy sources, separate from first-pass cards. No measured furniture conversion case was found. References required a focused fix; the corrected run produced two sourced film reference candidates and separate fact checks. The QA choices keep the Laurel and Hardy stairs reference and reject the closing-pressure reference.

Fixes deployed during QA
- Brief writer requires all assigned sections and a complete response. An unfinished Brief cannot be saved. Default allowance is 6,000 tokens with one 12,000-token retry.
- Write Brief waits for the assumption check, enforced in UI and API.
- Opening a First Draft imports only its generated blocks. The interface no longer appends channel-default checklist or booking CTAs. The approved Brief assigns the closing; later Story choices may explicitly add rungs.
- Brief → Draft and Draft → Research 1 handoff calls require complete JSON and have a 4,000-token default.
- Whole JSON responses cut at their limit are rejected, including parseable partial answers.
- Empty token-limited model answers retry only the model call once with more room. Usage is recorded even for empty answers. Earlier empty failed calls were not logged, so this QA episode’s displayed cost is a recorded subtotal, not a complete bill.
- OAS and custom-channel forum searches no longer include Student Room and GradCafe. Those filters remain for PGS.
- Reference search instructions follow the planner’s scene/analogy assignment. Scene references need a supplied source URL. Rejected candidate reasons are saved in `culture.rejectedRefs`. Empty reference results now say the search finished without an accepted match.
- Dossier refuses truncated output. A 10,000-token allowance failed during QA; default is now 20,000. Length-limit failures stop the main workflow without repeating identical paid desk work. The corrected Dossier completed, and its approved result reached Story.

Final verification and remaining limits
- Story generated all six complete eight-beat options. QA chose Optimistic Explainer, no free asset, and only the message-OAS CTA.
- Assets relevance screening rejected unrelated stock candidates. Four selected assets reached Writer: one saved retailer-policy screenshot and three explicit shoot/make tasks. Those tasks are not completed media.
- Writer preserved the edited opening and excluded the skipped audience block. It incorporated the sourced piano-stairs parallel, retailer policy, and mobile-width check. Duplicate closing CTAs were fixed.
- Writer patching now permits genuine replacements while retaining exact anchors, manual-edit locks and bounded edits. Selected CTAs are passed explicitly and contact actions are not appended twice.
- QA now fails unresolved research/story placeholders, W-source tags and unknown cited facts. Two remaining placeholders were resolved by human-style editorial edits in the UI, with no invented outcome claim. Final v4 has seven blocks and about 430 spoken words.
- Packaging completed with three titles, three thumbnail lines and three hooks. Final is saved at the review gate (50%); approval has deliberately not been clicked for this QA episode.
- Recorded model cost was $0.23816 including QA reruns (158 ledger entries), before any unlogged earlier empty failures or infrastructure costs. This is not a clean-run cost estimate.
- Haiku Story calls use thinking disabled to avoid exhausting the output allowance without text. Complete frame previews are validated and missing previews repaired. Asset relevance uses a short Haiku check.
- Remaining UI issues observed: reference folders have zero attached items despite source cards elsewhere, Details still shows TBD/Brief desk decides, and history can record spurious “Edited block 0” events. These have not been fixed in this pass.

Reference discovery is bounded, not total LLM duration. It allows two web searches, one video search, three page reads and one browser fallback within 45 seconds. Script Desk currently lacks a direct YouTube API key and uses Google Videos. Source-reading failures remain leads, never verified facts. Approved script/journey memory is implemented in `journey-memory.ts`; its live learning still requires a completed production approval.

## Final headline variants · 27 November 2026

Packaging now requests eight labeled title alternatives: unchanged current headline, benefit + curiosity, practical opportunity, curiosity gap, reverse belief, XDA-style practical explainer, founder case/viral mechanism, and founder playbook/secrets. Each must pay off in the saved script and obey the approved scope/exclusions. XDA means concrete conversational how/why discovery; no fabricated first-person testing. Viral results, named founder cases and personal disclosures require support in the final script. Without that support the last two slots become clearly labeled playbook alternatives. Three thumbnails and three spoken hooks still accompany them. All title variants render inline in Final and export through the existing title list. A complete eight-title response is required; missing options, first-person title openings and conditional use-only-if notes trigger one targeted repair, then a visible failure if still unresolved. The Packaging subtab now recognizes live saved scripts instead of showing the old prototype-only notice. Verified all eight options on OAS-109. Existing episodes need Redo Final to regenerate packaging; this does not rerun research or Writer.

## 1. What this is

Script Desk is a short-video **script generator** that a founder uses to write educational shorts for their channels. It runs entirely on **Cloudflare Workers**. It doesn't depend on any chat app or personal AI plan: every model call goes through the Worker (Workers AI + AI Gateway).

- **Live:** https://oas-script-desk.project-mtfbwu.workers.dev. Behind Cloudflare Access (login); the page talks to `/api/*` on the same Worker.
- **Folder:** `~/Documents/GitHub/script master /shorts`. The space in "script master " is real, so quote the path.
- **Git:** this folder is *not* its own git repo (git sees the home folder). Nothing has been committed; deploys go straight from the folder.

**Channels.** Each channel has its own profile, its viewer (ICP), its scout names (the "lens") and its CTAs.

| Key | Channel | Viewer |
|---|---|---|
| OAS | The founder's GTM / marketing channel | Brand and business owners |
| PGS | PurpleGuide Study (purpleguide.study), study-abroad mentoring | Students and parents |

More channels can be added from the page with "Add channel". One pipeline serves every channel; there is no per-channel code.

---

## 2. Stack and bindings (`wrangler.jsonc`)

| Binding | What |
|---|---|
| `AI` | Workers AI. Also reaches third-party models through AI Gateway (`AI_GATEWAY_ID`, unified billing) |
| `DB` | D1 database `oas-script-db` |
| `FILES` | R2 bucket `oas-script-files` |
| `REFS` | Vectorize index `oas-script-refs`: 768-dim, embeddings from `@cf/baai/bge-base-en-v1.5` |
| `RUN` | Workflow `oas-episode-run` (class `EpisodeWorkflow`): runs the desks step by step |
| `BROWSER` | Browser rendering (page reader for search results) |
| `ASSETS` | Static files in `public/` (the page) |
| Cron | `*/15 * * * *` (Airtable board sync) |

**Model variables.** Change them in `wrangler.jsonc`, then run `npx wrangler types`.

| Var | Value now | Used for |
|---|---|---|
| `MODEL_CHECK` | `anthropic/claude-haiku-5.5` (through AI Gateway) | Scouts, premise, fact check, planner, What · Why · How, memory |
| `MODEL_WRITE` | `anthropic/claude-haiku-5.5` | Brief, brief writer, angles, story desk, newsroom, packaging |
| `MODEL_DRAFT` | `@cf/deepseek-ai/deepseek-v4.1-flash-1017` | First draft |
| `MODEL_SCRIPT` | `openai/gpt-6-luna` | The Writer, Trim, Polish and other heavy page asks (sent through `/sample`) |

- If a model fails, `complete()` in `src/ai.ts` falls back to `MODEL_CHECK` once.
- The only Opus left is the optional **"Ask Opus"** in Flow & gaps (`OPUS` in `src/desks2.ts`). It runs only when clicked or switched on in Channel profile → Automation.
- The founder asked to keep costs low and Cloudflare-native. Don't hard-code expensive models.

**Secrets.** The founder sets these with `npx wrangler secret put NAME`. Never print, request or commit them.
- `SERPER_API_KEY`: Google results. Without it, desks say nothing was searched.
- `AIRTABLE_TOKEN`: board sync.
- Optional: `PEXELS_API_KEY`, `UNSPLASH_ACCESS_KEY`, `YOUTUBE_API_KEY`.
- `OPEN_ACCESS=1`: local testing only.

**Cost tracking.** Every model, search and page-read call writes a row to D1 `ai_usage` (day, episode, model, what, tokens, usd). Prices are in `PRICES` in `src/ai.ts`. Use the actual episode ledger for recorded cost. No normal-run cost estimate has yet been established for the updated pipeline; QA reruns and older unlogged empty responses affect comparisons.

---

## 3. Files

| File | Role |
|---|---|
| `docs/script-desk-prototype.html` | **The whole page UI** (~4,100 lines, inline JS). The source of truth for the page. Edit this, never `public/index.html` |
| `public/live.js` | Connects the page to the live API: loads data, saves history, starts runs, and overrides prototype stubs (`advance`, `runRedo`, `chApi`, `memApi`, `wwwApi`, `restartApi`, the `window.claude` sampler shim) |
| `public/index.html` | **Built** from the prototype; see Build |
| `src/index.ts` | Worker entry: Access check, routes `/api/*` |
| `src/api.ts` | All HTTP routes (episodes, run control, history, sample, briefwrite, www, restart, memory, approve, board…) |
| `src/workflow.ts` | The run loop: from `progress`, runs each server desk in order and stops at any `you*` step or `writer` |
| `src/run.ts` | `runDesk()`: picks the runner from `RUNNERS1/2/3/_T/_W`, saves output, writes the summary line |
| `src/ai.ts` | `complete()`, `askJson()`, prices, **`STANCE`** (prepended to every system prompt) |
| `src/desks.ts` | `DESK_IDS` (order!), `STAGE1`, `FILE` map, shared prompt helpers (`TRUTH`, `PLAIN`, `channelText`, `episodeText`, `briefText`, `draftBlocks`, `draftText`, `search`), Brief desk, Research 1 & 2 scouts, planner, fact checker, angles |
| `src/desks2.ts` | `snapOf()` (reads the founder's saved history snapshot), `SPINE`, story orders (CB templates), Story desk (`struct`), newsroom (dossier), packaging, QA, Flow & gaps |
| `src/desks3.ts` | Assets plan, find |
| `src/www.ts` | What · Why · How (draft, redraft) and the **Premise checker** |
| `src/teach.ts` | **First draft** desk |
| `src/briefwrite.ts` | Brief writer (the one-page episode brief) |
| `src/memory.ts` | Founder memory: learns from approved episodes, recalled by desks |
| `src/lens.ts` | Per-channel "How the desks think": scout names, asks, roles, search order |
| `src/library.ts` | The reference library + Vectorize recall |
| `src/inputread.ts`, `src/leadread.ts`, `src/anglebuild.ts`, `src/serper.ts`, `src/reader.ts`, `src/airtable.ts`, `src/images.ts`, `src/youtube.ts`, `src/store.ts`, `src/util.ts` | Helpers named after what they do |
| `migrations/*.sql` | D1 schema. Tables: `channels`, `episodes`, `desk_outputs`, `run_events`, `ai_usage` |

**Storage layout**

| Where | What |
|---|---|
| D1 `episodes` | key (e.g. `PGS-106`), channel, title, context, meta JSON, **progress** (index into `DESK_IDS`), run_id, run_status, run_note |
| D1 `desk_outputs` | One row per (episode, desk): the desk's JSON output |
| R2 `episodes/<KEY>/history.json` | `{HIST, cur}`: the page's full undo history. Each entry has a `snap` holding all the founder's decisions: `sel` (Use/Skip), `edit`, `add`, `drop`, `www`, `ebrief`, script `layout`/`blocks`/`defs`, `structure`, `lenCap`, flags such as `fromDraft`/`updated` |
| R2 `episodes/<KEY>/backups/<stamp>.json` | Made by Start over |
| R2 `memory/<CH>/index.json` + `memory/<CH>/<KEY>.json` | Founder memory. Vectorize ids `mem:<CH>:<KEY>` |
| R2 `library/<CH>/refs/*.json` | Saved references. Vectorize ids `<CH>:<key>` |
| R2 `final/<CH>/<KEY>/…` | Final exports and asset files |

---

## 4. Build, check, deploy

```bash
cd "/Users/24potatoes/Documents/GitHub/script master /shorts"
```

```bash
npm run build          # builds public/index.html from docs/script-desk-prototype.html
```

The prototype declares UTF‑8 and the mobile viewport in its head. The Worker also sets UTF‑8 on the page and adapter responses. Build with the command above to insert the live adapter before the closing body tag.

Check before every deploy:
- Syntax-check the inline page JS: extract the `<script>…</script>` bodies of the prototype to a temp file, then run `node --check` on it.
- `node --check public/live.js`
- `npx tsc --noEmit`

Then deploy:
```bash
npx wrangler deploy
```

After a deploy, **open tabs keep the old page code.** Tell the founder to hard-reload (Cmd+Shift+R). An old tab can show the wrong step, or save stale history.

---

## 5. The pipeline (desk order)

`progress` is an **index** into `DESK_IDS` (`src/desks.ts`). The page's `DESKS` array (in the prototype) must list the same ids in the same order. Desks whose id starts with `you` are the founder's turns; the run stops there.

```
brief, youwww, premise, youbrief, teach, youdraft, data, buyer, youinput, plan, pain, official, case,
culture, parallel, counter, fact, your2, news, youdossier, angle, you1, struct, you3, assets, youassets,
writer, youedit, pack, you2
```

**Page stages (`PHASES`):** Brief → First draft → Research 1 → Anjay input → Research 2 → Dossier → Story → Assets → Script → Final.

### Editorial handoffs

| Stage | What carries forward |
|---|---|
| Brief | The Airtable headline starts the assignment. The founder approves the brief and premise. The approved brief controls the audience, main promise, and scope from here on. |
| First draft | Teach the brief’s promise and mark factual claims that need confirmation. The founder can edit or approve the draft before the scouts run. The draft helps the team locate beats within the brief. |
| Research 1 | Find direct validation, audience behavior, pain-and-workaround hypotheses, and case leads. PurpleGuide considers students and parents separately. Other channels start with their ICP. Use, Edit, or Skip each card. **Carry forward** sends approved cards and leaves undecided cards available for review. |
| Anjay input | The founder can add firsthand experience, ask a question, or add a missing step within the brief. If the audience may have never heard of the option, explain what it is before talking about how to choose it. Any claim about how common that gap is needs evidence. |
| Research 2 | Follow up on the open questions and the founder’s input. Bring back new reporting, practical responses, relevant cases, or a parallel for the same action. Treat forum posts as leads and check claims against original sources. Mark which comparisons are imagined, fictional, or sourced. Carry approved findings into the dossier. |
| Dossier through Final | Approve the dossier, choose the story order and assets, edit the script, and approve the final edition for Airtable. Keep approved evidence, source limits, and the founder’s direction attached through each handoff. |

This follows a newsroom sequence of assignment, initial reporting, editor review, targeted follow-up, and sign-off. For the internship episode, the assignment is how internships or short courses can build a student’s knowledge, network, and profile. Proof might be a specific project the student could show or a documented outcome. A general scam warning belongs only in a brief that asks for that reporting.

### How the desks connect

The folders in the UI group steps. The Worker runs each desk independently, and a folder can contain several desks, searches, and model calls. Treat the handoff between folders as data with a revision. Each desk receives the inputs for its job, and the next human review decides what can advance.

```mermaid
flowchart LR
  B[Approved brief] --> D[Approved first draft]
  B --> R1[Research 1 scouts]
  D --> R1
  R1 --> U1[Your Research 1 picks]
  B --> P[Input planner]
  D --> P
  U1 --> P
  I[Anjay input and verification requests] --> P
  P --> R2[Research 2 desk calls]
  R2 --> F[Fact checker]
  R2 --> U2[Your Research 2 picks]
  F --> U2
  U1 --> N[Dossier]
  U2 --> N
  N --> S[Story]
  S --> A[Assets]
  A --> W[Writer]
  W --> X[Final and Airtable]
```

Research 2’s **Handoff** shows the actual brief, kept draft text, approved Research 1 cards, and founder inputs recorded by the planner. Those inputs determine the research revision. The Worker checks it before and after each step in a full Research 2 run. If the inputs change, redo the stage so its scouts and Fact checker work from the same revision. Research 2 suggestions remain separate from the first pass.

| # | Step | Model | What it does | Reads (its "parent") |
|---|---|---|---|---|
| 1 | `brief` Brief desk | DeepSeek | Cards (logline, persona, awareness, strategy job, core message, desires…) + a first What · Why · How | Headline, context, channel |
| 2 | `youwww` **founder** | — | Use/Skip/Edit cards; approve, edit or "Draft again from my cards" What · Why · How; **OK direction** | — |
| 3 | `premise` Premise checker | Haiku | Lists 4–8 assumptions, then judges each with model knowledge + facts kept in past episodes + library + ~4 Google searches. Verdicts: ok (with a `[knowledge]` / `[past: EP F#]` / `[lib: …]` / `[W#]` tag), evidence, reject (incl. fear-selling) | Approved direction + kept cards |
| 4 | `youbrief` **founder** | — | Use/Skip assumptions → **Write the brief** (Brief writer, DeepSeek) → edit → **OK** | — |
| 5 | `teach` First draft | Haiku (queries) + DeepSeek | Viewer-style searches; reads top pages; writes the lesson in 8 beats: hook, what it is, who/where, kinds, DIY, before→after, two paths, rule + offer. Tags `[brief]` `[W#]` `[confirm: …]` `[your story: …]`; 380–480 words | Brief (opens with What · Why · How), results, founder memory |
| 6 | `youdraft` **founder** | — | **Open the first draft** (becomes a script version), edit, **OK first draft · Start Research 1** | — |
| 7–8 | `data`, `buyer` Research 1 | Haiku | Lane 1 (PGS: Breakpoint scout) and lane 2 (PGS: Student & parent scout), aimed at the draft's claims, pain lines and `[confirm]`s | Brief + **the draft as the founder left it** (`draftBlocks`) |
| 9 | `youinput` **founder** | — | "Anjay input": what the founder knows, stories, direction | — |
| 10 | `plan` Input planner | Haiku | Direction + a specific ask per Research 2 scout; `[confirm]` lines become claims | Founder's draft, input, Research 1 |
| 11–16 | `pain`, `official`, `case`, `culture`, `parallel`, `counter` | Haiku (+ DeepSeek rank for references) | Real people's words; official data; achievers; pop references; parallels; counterarguments | Planner's asks (`planAsk`) |
| 17 | `fact` Fact checker | Haiku | Checks claims; ids stay stable across reruns; facts marked Use are never dropped | Research outputs |
| 18 | `your2` **founder** | — | Use/Skip/Edit Research 2 cards | — |
| 19–20 | `news` Dossier compiler, `youdossier` | DeepSeek | Compiles only what was marked Use | — |
| 21–22 | `angle`, `you1` | DeepSeek (+ Haiku gap check) | Angles; founder picks | — |
| 23–24 | `struct` Story desk, `you3` | DeepSeek | Story-order (CB) options showing how to tell **this draft** (opening style + how beats connect, never its direction) + CTA rungs; founder picks | Draft, dossier, angle, memory |
| 25–26 | `assets`, `youassets` | Haiku | Visuals per beat; founder picks | Script, facts |
| 27 | `writer` | DeepSeek via page `/sample` | **Update pass:** keeps the draft's lines, order and direction; swaps `[confirm]` for checked facts; adds kept research only where it proves a line; restyles the hook in the CB's opening; stays within ~10% of the draft's length; no CTA repeats | Founder's draft, dossier, story, memory |
| 28 | `youedit` **founder** | — | Edit the script; Trim (target time), Polish | — |
| 29–30 | `pack` Packaging, `you2` Final | DeepSeek | Titles and thumbnails; **Approve** → founder memory learns | — |

**Teaching spine.** `SPINE` in `desks2.ts` and `SPINE_BEATS` on the page:
- What · What it is
- What · Who it's for and where
- Why · The kinds and their catch
- How · Do it yourself
- How · Before → After
- Sell · Two paths: yourself or with help
- Sell · Your rule and the offer

Story-order templates = their own opening beat + `SPINE`.

**CTA ladder** (`rungsFor` on the page):
1. DIY → "Comment {keyword} and I'll send you the {asset}"
2. The channel's LEAD CTAs
3. Follow
4. Help → "connect with our experts"
5. Optional tag

The approved Brief assigns the First Draft’s closing. `useTeach()` imports only those generated blocks. Story can add explicitly selected CTA rungs later; no channel default may silently override that closing.

---

## 6. Rules that live in the code (don't break them)

1. **Daisy chain.** Each step builds on the founder's latest decision in the step before. The founder's edits beat the desk's draft, the headline and the original context.
   - `briefText()` sends only cards marked Use (or edited) once any card is decided.
   - `draftBlocks()` reads the founder's edited draft from history (the latest snapshot with `fromDraft && !updated`), and falls back to the `teach` output.
2. **Save before the server reads.** The page debounces history saves. Every page call that makes the server read the founder's picks must `flush(key)` first (see `live.js`). A new server call from the page needs the same.
3. **History guard.** `PUT /history` refuses a save that would replace ≥6 saved steps with fewer than half (409). It protects against a page that hasn't loaded an episode's history yet.
4. **Changing desk order** shifts every saved `progress`. Insert the id in **both** `DESK_IDS` and the page `DESKS` (+ `PHASES`, + the `airtable.ts` `PHASE` list). Then, right after deploying, migrate D1, e.g. `UPDATE episodes SET progress = progress + 1 WHERE progress >= <new index>` (check nothing is running first). `OLD_DESK_IDS` in `desks.ts` is a leftover and isn't used.
5. **Stance** (`STANCE` in `src/ai.ts`) is prepended to every model call. Don't remove it or make it per-channel; see section 8.
6. **Truth.** `TRUTH` in `desks.ts`: never invent stats, quotes, testimonials or claims. Numbers need a source tag; otherwise `[confirm: …]`.
7. **Skipped means skipped.** A Skip card is never used as content. Memory uses skips only as "what the founder avoids".
8. **No credentials on screen.** Scripts never say years of experience or "trust me". The knowledge is the proof.
9. **Memory.** Learns only from **approved** episodes (`learnEpisode` on approve, via `ctx.waitUntil`).
   - Desks that recall it: First draft, Writer (`GET /api/episodes/KEY/memory`), Brief writer, Story desk, and the scouts' search writer (`sourceHabits`).
   - Channel profile has a "What the desks have learned" panel with Forget.
   - Nothing is approved yet, so memory is empty and hasn't run on real data.
10. **Start over** (run deck ↺): `POST /api/episodes/KEY/restart`. It backs up history and outputs to R2, clears them, sets progress 0 and runs from the Brief.

---

## 7. Current state and open items

**Episodes.** Progress is an index into `DESK_IDS`.
- **PGS-106** (research internships abroad): waiting at `youdraft` (5). Its first draft was written **before** the stance went live, so the founder may Redo First draft.
- **PGS-105**: at Final (`you2`). It's the most complete run of the whole pipeline.
- **OAS-104..107, PGS-104**: near the end.
- **OAS-108**: at `youinput`.

**Built recently, not yet proven end to end on a real episode:**
- The `youdraft` stop. Research 1 / planner / Story desk reading the founder's edited draft.
- The Premise checker with knowledge + past facts + library + Google.
- `STANCE` on every call, and the hook / Why / premise / search / Story desk tuning.
- Founder memory learning (no approved episodes yet).
- Start over (button deployed; never pressed).
- The Writer on DeepSeek (`MODEL_SCRIPT`). Watch whether it keeps length and the draft's lines as well as Opus did. If not, try a stronger gateway model in `MODEL_SCRIPT` after one test call.

**Ideas the founder raised but didn't decide:**
- Try OpenAI GPT-6.2 Sol / GPT-6.1 Terra, or a Google model, for `MODEL_SCRIPT` via AI Gateway. Model ids need checking against the gateway catalog first.
- Channel roadmap: one channel per format (next: PGS long form, Nilmek long form + shorts). Never change existing channels when adding one.

**Known gotcha.** The Offer/CTA cards for PGS mention the *scholarship* checklist even on non-scholarship episodes. The founder may want a topic-specific lead resource.

---

## 8. How the founder works (follow this exactly)

**Process**
- **Plan in chat first, wait for approval, then build.** For anything bigger than a small fix, describe the plan and wait for a clear "build it" / "yes".
- **Show output for QC before changing the live app.** E.g. show a sample draft or prompt result in chat; build only after the founder checks it.
- **Never commit or push unless asked.** Deploying an approved change live is fine.
- **Never test-write on real episodes.** Browser checks only read (GET endpoints, page state). A test once overwrote PGS-106's history; R2 had no backup. If a test could write, back up `episodes/<KEY>/history.json` first.
- Never print secrets or ask for tokens; the founder sets them with `wrangler secret put`.
- Keep the founder's email and personal details out of anything sent to outside services.
- Keep answers plain, short and concrete (ELI5 wording). Show costs when models change.

**Storytelling stance** (fixed for every channel; only the viewer changes)
- The channels are optimistic and engaging. They sell the student or the owner, sell the brand, create value and open opportunities.
- Every story connects with desires, hopes and real opportunities, and gives real solutions, to show a better future that is real.
- Pain and issues are real and named with facts, but they're the obstacle, never the story or the hook's point.
- Pros and cons stay honest; a framework gets the viewer to that future.
- Entertain, ignite desire, make them laugh, be strict when needed, use real-world facts and news.
- **Never** vague, generic, fear-led or depressing.
  - Bad hook: "That is the whole problem — not the ambition, the checking."
  - Good hook: "A research internship abroad. A few weeks in a real lab, a professor who knows your name, and a line on your profile most of your class won't have. That's not a dream. It's a plan."

**Teaching order** (from the founder's old Medium blog). Lesson first:
1. What it is and who it's for
2. A listicle: named, numbered picks, each with what it is, when it works and a real example
3. The DIY path: steps, best resource, honest downside
4. The get-help path: how to choose help, red flags, budget option
5. The founder's own rules
6. Before → After: Before is an exaggerated list of mistakes that makes them laugh; After is the planned version
7. CTA ladder: DIY → comment for the checklist; more → follow; help → connect with our experts

**Pipeline intent, in the founder's words.** The LLM writes the story first, from its own knowledge plus Google. Research 1–2 and the founder's input "add real-world reference, context and validation, links, stories, case studies, parallels, pop references", **without changing the story or direction of the draft**. The story order (CB) only helps tell it with a framework.

**Voice by channel**
- **OAS:** a founder who learned it the hard way. Multi-skilled (GTM, film, PM, code). Never agency tone.
- **PGS:** a mentor voice. Official data first, then a 5-step thought process; student and parent as the ICP.
- **Shorts** sound like a person talking to camera: fast, packed, named and numbered picks, a take.
