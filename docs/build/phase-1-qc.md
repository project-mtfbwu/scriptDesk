# Phase 1 QC: ICP Library, Stability mode and ICP Reality card

QC report, 2026-12-11. Reviewed `git diff bb89e99..HEAD` (commit 3919f37) on branch `stability-pipeline`, against `BUILD-BRIEF.md`, spec stages 0, 1, 3 and 4, the founder's Stability formula, and `phase-1.md`. Report only: no code changed.

## What was run
- `npx tsc --noEmit`: clean (exit 0).
- `npx wrangler d1 migrations apply oas-script-db --local`: "No migrations to apply" (0013 is already applied locally).
- `npx wrangler dev --local --port 8787`, read-only:
  - `GET /api/icp?ch=OAS` lists the builder's 2 local sheets with fields and statuses. `?ch=PGS` returns none. `GET /api/icp/999` returns 404. `?ch=ZZ` returns 404 "No channel ZZ". `/api/icp/abc` returns 404.
  - Channel profile: the **ICP Library** panel uses the existing panel and `check` row pattern, with status-count pills. The sheet editor modal opens, and closing it by clicking outside is the same as the page's other modals.
  - OAS-108 (non-Stability): the header shows "Stability mode · Off: this episode runs as before." The rest of the episode is unchanged, and there's no ICP card panel. The only console error is the expected local 502.
- No writes were made to any episode, local or live. No model calls were made.

## Findings (most severe first)

### I1. Important: after a sheet is deleted, Stability mode can't be switched (on or off)
**Where:** `public/index.html:1903-1904` (the `data-stab` handler) and `src/api.ts:229-230`.

**Problem.** The switch sends `icp: e.icp ?? null`, so it sends the episode's saved sheet id. If that sheet has been deleted, the route finds no such sheet and returns 400 "No ICP sheet N on OAS.", and the switch never changes.

The picker can't clear it either. It already shows "Let the ICP Reality desk pick", because no option matches the deleted id, so choosing that option again fires no `change` event. The founder has to pick another sheet and then pick the desk option again.

This contradicts open item 6 in `phase-1.md`, which says "Nothing breaks".

**Fix.** In the switch handler, send the sheet id only if it still exists:
```js
const has = (ICP_LIB[state.ch]?.sheets || []).some(s => s.id === e.icp);
icpApi.setMode(e.key, {stability:on, icp: has ? e.icp : null})
  .then(() => { e.stability = on; if (!has) e.icp = null; render(); … })
```
Also correct open item 6 in `phase-1.md`.

### I2. Important: the card can mark a value "observed" or "verified" by citing an unrelated sheet field
**Where:** `src/icp.ts:184-186`.

**Problem.** Each card value's status comes from the sheet field the model names in `from`. The only check is that `from` is *any* known sheet key. So the model can cite a stronger field, and the value takes that field's status:
- a `knowledge_gap` with `from: "current_stability"` takes `verified` or `observed_repeatedly` from that field;
- an `objective` value can cite `existing_patterns`.

This is the one path where the card can show more certainty than its own source line has. Spec stage 4 then prints the gap without "(hypothesis)", because the card "says observed".

**Fix.** Allow only the matching sheet fields for each card field. Anything else becomes `hypothesis`:
```ts
const CARD_FROM: Record<string, string[]> = {
  current_existence: ["current_existence"], current_stability: ["current_stability", "stability_dependency"],
  desired_stability: ["desired_stability"], objective: ["objective"], fomo: ["stability_fomo", "opportunity_fomo"],
  existing_pattern: ["existing_patterns", "existing_beliefs"], knowledge_gap: ["knowledge_gaps", "missing_patterns"],
  desire: ["human_desires"], higher_stability: ["higher_stability", "achievement"],
};
const from = (CARD_FROM[key] ?? []).includes(str(f?.from, 40)) ? str(f?.from, 40) : "";
```
Keep the existing rules: `candidate_pattern` is always hypothesis, and `valid_part` is always conclusion. Add one line to the card prompt: "Narrow the sheet line; never add to it. If you add anything the sheet doesn't say, cite no field."

### I3. Important: "Make it again" keeps the old Use, Skip and edits on new card values, and doesn't mark the brief stale
**Where:** `public/index.html:1906` (the `data-icpcard` handler), and the `KINDS.icp` keys `icp:<label>`.

