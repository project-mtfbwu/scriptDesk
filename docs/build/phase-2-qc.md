# Phase 2 QC: Research questions and Stability research desks

QC report, 2026-12-11. Branch `stability-pipeline`. I reviewed `git diff 256f381..d3270ea` (commit `d3270ea`) against `BUILD-BRIEF.md`, the spec `stability-pipeline.md` (stages 2, 4, 5a, 5b, 6, the source registry and evidence records), the founder sources (especially `24P_Stability_Thinking_Existence_Formula.md` §5), `phase-1.md` and `phase-2.md`. This was a report-only review: I edited no code, made no commits and ran nothing remote.

## Summary
- **Off mode is clean.** I traced every changed path by reading the code, not by relying on the builder's byte-identical claim. Each Stability insertion is either gated on `isStab(c)` / `meta.stability` / `card.length`, or it is an empty string or `{}` when off.
  - Desks: `data`, `buyer`, `pain`, `official`, `case`, `culture`, `parallel`, `counter`, `fact` (`checkClaims`), plus `search()`'s query prompt.
  - The rest: `briefwrite`, `dossierMd`, `news`, `run.ts` (`registerAfter` returns early when off; `keepCardDecisions` is unchanged), the approve route, and the page helpers (`stabEp()`, `evItems()` is `[]`).
  - Buyer rows keep 21 slots when off, and `buyerRows` / `KINDS.buyer` add fields only when `[23]` is set.
  - `inlineText` now matches `[E\d{3,4}]`, but when no register exists it returns the match unchanged. So off-mode text renders exactly as before, in both read and edit views.
  - The F/C/R cite branches are intact. Card ids (B, PN, M, R, R101, X, F, E-hash editorial) are unchanged.
- **DESK_IDS and progress are untouched.** The register is a desk output (`evidence`), not a run step.
- **Migration 0014 is add-only:** two `ALTER TABLE … ADD COLUMN` with defaults, and no UPDATE or DELETE. It is applied locally, and `PRAGMA table_info` shows `conflicts` and `research`.
- **No remote actions.** The ICP researcher runs only on the founder's click. There is no Airtable or deploy code.
- **Typecheck:** `npx tsc --noEmit` exits 0.
- **Where it falls short:** evidence honesty in four places, plus the Opus budget cap. In each place a status or evidence label can rise on the model's word alone, or a cap can be passed. These are listed below.

## Findings (most severe first)

### I1. Important: ICP researcher statuses can rise without real audience evidence
`src/icpresearch.ts:54-58`, `:84-85`, `:97-101`.

Spec stage 2 says "for each field keep only evidence from someone actually in that group" and "never use a vendor or agency blog as audience evidence". Formula §5 says "Search snippets are leads, not verified evidence." Four paths in the code break this:
1. **Snippet-only quotes count.** A quote is accepted if it appears in the hit's snippet or title (`read = page + snippet + title`). That evidence then raises the status to *Observed once*, or to *Observed repeatedly* with three snippet-only URLs.
2. **Vendor exclusion relies only on the model's own label.** An item is dropped only when the model itself writes `source_kind: "vendor"`. If `source_kind` is missing or "audience" on an agency blog, the item passes. If it is "research", "official" or "press", the item also counts as audience observation. And because `source_kind` isn't stored on the evidence, the founder never sees it as a label.
3. **The restated value inherits the status.** The model sets `agrees: true` against the *current* value. The code then replaces a hypothesis value with the model's restatement (`cur.value = proposed`) and gives that new wording the *Observed* status. A narrow quote can end up "observing" a broader, model-written line.
4. **Independence is counted by distinct URL** (path plus query). Three permalinks into the same thread count as three independent sources. *(This one is minor.)*

These statuses feed the Phase 1 Reality card and the brief as "observed".

**Fix:**
- In `check()`, return `snippet: true` when the quote isn't on an opened page. Keep that evidence, but exclude it from `statusFor()`, so only opened-page quotes raise a status.
- Store `kind: source_kind` on each evidence item and show it in the editor.
- Count only `source_kind === "audience"` (people in the group) toward Observed. Drop vendor or agency items, and also items with a missing `source_kind`.
- When `proposed` replaces a hypothesis value, keep the status at `hypothesis`, or raise it only if the proposed value is unchanged.
- Count independent sources by `hostname + pathname` with no query. That also lines up with the page's `icpUrlKey`.

