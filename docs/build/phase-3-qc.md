# Phase 3 QC: Pattern Builder

QC agent, 2026-12-12. Reviewed `git diff c35210a..49acce3` (8 files), against the build brief, spec stage 7 (with stages 5–6 as inputs), the stage 7 sample, the founder sources, and the phase 1–2 reports and QC files.

**Verdict: FIX.** One blocker (the cost guard isn't a real worst case) and seven important items. Off mode is clean.

## What passed
- **Off mode unchanged** (check 2).
  - Server:
    - `angle()` and `teach()` branch only on `isStab(c)`.
    - `draftText` adds its new header only in Stability mode.
    - `run.ts` summaries key on `out.stability` and `out.pattern`, which off-mode outputs never have.
    - `stabDossier` is only exported now.
  - Page:
    - `okDossier`, `actionBanner`, `epLabel`, `stabName`, `nextBar`, `hasData`, `tabStructure` and `teachBar` are all gated on `e.stability`, or on `T.stability` for `teachBar`.
    - The `pattern` and `pstep` kinds return `[]` unless the episode is in Stability mode with a pattern.
    - With Stability off, `stabName` returns the old name and `hasData` has the same truthiness.
  - Workflow: no change. The angle step is still skipped off mode, because `okDossier` goes to `struct` as before. The `you1` stop is untouched.
  - The Writer's `approvedDraft` path is unchanged. `Snap.approvedPattern` is a new optional field.
  - `DESK_IDS` and `progress` are untouched. There is no migration.
- **Stability routing works as described:** youdossier → angle (Pattern Builder) → stops at you1 → approve → struct → you3. The input reader still runs after angle (builder's open item 6).
- **A failure keeps the old pattern.** `buildPattern` throws before `saveOutput`, so `08-angles.json` isn't overwritten.
- **No remote actions** (check 3): no deploy, no `--remote`, no Airtable writes added.
- **Prompt** (check 4):
  - It has the stage-0 rules via `stabilityRules`, the channel rule, TRUTH, PLAIN and STANCE.
  - "BUILD ON IT … Never replace it" is explicit.
  - There is an E-id whitelist, and "no dialogue, hooks or headlines".
  - Examples must be marked as illustrations.
- **It runs** (check 5):
  - `npx tsc --noEmit` exits 0.
  - Local `wrangler dev --local` on port 8799 serves `/` (the inline script parses), `/live.js` and `/api/bootstrap`, all 200.
  - The off-mode episode OAS-108 reads fine.
  - I made no writes. I stopped the dev server afterwards.
- **Phase 2 rules held in `cleanPattern`:**
  - The `evidence` lists and `[E###]` citations are whitelisted.
  - A case keeps only a kept Case hunter id, and its class comes from the hunter row.
  - `cases_none` never becomes a stand-in.
  - A concern about the founder's method needs evidence.

## Findings (most severe first)

### B1 (blocker): the $0.50 guard isn't the real worst case. Workflow retries and the "bigger limit" rerun bypass it.
**Where:** `src/pattern.ts:188-191`, `src/workflow.ts:13`, `:53-57` and `:102-109`, `src/ai.ts:54`, `public/index.html:1697` and `:1703-1705`.

**Problem:**
1. **Step retries.** Every desk runs inside `step.do(desk, STEP, …)` with `retries: { limit: 2 }`. The main loop turns only `/length limit|cut off|max_tokens/` errors into a non-retried result. The builder's own failures are retried twice more by Cloudflare Workflows, each a full paid Opus call:
   - "wasn't valid JSON, so nothing was saved"
   - "returned no steps"
   - any `complete()` failure
   - the budget-guard throw

   **Build it again** goes through `ask()` (`workflow.ts:53`), which has no catch at all. There, even a cut-off answer is retried twice. Worst case: 3 × ~$0.45 ≈ **$1.35** per click.
2. **Boost.** `complete()` sizes output with `roomFor(a)`, which multiplies `maxTokens` by the per-episode `BOOST` (2× or 3×). When the builder fails with "was cut off", `failWhy` classifies it as `limit` and the fail card offers **Rerun with 2× / 3× limit**. That sets `meta.boost`, and the inner retry doubles again. With 3×, Opus alone can emit 15k + 30k output tokens, about $0.90 plus input. `estimateUsd(OPUS, …, MAX_OUT)` still assumes 5,000 tokens and reports "up to $0.45".

**Fix:**
- **Retries.** Make Pattern Builder failures non-retryable. In `buildPattern`, prefix every thrown message with a marker (e.g. `[no retry] `). In `workflow.ts`:
  - main loop: extend the catch regex to `/length limit|cut off|max_tokens|\[no retry\]/`
  - `ask()`: wrap the `runDesk` call in the same try/catch, returning `{capacityError}` and throwing after the step

  This changes nothing off mode, because no off-mode error carries the marker.
- **Boost.** Make the estimate use the room the call will really get, or make the call ignore the boost. The simplest version:
  - add an `exact?: boolean` field to `Ask` in `ai.ts`
  - set `roomFor = exact ? maxTokens : …boosted…`
  - pass `exact: true` from `buildPattern`

  Then the 5,000-token estimate holds whatever `meta.boost` is.
- **Fail card.** In `failWhy`, don't offer the "bigger limit" buttons for a Pattern Builder failure. Match the "Pattern Builder" text, and show "Build it again" instead.

### I1 (important): no later stage reads the approved pattern. `approvedPatternMd` has no caller.
**Where:**
- `src/pattern.ts:200` (only defined)
- `src/desks2.ts:88-120` (`struct`: the next desk after approval)
- the page Writer (`updateApprovedDraft`)

**Problem:**
- Phase scope says "Later stages read the approved pattern." Nothing does yet. The Structure desk runs immediately after the founder approves at you1. In Stability mode its "draft" input is now only the "what they already know" note, so the CB previews are written from the dossier with **neither** a lesson **nor** the approved pattern.
- The page Writer still patches the note into a script (builder's open item 2). A Stability script written now ignores the pattern.

**Fix:**
- **Struct, in Stability mode only:** read `c.get("angle")`, get the approved pattern's Markdown with `approvedPatternMd(s, angle?.pattern)`, and append it to the user prompt with a line like "This is what the episode teaches; every story order tells this pattern". If the result is "", throw "Approve the pattern first." Off mode stays byte-identical.
- **Writer, until phase 4:** in Stability mode, show a callout and disable the Writer button ("The Stability Writer comes in phase 4; the current Writer ignores your approved pattern"). Or append `ES.approvedPattern` items to its prompt.

### I2 (important): `cleanPattern` honesty bypasses. Unlisted E-ids and unsourced numbers survive.
**Where:** `src/pattern.ts:53`, `:64-75`, `:111`, `:117`, `:120`.

I checked this with a scratch bundle of the real `cleanPattern`. Raw output in, cleaned output out; none of these were flagged:
- **E-ids outside the exact `[E123]` form are never checked.** These survived in `knowledge_gap`, `mechanism.text`, `why` and the example text:
  - `(E999)`
  - bare `E777`
  - `[E001, E999]` (whole)
  - `(E888)`

  Phase 4's Writer would then cite skipped evidence.
- **Some fields never go through `text()`.** Anything in them is unchecked; they all go into `approvedPatternMd`:
  - `worksheet.title` and `worksheet.columns`: "Target: 3% conversion" and "Tracker (target 15% CTR)" survived.
  - `open_questions`: "Will it give a 40% lift (E999)?" survived.
  - `founder_method.summary`: "use our 9-step system that lifts sales 3x" survived.
  - `pattern_name` and the resource title.
- **`BENCH` only catches `%`, `x`, `×`, "benchmark", "typical …" and "guarantee".** These survived:
  - "Sales jump from ₹1 lakh to ₹5 lakh in 30 days."
  - "Sales will double within a month."
  - an illustration example "BrandCo grew to $122,000", still labelled Illustration even though the prompt says illustrations carry no result-like numbers

  The spec and the founder sources forbid invented results and guaranteed outcomes.

**Fix:**
- **E-ids.** Replace the bracket-only regex with a scan for every `\bE\d{3,4}\b`. Remove any id that isn't in `allowed`, along with its surrounding brackets or parentheses. Treat a sentence as "cited" only if it contains an allowed id.
- **Fields.** Run `text()` over `worksheet.title`, each worksheet column, each open question, `founder_method.summary`, the resource title and the offer.
- **Results.** Widen `BENCH`, or add a second `RESULT` regex for:
  - money: `[₹$€£]\s?\d|\d[\d,.]*\s*(lakh|crore|k|million)`
  - multiples: `double|triple|\d+\s*(times|-fold)`
  - promises: `will (increase|boost|grow|double)`, `proven`
  - result phrases: `from \d… to \d…`, `\d+\s*(orders|sales|units)`

  For `example.text` with source "illustration", strip any sentence that matches either regex.

### I3 (important): the offer check matches substrings, so invented or vague offers pass with extra claims attached
**Where:** `src/pattern.ts:96-100`.

**Problem:** With the real OAS profile CTAs:
- `"lead"` passes, because it's a substring of "LEAD: …".
- `"LEAD: Book a GTM assessment call (link pending). Guaranteed 2x sales"` passes, because the offer *contains* a profile line.

The offer also goes through `s()`, not `text()`, so "Guaranteed 2x sales" is kept.

**Fix:**
- Match against whole profile lines only. Split the `ctas`, `offer` and `offers` entries into lines (the label and the text separately).
- Accept the offer only if its normalized text equals a line, or a line's text part. Store **the profile's line verbatim**, not the model's string.
- Ignore lines that are "—", "To decide" or "not used".

### I4 (important): the decision rule isn't required to be baseline-relative
**Where:** `src/pattern.ts:93-94`.

**Problem:** Only digits and a short list of value words are rejected, so "Keep it if conversion looks strong." survives (verified). Spec 5b says the rule must be "a comparison to their own baseline, never as a benchmark". "Strong", "high", "solid" and "better than most" are benchmarks without numbers.

**Fix:** Also fall back to `a.kpiRule || BASELINE_RULE` when the rule doesn't match something like `/\b(baseline|before|your own|version a|a vs\.? b|than (?:a|before|last|your))\b/i`. Flag it as before.

### I5 (important): the founder's method can be replaced without the code noticing, and the "Your method" card shows the model's paraphrase
**Where:**
- `src/pattern.ts:76`, `:111` and `:144-153`, `:176`
- `public/index.html` `patternItems` (the "Your method" card)

**Problem:**
- `founder_method.summary` is written by the model and labelled "the founder's method in their words". The verification run showed it can say anything, including "Ignore the founder…".
- There's no check that the founder's steps survive. `from: "founder"` is self-declared.
- `founderGiven = !!method` is true whenever `ep.context` exists, which is almost always. So it doesn't tell "the founder supplied a method" apart from "there's a headline note".
- The founder's text is also cut at 7,000 characters without a notice.

The prompt itself is clear. Only the code side is missing.

**Fix:**
- In `cleanPattern`, set `founder_method.source` to the founder's own text, verbatim from `founderText` (code, not model). Show it in the "Your method" card above the model's "How the pattern builds on it".
- Add a visible flag when the founder's notes exist but no step is `from: "founder"` and `how_built_on` is empty: "The pattern didn't keep any of your steps; check it against your method."
- Say "(cut)" in the prompt section when the 7,000-character cap trims the founder's text.

### I6 (important): edits after approval don't reach `approvedPattern`, and nothing marks it stale
**Where:** `public/index.html:2020` (`approved = A.at === P.at`), `:2032` (the button condition), `src/pattern.ts:202`.

**Problem:**
- After approval, the panel is still editable: Use / Skip / edit. Staleness compares only `pattern.at`, so a step edited or skipped after approval leaves the old `approvedPattern.items` in place.
- `approvedPattern.items` is what the hooks and Writer read.
- No "Approve this pattern" button appears, because `approved` is true and progress is past you1.

**Fix:**
- At approval, store a signature of the decisions: `sig = JSON.stringify(PAT_KINDS.map(k => live(k).map(x => [x.id, selOf(k, x.id), x])))`.
- Set `stale = A && (A.at !== P.at || A.sig !== currentSig)`.
- Show the "Approve this pattern" button when stale (the existing condition already allows that). `approvedPatternMd` can stay as it is, because the page decides.

### I7 (important): in Stability mode, Research 1 and the Input planner still treat the note as "the draft / the lesson", and an older lesson can still leak in
**Where:**
- `src/research1-handoff.ts:12` (`RESEARCH1_HANDOFF_PROMPT`: "help the kept draft deliver the approved Brief … The Draft shows how the founder is telling it")
- `src/desks.ts:653` (Input planner: "When there is a first draft (the lesson, written before research), aim every scout at what the draft needs …")
- `RESEARCH_SCOPE` and `RESEARCH_ANCHORS` ("The kept draft shows where to support the teaching")
- `src/desks.ts:92-118` (`draftBlocks`)

**Problem:**
- Only `draftText` got the Stability header. The handoff and the planner pass the note in as "Kept Draft" with lesson wording, so Research 1 and 2 are aimed at confirming "what they already know" as if it were the teaching.
- `draftBlocks` prefers any approved draft in History. If Stability is switched on after the old First draft was approved (the switch has no progress guard; see `api.ts:229`), the **old pre-research lesson** reaches these desks. They read it as "what the audience already knows", and so does the Pattern Builder (`pattern.ts:170` and `:178`).

**Fix:**
- In Stability mode only:
  - prefix the `Kept Draft` section in `draftToResearch1` with the same "what they already know: context for research, not the lesson" line
  - add one gated sentence to the handoff and planner system prompts: "In Stability mode the kept draft is only what the audience already knows; aim research at the brief's research questions."
- In `draftBlocks`, when `isStab(c)`, accept only blocks whose beat is `KNOWN_BEAT` (or a founder-edited version of that note). Otherwise fall back to the `teach` output.
- Alternatively, refuse to switch Stability on after `youdraft` unless the founder confirms that the old draft is dropped.

## Minor (not for the fix round)
- **m1:** `text()` joins split sentences with spaces (`pattern.ts:70-74`), so a numbered `how` ("1. …\n2. …") collapses into one paragraph. Re-join newline-split parts with `\n`.
- **m2:** The resource counts as "exists" by substring (`pattern.ts:102`). A title like "worksheet" matches any founder note that mentions a worksheet (verified). Require a longer match, at least 3 words.
- **m3:** Re-OKing the dossier in Stability mode, with no approval yet and progress past you1, sends the run back to `angle`. That's a new paid build on every re-OK (`index.html:3039`). Add a confirm.
- **m4:** The Stability "First draft" step still writes the note into journey memory as `approvedDraft` (`memory.ts:105`). Future episodes' "how the founder teaches" recall picks up the note. Skip it when the episode is in Stability mode.
- **m5:** The input reader still runs after the Pattern Builder. That's one small Haiku call against an empty angles list (builder's open item 6).
- **m6:** Mechanism-register ids count as "kept" without a founder pick. This was decided in phase 2; noted for consistency only.
- **m7:** The same workflow-retry gap probably applies to phase 2's Opus desks. Worth checking in the same fix.

## Fix round: what to do
1. **B1:** make Pattern Builder failures non-retryable in both workflow paths, make the call ignore `BOOST` (or estimate with it), and don't offer "bigger limit" for this desk.
2. **I1:** Struct reads `approvedPatternMd` in Stability mode. Guard or warn on the Writer until phase 4.
3. **I2:** scan for every E-id form, run `text()` on every free-text field, and widen the result and promise patterns, including for illustrations.
4. **I3:** match the offer to whole profile lines and store the profile's line.
5. **I4:** require baseline wording in the decision rule.
6. **I5:** show the founder's text verbatim, and flag when no founder step survives.
7. **I6:** make approval staleness include the decisions.
8. **I7:** give the Research 1 handoff and the Input planner Stability wording, and have `draftBlocks` accept only the note in Stability mode.