**Problem.** Card picks are keyed by field label (`icp:Current existence`). When the founder makes the card again, for example after picking another sheet (the toast tells them to: "Make the card again to use it"):
- Every field they had marked **Use** stays Use, but now holds new text they've never read.
- Every edit they made still overrides the new value and shows the "Founder" pill.
- `researchSig` only compares sel, add, edit and drop, so the written brief isn't flagged stale.
- **Approve brief** stays enabled. The approved brief, written from the old card, ships with a `kept` list that holds the new card's values.

**Fix.** Make the remake's History step clear the card's own decisions, so the founder decides again. Clearing them also changes `sel`, so an existing brief turns stale:
```js
commit(…, "ICP Reality desk", s => { for (const o of [s.sel, s.edit, s.drop]) for (const k of Object.keys(o || {})) if (k.startsWith("icp:")) delete o[k]; });
```

### M1. Minor: when the model names a sheet the founder didn't pick, the card uses that other sheet
**Where:** `src/icp.ts:179` (and `:155-156`).

**Problem.** `all.find(...)` searches every sheet on the channel, not just the ones shown to the model. If the founder picked sheet A and the model returns sheet B's id, the card is built from B's statuses (and named B). B was never in the prompt.

Also, with no pick, only the first 6 sheets are offered, and the rest are ignored silently.

