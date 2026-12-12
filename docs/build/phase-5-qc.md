# Phase 5 QC: Headline Intelligence Desk

Reviewed: `git diff 6ab33f5..95de249` (commit 95de249), against `BUILD-BRIEF.md` (QC checks and Phase 5 scope), the spec (stage 0, stage 12, section H), `24P_Headline_Intelligence_Formula.md`, `24P_01_Headline_Handoff.md`, the earlier phase reports and QC files, and `phase-5.md`. Report only: no code was changed, nothing was committed, nothing remote was run, and the Airtable write-back route was never called.

Gate soundness was tested by bundling the real `gateHeadline` and `finalizeClean` (esbuild, scratch folder outside the repo) and running about 60 headline strings and one Finalize answer through them. The results are quoted below.

## Verdict: **FIX**

There are no blockers. Off mode is unchanged, and Airtable stays safe: the only write is the founder's confirmed button, and it adds a new row. The fix round has four important items, all in the code gate and in Finalize: phrases the founder's rules forbid get through, and one founder line is blocked.

---

## Findings, most severe first

### I1 · important · `src/headlines.ts:86` and `:112` (PGS promise check): admission, visa and offer promises pass the gate
The founder's PGS rule is "never promise admission, visas, scholarships or jobs". `PGS_PROMISE` only catches get/secure/land/win followed by the exact nouns `admission|admit|visa|scholarship|job|offer letter`, and any "might" or "could" anywhere in the line disables it. These all **pass** the gate (tested):
- "Get Into Harvard With This Shortlist Playbook"
- "Get Admitted to Oxford With This Simple Playbook" (`admit\b` doesn't match "admitted")
- "Your German Student Visa, Approved in 30 Days"
- "The One Where Everyone Gets Into Top Universities"
- "Get an Offer From Oxford With This Playbook"
- "Study in Germany for Free With This Playbook"
- "Get admission to MIT and you might love it" (the "might" is unrelated to the promise)

**Fix:**
- Widen the outcome nouns: `admi(?:ssion|tted|t)s?|accepted|acceptance|get(?:s|ting)? into|in(?:to)? (?:harvard|oxford|…)|visas?|approv(?:ed|al)|scholarships?|fully[- ]funded|for free|jobs?|placements?|offers?(?: letters?)?|PR\b|residency`.
- Also catch the outcome with no verb in front of it: `\b(?:visa|admission|offer)\b[^.?!]{0,20}\b(?:approved|guaranteed|sorted|confirmed)\b`.
- Exempt the line only when the hedge governs the verb: `\b(?:might|could)\s+(?:\w+\s+){0,2}(?:get|land|win|secure|open|find)\b`. Don't exempt a line just because "might" appears somewhere in it.
- Add the strings above to the harness as must-fail cases. Keep the founder's anchors and "How You Might Win a Scholarship in Germany" as must-pass cases.

### I2 · important · `src/headlines.ts:83–84` and `:108–111` (numbers and urgency): invented results and manufactured urgency get through
The `numbers` check only fires on `RESULT` (currency, lakh/crore, double/triple, "N orders/sales/units" directly adjacent, proven, guarantee) or `NUMBER` (%, x). The builder's "a count is fine" rule lets result claims through as counts. The urgency list is narrow. These all **pass** (tested, OAS and PGS):
- Results: "Sell 10,000 More Units With This Image Formula" (the word "More" breaks the RESULT adjacency), "Win 47 New Customers With This Review Formula", "Cut Your Ad Spend in Half With Images", "Sell in 7 Days With This Amazon Formula", "The One Where 9 of 10 Students Got In", "The Amazon Image Formula That Always Works".
- Urgency: "Don't Wait: Fix Your Product Images This Week", "Apply Now Before Seats Fill Up", "Fix Your Listing Before Amazon's March Update Hits" (a date-led threat with no source).

The formula's §12 says to reject a line that "invents facts, results, urgency"; handoff §3 lists "unsupported success metrics" and "fake urgency".

**Fix:**
- In `gateHeadline`, treat **any** digit as a number claim unless it counts the method's own parts: `\b\d+\s+(?:steps?|questions?|ways?|images?|checks?|rules?|tips?|things|signals?|parts?|mistakes?|prompts?|pages?)\b`. Outside Finalize, any other digit fails. In Finalize it stands only when `numbersOk` passes.
- Add `in half|halve|by half|always works|works every time|sell out` to `PROMISE`/`RESULT`.
- Add `don'?t wait|apply now|before (?:seats|spots|places) (?:fill|run out)|seats? (?:are )?filling|deadline (?:is )?(?:near|close|coming)|this week|before .{0,30}\b(?:update|deadline|change)s? hits?` to `URGENCY`. Keep the founder's time-based form "Before Your Next Product Shoot, Do This" passing as a test case.

### I3 · important · `src/headlines.ts:87–88` and `:105–106` (competitor check): blocks the founder's own line, and misses real negative comparisons
- **False hard fail:** the founder's own signal (handoff §3, quoted in `CHANNEL_RULES` itself), "This is how you position your brand better than your competition.", **fails** `negative` because `better than` sits in `NEG_COMPETE`. The handoff calls this direction "a constructive commercial advantage", and the founder's wording outranks the AI's. Today a desk candidate in that direction can't be approved without an edit.
- **Misses:**
  - "Your Competitors Are Already Using This Image Formula" (competitor FOMO with a fear tilt)
  - "Sell More Than Your Competition With Better Images" ("more than" isn't listed)
  - "Why Buyers Skip Your Listing for Theirs" (a negative comparison that never says "competitor")
  - "Your Listing Is Leaving Money on the Table" (loss framing)

  All four **pass**.

**Fix:**
- Remove `better than` from `NEG_COMPETE`. A positive positioning line against the competition becomes a **soft** flag ("check it's a positive advantage"), not a hard fail.
- Make the hard fail cover a competitor or rival plus a taking or losing verb: steal, beat, crush, destroy, kill, outsell, choose/chose, prefer, "are (already) using|doing|winning", "for theirs", "instead of you".
- Add `leaving money on the table|money you'?re (?:losing|leaving)` to `FEAR`.
- Add the founder's line as a must-pass harness case.

### I4 · important · `src/finalize.ts:48`, `:60–66`, `:69–70`: Finalize's thumbnails, spoken hooks, caption and digit-only titles aren't gated
In the Finalize test, a model answer produced:
- Thumbnails kept: **"DOUBLE YOUR SALES"** and **"GUARANTEED CLICKS"**. Only digits are checked, so result words and promises pass.
- Hooks kept: **"Guaranteed: 10x sales."** and **"Your competitors are stealing your buyers right now."**. Hooks get no check at all.
- Caption kept: **"Double your sales guaranteed with this formula."**. Only digits are checked.
- Titles: a digit that isn't a `RESULT`/`NUMBER` match (e.g. "Sell 10,000 More Units…") never reaches `numbersOk`, so the "number backed by a cited line" rule doesn't apply to titles in the cases I2 lists.

Stage 12 and formula §7.6 say "do not overpromise"; the prompt says "Never tease a test, case, number or result unless the script documents it". None of that is enforced on these three outputs.

**Fix:**
- Run every thumbnail, spoken hook and the caption through `gateHeadline(x, {channel, numbersOk})`, keeping only the hard content checks (`negative`, `insult`, `numbers`, `urgency`, `promise`; skip words, fragment and duplicate). Drop a failing item with a flag that names the check, as is already done for thumbnail digits.
- With the I2 change, a title that has any non-count digit must pass `numbersOk` too.

### M1 · minor · `src/api.ts:610` with `src/store.ts:createEpisode`: the developed episode's key can collide with a key already typed into Airtable
`createEpisode` takes `MAX(D1 key)+1`. Rows on the Board can already carry an `OAS-###` key that isn't in D1: `pull` keeps a well-formed key on `fresh` rows (airtable.ts `b.fresh.push({… key: …})`), for example one typed by hand. If Develop picks that key:
- The next pull (the cron runs every 15 minutes) matches it through `byKey`. It overwrites the developed episode's title and context with that row's and links `at_rec`.
- `pushStatus` would then write stage, status, cost and titles onto that original row.

This can't happen today unless someone typed a key into Airtable, but it's the one route by which a Develop could end up linked to and overwriting an Airtable record.

**Fix:** in the develop route, compute the key yourself:
```ts
const taken = new Set((await boardRows(env, chKey)).rows.map(r => r.key).filter(Boolean));
```
Bump past any key in `taken` before passing `key` to `createEpisode`. Optionally make `pushStatus` skip the `filterByFormula` key lookup when `meta.intel` is set and there's no `at_rec`.

### M2 · minor · `src/api.ts:619–628`: write-back leaves a duplicate-episode trap on the Board
The new row has no episode key, and the developed episode stays unlinked. After the next pull the row shows on the Board as a new headline, next to the episode that already exists. Pressing ▶ on it creates a second episode with the same headline.
**Fix:** when `c.episode` is set, include the key column (`m.map.key`) in the new row and set `episodes.at_rec` to the new record id, as `addExtra` does for the desk's own extras. This is the desk's own new row, not the original. When `c.episode` isn't set yet, store `airtable_rec`, and on Develop pass it as `at_rec` and write the key.

Also, `Source: "Headline Desk"` is sent with `typecast: true`, so on a single-select Source column Airtable silently adds a new option, which changes the table's schema. Mention that in the confirm text, or drop `typecast` for this call.

### M3 · minor · `src/finalize.ts:93–95`: the episode's own candidate counts as an "approved duplicate"
`gateRefs` puts the candidate that this episode was developed from into `approved`, and its headline is the working headline. A Finalize option at ≥0.7 similarity to the working headline fails with "It repeats approved candidate H{n}", which is a misleading note. Example: "Sell Better on Amazon Using This Image Formula" scores 0.83.
**Fix:** `refs.approved = refs.approved.filter(x => x.id !== c.ep.meta.intel?.candidate)`. The ≥0.99 `source` check already stops a copy of the working headline.

### M4 · minor · `src/api.ts:572` and `:585` (Improve on a row that is already an episode)
The source row is taken out of `rows`, but its episode's title is still in `gateRefs` (from D1). Improve alternatives that are close rewordings (≥0.7) of an already-linked row fail `duplicate` against their own source episode, so Approve is blocked.
**Fix:** when `source.rec` is linked (`rows` has a `key` for it, or an episode has `at_rec = rec`), drop that episode's title from `refs.titles` for this run and for its PUT re-gates.

### M5 · minor · `src/headlines.ts:253–257`: Approve uses the gate stored at creation
New approved or rejected candidates and new episodes since the run aren't seen, so two near-identical candidates can both be approved.
**Fix:** on `approve`, recompute `gate = gateHeadline(headline, {...refs, source: c.source_headline, self: id})` before checking `gate.pass`.

### M6 · minor · `src/headlines.ts:195–208` (`intelText`): the leads and evidence ids don't reach the episode
Formula §13 says the full record is passed to the script engine, "evidence" included. `intelText` leaves out `evidence`, `leads` (the Investigate URLs and snippets) and `why_distinct`, so the episode's research starts without the leads the desk found.
**Fix:** add `- Leads (search snippets, not facts): [L1] title · url` lines when `r.leads.length`.

### M7 · minor · `src/headlines.ts:397–402`: a run that's cut off saves nothing but still costs money
`r.cut ? null` throws away the answer, although `parseJson` can recover the candidates that finished. A full §9 record per candidate is long, so at 800 tokens each this is likely at count 10–20 (builder's open item 1).
**Fix:** on `cut`, keep the finished candidates from `parseJson` and add the flag "Cut off: N of {count} came back".

### M8 · minor · founder-favored direction fails as a fragment
"Your customers have moved. Has your brand?" is a direction the founder favored (handoff §3), and it hard-fails `fragment`. The handoff also asks for a concrete application, so a hard fail is defensible. A two-sentence observation plus question could be a soft flag instead.
**Fix (optional):** make `fragment` soft when the last part ends in "?" and the line is under 10 words.

### M9 · minor · smaller gaps
- Spec section H says to load "founder corrections"; they aren't loaded (journey memory is Phase 6, so list this as open).
- Improve's `separate_episode` isn't "parked as Discovered" as `MODE_TASK` says: its status still follows the evidence status. Set `status = "discovered"` when `separate_episode` is set, or change the prompt text.
- `pack` in Stability mode now throws without a script. Before this phase it returned the 7 styles without a review. That's the right behaviour for Finalize, but `phase-5.md` should record it as a behaviour change for Stability episodes.
- Saved anchors appear in chdraft's `JSON.stringify(profile)` prompt. That only happens after the founder saves anchors, so it isn't an off-mode regression. Note it.

---

## The checks

1. **Spec coverage:**
   - Present:
     - all 6 modes; Finalize is the Packaging desk, so DESK_IDS is untouched (a documented deviation)
     - the full §9 record (every field, checked one by one against formula §9)
     - the §8 Airtable contract: record id, table, headline, revision, every field mapped, "unknown" for a missing field
     - D1 `headline_candidates` with the 5 statuses and the parent record id
     - Develop
     - founder-only write-back
     - Finalize per stage 12: working headline first and unchanged, up to 6 options, 3 kept, gate plus a script match
   - Gaps: founder corrections (M9) and leads not passed on (M6).
2. **Off mode unchanged:**
   - Packaging desk: `pack()` takes the `isStab(c)` branch first. Off mode makes the same calls, with the same request and the same 8 titles; the old `return out` is now an equivalent direct return. The page shows the 7-style note when `!stabEp()`.
   - Profile save: the real form (`editProfile` submit → `{name, profile}`) never sends `anchors`. The whitelist only copies keys that are present, so no `anchors` key is added. The anchors Save refuses an empty list on a channel that never had one.
   - Airtable pull and sync: `pull`, `ALIASES`, `resolve`, `pushStatus`, `addExtra` and the cron (`scheduled` → `pullAll`) are unchanged. The new functions are read-only (`boardRows` reads R2, `readRecord` does a GET), plus `writeCandidateRow`.
   - Bootstrap is unchanged. `live.js` adds only `FINALIZE` hydration, `hlApi`, and a `HL_DATA` reset on a channel switch.
   - The Brief and ICP card get `intelText`, which is "" unless `meta.stability && meta.intel`.
   - DESK_IDS and progress are untouched.
   - Migration 0015 is add-only (`CREATE TABLE/INDEX IF NOT EXISTS`). It's applied locally ("No migrations to apply").
3. **No remote actions / Airtable safety:**
   - `writeCandidateRow` has exactly one caller (`api.ts:625`).
   - The route refuses unless `confirm === true` (400), then refuses unless the candidate is approved or in production and not yet written.
   - The page calls it only after a `confirm()` that names the table and says it writes a NEW row.
   - It POSTs a new record (`patch(…, null, …)`) and never PATCHes the original.
   - No cron, workflow or sync path reaches it. Existing sync columns and mappings are unchanged; `RECORD_FIELDS` is a separate read map.
   - Develop sets no `at_rec` and writes nothing to Airtable (with the M1 caveat).
4. **Prompt quality / founder fit:**
   - Both prompts carry `stabilityRules` (stage 0 + channel rule), `TRUTH` and `PLAIN`, the §14 engine prompt and the §12 gate.
   - `CHANNEL_RULES` carry: OAS aggressive selling as the default; PGS Friends **and** HIMYM, might/could, no admission/visa/job promises; both channels' founder signals and the avoid lists.
   - 7–8 words is soft, with the PGS exception noted. "Never by rotation" is in both prompts, and the 7 fixed styles never run in Stability.
   - Anchors reach both prompts. Rejected candidates with reasons reach both prompts and the `rejected` gate check.
   - Evidence status is set by code (`proposed` / `requires validation`) and is never "verified".
   - Ranking uses levels with reasons, never numbers.
   - Weak spot: the code gate's coverage (I1–I3).
5. **It runs:**
   - `npx tsc --noEmit` is clean.
   - Migration 0015 is applied locally; the local `headline_candidates` table is empty, and no developed test episodes are left.
   - A pure-function harness ran on the real `gateHeadline` and `finalizeClean`; results are above.
   - The local preview was skipped: the builder hashed 19 rendered views against 6ab33f5, and this QC read the page diff directly.
6. **Cost:**
   - One Haiku call per run (`MODEL_CHECK`, `exact: true`, no JSON retry); Investigate adds one Haiku plan call.
   - `complete`'s only repeat is the empty-and-cut retry at twice the room. `estimateUsd` budgets 3× maxOut, so the guard covers it, and the fallback dedupes to the same model.
   - The guard is real: it reads `ai_usage` by run tag, and Serper logs there under `RUN_CTX`.
   - Serper is capped at 6 searches.
   - Caps are $0.05 per run and $0.06 for Investigate. The worst case at count 20 is about $0.03 at Haiku 5.5 prices.
   - Finalize is one Haiku call at 3000 tokens.
   - No Opus, no BOOST, no retry path to a bigger model. Real spend was $0.
7. **Develop this episode:**
   - It makes a local episode with `stability: true`, the ICP sheet if it still exists, and `meta.intel` holding the full record. Its context holds the logline and What/Why/How.
   - It doesn't start the run, and it has a double-click claim (`episode = 'making'`) with a reset on error.
   - It sets no `at_rec`, so no pull overwrite and no status push, except the key-collision edge case in M1.
8. **Fit with the existing code:**
   - It reuses `stabilityRules`, `estimateUsd`, `RESULT`, `evidenceType`, `serperWeb`, `createEpisode`, the card, pill and History patterns, and `openForm`.
   - One-job files with comments that say why.
   - Small duplication: `numbersBacked` vs Phase 4's `STAB_NUM` rule. Acceptable.

## Fix list for the single round
- **I1:** close the PGS admission, visa and offer gaps, and hedge only the promise verb.
- **I2:** any non-count digit is a claim; add the missing result and urgency phrases.
- **I3:** take "better than" out of the hard check (the founder's own line); catch competitor FOMO and "theirs" comparisons; add loss framing.
- **I4:** gate Finalize's thumbnails, spoken hooks and caption on content (numbers, promise, urgency, negative); title digits go through `numbersOk`.
