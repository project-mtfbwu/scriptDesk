# Phase 4b: the PGS spine

Branch `stability-pipeline`, on top of 00c0af9. Canonical source: `docs/prompts/source/24P_PGS_Episode01_Spine.md` (wins for PGS). Target shape: script v2 in `docs/samples/pgs-phd-advisors-walkthrough.md`. Local only, no deploy, no `--remote`, $0.

## Why
Phase 4's Hook Builder, Stability Writer and QC review used one OAS-shaped spine for both channels, so a PGS Stability episode came out OAS-shaped (a case beat, "where it breaks", "two paths", a statement hook).

## What was built

### 1. A per-channel spine (`src/spine.ts`, new)
- `spineOf(channel profile, key)`: the profile's `spine` ("oas" | "pgs") when it's valid. Otherwise the code default: PGS → "pgs", every other channel → "oas". Nothing is written to the DB. The page has the same rule (`stabSpine`).
- `PUT /api/channel` accepts `profile.spine` only when it's "oas" or "pgs" (normalized). An empty or invalid value is ignored, so no empty field is ever saved.
- **Profile form:** a "Script spine for Stability episodes" field appears only where the Phase 4 `dmReady` field does (the channel already has it set, or has a Stability episode). When the field is left at the code default on a channel that never set it, it isn't sent, so the request body is unchanged (tested through the real form).
- The file also holds the PGS spine text (`PGS_SPINE`), the LEO rule (`GOV_DATA`, `GOV_COVER`, `GOV_CAVEAT`) and `ILLUS_LABEL`.

### 2. Hook Builder (`src/hooks.ts`), PGS only
- A separate `PGS_PROMPT`. OAS keeps `PROMPT` byte for byte.
- Routes: question (about their aspiration), pattern (what most of us do), reverse (the reverse question), discovery (what the worked example uncovers), and day. There is no case route.
- Hook 1 is the PGS founder-led format:
  - the narrator asks a question in the student's world
  - the founder answers as a curious friend: an affirmation plus an invitation, worded fresh, with the spine's example given as shape only
- A question counts as one complete thought. The "never a doubting question" rule isn't in the PGS prompt.
- Code checks in `cleanHooks`, with `spine: "pgs"`:
  - **"In their world":** the first sentence must name the sub-niche, or the ICP or niche from the ICP sheet, or the card's current existence. The founder's own Episode 01 hook passes.
  - **No promise:** a promise of admission, visa, scholarship or job without might / could fails "stakes" and the hook can't be picked. This uses `pgsPromise` (headlines.ts), the Headline Desk's own PGS rule applied to spoken sentences. "Into" is left out, so "let's get into it" isn't a promise.
  - **Unchanged:** the fragment check (a 2-word question still fails) and the unsourced-number check.
  - **Flags:** a question-route hook that isn't a question, and a set with no PGS founder-led hook.
- The curiosity map follows the PGS beats.

### 3. Stability Writer (`public/index.html`), PGS only
- `STAB_COVER_PGS` holds the beats the Writer writes: recognize, discovery, validation, solution. The hook and founder line are the locked chosen hook. The CTA is placed by the app.
- `stabPgsPrompt` keeps the same contract as the OAS prompt:
  - `writerVoice`, so ACOS is unchanged
  - the hook locked word for word
  - the same bridges, length plan, evidence and founder-lines rules
- On top of that contract, `stabPgsPrompt` adds:
  - the inclusive "we / most of us"
  - a worked example with do-it-now steps
  - validation against courses and official data
  - the possibility close
  - no case, "where it breaks" or "two paths" beat
  - hedges, and no promises
  - the LEO note
  - a model-written warm `close`
- **Missing-beat check:** uses the PGS list.
- **No-case dialog:** "No real case kept yet…" is skipped for PGS.
- **Kept case:** any block that cites a kept case id gets the off-mic `// Can't prove:` line. A block with no case is never flagged.
- **Flags:**
  - recognition that isn't in "we / most of us"
  - graduate outcomes data (LEO, HESA, Discover Uni…) cited without saying who it covers
- **CTA:** `Comment **KW** to get the <resource>. <warm close>`, with the same pending rule as OAS.
- **Draft signature:** `stabSig` gains "pgs" on PGS only. A PGS episode drafted on the OAS spine is offered a new draft (it asks first if you edited it). OAS signatures are unchanged.
- **Polish rules:** a PGS suffix. On OAS the polish prompt is unchanged unless example numbers exist.

