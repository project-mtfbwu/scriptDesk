# Phase 6: Reuse libraries, page cache and learning loop

Branch `stability-pipeline`, on top of ab2d75f. This is the last phase of the Stability pipeline. Everything is local, with no deploy, no `--remote` and no model spend.

## What was built

1. **Migration 0016 (add-only)** adds four library tables and one proposals table:
   - `evidence_items`, `case_library`, `pattern_library` and `metric_library`: one row per approved item, per channel. Each row keeps the source URL, the source, the evidence type, proves and doesn't-prove, the checked date, the episode, the channel and the E-id it had there. Each table has `UNIQUE (channel, dedupe)`, where the dedupe key is the URL key plus the claim (a pattern uses `episode:<key>`). A `removed` flag means the founder's Remove is soft: no desk reads that row again, and a later harvest can't bring it back.
   - `icp_proposals` holds the learning loop's proposals.
2. **Writing the libraries** (`src/libraries.ts`, `harvest`). Code writes them with no model call, and only from founder-approved data, at three moments:
   - **The dossier's OK.** In Stability mode the Angle step runs only after the OK, so it harvests first, then runs the Pattern Builder. It writes:
     - the kept register items. This uses the same kept rule as the dossier (`keptBy`, extracted from `stabDossier`). Mechanism and KPI count as kept (phase 2). Illustrations, hypotheses and comparisons are excluded.
     - the kept Case hunter rows (those with a class), with their quote
     - the KPI block (metrics and the test tool)
   - **The pattern's approval.** In Stability mode the Story desk runs only on a fresh approval, so its save writes the pattern. The row holds the `approvedPatternMd` text and its sources.
   - **The final approval.** The approve route runs `afterApproval` in `waitUntil` and harvests everything again (upserts).

   A harvest never fails a desk or an approval.
3. **Reading the libraries first**, Stability desks only:
   - **Case hunter → `case_library`.** Library cases join the search results. A fresh row counts as opened, using its stored words. A row's class can't be raised by the model. With 2+ fresh cases it runs 2 searches instead of 4.
   - **KPI desk → `metric_library`.** It reads only rows on the channel's own doc sites. A fresh row's stored "name: what it tells" stands in for the page text. With 3+ fresh rows it runs 1 search instead of 3. The metric-name-on-page check still applies.
   - **Mechanism desk → `evidence_items`.** Library items join the search results with their stored excerpt and claim. The verbatim-excerpt check still applies. With 3+ fresh items it runs 2 searches instead of 4.
   - **Pattern Builder → `pattern_library`.** This is a new prompt section, "The Pattern Library", marked reference only: the founder's method outranks it, the model should extend a pattern that fits rather than start from zero, and it should never copy a pattern's examples as evidence. E-ids and Evidence lines are stripped, because they belong to other episodes. When the library is empty, the section is omitted.
   - **How matches are chosen.** Rows must be in the same channel and must not be from the same episode or removed. They are matched by content-word overlap with the candidate pattern, the headline, the sub-niche and the sheet (+2 for the same ICP sheet). Metrics match on the channel only. Plain D1, $0.
   - **How library items are shown.** In the register they keep their library date and print "from library (checked D)". On the page they get a "from library (checked D)" pill, plus "re-check" when it applies. In the Case hunter they also get a caveat line. They still get an E-id in the episode's register (`lib` field, `checked` = the library date).
