# Phase 6 QC: Reuse libraries, page cache and learning loop

Reviewed: `git diff ab2d75f..e0ae4d6` (commit e0ae4d6), against `BUILD-BRIEF.md` (QC checks and Phase 6 scope), the spec (`stability-pipeline.md`: stage 13, "Libraries (Cloudflare)", "Research-heavy" items 3, 8 and 9), every earlier phase report and QC file, and `phase-6.md` including "Before deploy".

This was report only. No code was changed and nothing was committed. Nothing remote was run, and no route that writes was called. Read-only checks: `npx tsc --noEmit`, `wrangler d1 migrations list --local`, and one local `SELECT count(*)` on the five new tables (all 0, so no test rows are left). Starting the local dev server was refused by the session's permission check, so the new routes and screens were checked by reading the code only.

## Verdict: **FIX**

Off mode is unchanged, and nothing in Phase 6 can reach live Airtable, D1, R2 or Vectorize from local dev. The fix round has one blocker and four important items:
- **B1:** the libraries can turn a lead into evidence. A case or pain quote the founder kept as "not opened" or "snippet only" comes back in the next episode as opened evidence.
- **I1:** the verbatim checks on library items can match the AI's own earlier paraphrase.
- **I2:** the learning loop raises sheet statuses from snippets and inferences.
- **I3:** items the founder later un-kept stay in the library.
- **I4:** "Before deploy" is missing several items carried over from earlier phases.

---

## Findings, most severe first

### B1 · blocker · `src/libraries.ts:158–163` (case harvest), `:154` (pain excerpt), with `src/desks.ts:849–852` and `:457`: lead-only cases and snippet-only pain quotes come back as opened evidence
The harvest copies any kept case row and any kept pain item, whether or not its page was ever opened. On the way back in, the desks treat a fresh library row as an opened page:

- **Cases.** A Case hunter row with `origin: "Retold"` / `reporting: "Lead only"` / caveat "Search snippet only: not opened" can be kept by the founder with Use (its rec is "optional: read the page before using it"). The harvest stores it with its snippet-derived `result`. In the next episode, `text` (desks.ts:849–851) puts that row's stored fields in as page text, so `opened = true`. Then `original = opened && tier <= 3` and the row becomes **"Original"**, "Self-reported" or "Independent reporting". Its `result` reaches `facts` as "The source reports: … result as stated: …" and gets an E-id as evidence. The page was never read.
- **Pain.** A pain item with status **"Search snippet · unverified"** (desks.ts:587; the words were only matched in the Serper snippet) is kept with type "observed behaviour" and its `words` stored as `excerpt` (libraries.ts:154). The Mechanism desk reads `evidence_items` of type observed behaviour with a non-empty excerpt (libraries.ts:105–107). A fresh row is shown as "Page text (checked D)" (desks.ts:52), so the excerpt check passes as `opened`, and it becomes an E-id evidence item with no "lead" mark.
- In both cases the row's `checked` date is the register date (`x.checked`), as if the page had been read that day.

Spec "Research-heavy" item 3 says "Always open the page. Snippets are leads". Phase 2 QC I1 and I3 made that a hard rule, and this path undoes it across episodes.

**Fix:**
- In `harvestResearch`, store a case only when `r.origin === "Original"` (opened, tier ≤ 3). Skip tier 4 and lead-only rows, or store them with a flag that the Case hunter reads as a lead: never put them in `text`, and cap them at "Retold".
- For pain, set `excerpt` only when `pain.get(x.ref)?.status === "Found in real posts"`. Otherwise leave `excerpt` as '', so no desk reads the row as a page. Apply the same rule to any future `kind` that carries an excerpt.
- Add harness cases: a kept not-opened case, and a kept snippet-only pain quote. Neither may come back as opened, Original, or E-id evidence.

### I1 · important · `src/desks.ts:457` (Mechanism `libText`), `:851` (Case hunter `text`), `:750` (KPI `libPages`): a library row's "page text" mixes verbatim words with the AI's earlier summary, and the verbatim checks match against all of it
- **Mechanism:** `libText = excerpt + "\n" + claim`, and `pageOf` returns that text for a library URL. `claim` is the model's paraphrase from an earlier episode. A new excerpt copied from the claim passes `quoteMatches` and is shown as `<q>` verbatim words on the page.
- **Case hunter:** the text is `brand, name, changed, tool, result, other_changes, quote`, all model-extracted except `quote`. The quote check (`quoteMatches(page, quote)`) passes for any 20 words lifted from `changed` or `result`, and the panel shows them under "On the page".
- **KPI:** `name (place): tells`. `name` was confirmed on the page, so the name check is fine. `tells` and `place` were cleaned, but they're still model text.