**Fix.** Use `offered.find(...)` in place of `all.find(...)`. When `chosen` is set, ignore `r.sheet` (the model's other choice is to answer "none"). Also add a note in the prompt or the UI when the channel has more than 6 sheets.

### M2. Minor: evidence URLs aren't checked for scheme
**Where:** `src/icp.ts:63` and `public/index.html:1863`.

**Problem.** `url` is stored as-is and rendered as `<a href="…">`. `esc()` doesn't block a `javascript:` URL. Today only the signed-in founder can write evidence. In phase 2, though, the ICP researcher fills evidence from web pages.

**Fix.** In `cleanFields`, keep `url` only if it matches `/^https?:\/\//i`.

### M3. Minor: the editor lets anyone set "Observed" or "Verified" with no evidence
**Where:** the status `<select>` at `public/index.html:1864`, and `statusOf` in `src/icp.ts:64`.

**Problem.** Formula §3 and spec stage 2 tie observed and verified to sources. Phase 1 has no way to add evidence (open item 4). So a hand-set "Verified" has no evidence behind it, and from there it flows into the card and the brief.

**Fix (pick one):**
- Until evidence can be added by hand, the dropdown offers only Founder and Hypothesis, plus the field's current status if research set it.
- Or `cleanFields` keeps an observed or verified status only if the field has evidence.

### M4. Minor: the drafter can invent failed patterns and self-label inferences as "founder"
**Where:** `src/icp.ts:125` and `:135`.

**Problem.** Formula §3 defines failed patterns as "if evidenced", and stage 0 says never to assume failure. The prompt asks for `failed_patterns` with no such condition.

The code also accepts any field the model labels "founder", so an inference can come back marked Founder.

**Fix.** In the prompt:
- "failed_patterns: only what the founder said they tried; otherwise leave it out."
- "Mark founder only for what the description actually says."

The toast already tells the founder to check every status, so this is wording only.

### M5. Minor: robustness of the episode routes
**Where:** `src/api.ts:227-245`.

**Problem.**
- `!!b.stability` turns the string `"false"` into on.
- `icpcard` reads the Brief output, waits for the model call (seconds), then writes `{...out, icp}`. If the Brief desk re-ran in the meantime, its new rows are overwritten with the old ones.

**Fix.**
- Use `b.stability === true`.
- In `icpcard`, refuse while `e.run_status === "running"` (409 "Wait for the run to stop."), or re-read `getOutput(env, key, "brief")` just before `saveOutput`.

### M6. Minor: Undo doesn't bring back the previous card
**Where:** `public/index.html:1906`.

**Problem.** The History step records the event, but `ICP_CARD` lives on the server, outside the snapshot. Undoing past "The ICP Reality desk made the card" leaves the new card in place. This matches how the Brief rows already behave, so it's a note, not a bug.

**Fix.** None needed. Optionally, mention it in the toast.

### M7. Minor: in Stability mode the brief still has "What they're stuck on"
**Where:** `src/briefwrite.ts:50`.

**Problem.** The heading frames the viewer as stuck, which clashes with stage 0's "never assume failing". It is phase-2 territory: stage 4 replaces the "decide early" parts.

**Fix.** List it as open for phase 2. Optionally, in Stability mode reword it to "What they're stuck on (only if the card or the founder says so)".

### M8. Minor: deploy order
**Problem.** Migration 0013 must be applied remotely before this code is deployed. Otherwise `/api/icp` returns 500. The page handles that ("Couldn't load the ICP Library"), and off-mode episodes are unaffected.

**Fix.** Add it as a step in the founder's deploy note. There's no code fix.

## The 7 checks
1. **Spec coverage: met.**
   - Table: channel, name, fields with value, status and evidence, language, questions, timestamps.
   - The drafter follows stage 1: every stage-1 field, statuses limited to founder or hypothesis in code, research questions capped at 8, and nothing saved until Save.
   - CRUD and draft routes, plus the Stability mode and sheet routes.
   - Library panel, switch and picker.
   - The card follows stage 3: one objective, FOMO stability / opportunity / none, the existing pattern, the valid part, one gap, the candidate pattern, desire, higher stability, split, and none.
   - Brief writer: the three stage-4 headings, required and retried.

   The 30-field deviation (25 + stage-1 fields) and the code-set statuses are reasonable and documented. The Airtable persona / message / desire / offer / CTA input is deferred to phase 5 (open item 2).
2. **Off-mode: confirmed unchanged, except for the visible items below.** Traced in `desks.ts`, `briefwrite.ts`, `api.ts`, `index.html` and `live.js`:
   - **Brief desk:** no extra call, and the output has the same shape (`icp` is only added when there's a card).
   - **Brief writer:** `card` is `[]`, so every insertion is an empty string. The prompt, the user text, the required headings and the "nothing marked Use" check are all identical.
   - **The page's card handling:** `KINDS.icp` returns `[]`, so the counts, the stale check, "skip undecided" and the approved `kept` list don't change. `researchSig` adds an `icp: []` entry to both sides of the comparison, so there's no false stale flag.
   - **History meta:** the save whitelist (`api.ts:154`) doesn't include `stability` or `icp`. The Airtable pull uses `json_patch` on its own keys only. `episodeText` doesn't read these meta keys.

   What *is* different when off:
   - (a) the "Stability mode · Off" line in the episode header (not shown on sample episodes);
   - (b) the ICP Library panel on the channel profile;
   - (c) one extra `GET /api/icp` and one extra `render()` on boot and on each channel switch.

   (a) is the change the builder declared. (b) and (c) are new screens and their loading, which the brief allows.

   **DESK_IDS and `progress`: untouched. Migration 0013: add-only** (`CREATE TABLE IF NOT EXISTS`, plus an index; no UPDATE, DELETE or seed rows).
3. **No remote actions: met.**
   - No deploy, no `--remote`, and no Airtable writes in the new code.
   - Model calls happen only on an explicit founder click (Draft, Make the card) or inside a Brief run of a Stability-mode episode.
4. **Prompt quality: met, with I2 and M4 to fix.**
   - `stabilityRules()` carries the stage-0 block word for word, plus "the founder's method outranks yours", ACOS unchanged, and the OAS or PGS channel rule.
   - Both prompts cover protect / maintain / elevate (with the area), both FOMO types, existing knowledge that is valid, and the valid part the script agrees with.
   - They forbid invented numbers, names and quotes, and missing Airtable fields are "unknown".
   - Optimistic stance and "don't make them a beginner": present.
   - The drafter can't produce observed or verified, because code forces them down. The card can only do so through I2, or through a sheet status set by hand (M3).
5. **It runs: met.**
   - Typecheck is clean, and the local migration is applied.
   - The read-only route checks and screens are as reported above.
   - The `/api/*` routes stay behind the Access check in `index.ts:24-26`; the new routes sit inside `handleApi`, so they're covered.
   - Channel scoping: every sheet query filters by `channel = ?` (from the validated `?ch=`, or from the episode's own channel). Cross-channel get, update and delete come back as 404 or an error.
   - Input caps are in place: name 120, about 6000, field 1200, evidence 12 items, language 40, questions 12.
6. **Fit with the existing code: good.**
   - One-job file (`icp.ts`) with comments that explain why, and no import cycle.
   - The page reuses `bf-item`, `selBtns`, `you()`, `openEditor`, `commit`/History, panels, pills and the `switch` control.
   - No dead code was found.
7. **Verdict:** below.

## Verdict: FIX

For the single fix round (important items only):
1. **I1:** the Stability switch is blocked after the episode's sheet is deleted. Send `icp` only if the sheet still exists, and correct open item 6.
2. **I2:** card statuses can be raised by citing an unrelated sheet field. Allow only the matching sheet fields for each card field.
3. **I3:** "Make it again" carries the old Use, Skip and edits onto new values and doesn't mark the brief stale. Clear the `icp:*` sel, edit and drop keys in that History step.

The minor items (M1 to M8) are optional for this round. Anything not fixed goes into `phase-1.md` as open.