### I2. Important: the Opus cost cap is not a real ceiling
`src/icpresearch.ts:109-111`, `:170-171`.

The guard estimates one step as `2 × (input + maxOut)`. But `askJson` → `complete()` can make up to 4 model calls with output allowances of 8k + 16k + 16k + 32k:
- `complete()`'s inner retry doubles the room on an empty, cut-off answer.
- `askJson` retries once with `maxTokens × 2`, and that retry can double again inside `complete()`.

The guard runs only before the step, never between those retries.

For a Deep run (about 18k input tokens, 8k output): the estimate is about $0.46, so the guard passes. One unparseable JSON answer (Opus call, then the retry at 16k) costs about $0.62 on its own, which is already past the $0.60 cap that the page promises. The worst case is about $1.7. The Haiku path stays under $0.05 even at its worst case (about $0.04), so this affects Deep only.

**Fix:** for the read step, call `complete()` once, then `parseJson()`. If parsing fails, run `guard()` again with the retry's own estimate before calling a second time, or stop with "the answer wasn't valid JSON; the sheet is unchanged". Also make `estimateUsd` cover `complete()`'s inner doubling: (out + 2×out) × price, and 2× input. Alternatively, lower Opus `lim.out` so that worst case fits under $0.60.

### I3. Important: Mechanism desk claims are never checked against the page, and snippet-only items become evidence
`src/desks.ts:429-430`.

`support` and `against` items only need `src` to be a real search hit. The `claim` itself, for example "a study found X% …", is model-written and never matched against the page or the snippet. The item keeps the model's label (for example *independent research*), gets an E-id, and goes into the dossier as evidence. Pages that were never opened ("Snippet only") are treated the same way. The `opened` flag is stored but nothing uses it: not the register, the panel or the dossier. Formula §5 says snippets are leads, not evidence.

**Fix:**
- Ask the model for an `excerpt` (≤25 words copied from the page) on each support and against item. Keep the item only if `quoteMatches(openedText, excerpt)` passes, as the Case hunter does for its quotes.
- Treat items whose page wasn't opened as "lead · not opened". Skip them in `candidates()` (no E-id), and show them as leads in `mechanismPanel`.

### I4. Important: Case hunter tiers are the model's word, so a vendor page can become the main proof
`src/desks.ts:784-796`.

The tier (1–4) comes from the model. Several things depend on it:
- whether a case is held (tier 4)
- whether it is "Original" and so becomes a fact
- whether it can be "use"
- its evidence label, through `TIER_TYPE[tier]` (tier 1 is "platform case", tier 2 is "brand's own account")

Code never checks it. An agency case study that the model calls tier 1 or 2 is labelled *platform case* or *brand's own account*, recommended "use", and sent to the Fact checker. That is exactly what 5a forbids: "Tier 4 … always labelled vendor claim, never the main proof".

