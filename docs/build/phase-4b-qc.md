# Phase 4b QC: the PGS spine

Reviewed: `git diff 00c0af9..33c71f5` (commit 33c71f5), including the new `src/spine.ts`. I checked it against `BUILD-BRIEF.md`, the canonical `24P_PGS_Episode01_Spine.md`, script v2 in `pgs-phd-advisors-walkthrough.md`, `phase-4.md`, `phase-4-qc.md` and the builder's `phase-4b.md`. This is a report only: no code was changed, nothing was committed and nothing ran remote. I ran the regex rules against sample sentences in a scratch bundle that is outside the repo.

## Verdict: **FIX**

There are no blockers. Four important items go to the fix round: I1–I4. The minor items can wait or go to "open".

---

## Findings, most severe first

### I1 · important · `src/spine.ts:38-40`, `public/index.html:2353`, `src/review.ts:121`, `public/index.html:2527`: the LEO coverage caveat misses the founder's own wording and is too easy to satisfy

**The problem.** `GOV_DATA` only matches "graduate employment data" or "graduate earnings data" when those words sit right next to each other. It doesn't match the founder's own Validation sentence: *"official graduate employment and earnings data from the UK government"*. It also doesn't match "UK government data", "government salary data" or "official earnings data". I tested it: `GOV_DATA` returned false on the founder's sentence. That means neither the Writer flag nor review check 15 fires on the canonical phrasing, which is the most likely thing the Writer will produce.

`GOV_COVER` has the opposite problem: the bare word "cover" satisfies it. "the total cost to cover … the LEO earnings" passes as "says who the figures cover". In review check 15, a "cover" word in any block that mentions the data is enough.

**The fix.** Make the change in both `spine.ts` and the page copy, and keep them identical:
- Widen `GOV_DATA` to `/\bLEO\b|longitudinal education outcomes|graduate outcomes|discover uni\b|\bHESA\b|(?:graduate|government|official)\b[^.?!]{0,40}\b(?:employment|earnings|salary|salaries|outcomes)\b[^.?!]{0,20}\bdata\b|\bUK government data\b/i`.
- Tighten `GOV_COVER` so the coverage words must be about graduates: `/\b(?:only|mainly)\b[^.?!]{0,40}\b(?:graduates?|undergraduates?|UK employment|domestic)\b|\bcover(?:s|ing)? only\b|\bgraduates (?:who|in sustained)\b|\bmainly undergraduate\b/i`.
- In review check 15, test coverage on the same sentence as the data mention or the next one, not on any block.
- Add the founder's Validation sentence to the harness as a REVISE case, and "…cost to cover…" as a case that must not count as coverage.

### I2 · important · `src/pattern.ts:153-158` and `:193`: example numbers can carry real-looking claims past the number gate

**The problem.** `cleanPattern` keeps illustration numbers on purpose. Its only cleaning step quietly removes E-ids. So if the Pattern Builder takes a sourced figure and puts it in `illustrations` (for example "UCL Data Science: £52k median salary [E004]"), three things follow:
- The E-id is stripped, so the trail back to the source is gone.
- The number survives with no claim check.
- It goes on screen next to a real university's name, under a label that says it isn't real.

The result is a real-looking, possibly wrong claim on screen. It also contradicts the founder's example, which uses "University A / University B". The Pattern Builder prompt asks for "clearly made-up numbers" but, unlike the step examples, never says "no real university, company or brand". Nothing in code checks for one either.

The founder still has to decide each card before approval (`open` counts the illustration cards), so this isn't a blocker. But "Use all" marks them in one click.

**The fix.**
- **Prompt (line 193):** add "Use placeholder names only (University A / B, Option A / B, Shop A); never a real university, company, brand or person, and never a figure taken from the evidence."
- **`cleanPattern`:** stop removing E-ids silently. When an illustration contains an E-id, flag it: "Example numbers N cited a source, so they read as a real figure. Make them clearly made up, or move the figure to a step with its evidence id."
- **`cleanPattern`:** flag any illustration that names a real entity. That means a capitalized multi-word name, "University of …", "… College / Institute", or any `source` name from the kept register, unless it is a placeholder such as `(University|Option|College|Shop|Brand) [A-Z]\b`. Also flag any illustration whose figures equal a number in a kept register finding.
- **Page:** while any of these flags is open, don't let "Use all" select that card.

