# Phase 5: Headline Intelligence Desk

Builder report. Sources followed: `24P_Headline_Intelligence_Formula.md` (modes §7, Airtable contract §8, candidate contract §9, gate §12, saving §13, engine prompt §14), `24P_01_Headline_Handoff.md` (OAS sells aggressively, 7–8 words, PGS Friends/HIMYM style, no blind rotation, anchors), spec section H and stage 12, the sample walkthrough (Stage H Improve, Stage 14 Finalize).

## What was built

### 1. D1 `headline_candidates` (migration 0015, add-only)
One row per candidate: `channel`, `run` (run tag, also the ai_usage tag), `mode`, `source_rec` + `source_headline` (the Airtable record id and original headline, kept as written), `headline` (the current, editable one), `record` (the full formula §9 intelligence record as JSON), `gate` (the code gate's checks, flags and word count), `status` (`discovered` → `research_required` → `researched` → `founder_approved` → `script_production`), `rejected` + `reject_reason`, `episode` (key once developed), `airtable_rec` (only if the founder wrote it back), `history` (JSON: every edit, approval, rejection, status change), `created_at`, `updated_at`. Index on (channel, status, id). No existing row is touched.

### 2. The Headline Desk screen (a new channel tab)
`Board · Channel profile · Research library · Headline Desk`. Six modes:
- **Improve**: an Airtable row (read from the last saved pull) or a pasted headline. The source stays first and unchanged; alternatives keep its message. Ideas that drift become "a separate episode" (flagged on the card).
- **Discover**: from an ICP sheet's gaps and missing patterns (needs a sheet).
- **Expand**: one broad topic → separate episodes, each its own pattern.
- **Investigate**: Haiku plans up to 6 Serper searches, then writes candidates. Search results are kept as leads (snippets with `L` ids), never facts. Without `SERPER_API_KEY` it refuses before spending anything.
- **Season Builder**: a sequenced journey for one ICP and subject (`season.order`, `builds_on`, `next`); the list keeps season order.
- **Finalize**: runs on the Packaging step of a Stability episode (see 5). The mode on this screen lists Stability episodes, their Finalize state, and opens Packaging.

Inputs: channel profile, ICP sheets (with field statuses), Airtable rows (read only), founder direction, previously approved and rejected candidates (with reasons), existing episode titles, and **anchor headlines**. Count 5 / 10 / 20. The cost line under Run states the cap.

Anchor headlines are a channel profile field (`profile.anchors`) edited **only on the Headline Desk screen**. The profile form is unchanged and never sends it; the Save button refuses to write an empty list onto a channel that never had one (the Phase 4 `dmReady` lesson). Off-mode profile saves are byte-identical (tested through the real form, see below).

### 3. The prompt and the code gate
`src/headlines.ts` `systemPrompt`: stage-0 Stability rules (`stabilityRules(channel)`) + the founder's §14 Headline Intelligence Engine prompt, adapted + the channel's locked rules (`CHANNEL_RULES`: OAS sells aggressively by default, ACOS voice unchanged, OAS anchors and avoid list; PGS Friends/HIMYM-style "The one where…", playbook titles, no admission/visa/job promises) + the gate + ranking + the JSON record contract (every §9 field). The model gives ranking levels high/medium/low with a reason, never a number.

Gate in code (`gateHeadline`), each check shown as a pill on the card:
- **words**: 7–8 preferred; anything else is a soft exception, flagged (PGS sitcom/playbook forms noted as the founder's exception).
- **negative** (hard): competitor + negative verb, fear framing ("costing you", "killing", "losing"…).
- **insult** (hard): lazy, stupid, clueless…
- **numbers** (hard): a result claim (`RESULT` from pattern.ts, %, "x times", double/triple, proven…). A count ("3 questions") is fine. In Finalize, a digit the script says on a line with a kept evidence id stands; result words never do.
- **urgency** (hard): before it's too late, now or never, last chance…
- **promise** (hard): guaranteed, overnight, never fail…; for PGS also admission/visa/scholarship/job without might/could.
- **fragment** (hard): no fragmented punctuation headlines.
- **protagonist** (hard): no "I…/My…" headline (the viewer is the protagonist).
- **doubt** (OAS, soft): "Are your…?" question doubt framing flagged.
- **duplicate** (hard): same as the source, ≥0.7 similar to an existing episode / Airtable title, an approved candidate, or another candidate of the same run; ≥0.5 flagged as a near match.
- **rejected** (hard): ≥0.7 similar to a rejected one; the founder's reason is shown.
- Batch flags: repeated openings (3+ of a batch), "Let's" more than once.

Ranking (`rankOrder`): gate pass first, then relevance, specificity, curiosity, usefulness, evidence readiness, brand voice. **Evidence readiness and evidence status are set by code, not the model**: `requires validation` if the record rests on claims, leads, a market shift word or a number; otherwise `proposed`. Nothing on this desk is ever `verified`. Status at save: `research_required` when it requires validation, else `discovered`.

Models: Haiku (`MODEL_CHECK`) only. One main call per run, `exact: true`, `maxOut = min(16000, 600 + 800 × count)`, no JSON retry (bad JSON → error, nothing saved). Budget guard (`estimateUsd` pattern from icpresearch.ts) before each call and each search: $0.05 a run, $0.06 for Investigate. No Opus: nothing here justified it (record recorded below).

### 4. Approve, reject, edit, develop, write back
- **Approve**: only if the gate passes. **Reject**: needs a reason; the reason and headline feed every later run (prompt list + the `rejected` gate check). **Bring back** restores. **Edit**: headline, logline, What/Why/How; re-gated, history kept ("Edited by you"). Status select: discovered / research required / researched (approval only via Approve).
- **Develop this episode** (approved only, once): `createEpisode` with the headline as title, a context summary, `meta = {slot: "Not scheduled", stability: true, icp: <sheet id if it still exists>, intel: {candidate, mode, direction, at, record}}`. It does not start the run (founder presses ▶, $0) and does not link an Airtable record (so a pull can't overwrite the title and status pushes can't write to the original row; the parent record id stays in `meta.intel.record.source`). A claim (`episode = 'making'`) prevents a double create; it resets on error.
- The **Brief** desk and the **ICP Reality card** read the record through `intelText(meta)` (returns "" unless `meta.stability && meta.intel`). The Brief tab's ICP card shows "From the Headline Desk: H{id} · logline · evidence status".
- **Write to Airtable…**: a founder button on approved / in-production candidates, behind `confirm()` that names what it writes; the route refuses without `{confirm: true}`. It adds a **new** row (Source: Headline Desk); the original record is never changed. `writeCandidateRow` has exactly one caller (that route). No automatic path calls it; it was never called in tests.

### 5. Packaging in Stability mode = Finalize
`desks2.ts pack()`: `if (isStab(c)) return stabPack(c, s, sc);` first; the off-mode path is unchanged (same calls, same output). `src/finalize.ts`:
- Needs the finished script (else an error that says so).
- One Haiku call (exact 3000 tokens) with stage 0, stage 12, `CHANNEL_RULES`, the approved pattern, chosen hook, intel logline, anchors, rejected list.
- Up to 6 options, each gated in code plus a **script** check: ≥50% of the title's content words must appear in the script (it must match what the script delivers). The 3 strongest passing options are kept (model's picks first). The working headline stays first and unchanged.
- Thumbnail text and caption keep a number only if the script says it on a line with a kept evidence id; part titles when the draft has parts; ≤3 spoken hooks.
- The Phase 4 QC review still runs after it. The 7 fixed styles never run for Stability episodes.
- Page: the Packaging tab shows `finalizePanel` (every option with gate pills, kept / not kept / fails, part titles, caption, flags) instead of the 7-style note, only when the episode is in Stability mode.

## Decisions (no questions asked; recorded here)
1. Finalize lives in the existing `pack` desk, not a new desk: DESK_IDS and progress untouched. The screen's Finalize mode is a list that opens Packaging.
2. Airtable reads use the saved board snapshot (`boardRows`) and a GET (`readRecord`). Never `getBoard`/`pull` from this screen, because those write the key back.
3. Write-back creates a new row rather than editing the source row: the formula says the original headline is preserved.
4. Develop does not start the run and does not link `at_rec` (see 4).
5. Evidence status is code-set and never "verified" on this desk; verification is the episode's research.
6. Haiku only. Opus would only be justified for a cross-season strategy pass; nothing in Phase 5 needs it.
7. One visible off-mode change: the new "Headline Desk" channel tab (and its breadcrumb label). Existing tabs render byte-identically.
8. After Approve the list switches to "Approved" so the card (with Develop) stays in view.

## Files changed
- `migrations/0015_headline_candidates.sql` (new)
- `src/headlines.ts` (new): modes, gate, ranking, record cleaning, storage, prompt, run
- `src/finalize.ts` (new): Finalize packaging
- `src/airtable.ts`: `boardRows`, `RECORD_FIELDS`, `readRecord` (read only), `writeCandidateRow` (founder button only)
- `src/api.ts`: `anchors` in the profile whitelist; routes `GET /api/headlines`, `GET /api/headlines/record`, `POST /api/headlines/run`, `PUT /api/headlines/:id`, `POST /api/headlines/:id/develop`, `POST /api/headlines/:id/airtable`
- `src/desks2.ts`: `pack()` → `stabPack` in Stability mode
- `src/desks.ts`: Brief prompt and ICP card read `intelText(meta)`
- `public/index.html`: Headline Desk tab + screen, `finalizePanel`, ICP card note, breadcrumb label
- `public/live.js`: `hlApi`, `FINALIZE` hydration, Headline Desk cache cleared on channel switch

## How Stability mode switches it on
- The Headline Desk screen is channel-level and works for any channel; what it produces (a developed episode) has Stability mode on.
- `intelText` is empty unless `meta.stability && meta.intel`, so the Brief and ICP card prompts are unchanged for every other episode.
- `pack()` routes to Finalize only when `isStab(c)`; the page shows `finalizePanel` only when `stabEp()`.

## How to test it locally
```
npx wrangler d1 migrations apply oas-script-db --local
npx wrangler dev --local --port 8787
```
Open a channel → Headline Desk. Without keys: the Airtable list says it isn't connected (or shows the last saved pull), Investigate says search isn't set up, paste a headline for Improve. A run needs the AI binding (it spends a little: ≤ $0.05).

## What I tested, and the result
All local, no model spend, no network (fetch blocked in the harness).
- **Pure functions** (esbuild bundle, 51 checks, all pass): every gate check with OAS and PGS cases, PGS exceptions, batch flags, evidence status, record cleaning (unknown lead ids dropped, sheet statuses from the sheet, question types), ranking order and season order, `intelText` on/off, Finalize: working headline kept first, max 6 options, a title the script doesn't deliver fails, "double" fails, unsourced thumbnail/caption numbers dropped, no passing option → working headline alone + flag.
- **Routes** (bundle with fake D1 on a copy of the local DB, fake R2/AI; 56 checks, all pass): GET degrades without Airtable; record read without a token; 7 input refusals before any model call; budget guard stops before the call; bad JSON = one call, nothing saved; a real Improve run saves exactly `count`, one Haiku call with exact room, prompt has stage 0, channel rule, ACOS, §14, handoff, no rotation, gate, no numeric scores, mode task, source, sheet, direction, existing episodes; gate fails the number and the duplicate; passing ranked first; statuses by evidence; approve refused on a gate fail; edit re-gates with history; reject needs a reason; status can't skip to approved; develop needs approval; rejected reasons and approved headlines reach the next run and re-proposals fail the gate; develop makes a Stability episode with the sheet and record, starts no run, links no Airtable record, only once, blocks later edits; the Brief and ICP card prompts carry the record; write-back refused without confirm and with `confirm: false`; anchors saved and reach the prompt.
- **Off mode byte-identical** (bundles of 6ab33f5 vs now, same fake env and DB copy): Brief, Packaging (the 7 styles), channel profile save with the **body captured from the real page form** (Edit profile → Save in the running app), the stored profile (no `anchors` key), channel Draft, bootstrap for OAS and PGS, an episode GET, and every model call request: all identical. Stability Packaging: Finalize prompt is Haiku / 3000 / stage 0 / handoff, no 7-style call, QC review attached.
- **Page** (6ab33f5 served on :8790 from a copy of local state vs now on :8787): 19 rendered views hashed (Board, Channel profile, Research library; Brief, Packaging, Final, ICP tabs of 4 off-mode episodes): all identical (the new tab button excluded).
- **Live click-through** on :8787 with one inserted TEST candidate: all six modes render; Investigate shows search isn't set up; Approve → Develop made a Stability episode with the ICP sheet, no Airtable record, $0 spent, run not started; the Brief tab shows the Headline Desk note; Packaging shows Finalize, not the 7 styles; the Finalize mode lists the episode; Write to Airtable… with Cancel sends nothing; empty anchors sends nothing. No console errors. Test rows removed afterwards.
- **Typecheck**: `npx tsc --noEmit` clean.

## Real model spend
$0.00. No real model, Serper or Airtable call was made.

## Open
1. A real Haiku run has not been seen (by rule). The prompt asks for a long JSON record per candidate; at count 20 it may be cut off at 16,000 tokens (then nothing is saved and it says so). If that happens, lower the per-candidate room or split count 20 into two calls.
2. Finalize options are saved with the pack output (R2), not into `headline_candidates`.
3. The Investigate prompt and search plan are untested against real Serper results.
4. The "script" check is a word-overlap heuristic (≥50% content words by 5-letter prefix); a paraphrased but faithful title can fail it and is flagged, not hidden.
5. Write-back adds a row with Source "Headline Desk"; the Airtable table needs that option or Airtable may reject it (the error is shown).
6. Season Builder ordering relies on the model's `season.order`; no code check that the sequence covers distinct gaps beyond the duplicate check.

## Deviations from the spec, and why
- Finalize is not a separate desk run from this screen; it is the Packaging desk in Stability mode (keeps DESK_IDS and progress untouched).
- Develop doesn't auto-start the Brief (the founder presses ▶) to keep spend founder-controlled.

## Fix round (QC verdict FIX, `docs/build/phase-5-qc.md`)

### Fixed
- **I1 · PGS promises** (`src/headlines.ts`). The promise check now catches:
  - a delivering verb (get, got, win, land, secure, receive, grab…) followed by admission, admitted, accepted, "into", visa, approval, scholarship, fully funded, "for free", job, placement, offer, PR or residency;
  - an outcome stamped approved, guaranteed, sorted, confirmed, granted or assured;
  - "for free" or "free tuition".
  
  A "might/could/may" exempts the line only when it sits right before the promise verb ("How You Might Win a Scholarship"). It no longer exempts a line because "might" appears somewhere else in it.
- **I2 · numbers and urgency**:
  - Any digit is a claim unless it counts the method's own parts ("3 buying questions", "7 image jobs": steps, questions, ways, images, checks, rules, tips, parts, jobs…).
  - Result words always fail, digits or not: double, proven, in half, halve, always works, works every time, sell out, got in.
  - New urgency phrases: don't wait, apply now, now before, this week, seats fill(ing), before seats fill, deadline near, "before … update hits".
  - "Before Your Next Product Shoot, Do This" still passes.
  - Evidence status also treats these as claims.
- **I3 · competitors**:
  - "better than" is no longer a hard fail. Any mention of a competitor that isn't negative gets a soft "compare" flag. The founder's line "This is how you position your brand better than your competition." passes.
  - Hard fail: a competitor or rival plus a taking or losing verb (steal, beat, crush, outsell, choose, prefer, lose, taking, "are already using/doing/winning/selling"), plus "for theirs", "instead of you" and "over yours".
  - "Leaving money on the table" and "money you're losing/leaving" were added to the fear list.
- **I4 · Finalize** (`src/finalize.ts`):
  - Thumbnails, spoken hooks and the caption now go through the gate's content checks (negative, insult, numbers, urgency, promise). A failing item is dropped with a flag that names the reason.
  - In Finalize, every digit goes through the script-backing check. A counted part must be said in the script; any other number must be said on a line with a kept evidence id.
- **M1 · develop key** (`src/api.ts`, `src/airtable.ts`):
  - Develop picks the next key that no Airtable row already carries, and passes it to `createEpisode`.
  - `boardRows` now exposes the keys typed into fresh rows. They were blanked before, so the clash couldn't be seen.
- **M8**: a short two-thought line ending in a question (under 10 words) is a soft fragment flag, not a hard fail. "Your customers have moved. Has your brand?" passes; "Packaging. That Sells. Without a Salesman, Every Day." still fails.
- **M9**: Stability Packaging with no script returns the working headline alone plus a plain note: no model call, no review, no error.
  - This is a behaviour change for Stability episodes: before this phase they got the 7 styles without a script.

### Re-verification (local, $0, no network, the write-back never called)
- **QC regression harness** (`gateHeadline` and `finalizeClean` from a fresh bundle): 43 checks pass.
  - Every failing headline in the QC file is now a must-fail case.
  - The founder's lines and anchors are must-pass cases: "How You Might Win a Scholarship in Germany", the MBBS lines, the Shortlist Playbook, "Before Your Next Product Shoot, Do This", "Find 3 Buying Questions…", the "better than your competition" line, "Find customers before cold calling with this formula.", "Let's find advertising ideas inside your customer reviews.", "Your customers have moved. Has your brand?".
  - The QC's Finalize case now drops DOUBLE YOUR SALES, GUARANTEED CLICKS, the 10x and "stealing your buyers" hooks, the guaranteed caption and the 10,000-units title. A "3 Buying Questions" title the script says stands.
- **M1 / M9 harness**: with a saved board holding typed keys OAS-110 and OAS-111, Develop made OAS-112. Stability Packaging without a script makes no model call and returns the note.
- The earlier harnesses still pass: pure 51/51, routes 56/56. Off mode is still byte-identical to 6ab33f5 (14/14: Brief, the 7-style Packaging, the profile save through the real form body, Draft, bootstrap, episode read, every model request). This round made no page change.
- `npx tsc --noEmit` is clean. Real model spend: $0.00.

### Still open (QC minor items, not fixed)
- M2: write-back leaves an unlinked row on the Board (a duplicate-episode trap). `typecast: true` can add a "Headline Desk" option to a single-select Source column.
- M3: in Finalize, the episode's own candidate counts as an "approved duplicate" of near-copies of the working headline.
- M4: Improve on a row that's already an episode: close rewordings fail as duplicates of their own source episode.
- M5: Approve uses the gate stored at creation, not a fresh one.
- M6: `intelText` doesn't pass on the leads, evidence ids or `why_distinct`.
- M7: a cut-off run saves nothing; the finished candidates could be recovered.
- M9 (rest):
  - Founder corrections aren't loaded (that's Phase 6, journey memory).
  - Improve's `separate_episode` isn't forced to Discovered.
  - Saved anchors appear in chdraft's profile prompt once the founder saves them.