**Fix:**
- Allow tier 1 only when the URL is on one of `CASE_SITES[channel]`'s hosts. Reuse `onSite()` and parse the hosts with the same `docHosts`-style helper. Otherwise use `max(tier, 2)`.
- Add `"publisher_kind": "platform" | "brand" | "press" | "vendor"` to the reply. Force tier 4 when it is "vendor", or when it is missing and the host doesn't match the brand.
- Keep the rest of the "none" logic as it is (see the checks below: it's correct).

### I5. Important: the KPI block only partly strips benchmarks
`src/desks.ts:713`, `:716`.

`noBench` checks `decision_rule` and `manual_rule` only for `%`, "benchmark", "industry average" and "typical rate/lift". Two problems:
- A rule like "keep it if CTR goes above 0.4" or "…above 10 percent" passes.
- `metrics[].tells`, `experiment.tests` and `experiment.eligibility` are not checked at all. A model line like "a healthy conversion rate is 10–15%" in `tells` goes straight into the panel and the dossier ("How they check it worked") for the Writer.

Spec 5b: "Never give a 'good' number, benchmark or expected lift unless an official source states it; if it does, quote it with the source."

**Fix:**
- In `decision_rule`, any digit means the baseline rule (the rule is relative by definition).
- In `tells`, `tests` and `eligibility`, drop any sentence that contains a number, `percent`, `x lift`, `benchmark`, `good`, `healthy` or `average`, unless that sentence's number phrase is `onPage(src, …)`.

### I6. Important: evidence-type aliases upgrade a case study to "independent research"
`src/stability.ts:18-32`. Confirmed in a scratch run.

`/independent|study|…|research/` is checked before `/platform case|case study|success stor/`. So:
- "case study" and "brand case study" become **independent research**
- "press release" becomes *press report* (it is the brand's own account)
- "buying guide" (for example a retailer blog) becomes *platform documentation*

The aliases only apply when the model leaves the 13-label list. When they do apply, they push labels upward, which is the direction this rule must never go.

**Fix:**
- Move `[/platform case|case study|success stor/, "platform case"]` and a new `[/press release/, "brand's own account"]` above the independent-research rule.
- Narrow `guide` to `/platform guide|seller guide|help (?:page|cent(?:re|er))/`.
- Add these cases to the builder's alias test.

### M1. Minor: Newsroom register replacement can delete real sections
`src/desks2.ts:259`. `body.replace(/\n## Evidence register[\s\S]*$/, "")` removes everything from the first `## Evidence register` to the end. If the model writes that heading mid-dossier, "Never say" and "Open questions" after it are lost.
**Fix:** remove only up to the next heading: `/\n## Evidence register\b[\s\S]*?(?=\n## |$)/`.

### M2. Minor: model-written E-ids in the dossier body aren't checked
`src/desks2.ts:259`. Only the register section is rebuilt. An `[E999]` invented in the body stays as plain text. The approve route doesn't reject unknown or "gone" E-ids either.
**Fix:**
- In `news`, strip `[E…]` tokens that aren't active ids in the register.
- In the approve route, reject E-ids that are unknown or "gone" (Stability mode only).

### M3. Minor: an E-id can move to different content
`src/evidence.ts:33`, `:65`. The register key is `kind:cardId|url`. When a rerun keeps the same card id and the same URL but a different finding (for example a softened fact), `Object.assign` overwrites the finding under the old E-id. A script citing it then silently points at the new wording. I confirmed this in a scratch run: E001 "Old finding" became E001 "Totally different finding". It's rare, because `keepCardDecisions` and the fact desk match cards by signature, but it breaks "a source changes → the records show it".
**Fix:** add `sig(finding)` to the key for ref'd items, or keep `finding` and stamp a `changed` date when it differs.

### M4. Minor: the KPI desk reads any page on channels with no doc-site list
`src/desks.ts:697`. `!docs.length ||` lets every hit through for a channel other than OAS or PGS (for example the planned Nilmek channel), and it labels the metrics *platform documentation*.
**Fix:** when `DOC_SITES[channel]` is missing, return `skipped: "No platform doc sites are set for this channel."`.

### M5. Minor: the brief's memory line names a heading that no longer exists
`src/briefwrite.ts:63`. In Stability mode with a kept card, the memory instruction still says "add it as a question under What research must find", which the Stability brief drops.
**Fix:** when `card.length`, point it at `QUESTIONS_HEADING` and the arrow format.

### M6. Minor: some desks miss the stage-0 block
The Reference scout, the Parallel finder and the Fact checker get `EVIDENCE_ASK` but not `stabilityContext` or `stabilityRules`, so they miss the stage-0 block and the channel rule. The brief's rule 6 says every new prompt carries them. `STANCE` is still on every call.
**Fix:** add `stabOf(c, "culture" | "parallel" | "fact")` to their user message in Stability mode.

### M7. Minor: the page duplicates server logic
- `ICP_BUDGET_PAGE` copies `ICP_BUDGET`. The route already returns `budget`, but `icpApi.research` drops it.
- `icpUrlKey` drops the query string, while the server's `urlKey` keeps it.
- "Use the research" recomputes the status in the page, and can lower a `verified` value to *Observed once*.

**Fix:** keep `d.budget` from the route, and use one rule for URL keys (see I1). The conflict path can stay a founder action, but it should never lower the status.

### M8. Minor: open items carried from the build
- `syncRegister` does an unguarded read-modify-write. Today that's safe, because the workflow runs desks one at a time. Note it in case desks ever run in parallel.
- Deploy order: apply 0014 remotely before deploying, or `saveSheet`'s UPDATE fails with "no such column".
- The Case hunter's "Hunt deeper (Opus)" isn't built. It's open in the phase report.
- No real-model shakedown yet. The 5–8 arrow-format questions are a hard gate on the Stability brief, so if Haiku formats them differently, the brief refuses after one retry.

## Answers to the specific checks

1. **Off mode.** No behaviour change found. Details are in the Summary. `keepCardDecisions` is untouched. The archive marker stays at `[21]` for both 21-slot and 26-slot rows, and `[...row]; archived[21]="archived"` keeps the evidence slots. The F/C/R tags and the Use/Skip ids are intact.
2. **Evidence honesty:**
   - **"Verified" or a status upgrade without evidence:**
     - Research never sets Verified.
     - The editor's and `saveSheet`'s M3 backstops work.
     - Phase 1 card statuses come from code.
     - The paths that can still raise a status are I1 (ICP sheet), I4 (case tier label) and I6 (aliases).
   - **The word-for-word quote check is sound:** a squashed, word-bounded substring with at least 12 characters, scoped to the same URL (`quoteMatches` and `contains`). The weak spots are the inputs it accepts: snippets and titles in the ICP researcher (I1), and no check at all for Mechanism claims (I3).
   - **Vendor and agency sources:**
     - Case hunter: tier 4 is held and labelled. But the tier is the model's word (I4).
     - ICP researcher: excluded only when the model says so, and never labelled (I1).
     - Mechanism: the model's label only.
   - **Case hunter "none": correct.** "None yet: …" plus the searched queries is shown when no case is opened, tier 1–3 and same move 2+. No stand-in is written. Weaker cases stay as optional or hold leads, never as the case.
   - **KPI benchmarks:** partly stripped (I5).
   - **Mechanism: correct.** It keeps `support`, `against`, `fails_when` and `our_conclusion` separate. The page labels the paragraph "Our reading of the evidence" and the conclusion "Our strategic conclusion". The dossier labels them too.
3. **Cost guard.**
   - Volume caps (queries 10/14, pages 6/10) are enforced before the calls.
   - The guard sums `ai_usage` by run tag. The inserts are awaited, so the sum is current, and Serper calls are logged under `RUN_CTX`.
   - The Haiku cap holds. The Opus cap can be exceeded through retries (I2).
4. **Migration 0014:** add-only.
5. **Evidence register:**
   - Ids are sequential and never reused.
   - "Gone" items are kept.
   - E-ids are `E` + 3–4 digits. The existing editorial cards are `E<hash>` (usually 7–10 digits). Both share the `[A-Z]{1,2}\d+` pattern but practically never collide, and `isEditorial` / `rejectedCitations` still work.
   - Skipped cards map to their E-ids in the page, `dossierMd`, `news` and the approve route.
   - Content drift under a stable id is M3.
   - Desk order and progress are untouched.
6. **Prompts.**
   - The stage-0 rules and the channel rule reach the brief, the scouts (through `stabilityContext`), Mechanism, KPI, the Case hunter and the ICP researcher. Culture, Parallel and Fact miss them (M6).
   - No invented examples are presented as fact. The examples ("their listing shows the product in use", the registry sites) are the spec's own.
7. **Typecheck:** clean. The local migration is applied (`No migrations to apply`). I skipped the local preview: the builder exercised it, and my findings are in the server logic.

## Verdict: FIX

The single fix round should cover only these:
1. **I1:** ICP researcher statuses. Only opened-page, audience-kind evidence raises a status; store and show `source_kind`; a restated value doesn't inherit Observed; count independence by host and path.
2. **I2:** a real Opus cap. Guard before every retry, or use one call, and make the estimate a true worst case.
3. **I3:** Mechanism claims checked against a verbatim excerpt from an opened page. Snippet-only items become leads with no E-id.
4. **I4:** Case hunter tiers checked in code (tier 1 only on `CASE_SITES` hosts; vendor means tier 4).
5. **I5:** KPI benchmark stripping on `decision_rule` (any digit) and on `tells`, `tests` and `eligibility`.
6. **I6:** reorder the evidence-type aliases so they never label upward.

The minor items M1–M8 can go to "open" in the phase report.