**Fix:** keep two strings per library row: the context shown to the model, and the verbatim text used for checks.
- Mechanism: match only against `r.excerpt`.
- Case: match quotes only against `r.quote`. A library case with no stored quote gets no quote.
- KPI: the name check uses the stored `name` (fine). `clean()` should keep only the stored `tells` sentences as they are.

Show the claim and fields to the model as "what an earlier episode noted (not page words)".

### I2 · important · `src/learnloop.ts:34`, `:39`, `:41–42`, `:72`, `:108`: the learning loop counts snippets, inferences and ungrouped items as "observed" audience evidence
`isObs` only checks `type === "observed behaviour"`, and the type is a model label. The kept set (`:108`) includes:
- buyer rows, whose status is always "Search snippet", "Editorial inference" or "Hypothesis" (desks.ts:545). The Buyer scout never opens pages, and its `words` may be "a plain paraphrase" (desks.ts:523).
- pain items with "Search snippet · unverified"
- Mechanism items (auto-kept, no founder pick), which carry no `group`

Consequences:
- **Status:** `statusFrom` raises a field to observed once or observed repeatedly from these. Phase 2's ICP researcher (QC I1) allows only quotes on opened pages, by people in the group.
- **Language:** a "verbatim" phrase can be the Buyer scout's paraphrase, because `contains(x.finding, …)` checks against `finding = r[1]`.
- **Groups:** `x.group !== "customer"` treats every item with no group as the owner's. So OAS shopper-behaviour Mechanism items (reviews, Q&A, Baymard) count toward owner fields, which mixes groups.
- **Accept:** `evOf` stores every observed item as `kind: "audience"` with no `snippet` flag. After Accept, the editor's counting rule (`ICP_COUNTS`) treats it as opened audience evidence.

**Fix:**
- Build an `opened` predicate per register item:
  - pain: status "Found in real posts"
  - mechanism: not `lead`
  - buyer rows: never
  - cases: `origin === "Original"`