### 4. QC review (`src/review.ts`)
- `gateFor(spine)`. OAS returns `GATE` unchanged. PGS keeps the 20 numbers but rewrites the following rows:
  - 1, 3, 6, 8, 9, 14 and 19: the PGS hook, recognition, curiosity, discovery, validation and voice
  - 10: the inclusive voice; no case beat is required
  - 15: hedged limits, and who official data covers, plus visual rights
  - 16: the solution and the possibility, with no promise
  - 17: "Comment KEYWORD to get…" plus a warm close
- New PGS code checks: 10 (some "we / most of us" outside the CTA), 15 (graduate outcomes data with no coverage words → REVISE with the LEO caveat) and 16 (`pgsPromise`). Check 17 accepts "to get".
- The PGS prompt adds the spine, the LEO note and the example-numbers rule. The OAS prompt is byte-identical.

### 5. Example numbers (illustrations), both channels, Stability only
- **Pattern Builder:**
  - The prompt asks for optional `illustrations: [{title, md, exclusions}]`: round, made-up numbers, never in a step.
  - `cleanPattern` keeps their numbers (they aren't stripped like claims) and removes any E-ids.
  - An illustration with no exclusions note is flagged.
  - The pattern gets `illustrations` only when there is at least one.
- **Founder:**
  - The pattern section has an "Example numbers" list with a "+ Add example numbers" button. This is the new `illus` card kind: what it shows, the numbers, and what they leave out (required).
  - Each card shows the "Illustrative, not real outcomes" pill, with Use / Skip / Edit.
  - Approval refuses a kept illustration with no exclusions note.
  - `patSig` includes `illus` only when such cards exist, so existing approvals stay fresh.
- **Writer:**
  - Each approved illustration becomes an on-screen block of `// visual:` lines: the label, the numbers, and "Leaves out: …". It sits after Solution (PGS) or Method (OAS).
  - The block is off-mic, so it's never spoken, counted or number-checked.
  - It's locked like the hook: polish, trim, Polish this block and draft can't change it.
  - The Writer prompt says it may point to the screen, but never say the numbers as fact.
- **Never as a claim:**
  - Hook numbers still need a kept id.
  - Finalize's `numbersBacked` only counts spoken lines, so example numbers can never back a title, thumbnail or caption (tested).
  - Review check 12 flags an illustration block without "Leaves out:".

### 6. The government data caveat
In the PGS Writer and review prompts: where the script cites LEO or other graduate outcomes data, say who the figures cover. Code flags it in the draft notes (Writer) and in review check 15.

## Files
- New: `src/spine.ts`
- Changed:
  - `src/hooks.ts`: PGS routes, prompt and checks
  - `src/review.ts`: `gateFor`, PGS code checks and prompt
  - `src/pattern.ts`: illustrations, `illusMd`, the `illus` kind in `approvedPatternMd`
  - `src/headlines.ts`: exported `pgsPromise`, the same rule as the headline gate
  - `src/api.ts`: `spine` in the profile save, valid values only
  - `public/index.html`:
    - the spine helpers, `STAB_COVER_PGS` and `stabPgsPrompt`
    - the PGS branches in `stabilityDraft`, `writeStability` and `stabPolishRules`
    - `illus` kind and section, `patKinds`, `illusMd` and `illusBlock`
    - the lock toasts
    - the profile field
    - the PGS route labels
- No migration. DESK_IDS, progress, the workflow and `live.js` are untouched. Note: `public/index.html` is edited directly, as in Phases 1–6 (the prototype it was built from has diverged).

## How it switches on
- **Stability mode:** everything runs only inside the existing Stability-only paths (`meta.stability`).
- **Spine:** the PGS branches run only when `spineOf` / `stabSpine` is "pgs", which is the default for the PGS channel.
- **Example numbers:** appear only on Stability episodes' pattern and Writer, and change nothing when there are none.

## Tests (scratch harness, not committed)
**Server:** esbuild bundles of `src` at 00c0af9 and now, with a fake env that records every model call, and a node:sqlite copy of the local D1 for the worker routes. **49 / 49 pass.**
- **OAS Stability, old vs new, identical:**
  - Hook Builder: model calls (prompt, model, tokens) and output
  - QC review: calls and output
  - Finalize: calls and output
  - a channel with `spine:"oas"` set explicitly gives the same result as the default
  - pure helpers: `cleanPattern` (no illustrations), `approvedPatternMd`, `codeChecks`, `cleanHooks`
  - the OAS gate is unchanged
- **Off mode and profile, through `worker.fetch`, identical:**
  - `PUT /api/channel` for OAS and PGS with the real form body (stored profiles compared)
  - bootstrap for OAS and PGS
  - an episode GET
  - spine handling: an empty spine is never saved, a valid "PGS " is saved as "pgs", and an invalid value is ignored
- **PGS Hook Builder:**
  - uses the PGS prompt
  - the founder's own Episode 01 hook passes and is pickable
  - "get admission to Oxford" and "gets you a job" fail and can't be picked
  - "could land a job" and "a job might be closer" pass
  - a 2-word question fails as a fragment
  - an invented number still fails
  - there is no case route
- **PGS review:**
  - the hook word for word and "to get" in the CTA pass
  - LEO without who it covers → 15 REVISE; with coverage → PASS
  - "guarantees you a job" → 16 REVISE
  - illustration lines don't trip check 12, but an illustration with no exclusions note does
  - the prompt carries the spine and the LEO note
- **Illustrations:** numbers are kept and the E-ids removed; a missing exclusions note is flagged; the approved one reads with its label; its numbers never back a headline.

**Page:** the 00c0af9 page ran on :8788 (a temporary worktree and a copy of the local state), and the new page on :8787.
- **Off mode:** `.app` innerHTML was hashed for every tab of all 10 local episodes (including Stability OAS-801) and both channel pages: 112 views, **all identical**.
- **The one difference** is the OAS profile form, which now shows the spine field because OAS has a Stability episode. The submitted request body was captured through the real form and is **identical** on both. Typing "PGS" sends `spine: "pgs"`.
- **OAS Stability Writer** (`stabilityDraft` with a stubbed sampler and commit, nothing saved): the prompt, the committed blocks and defs, and `stabDraft` were **identical** to 00c0af9.
- **PGS Writer:**
  - The PGS prompt carries the spine, "no case beat" and LEO.
  - Beats are tagged with PGS labels. The hook is locked.
  - The ₹ claim with no id gets `[confirm:]`.
  - A kept case cited in Discovery gets `// Can't prove`.
  - The LEO coverage flag is raised.
  - The CTA reads "Comment **CAREER** to get the Degree-to-career framework. And let's find the path that's yours.", with the pending note.
  - The signature ends in "pgs".
- **With example numbers:** the block is placed after Solution, flagged `illus` and locked, carries the label and "Leaves out", and the prompt says never to speak the numbers.
- **Pattern section** with an illustration that has no note: it renders the list, the pill and the "required" warning, and `patKinds` adds `illus`.
- `npx tsc --noEmit`: clean, before and after. The page's inline script parses.
- The temporary worktree, state copy and :8788 server were removed. The test tab was reloaded, and nothing was saved to any episode.

## Real model spend
$0. Every model call was faked.

## Deviations
- **OAS Pattern Builder prompt:** it gains one paragraph and one JSON field (example numbers), because the brief applies illustrations to both channels. With no illustrations returned, OAS pattern output is identical (tested). The Hook Builder, Writer, review and Finalize prompts for OAS are byte-identical.
- **The founder's PGS "in their world" check** also accepts the ICP and niche from the ICP sheet, not only the sub-niche. The founder's Episode 01 hook names "planning to study abroad", not "employment after graduation".

## Open
- No real-model shakedown on a PGS episode yet. The prompts and the code checks have only met faked answers.
- **No PGS-specific Finalize prompt:** it already uses the PGS channel rules (`CHANNEL_RULES.PGS`).
- **Example numbers can be added but not edited after writing:** they're locked in the script. To change them, edit them in the pattern, re-approve, then Write again (a new draft).
- **Duplicated rules:** `GOV_DATA` / `GOV_COVER` and the spine default are duplicated in the page and `spine.ts`, like the earlier CTA matcher. They can drift.
- **Inclusive-voice check is coarse:** review check 10's code half only looks for some "we / most of us" in the spoken text. The editor judges the rest.
- **Spine switch on an existing draft:** switching a channel's spine changes the `stabSig` of its existing Stability drafts. PGS drafts written before this phase are offered a new draft, which asks first if you edited them.

## Fix round (after docs/build/phase-4b-qc.md, verdict FIX)

- **I1, the LEO caveat.** `GOV_DATA` and `GOV_COVER` in `src/spine.ts` now use the QC's patterns. The page keeps an identical copy. "Official graduate employment and earnings data from the UK government" now triggers the caveat. Coverage must be about graduates ("only … graduates", "covers only"), so "the cost to cover" no longer counts. The new `govUncovered(text)` checks the same sentence or the next one. Both review check 15 and the Writer's flag use it; the Writer flag is now sentence-level across the draft, not per block.
- **I2, example numbers.**
  - The Pattern Builder prompt now says to use placeholder names only (University A / B, Option A / B, Shop A), never a real name, and never a figure from the evidence.
  - In `cleanPattern`, evidence ids are no longer stripped silently. The new `illusWarnings` raises a flag for four cases:
    - an E-id
    - a real-looking name ("University of …", "… College/Institute/School", or two or more capitalised words that aren't common table labels)
    - a kept register `source` name
    - a figure equal to a number in a kept register finding
  - Warnings are stored as `illustrations[i].warn`, only when non-empty, and also go to `flags`.
  - `buildPattern` passes the kept register in.
  - On the page, the card lists its warnings, and "Use all" never selects a warned card. The founder can still pick it on its own.
- **I3, the Writer's `//` lines.** `stabilityDraft` removes any model-written `//` line that carries a number or result (`STAB_NUM`) or the illustrative label, before citations are checked. It adds the flag "The Writer put numbers in N on-screen note(s)…". This applies to both channels and only in Stability, since it sits inside `stabilityDraft`. Only the app's own example-numbers block (`illusBlock`) can carry the label. Review check 12 gives REVISE for a `// visual:` line with a number, result or the label in any block other than "Example numbers …".
- **I4, the founder line.** In `cleanHooks`, for PGS, a founder line that shares 80% or more of its words (`wordOverlap`) with the spine example or with an earlier approved founder line is flagged with "H1's founder line copies …: word it fresh". It is never blocked. `buildHooks` takes the earlier founder lines from the approved hooks in recalled examples.
- **Quick items (M3).**
  - PGS hook sets now carry `spine:"pgs"`, and so does the chosen hook.
  - A PGS draft stores `stabDraft.spine`.
  - A spine change shows "The PGS spine changed how this script is built…" in the redraft confirm and in the stale notes.
  - On PGS, the Writer won't run with a hook picked before the spine. Instead it says "Make the hooks again on the Story tab and pick a PGS question hook".
  - OAS output is untouched: no `spine` key is written for OAS.

**Tests (scratch harness, re-run against 00c0af9):**
- 66/66 pass: the 49 from before plus 17 new ones.
  - I1: the founder's sentence is caught; "cost to cover" isn't coverage; coverage in the next sentence counts and two sentences later doesn't; review 15 REVISE.
  - I2: placeholders and table labels stay clean; an E-id, a real university, a kept source and a kept figure are each flagged; `cleanPattern` carries `warn` and `flags`.
  - I3: a Writer `// visual:` line with numbers gives 12 REVISE, and the app's example-numbers block passes.
  - I4: a copy of the example and a copy of an earlier line are flagged and still pickable; a fresh line isn't flagged.
  - PGS hooks carry the spine and OAS hooks don't.
- OAS Hook Builder, QC review, Finalize, codeChecks, cleanHooks, cleanPattern and the worker routes: still identical old vs new.
- Page: compared against a 00c0af9 worktree on :8788. All 111 episode and phase views and both channel views are identical. The OAS profile form differs only by the spine field, as before.
- The OAS Stability draft: prompt, layout and stabDraft hashes are unchanged (1fxomc8 / 5k06ry / 1vtsprf).
- In the PGS draft, the founder's LEO sentence is flagged, a fake `// visual:` line is removed and flagged, and an old-spine hook blocks Write.
- Typecheck is clean and the inline script parses. $0, local only.

**Change to OAS Stability (a QC fix):** an OAS Stability draft now also loses a model-written `//` line with numbers, because the QC asked for I3 on both channels. When the model writes no such line, the output is byte-identical.

**Still open:** M1, M2 and M4–M8 from the QC report stay open as listed there.