### I3 · important · `public/index.html:2405-2407`, `:2461`: the Writer can fake an on-screen illustration with unchecked numbers

**The problem.** `stabCites` passes every model-written line that starts with `//` through unchecked. `clean` doesn't remove those lines either. This phase makes `// visual: … "Illustrative, not real outcomes" …` an accepted format. So the Writer model can write its own `// visual:` lines with real-looking figures (or with the illustrative label) inside any block. Those lines are never number-checked, never counted by review check 12 (which reads only spoken lines), and they still reach the screen. Review check 12 only catches one shape: a label with no "Leaves out:" line.

The `//` gap existed before this phase. What's new is that it now looks like an approved illustration.

**The fix.** In `stabilityDraft`, before `stabCites`, remove model-written lines that start with `//` and carry `STAB_NUM` or `ILLUS_LABEL`, and add one flag: "The Writer put numbers in an on-screen note; only your approved example numbers go on screen." Only `illusBlock` may write the label.

Mirror this in review check 12: a `// visual:` line with `STAB_NUM`, in a block that isn't an `illus` block, gets REVISE.

### I4 · important · `src/hooks.ts:115-123`: "worded fresh, never copied" isn't checked for the founder's curious-friend line

**The problem.** The founder's rule is that the founder line is worded differently in every episode and never copied. The PGS prompt shows the spine's example line ("It's an interesting question, right? Let's figure it out.") as "shape only". `recallJourney` and `recallExamples` also feed in earlier approved hooks. Small models often copy a quoted example word for word, and nothing in `cleanHooks` catches that. Every other honesty rule in this phase has a code half; this one doesn't.

**The fix.**
- In `cleanHooks` with `spine: "pgs"`, normalize the founder line (lower case, letters only). If it equals, or shares 80% or more of its words with, the spine example or the founder line of any earlier approved hook from journey memory, flag it: "H1's founder line copies <source>: word it fresh for this episode."
- Don't block picking: the founder may keep it on purpose. Pass the earlier founder lines into `cleanHooks` as `priorFounder: string[]`.
- Add the spine example as a harness case.

### M1 · minor · `src/headlines.ts:100-110` (`pgsPromise`): false positives on worked-example steps, false negatives on common promises

These were tested.

**False positives:**
- "Go to LinkedIn and get a list of the jobs they're offering." is flagged as a promise ("get a list of the jobs"). This is exactly the Discovery shape. On a hook, a false positive makes it unpickable.
- "Comment JOBS to get the job-hunt checklist." is also flagged, and check 16 reads the CTA.

**False negatives:**
- "This degree will get you hired at Google."
- "You'll walk into a top job after this."
- "Your visa is basically done."

**Fix:**
- Require the outcome to be what the viewer receives: `get (?:you|yourself)?\s*(?:a|an|the|your)?\s*(?:job|admission|offer|visa|scholarship)` with no `list of|the jobs they|checklist|framework` between the verb and the outcome.
- Add `hired`, `walk into … job` and `(?:is|are) (?:basically )?(?:done|sorted)` after visa or admission.
- Leave the CTA block out of check 16.

### M2 · minor · `src/hooks.ts:86` (`world` terms): the "in their world" check is very loose

The terms come from the sub-niche, ICP, niche and current existence, with a 4-letter prefix match. That makes words like "afte" (after), "plann", "looki", "stud" and "work" count as their world. Almost any hook passes. **Fix:** match whole phrases from the ICP, niche and current existence ("study abroad", "master's", "undergraduate", "working professional"), or require two terms. Add a stop-list for generic words: after, looking, planning, student(s), current.

### M3 · minor · `public/index.html:2426` and `:2580`: the wrong reason is shown when the spine changes

**The problem.** For an old PGS Stability draft, the confirm says "Your pattern or hook changed", and the notes say "your pattern or hook changed since". Neither is true: the spine changed.

The re-offer behaves correctly in the cases that matter:
- It asks first when blocks were edited.
- It only runs inside `writeStability` and `stabDraftNotes`, which are Stability-only, so non-Stability PGS episodes are untouched.
- `stabPolishRules` is only appended when `e.stability`.