4. **Freshness.** The channel setting `freshMonths` (default 6, clamped 1–36) is edited only on the Reuse library screen. A row older than the window is re-checked when that's cheap: at most 3 per desk, from the page cache or one plain fetch, with no browser and no search. If the stored words are still on the page, the row gets the capture date and counts as fresh. Otherwise it is marked `recheck` and treated as a lead or snippet, never as opened.
5. **R2 page cache** (`src/reader.ts`) is stored at `pages/<sha256(url)>/<YYYY-MM-DD>.json`. It is reused within the freshness window, and a capture is only reused if it holds enough text. **It is Stability-only:** only a `Reader` built with `cache` uses it, and only Stability desks pass it (the Mechanism, KPI and Case hunter desks, Pain, Counter, the Fact checker's claim checks, and re-checks). Every other Reader keeps the old code path exactly (the old body was renamed `readEpisode`, unchanged). In tests, cache writes go only to the fake or local R2.
6. **Journey memory extension** (`src/examples.ts`), in Vectorize `REFS` with no new store. At the final approval of a Stability episode it stores:
   - the approved hook
   - the rejected hooks, with the founder's reason (new "Not this one…" button on hook cards; Stability only; "Bring back" undoes it)
   - before/after corrections: hook edits, and Writer blocks the founder rewrote (up to 12)

   Storage:
   - R2 `journeys/<ch>/<ep>/examples.json` plus a channel index
   - one vector each: `x:<ch>:<ep>:<n>`, metadata `{channel, kind:"example"}`

   They are read by the Hook Builder, the Headline Desk (only when there are any) and the QC review (corrections). Without Vectorize, or with no close match, recall falls back to the newest examples in the R2 index. The memory panel's Forget also forgets an episode's examples.
7. **Learning loop, stage 13** (`src/learnloop.ts`). It runs after a Stability episode's final approval, or by hand with `POST /api/episodes/:key/learnloop`. It makes one Haiku call (`exact`, with a $0.03 worst-case cap via `estimateUsd`, and no retry), then code checks every proposal:
   - language: words copied verbatim from a kept "observed behaviour" item, and not already on the sheet
   - gap: confirmed or refuted, only with kept E-ids
   - status: raised only, only from kept observed items (1–2 distinct pages: observed once; 3+: observed repeatedly). Never to Verified, never on a Founder field, and never mixing the owner's evidence with their customers'.
   - new questions

   Proposals are stored in `icp_proposals` (`INSERT OR IGNORE`). **Nothing is applied automatically.** The ICP Library panel lists open proposals with Accept and Dismiss. Accept re-applies the same rules and saves through `saveSheet`. A refuted gap becomes a conflict for the founder, never a rewrite.
8. **The Reuse library screen** is a channel tab. It appears only once the channel has a Stability episode, so off-mode channels are unchanged. It has four lists (Evidence, Cases, Metrics, Patterns), each row with a freshness pill, type, episode, E-id, source, proves and doesn't-prove, and Remove. It also holds the freshness setting. Routes:
   - `GET /api/libraries`
   - `DELETE /api/libraries/:table/:id`
   - `PUT /api/channel` with `profile.freshMonths`, whitelisted and clamped
   - `POST /api/icp/proposals/:id {accept}`
   - `GET /api/icp` adds `proposals` only when there are any
9. **m7 (from Phase 3 QC).**
   - **ICP researcher, Deep (Opus):** runs from an API route, not the workflow, so there are no workflow retries. Its run tag `icp:…` is never an episode key, so `BOOST` never applies. So there was no gap today. Its `askOnce` now passes `exact: true` anyway, so the guard's estimate can't depend on that.
   - **Pattern Builder:** fixed in Phase 3.
   - **Off-mode `gapsOpus`:** untouched, by rule.
   - Open below: the Mechanism, KPI and Case hunter desks are Haiku, but they still get the 3× data/buyer boost and the workflow retries.

## Files

- New:
  - `migrations/0016_libraries.sql`
  - `src/libraries.ts`
  - `src/examples.ts`
  - `src/learnloop.ts`
- Changed:
  - `src/reader.ts`: shared cache
  - `src/desks.ts`: `readerOf`, library-first Mechanism, KPI and Case hunter, harvest in the Stability Angle step
  - `src/desks2.ts`: `keptBy`
  - `src/evidence.ts`: `lib`
  - `src/pattern.ts`: library section
  - `src/run.ts`: pattern harvest after `struct`
  - `src/api.ts`: routes, approve hook, `freshMonths`
  - `src/hooks.ts`, `src/headlines.ts`, `src/review.ts`: examples
  - `src/memory.ts`: forget
  - `src/icpresearch.ts`: m7
  - `public/index.html`: Reuse library tab, pills, hook reject, ICP proposals
  - `public/live.js`: `libApi`, `icpApi.decide`
- Untouched: `DESK_IDS`, progress, the workflow.

## How Stability switches it on

Everything hangs off `meta.stability`:
- the `readerOf` cache
- library lookups, only inside the Stability-only desks (Mechanism, KPI, Case hunter, Pattern Builder)
- harvests: `approvedOf` returns null off mode, and `libraryAfter` and the Angle branch are Stability-only
- examples and the learning loop (`afterApproval` returns at once off mode; the route only calls it for Stability episodes)
- the hook reject button (Stability hook cards only)
- the Reuse library tab (shown when the channel has a Stability episode)

The Headline Desk (channel-level) reads examples, but with no examples index the prompt is unchanged.

## How to test locally

- Apply the migration: `npx wrangler d1 migrations apply oas-script-db --local` (done: 0016 applied).
- `npx tsc --noEmit`.
- Run the scratch harness: esbuild bundles of `src/` with a fake D1 (a copy of the local SQLite), a fake R2 with `list(prefix)` and `uploaded`, a fake AI, a fake `REFS`, and a fake `fetch` for Serper and pages. It isn't committed.

## What was tested, and results

- **Off mode byte-identical against ab2d75f: 37/37.** Old and new bundles ran with the same fake env, the same DB copy and the same fake Serper and pages. Compared:
  - 8 research desks (data, buyer, pain, official, case, counter, fact, angle) on 2 episodes: 22 model calls and 40 page fetches, so the Readers really ran
  - every model request, every R2 key and body, the fetch sequence and `ai_usage`
  - the channel profile save, using the real form body captured from the page (the Phase 5 capture), plus the stored profile (no `freshMonths` key)
  - bootstrap for OAS and PGS, Board, episode GETs, `/api/icp`, `/api/memory`, `/api/headlines`

  Off mode wrote no `pages/` key. Timestamps are normalized.
- **Phase 5's `boardRows` change vs the off-mode Board.** `boardRows` is called only by the Headline Desk routes, never by `getBoard`, bootstrap or the page's Board. Test: with a saved board holding a fresh row that has a key and one without, `/api/board`, both bootstraps and the episode GET are byte-identical between 6ab33f5 (before Phase 5) and now (4/4).
- **Page, off mode** (local preview, old ab2d75f page vs new page, same server and data): 44 views were compared on full innerHTML: Board, Profile, Research library and Headline Desk with breadcrumbs, plus 5 tabs on each of 8 episodes. All identical except the Board's "Last pulled HH:MM" (a live sync between the two captures). No console errors. The new tab, its screen and the ICP proposals list were rendered with injected data and checked.
- **On mode: 66/66 checks**, all passing:
  - pure helpers: URL key, dedupe, freshness clamp
  - harvest:
    - writes only kept items: no skipped fact, no illustration
    - each row has every field
    - re-harvest de-duplicates
    - a removed row stays removed
    - nothing is written without the dossier OK and pattern approval
    - an off-mode episode gets nothing
  - lookups:
    - matches within the same channel only, never the episode's own rows
    - a stale row whose words are gone is re-checked and marked "re-check", keeping its old date
    - a stale row that's confirmed becomes fresh, with the new date
  - page cache:
    - a second episode reads the capture with no fetch
    - a Reader without cache writes nothing
    - a capture older than the window is ignored
  - desks:
    - Mechanism uses a library item marked with its date and still passes the verbatim excerpt check
    - KPI uses a library metric
    - the Case hunter keeps the library class (the model's "tested result" is capped at "reported result"), marks the row and says so in the prompt
    - the register gives library items E-ids with the library date and prints "from library (checked …)"
    - the Pattern Builder prompt carries the library pattern with E-ids, Evidence lines and the "approved pattern" heading removed
  - examples:
    - approved, rejected with why, the hook edit and the Writer correction are captured, and unchanged blocks are skipped
    - saved to R2 plus one vector each
    - recall falls back to the newest, never returns the episode's own, and works without Vectorize
    - the Headline Desk prompt includes them
    - Forget removes them
  - learning loop:
    - verbatim language only
    - confirmed gap
    - statuses only from kept observed evidence: no Founder field, no mixed groups, no unkept ids, never Verified
    - one Haiku call with exact room (2,500)
    - no duplicates on a re-run
    - off-mode refused
    - nothing applied until Accept
    - Accept adds the language and raises the status with evidence
    - Dismiss changes nothing
    - a decided proposal can't be decided again
    - a refuted gap becomes a conflict, with the value unchanged
  - routes: list, soft remove (per channel), `freshMonths` clamp (99 → 36), learnloop refuses off mode, PGS sees none of OAS's rows
  - `afterApproval`: does nothing off mode; in Stability it writes the libraries, examples and proposals
  - no real network
- **Typecheck:** `npx tsc --noEmit` is clean.

## Real model spend

**$0.00.** No model, Serper or remote call ran.

## Decisions (made from the sources, as instructed)

- Harvest moments: the dossier OK is detected as the Stability Angle step (the only way there), and the pattern approval as the `struct` save. The final approval re-harvests. This avoids a new route and any page change to the OK buttons.
- Library rows are matched by plain word overlap, not embeddings, so it costs $0 and needs no new index. Metrics match on the channel, because they're platform documentation, not a topic.
- "Re-checked if cheap" means: the shared cache or one plain fetch, at most 3 a desk, with no browser and no search.
- The page cache is Stability-only (conservative, per the brief). Off-mode identity was proven anyway for the unchanged path.
- Examples are saved only at the final approval (founder-approved), not on each click.
- Proposals from the learning loop go into D1 (`icp_proposals`) so they survive reloads and can be de-duplicated. They show on the existing ICP Library panel rather than a new screen.

## Open

1. **Real-model shakedown** for the learning loop: whether Haiku's language phrases survive the verbatim check, and how many proposals a real episode gives.
2. **Word-overlap relevance** can miss a relevant case phrased differently, or include a loosely related one. Every included row still passes the desk's own checks. If it proves weak, switch to an embedding over `REFS` with kind `library`.
3. **Stability Haiku desks** (Mechanism, KPI, Case hunter) still inherit the 3× data/buyer boost and up to 2 workflow retries (m7 follow-up). Haiku cost is small. Pin `exact` there if the real numbers say so.
4. **The page cache keeps one capture per URL per day.** A later read with a smaller limit on the same day overwrites a larger one (it's only re-read later). Old captures are never deleted: add an R2 lifecycle rule on `pages/` (e.g. 400 days) at deploy, if wanted.
5. **Harvest after a re-OK.** A second dossier OK upserts again, and items the founder un-kept later stay in the library until removed on the Reuse library screen.
6. **Rejected hooks** are recorded only through "Not this one…" with a reason. Hooks simply not picked aren't treated as rejected.
7. **The Reuse library tab** appears only after the first Stability episode exists. Before that it is reachable only through state.
8. **Corrections from the Writer pass** compare `writtenBlocks` with the final blocks. Edits made in Packaging or Final after the review aren't captured separately.

## Deviations

None from the scope. `metric_library` relevance uses the channel and not topic words (see Decisions).

## Before deploy

**Migrations to apply remotely, in order, before deploying this code:**
1. `0013_icp_sheets.sql`: the ICP Library (Phase 1). Without it, `/api/icp` returns 500.
2. `0014_icp_research.sql`: ICP sheet `conflicts` and research columns (Phase 2). Without it, `saveSheet` fails with "no such column".
3. `0015_headline_candidates.sql`: the Headline Desk (Phase 5).
4. `0016_libraries.sql`: the libraries and `icp_proposals` (Phase 6). Without it the desks search as before and the Reuse library says "not set up yet". A harvest logs a warning and never fails a step.

Command (by the founder, not in this build): `npx wrangler d1 migrations apply oas-script-db --remote`.

**Secrets and settings:**
- Secrets that already exist and are needed by the Stability desks: `SERPER_API_KEY` (research, Headline Desk Investigate, ICP researcher) and `AIRTABLE_TOKEN` (Board, Headline Desk read and write-back). No new secret.
- Vectorize `REFS` (`oas-script-refs`): examples reuse the metadata filters journey memory already uses (`channel`, `kind`). Check that the metadata indexes for `channel` and `kind` exist (`wrangler vectorize list-metadata-index oas-script-refs`). Without them, recall falls back to the R2 index (newest first).
- Channel profile settings, all optional, defaults shown:
  - `freshMonths` (6; Reuse library screen)
  - `dmReady` ([]; Phase 4, the comment-DM resources, edited in Edit profile once a Stability episode exists)
  - `anchors` ([]; Phase 5, Headline Desk screen)
  - the Stability Writer bridge limit (default 40; Phase 4)
- Airtable: the table's Source field needs the option "Headline Desk" for write-back (Phase 5).
- Optional: an R2 lifecycle rule on `pages/` (see open item 4).

**Real-model shakedown checklist** (first remote runs, gathered from every phase's open items):
- [ ] **Phase 1, ICP Library.** Draft one sheet (Haiku, ~$0.01) and make one ICP Reality card. Read every field: Founder only for what the founder said, everything else Hypothesis.
- [ ] **Phase 2, ICP researcher (Haiku, then once Deep/Opus).**
  - [ ] Do the quotes survive the verbatim checks? Real Serper snippets end in "…", so expect fewer leads.
  - [ ] Real cost vs the guard: Haiku ≤ $0.05, Opus ≤ $0.60.
  - [ ] Are statuses raised only by opened audience evidence?
- [ ] **Phase 2, Stability brief.** Do 5–8 questions come back in the arrow format? It's a hard gate: the brief refuses after one retry.
- [ ] **Phase 2, research desks.**
  - [ ] Case hunter: quotes and tiers. Are tier 1–2 hits too thin with one tiered search?
  - [ ] KPI desk: are metric names confirmed on the platform pages?
  - [ ] Mechanism: excerpts verbatim, leads vs evidence.
- [ ] **Phase 3, Pattern Builder (Opus).**
  - [ ] Are 5,000 output tokens enough for 6–8 steps?
  - [ ] How many flags does a real answer get?
  - [ ] Real cost (worst case ~$0.45).
  - [ ] An illustration carries no result-like numbers.
- [ ] **Phase 4, Hook Builder and Writer.**
  - [ ] Hook quality and check calibration (PASS/FAIL that matches the founder's eye).
  - [ ] The Writer opens on the chosen hook word for word and covers every beat; check the length and split plan.
  - [ ] The 20-check review: do the 5 code checks agree with the founder?
  - [ ] Comment-DM CTA readiness (`dmReady` naming).
- [ ] **Phase 5, Headline Desk.**
  - [ ] Count 20 may be cut off at 16,000 tokens: watch for "cut off, nothing saved".
  - [ ] Investigate against real Serper.
  - [ ] The "script" check on paraphrased titles.
  - [ ] Write-back with Source "Headline Desk" (Airtable option).
  - [ ] Season order.
- [ ] **Phase 6, libraries and loop.**
  - [ ] After the first approved Stability episode, the Reuse library shows its kept evidence, cases, KPI block and pattern. Nothing unkept, no illustrations.
  - [ ] On the second Stability episode in the same sub-niche:
    - [ ] the desks show "from library (checked …)" and run fewer searches
    - [ ] the register prints the library date
    - [ ] the Pattern Builder says it extends the library pattern (`how_built_on`)
  - [ ] Set the window to 1 month on a test channel copy, or wait: stale rows are re-checked (cheap fetch), and an unconfirmed one shows "re-check" and acts as a lead.
  - [ ] Learning loop (one Haiku call, ≤ $0.03):
    - [ ] Are proposals sensible?
    - [ ] Is the language verbatim?
    - [ ] Does Accept change the sheet only as shown?
    - [ ] Does nothing change before Accept?
  - [ ] Examples: reject a hook with a reason, approve the episode, then the next episode's Hook Builder and Headline Desk prompts show the reason (check AI Gateway logs). `REFS` gets `x:` vectors.
  - [ ] Page cache: `pages/` captures appear for Stability runs only.
- [ ] **Throughout.** Check `ai_usage` per run tag against each guard's cap, and confirm no off-mode episode's cost or output changed.