- Status and language proposals use only opened items.
- For OAS, owner fields need `group === "owner"`, or `kind === "pain"` (the Pain scout's who is "Owner"). Customer fields need `group === "customer"`. Drop ungrouped items.
- Write `snippet: true` on evidence that isn't opened (gap and question evidence can still cite it).
- Add harness cases: a buyer row typed observed, a snippet pain item, and an ungrouped Mechanism review item. None may raise a status or give a language phrase.

### I3 · important · `src/libraries.ts:131–138` and `:186–199`: an item the founder un-keeps after the dossier OK stays in the library, and other episodes reuse it
The final approval runs `harvest(…, "all")`, which only upserts. A row from this episode that is no longer kept (Skipped after the OK, a fact the Fact checker later dropped, a `gone` register item) stays readable by every desk until someone finds it on the Reuse library screen. The builder lists this as open item 5, but it's exactly the "unkept items get in" case the brief rules out. The final approval is the founder's last word on what was kept.

**Fix:**
- In `harvest(…, "all")`, after the upserts, soft-hide this episode's rows that weren't written in this pass. Use a separate value, so the founder's Remove (`removed = 1`) stays final:
  ```sql
  UPDATE <table> SET removed = 2 WHERE channel = ? AND episode = ? AND removed = 0 AND dedupe NOT IN (…)
  ```
- Make `upsert` revive `removed = 2` rows (`WHERE removed IN (0, 2)` and `SET removed = 0`).
- The reads already filter on `removed = 0`.
- Migration 0016 hasn't been applied remotely, so no schema change is needed.

### I4 · important · `docs/build/phase-6.md` "Before deploy": items missing from the checklist
The migration order (0013 → 0016) is right, all four are add-only, and 0016 is applied locally. Add:

1. **A backup before the remote migrations:** note the D1 Time Travel bookmark (`wrangler d1 time-travel info oas-script-db`), or export, before `migrations apply --remote`.
2. **Vectorize:** the metadata indexes on `channel` and `kind` must exist **before** the first `x:` example vectors are written. Vectors upserted before an index exists aren't filterable, and recall then silently falls back to "newest". If missing: `wrangler vectorize create-metadata-index oas-script-refs --property-name=kind --type=string` (and the same for `channel`).
3. **Background time:** stage 13 runs in `ctx.waitUntil` next to `learnEpisode`, and Workers keep that work alive for only about 30 s after the response. Check the log line `stage 13 …` after the first approval. There's no page button for `POST /api/episodes/:key/learnloop` if it is cut (see M5).
4. **Carried open items to watch in the shakedown** (not on the list now):
   - Phase 3 m3: re-OKing the dossier with progress past you1 sends the run back to `angle`, a new Opus build (~$0.45) each time, and now a re-harvest too.
   - Phase 3 m4: the Stability note is still written to journey memory as `approvedDraft`. Check that off-mode recall doesn't pick it up.
   - Phase 4:
     - M2/M3: part-opener hooks and edited hooks aren't number-checked.
     - Visuals attach by beat name.
     - A polish run doesn't recheck coverage.
   - Phase 5:
     - M2: write-back leaves an unlinked row on the Board, a duplicate-episode trap. `typecast: true` silently adds the "Headline Desk" Source option.
     - M5: Approve uses the stale gate.
     - M7: a cut-off run saves nothing.
   - Phase 2: "Hunt deeper (Opus)" was never built. Mechanism and KPI items are auto-kept with no Use/Skip, and they now also enter `evidence_items` automatically.
   - Phase 6 open 3: the Haiku desks' 3× boost and workflow retries. Name the run tags and caps to check in `ai_usage`.
5. **Off-mode spot check after deploy:** run one old OAS and one old PGS episode step, and diff the cost and output against before.
6. **Local-dev note for whoever runs the shakedown:** under `wrangler dev --local` the AI binding is still remote (real models and embeddings cost money), and Vectorize isn't available at all.

---

### M1 · minor · `src/pattern.ts:196`: the Pattern Library text keeps other episodes' real examples, with their ids stripped
`approvedPatternMd` writes `- Example (E012): <brand, what changed, result>`. The id regex removes `E012`, which leaves `- Example (): …`. A real case from another episode is now an unlabelled example. The prompt says not to copy it as evidence, and `cleanPattern`'s illustration number check catches a copied result number, but not the brand or the move.
**Fix:** for library patterns, drop the `- Example` lines, or rewrite them as `- Example (a case from another episode; not evidence here): …`.

### M2 · minor · `src/reader.ts:84–87` (cache hit) and `src/evidence.ts:67`: dates claim a read that didn't happen that day
- A Stability desk can read a capture up to the window old (6 months). `Read.cached` holds its day, but no desk passes it on, so the register's `checked` is today.
- Library rows take `checked` from the register date, not from the capture date. The spec's "R2 page cache… so evidence can be audited" assumes the row's date matches a capture under `pages/<sha>/<date>.json`.

**Fix:** carry `read.cached` onto the item (as `library`-style `read` date) and use it as `checked` in `assign`.

### M3 · minor · `src/libraries.ts:100`: a stale case is confirmed by its brand name alone
`recheck(…, (r) => r.quote || r.brand)`. If a case has no stored quote, finding the brand anywhere on the page refreshes the whole case (result, class) to fresh, and with it "opened".
**Fix:** re-check only cases that have a quote. A case without one stays `recheck` (a lead).

### M4 · minor · `src/libraries.ts:149–163`: vendor and unverified items can enter the libraries
- Tier-4 vendor or agency cases (rec "hold") and Fact checker items that are neither Verified nor Softened go in when kept.
- They keep their tier and type on the way back, so nothing is upgraded. But the libraries are meant to be "research once, deeply". Mechanism items enter with no founder pick (Phase 2 m6), and can be from another sub-niche of the same channel (word-overlap match, +2 only for the same sheet).

**Fix (optional):** skip tier 4 and unverified facts at harvest, and require `sheet` equality or a higher `min` score for `evidence_items`.

### M5 · minor · `src/api.ts:423`, `src/learnloop.ts:175–190`: stage 13 depends on `waitUntil` time, with no fallback on the page
The harvest, the example embeddings and the Haiku call all run after the response. If Workers cut it off, proposals and examples are lost silently.
**Fix:** run the harvest and the examples first (they're fast; that's the current order), and add a "Propose ICP updates" button to the approved Stability episode that calls the existing `learnloop` route.

### M6 · minor · `src/evidence.ts:101`: a stale, unconfirmed library case prints only "from library (checked D)" in the register
**Fix:** print "· re-check" when the item is `recheck` (carry `recheck` like `library` in `candidates`).

### M7 · minor · `docs/build/phase-6.md`, "Page, off mode": "a live sync ran between the two captures" is wrong
With no `AIRTABLE_TOKEN`:
- `cfgOf` returns null (airtable.ts:43).
- `getBoard` → `pull` returns a board stamped `synced: new Date()` with no network call (airtable.ts:153–154). "Last pulled" moves on every load.

**Fix:** correct the sentence, so nobody later thinks local dev touched Airtable.

### M8 · minor · spec field gaps
- The spec's `evidence_items` lists `tier`; the table has none.
- The spec's `case_library` is tagged by platform; the table has `country` but no platform.
- Spec "Research-heavy" item 9 asks for freshness dates "on every KPI and official fact". Only library rows are flagged; an official fact read today from an old source isn't.

**Fix:** list these as deviations in `phase-6.md`, or add the columns while 0016 is still local-only.

---

## The checks

### 1. Spec coverage
Present:
- the four D1 libraries plus `icp_proposals` (add-only)
- harvest at the dossier OK, the pattern approval (`struct` save) and the final approval
- library-first Case hunter, KPI and Mechanism, and the Pattern Library section in the Pattern Builder (spec stage 7: "Check the Pattern Library first")
- the R2 page cache by URL and date
- the freshness window setting (default 6 months, clamp 1–36)
- journey memory extended in `REFS` with approved and rejected hooks and corrections, with no new store
- stage 13 as proposals only, with Accept and Dismiss
- the Reuse library screen

Deviations: stage 13 runs on approval and from kept evidence, not on real comments (the brief's scope says "after an episode is approved", so that's fine), plus M8. The Pain scout and the buyer desk don't read the library (the brief says "desks check the libraries"; the three that matter do).

### 2. Off mode unchanged (focus 1)
- **Readers:** `readerOf` returns `new Reader(c.env, c.ep.key)` off mode, exactly the old call. With no `cache` budget, `readCached` goes straight to `readEpisode`, which is the old body unchanged. No `pages/` write happens off mode.
  - Pain, Counter and `checkClaims` only swapped in `readerOf`.
  - Mechanism, KPI, the Case hunter and `buildPattern` are only reached under `isStab(c)` (desks.ts:434, 717, 787, 1109).
- **Journey memory writes:** `learnEpisode` is unchanged. `afterApproval` is only queued when `e.meta?.stability`, and it returns early otherwise. `memoryForget` only adds `forgetExamples`, which is a no-op with no file.
- **Profile save:** `freshMonths` is set only when the body has it, and the real profile form never sends it.
- **Board and bootstrap:** no diff. `/api/icp` adds `proposals` only when there are any.
- **Hidden tabs:** the Reuse library tab appears only when the channel has a Stability episode. The hook reject button only shows on Stability hook cards.
- **Leaks:** examples are read only by the Stability Hook Builder, the Stability review and the Headline Desk (a Phase 5 screen). Off-mode recall filters on `kind = "journey"`, `"episode"` or `"reference"`, never `"example"`.
- **DESK_IDS** and progress are untouched.
- **Migration 0016** has only `CREATE … IF NOT EXISTS`.

### 3. Only founder-approved data (focus 2)
- **Dossier OK:** reaching the Angle step in Stability means the dossier was OK'd. The harvest also requires `snap.dos.md`. Note that `dos` is also set by "Edited the dossier"; a minor point.
- **Pattern approval:** `approvedPatternMd` returns "" unless the approval is current.
- **Final approval:** upserts everything again.
- **The kept rule** is the dossier's own (`keptBy`). Illustrations, hypotheses and refs are excluded. Removed rows never come back.
- **Gaps:** lead-only and snippet-only items (B1); un-kept items (I3); vendor and unverified items (M4).
- **On the way back in:**
  - Every library item gets an E-id with its library date.
  - Stale, unconfirmed rows are leads (Mechanism, Case) or left out (KPI).
  - The class and tier can only go down.
  - Weaknesses: B1, I1 and M3.
- **Pattern Library vs the founder's method:** the section sits after the founder's method and says it is reference only, that "the founder's method for THIS episode outranks them", and to extend a pattern rather than start from zero. E-ids are stripped, and it sits inside the cost guard. It can't outrank the founder's method; see M1 for the examples.

### 4. Learning loop (focus 3)
- Nothing is applied automatically: proposals go in with `INSERT OR IGNORE`, and the sheet changes only on Accept.
- Statuses only go up, never to Verified, never on a Founder field. A refuted gap becomes a conflict with the value unchanged. Language and questions are append-only.
- Haiku is capped: one call, `exact`, no JSON retry, $0.03 worst case (the estimate covers the cut-off retry at 2× room).
- The evidence basis is too loose: see I2.

### 5. Journey memory (focus 4)
- Rejected hooks are stored with the founder's reason ("Not this one…"; Bring back undoes it). The approved hook, hook edits and Writer rewrites (up to 12) are stored as before/after corrections.
- They are stored only at the final approval.
- They don't leak into off-mode prompts (check 2).
- **R2 fallback:**
  - The index is read inside try. With no Vectorize, `REFS.query` throws, the error is caught, and recall returns the newest from R2.
  - Vector hits are mapped back through the R2 pool, which already excludes the episode itself.
  - Forget removes the vectors, the file and the index entries.

  Safe.

### 6. Cost (focus 5)
- **Re-checks:** at most 3 stale rows per library call, 3 calls per episode run, one plain fetch each (12 s timeout). `browserAttempts: 0` means `inBrowser` returns before launching. No search, no model.
- **Searches:** library hits reduce searches (Mechanism 4→2, KPI 3→1, Case 4→2).
- **New paid paths:**
  - stage 13 Haiku (≤ $0.03, once per new approved edition, plus the manual route)
  - one embedding per recall and per saved batch (Workers AI, untracked, tiny)
  - larger Haiku prompts for the hooks, review and Headline Desk (all `exact`; the Headline guard includes the examples text)
  - Pattern Builder input up to +5,000 characters, inside its existing cap loop
- No new retry or boost path.
- **m7 conclusion: correct.**
  - `BOOST` is keyed by episode key and only set inside `runDesk` (run.ts:99, 174). The ICP researcher's run tag is `icp:…`, and its only caller is the API route (api.ts:575). So there are no workflow retries and no boost.
  - `complete`'s only repeats (the cut-off retry, the Haiku fallback) are already in its estimate.
  - Adding `exact: true` is harmless belt-and-braces.

### 7. Accidental remote or live actions (focus 6)
- **wrangler 4.158 binding rules** (`BINDING_LOCAL_SUPPORT` / `resolveBindingRemote` in `node_modules/wrangler`):
  - D1 and R2 are local unless `remote: true`, which isn't set.
  - Vectorize is remote-only, so with `remote` unset it is not bound locally. `REFS` calls throw and every Phase 6 call catches.
  - AI is always remote, even with `--local`. Models and embeddings are real, but write nothing to our stores.
  - The Browser binding is local.
- **Secrets:** no `.dev.vars` or `.env`, and no `AIRTABLE_TOKEN` or `SERPER_API_KEY` in the shell environment. With no token, Airtable `cfgOf` returns null, so neither pull nor write-back makes a network call.
- **Cron:** `wrangler dev` doesn't fire it on its own.
- **The "live sync":** it was the no-token `pull` stamping the time (M7).
- **Phases 1–6:** none of their code paths could write live D1, R2, Vectorize or Airtable from local dev. The only remote calls possible were AI binding calls (cost and AI Gateway logs). The Phase 6 harness used fakes for everything.
- No `--remote` or deploy appears in the diff or the reports' commands, except the founder's documented `migrations apply --remote`.

### 8. "Before deploy" completeness (focus 7)
See I4.

### 9. It runs
- `npx tsc --noEmit` is clean.
- `wrangler d1 migrations list --local` says "No migrations to apply"; the new tables exist and are empty.
- The local dev server wasn't started: the permission check refused it in this session. The routes and the page were reviewed in code.

### 10. Fit with the code
- One job per file (`libraries.ts`, `examples.ts`, `learnloop.ts`). The kept rule is shared (`keptBy`).
- Small duplication: `urlKey` and `squash` are redefined in `libraries.ts` and `learnloop.ts` (with slightly different `urlKey`s, one with the query string and one without), next to `evidence.ts:sourceKey`.
- `afterApproval` uses dynamic imports, probably to avoid a cycle. Acceptable.

## Fix list for the single round
- **B1:** harvest only opened cases (`origin === "Original"`), and give pain an excerpt only when "Found in real posts". A library row that wasn't opened is never page text.
- **I1:** check verbatim words only against the stored verbatim fields (`excerpt`, `quote`, `name`); show the rest as context.
- **I2:** the learning loop counts only opened audience evidence of the right explicit group, and flags snippets.
- **I3:** the final-approval harvest hides this episode's rows that are no longer kept (`removed = 2`, revivable).
- **I4:** add the missing items to "Before deploy" (backup, Vectorize metadata index order, the waitUntil check, the carried open items, the off-mode spot check, the local AI note).