Three gaps remain:
- `edited` only compares blocks in `writtenBlocks`, so blocks the founder added are replaced without asking. This was already true before this phase; History keeps them.
- The new draft still opens on the old hook, which was made on the OAS spine (a statement hook).
- An old PGS Stability draft (Phase 4) keeps its OAS-shaped approved pattern and its old hook.

**The fix:**
- Store `spine` in `stabDraft`.
- When `D.spine !== stabSpine()`, say "The PGS spine changed how this script is built: Write again makes a new draft (your edits stay in History). Make the hooks again first for a PGS question hook."
- Count added blocks (`W[n] == null && ES.blocks[n]`) as edits.

### M4 · minor · `public/index.html:2551`: a missing warm close isn't flagged

The spine's CTA is "Comment KEYWORD to get the X" plus a warm close. If the model returns no `close`, the CTA goes out without one and nothing says so. Review check 17 only checks for "to get". **Fix:** when `pgs && !close`, push the flag "No warm close after the CTA: add one line in your voice." Optionally run `pgsPromise` on `close`.

### M5 · minor · `src/review.ts:57`: PGS row 10 is marked "code", but code checks only the "we"

The row also covers "a kept real case … says what it can't prove", which only the editor reads. When code PASSes on "we", the row reads as decided by code. **Fix:** mark it "editor" and keep the code half as a REVISE override, as already happens. Or split the case clause into row 15.

### M6 · minor · `public/index.html:2253`, `illusSection` note: the wording invites relabelling real claims

The comment and button framing ("mark your own numbers as an illustration instead of having them stripped as a claim") encourage turning a real but unsourced figure into an "illustration". **Fix:** have the card's hint say "made-up round numbers to show the method; a real figure belongs in a step with its evidence id." This text is only in the code comment, so it's cosmetic, but the editor field hint should say it.

### M7 · minor · `src/finalize.ts:36` (`numbersBacked`, an older bug, noted because 4b relies on it): an E-id can "back" a number

`l.includes(n)` matches digits inside the E-id itself. A title number "4" or "40" is "backed" by any line citing `[E004]` or `[E040]`. The illustration path depends on `numbersBacked` to keep example numbers out of titles, thumbnails and captions. **Fix:** remove `\[E\d{3,4}\]` from the line before `includes(n)`, and match numbers on word boundaries.

### M8 · minor · `public/index.html:2353` and `src/spine.ts:38-40`: the rules are duplicated

`GOV_DATA`, `GOV_COVER`, the spine default and `illusMd` exist in both the page and `spine.ts` / `pattern.ts`. The I1 fix has to be made twice. This is already listed as open; keep it there.

---

## The checks

### 1. Off mode and OAS Stability
- **Off mode:** every new branch sits behind `e.stability` / `isStab(c)` plus `spineOf`/`stabSpine() === "pgs"`. `writeStability` is only reached from `if (e.stability)` (index.html:3791). `stabPolishRules` is only appended when `e.stability` (index.html:3738). DESK_IDS, progress, the workflow and `live.js` are untouched, and there is no migration.
- **OAS Stability is identical:**
  - `PROMPT` in hooks.ts is unchanged. `cleanHooks` without `spine` is unchanged.
  - The review `PROMPT(channel, "oas")` gives the same bytes (`${""}Checks:`). `gateFor("oas") === GATE`. `codeChecks` without `spine` is unchanged.
  - The Writer prompt is unchanged unless approved example numbers exist (`illusNote` is ""). `stabSig` is unchanged for OAS. The `key === "case"` path and the no-case confirm are unchanged for OAS.
  - `patSig` uses `PAT_KINDS` when there are no illustration cards, so existing approvals stay fresh.
  - New on OAS Stability only: the "Example numbers" section, the "+ Add" button on the pattern panel, and the extra check 12 rule when an illustration block exists. These are Stability-only and allowed.
- **Pattern Builder "example numbers" paragraph (declared deviation):** acceptable. The prompt gains one paragraph and one JSON key, and only Stability episodes run the Pattern Builder. When `illustrations` is empty or missing, `cleanPattern` returns the same object (the spread only happens when `illustrations.length`), so OAS output is identical. The honest caveat is that the model will now sometimes return example numbers on OAS. That is the intended feature, and I2 covers the risk.
- **Profile form:**
  - The field only shows where `dmReady` shows.
  - At the code default on a channel with no `spine`, the form deletes `v.spine`, so the request is unchanged.
  - An empty or invalid value makes the form refuse with a toast.
  - The server (`api.ts:534`, `cleanSpine`) saves only "oas" or "pgs" and ignores anything else, so nothing empty is ever saved.
  - Side note: once set, a spine can't be cleared back to the default. This is acceptable.

### 2. Fidelity to the founder's PGS spine
- **Question hook in their world:** the prompt asks for it. Code flags a question-route hook that isn't a question, and checks "their world", though loosely (M2). Covered.
- **Curious-friend founder line, worded fresh:** the prompt asks for it, with the example given as shape only. Code doesn't check it (**I4**).
- **"We / most of us", "one more interesting way" and the reverse question:**
  - The Writer prompt and the `recognize` beat ask for it.
  - The Writer flags recognition with no "we".
  - Review check 10 has a code half. The editor checks "one more interesting way" (row 6). Covered.
- **Worked example with do-it-now steps:** the `discovery` beat and review row 9. Covered.
- **Validation, then solution and the possibility:** the `validation` and `solution` beats and review rows 14 and 16. Covered.
- **CTA, "Comment KEYWORD to get the X", plus a warm close:**
  - The app builds the CTA, with the pending rule.
  - Check 17 accepts "to get".
  - A missing close isn't flagged (M4).
- **No case, breaks or paths beat:** `STAB_COVER_PGS` has 4 beats. The no-case confirm is skipped. The case-block flag is off for PGS. Covered.
- **Matches script v2's shape:** yes.

### 3. Honesty for PGS
- **No promises:** `pgsPromise` runs in the hooks (blocks picking) and in review check 16, and the prompts say it. The rule's coverage is imperfect (M1).
- **No invented numbers:** the hook number check is unchanged, and the Writer's `stabCites` and review check 12 are unchanged. One gap remains: model-written `//` lines (**I3**).
- **Kept case optional, never invented:**
  - Any PGS block citing a kept case id gets `// Can't prove:`. A non-kept id is removed.
  - An unnamed or invented anecdote without a number isn't caught by code (only by the prompt and the editor). This was already true for OAS non-case blocks.
- **LEO coverage caveat:** it's in the prompts, but the code half misses the founder's own phrasing and accepts any "cover" (**I1**).
- **Chosen hook locked:** yes. `hookLock` covers the hook, the part openers and the illustration blocks, and polish, trim, Polish this block and `draftBlock` all respect it.
- **ACOS unchanged:** `stabPgsPrompt` starts with `writerVoice(...)`, as the OAS prompt does.

### 4. Example numbers
- **On screen only, labelled:**
  - `illusBlock` writes only `// visual:` lines with the label and "Leaves out:".
  - Approval refuses an illustration with no exclusions note.
  - Review check 12 flags a label with no "Leaves out".
- **Never spoken:**
  - The Writer prompt says so.
  - Spoken numbers without an id get `[confirm:]`, which blocks approval.
  - The block is locked.
- **Never in hooks:** a hook number with no kept id still fails.
- **Never in titles, thumbnails or captions:** `numbersBacked` counts spoken lines only. There is a separate older bug (M7).
- **Can't be used to launder claims:** not fully met.
  - The Pattern Builder can put a real figure into `illustrations`, and its E-id is silently removed (**I2**).
  - The Writer can write its own `// visual:` numbers (**I3**).

### 5. Re-offering a new draft for old PGS drafts
- It asks before replacing edited blocks (`confirm` when `edited`). Added blocks aren't counted, which was already true before this phase.
- It can't affect non-Stability PGS episodes: `stabSig` is only read in the Stability Writer paths.
- The wording is wrong, and the old OAS-spine hook carries over (M3).

### 6. Typecheck
- `npx tsc --noEmit` is clean (exit 0).
- The page's inline script parses (1 of 1).

## Fix round (single round): I1, I2, I3, I4.
