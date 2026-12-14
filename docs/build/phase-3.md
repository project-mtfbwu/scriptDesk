# Phase 3: Pattern Builder

Builder report, 2026-12-12. Branch `stability-pipeline`, on top of c35210a. Everything below runs **only in Stability mode** (`meta.stability`). With the switch off, every touched prompt and output is byte-for-byte the same as before (checked against c35210a; see "What I tested").

## What was built

**1. The Pattern Builder (spec stage 7), `src/pattern.ts`**
- **Where it runs: the existing Angle step, approved at the existing "you1" stop.**
  - The page already skips the angle step for every episode: `okDossier` jumps from "youdossier" straight to `struct`, and the banner says "The angle step is gone". So the slot was free.
  - In Stability mode, the dossier's OK now sends the run to `angle`, and the run stops at `you1`. The Angle desk (`desks.ts angle()`) returns `{angles: [], pattern}` instead of writing angles.
  - Order: research → dossier (youdossier) → **Pattern Builder (angle) → you approve the pattern (you1)** → Story (struct, you3). This is spec gate 3: after research, before hooks and script.
  - No new desk id, no new run step. `DESK_IDS` and `progress` are untouched. The pattern is stored in the Angle desk's own output (`08-angles.json`, key `pattern`).
- **Model and cost guard:** one `complete()` call on Opus (`anthropic/claude-opus-5.5`), with the usual Haiku fallback. There's no JSON retry.
  - Before the call, the worst case is estimated with phase 2's `estimateUsd` (both models, two attempts each, 3× the 5,000-token output allowance). It must fit **$0.50** (`PATTERN_CAP`).
  - If it doesn't fit, the inputs are trimmed in steps of 10% down to 30%. If it still doesn't fit, nothing runs.
  - A cut-off or non-JSON answer stops with "nothing was saved". The previous pattern stays, because the desk throws before saving.
  - Typical worst case with full inputs: about $0.45. The usual real cost should be about $0.10–0.20.
- **Inputs:**
  - the approved ICP Reality card (kept rows, with their statuses)
  - the founder's method: the episode context, firsthand experience and claims to check, Anjay input, the founder's own version, and story notes
  - the approved brief
  - the approved "what they already know" note
  - the evidence the founder kept, with E-ids. This is phase 2's `stabDossier`, now exported: Use cards, plus the Mechanism and KPI desks with their ids and the code-built register section.
  - the Case hunter ids that are kept, with their class
  - the KPI decision rule
  - the counterarguments marked Use
  - the approved dossier, as context
  - the channel profile, for the CTAs and offers
- **Prompt:** spec stage 7, stages 1–6, adapted to the code:
  - the stage-0 rules and the channel rule (`stabilityRules`: OAS sells aggressively, PGS is a knowledgeable friend)
  - plus `TRUTH`, `PLAIN`, and `STANCE` (which `complete()` adds)
  - "The founder's own teaching outranks yours. BUILD ON IT … never replace it"
  - Each step is tagged `from`: founder, research or ours.
  - No dialogue, hooks or headlines.
- **Output JSON** (per spec, plus two fields):
  - `founder_method` {summary, how_built_on, concerns[]}
  - `knowledge_gap`, `pattern_name`, `summary`, `mechanism` {text, evidence}
  - `steps[]` {what, why, how, example {text, source}, evidence[], measure, fails_when, from}
  - `cases[]` {id, class, name, shows}, or `cases_none`
  - `validation` {self_test, decision_rule}
  - `limitations`, `worksheet` {title, columns}, `pro_checklist`
  - `commercial` {diy, resource {title, readiness}, course_or_service}
  - `higher_stability`, `open_questions`
  - plus `status: "proposed"`, `model`, `estimate`, `flags[]`
- **Honesty, enforced by code (`cleanPattern`, a pure function), the same way phase 2 does it:**
  - An E-id survives only if it is in the register **and** kept by the founder (Use card, or a Mechanism or KPI source). Any other id is removed and flagged. This covers ids in lists and `[E…]` inside text.
  - An example is "Real" only when it cites such an id. Otherwise it is labelled **illustration**.
  - A case keeps only a kept Case hunter id. Its class (implementation / reported result / tested result) comes from the Case hunter's row, never from this model. With no case, `cases_none` carries the hunter's "None yet" reason. A stand-in is never written.
  - A sentence with a percentage, "x lift", benchmark, typical rate or guarantee is kept only if it cites a kept E-id. Otherwise it is removed and flagged.
  - The decision rule is always relative to the viewer's own baseline. Any number or value word falls back to the KPI desk's rule, or to `BASELINE_RULE`.
  - The course or service must be named in the channel profile's CTAs. Otherwise it's left empty and flagged.
  - The resource is "exists" only if the profile or the founder names it; otherwise it is "to make".
  - A concern about the founder's method needs a kept E-id, or it is dropped and flagged. With no founder method, no step can be tagged "founder".
- **For later stages:**
  - `approvedPatternMd(snap, pattern)` returns the approved pattern as Markdown, or "" if it isn't approved or was rebuilt since. Phase 4's hooks and Writer read it on the server.
  - The page's Writer already reads the snapshot (`ES`), which now carries `approvedPattern`.
  - The Writer's prompt is **not** changed in this phase (that's phase 4).

**2. The page: the pattern as an approvable table** (`public/index.html`, Stability block after the ICP block)
- **Where it shows:** the Story tab. While the run is at `angle` or `you1`, the pattern is the whole tab. After approval, it is a collapsed "The pattern · … · approved" panel above the CB picker.
- **Steps:** a table with Step / What · why / How / Example (Real or Illustration pill) / Evidence (E-id cite buttons from phase 2) / Measure / Fails when, and Use / Skip / edit on each row. The "from" pill says Your step, From research, or Our conclusion.
- **Other parts:** cards (`bf-item`, like the ICP card) for:
  - Your method (with concerns and their ids)
  - Knowledge gap, The pattern, Why it works, Real case, Self-test (with the decision rule)
  - Limits, Worksheet, Pro checklist, DIY route, Free resource (exists / to make), Course or service
  - Higher stability, Open questions
- **Picks and History:** new card kinds `pattern` and `pstep` in `KINDS` reuse `selBtns`, `openEditor` (edits count as Use: both are in `USE_KINDS`), "Use all", "Skip the N not decided" and History.
  - The card ids carry the pattern's version (`Step 1 · vbdxn`). A rebuilt pattern gets new ids, so old picks never carry over to new content. This follows the same rule as phase 1's "Make it again".
- **Flags:** a "N things the honesty check removed or relabelled" list shows every flag.
- **Header line:** pattern name, "a proposed method, not a proven sequence", the model, the worst-case cost, and the Use / Skip / undecided counts.
- **Approval at you1:** **Approve the pattern · Preview the CBs →** stays disabled until every part is decided. At least one step must be kept.
  - Approving commits `approvedPattern` {at, name, status, items: the kept parts in the founder's words} into the History snapshot.
  - It then moves on to `struct` → `you3`, exactly as `okDossier` did before.
- **Build it again:** reuses `data-refresh="angle"` (the existing `/rescout` route; the workflow re-runs the Angle desk only).
  - A rebuild after approval shows "Built again since you approved it" and asks for a new approval.
  - `approvedPatternMd` returns "" until then.
- **Labels in Stability mode:**
  - the banner: "Pattern Builder is working" / "Your turn: approve the pattern"
  - the run deck and the stage bar: "Pattern Builder" / "You approve the pattern", through `stabName`
  - `epLabel`
  - the Stability switch line
- `public/live.js` hydrates `PATTERN[key]` from `out.angle.pattern`.

**3. The pre-research `teach` draft in Stability mode: reduced to a short "What they already know" note**
- **Decision:** keep the step and its stop (`teach` → `youdraft`), but write one short block **by code, with no model call and no search.**
  - The block is the approved brief's `## What they already know and do` section (phase 1 writes it in Stability briefs).
  - Without that section, it uses the kept card lines (existing pattern, valid part, current existence) with their statuses.
  - Without those, it writes a plain prompt asking the founder to write it.
- **Why not skip the step:**
  - Skipping would need `progress` jumps that the page and workflow don't expect.
  - Research 1's handoff (`draftToResearch1`) needs a kept draft.
  - The Writer's `updateApprovedDraft` refuses with no draft block, until phase 4 replaces it.
- **Why not keep the old draft:** it is a whole lesson written from the model's own knowledge before research. In Stability mode that would decide the teaching before the evidence exists. The spec's desk map says `teach` becomes the Pattern Builder, after research.
- **How it reads downstream:**
  - `draftText` (read by the research desks, the Newsroom and Structure) introduces the note as "what the audience already knows and does … context for research, not the lesson". It no longer says "the First draft … decides what the episode says".
  - The page's First draft callout says the same.
  - The founder still edits and OKs it at "youdraft" as before.
- **Saving:** $0.00 per Stability episode, versus the old first draft's Haiku handoff, query call and DeepSeek draft.

## Files changed
- New: `src/pattern.ts` (the builder, the honesty pass, `approvedPatternMd`).
- `src/desks.ts`: the Angle desk's Stability branch, and the Stability header in `draftText`.
- `src/desks2.ts`: `stabDossier` is exported, and `Snap.approvedPattern` added.
- `src/teach.ts`: the Stability note (`knownNote`, `KNOWN_BEAT`).
- `src/run.ts`: run-log summaries for the note and the pattern.
- `public/index.html`: the Pattern Builder block, the `pattern` and `pstep` kinds, `tabStructure`, `okDossier`, the banners and labels, and the teach callout.
- `public/live.js`: hydrate.
- No migration (nothing new in D1).

## How Stability mode switches it on
- **Server:**
  - `isStab(c)` gates the Angle branch, the teach note, and the `draftText` header.
  - `out.pattern` and `out.stability` gate the run-log summaries.
- **Page:**
  - `e.stability` gates `okDossier`'s new branch, the banners, `stabName`, `tabStructure`'s pattern panel, and the `hasData` change.
  - The two new kinds return no cards unless the episode is in Stability mode and has a pattern.
  - `T.stability` gates the teach callout.
- **Off mode:**
  - The angle step stays skipped by `okDossier`, as before.
  - The Angle desk and the teach desk are unchanged.
  - Every label is the old string.

## How to test it locally
1. `npx wrangler dev --local --port 8787` (or the "script-desk" preview). No migration is needed.
2. Locally there's no AI binding, so the builder can't run. To see the page, put an `angle` output with a `pattern` on a **temporary** local episode in Stability mode at progress 21 (you1), plus its `evidence` register. That's what I did; see below.
3. Story tab: Use / Skip / edit the steps and parts, then click **Approve the pattern · Preview the CBs →**.
4. On a machine with the AI binding: OK the dossier of a Stability episode. The run goes to Pattern Builder and stops at "Your turn: approve the pattern".

## What I tested, and the result
**Scratch harness** (not committed): esbuild bundles of the real `src/` at c35210a (a temporary git worktree, removed afterwards) and of this phase. It uses a fake D1, R2 and AI binding, and no network.
- **Off mode, old vs new, byte-identical** (every model prompt, max-tokens, model, the saved output and the run-log line):
  - `teach` (the full first draft path, with handoff, queries and draft)
  - `angle` (the angles prompt)
  - `news` (it reads `draftText`)
  - `struct` (the prompt; the stub reply fails its preview check identically in both)
  - `draftText` itself
  - All 5 IDENTICAL.
- **On mode: 30 checks, all passed.**
  - **teach:** no model call; one "What they already know" block taken from the brief's section; falls back to the kept card lines with their statuses; the run log says "what they already know".
  - **draftText:** the new header, without "decides what the episode says".
  - **Pattern Builder:**
    - exactly one call, on Opus, with 5,000 output tokens
    - no angles
    - the prompt carries the stage-0 rules, "OAS sells aggressively", ACOS and "never replace it"
    - the founder's context, Anjay input and experience are in it
    - the card is in it with its statuses
    - kept ids are in it, and the skipped case's id is not
    - the estimate is at most $0.50
  - **Honesty pass:**
    - E999 and E777 removed
    - "Expect a 20% lift." removed
    - the sourced "42% of users … [E001]" kept
    - "Typical rate is 3%." removed
    - the example citing a skipped case relabelled as an illustration, and the real one kept with E002
    - the skipped case's id removed from a step
    - only the kept case remains, with the class "tested result" from the Case hunter
    - "conversion above 10%" replaced by the KPI's baseline rule
    - the profile's offer kept, and an offer not in the profile dropped
    - an unnamed resource set to "to make"
    - the concern without evidence dropped
    - no "founder" steps without a founder method
    - `cases_none` carries the hunter's reason
    - 11 flags recorded
  - **Failures:** a cut-off answer and a non-JSON answer each made **one** call, threw "nothing was saved", and kept the old pattern.
  - **Budget:** a 400k-character input was trimmed under the cap.
  - **`approvedPatternMd`:** renders the kept steps and parts, and returns "" when the pattern was rebuilt.
- **Page (local preview).** I used a temporary local episode `OAS-904` (Stability on, progress 21) seeded with the harness's register and pattern. It was deleted afterwards, along with its rows and its local R2 history file.
  - **At you1:** the banner says "Your turn: approve the pattern", and the Story tab shows only the pattern panel. The step table showed the Your step / From research / Our conclusion pills, Illustration / Real with the E002 cite, and E-id cite buttons. The cards and the flags list showed too.
  - **Before deciding:** Approve was disabled while parts were undecided.
  - **Picks:**
    - Editing Step 1 opened "Edit Step 1", saved as Use, and marked it "Edited by you".
    - Use all, then Skip on Step 3 and on "Course or service", were recorded in History as "Skip pattern step Step 3 · v…".
  - **Approving:** it saved `approvedPattern` (2 steps, 13 parts; the skipped offer was absent) and moved progress to `struct`, running to `you3`.
  - The server then ran Structure, which failed locally with "Binding AI needs to be run remotely", so $0.
  - **Off episode (OAS-108):** no pattern cards or panel, labels unchanged, the Story tab starts at "1 · Pick a CB". It was only read.
  - There were no console errors.
- **Typecheck:** `npx tsc --noEmit` is clean, before and after.

## Real model spend
**$0.00.** No real model call ran. Locally the AI binding can't be reached, and nothing remote was used.

## Open
1. **No real-Opus shakedown yet.** On the first remote run, check:
   - whether 5,000 output tokens is enough for 6–8 full steps (a cut-off stops with "nothing was saved")
   - how many flags a real answer gets
   - the real cost (the estimate is a worst case, about $0.45)
2. **The Writer doesn't use the pattern yet.** In Stability mode, the Writer (`updateApprovedDraft`) still patches the approved draft, which is now only the short note. Until phase 4 rewrites the Writer around `approvedPattern` (data in `ES.approvedPattern`; server helper `approvedPatternMd`), don't write Stability scripts with it.
3. **The Pattern Library (spec: "Check the Pattern Library first") is phase 6.** Every pattern starts from this episode's inputs.
4. **"Use all" overrides an earlier Skip** (existing bulk behaviour, the same on research tabs). "Skip the N not decided" keeps picks.
5. **The step table scrolls sideways** on a narrow pane (8 columns). This is cosmetic.
6. **The Input reader still runs after the Angle step** in Stability mode (an existing workflow step; one small Haiku call when there is Anjay input). I left it, so the workflow isn't touched. It reads the (empty) angles list.
7. **The approval doesn't lock the pattern against a rebuild** (Build it again). After a rebuild the approval is stale, and the page and `approvedPatternMd` say so.
8. **Re-OKing the dossier** in Stability mode with an approved pattern follows the old routes (Story / Assets / Writer). It doesn't rebuild the pattern by itself; the founder clicks Build it again.

## Deviations from the spec, and why
- **The pattern lives in the Angle step's output, not in a Pattern Library row.** The library is phase 6. No migration this phase.
- **Two fields were added to the output:** `founder_method` (so "build on, never replace" can be seen and checked) and the per-step `from`. A per-step `example` is an object {text, source} so the code can enforce real vs illustration. `evidence_refs` is folded into `mechanism.evidence` and the step evidence.
- **Cases are `{id, class, name, shows}`, with the class set by code** from the Case hunter, not by the model (stricter than the spec's `{id, class}`).
- **`teach` is reduced, not removed,** for the reasons in section 3.
- **One call, no retry, $0.50 cap.** The spec's open decision ("Opus or Haiku") was decided by the brief: Opus.

## Fix round (QC verdict FIX, `docs/build/phase-3-qc.md`)
All fixes are gated to Stability mode, or use a marker that off mode never produces (`[no retry]`).

- **B1, the $0.50 cap is now a true ceiling.**
  - Every Pattern Builder error starts with `[no retry]`: the budget guard, a failed call, a cut-off answer, bad JSON, no steps, and any error in the honesty pass.
  - `workflow.ts` never retries such an error. In the main loop it joins the existing capacity path. In `ask()` (used by Build it again and rescout), the step returns the error instead of throwing it, then fails the run after the step, so Cloudflare's step retries never fire. Every other error is rethrown exactly as before.
  - `Ask` in `ai.ts` has a new `exact` option. `roomFor` ignores BOOST when it's set, and the Pattern Builder passes `exact: true`, so a 2×/3× boost can't raise its 5,000-token ceiling.
  - On the page, `failWhy` recognises `[no retry]` before the "limit" check. The fail card shows one "Build it again" button (a plain rerun, boost 1) and never the 2×/3× buttons. When the budget guard is what stopped it, it says the inputs were over the cap.
- **I1, the approved pattern is read.**
  - In Stability mode, Struct calls `approvedPatternMd(snap, angle.pattern)` and appends it to the user prompt with "this approved pattern is the lesson…".
  - It throws "Approve the pattern first." before any model call when the pattern is missing or stale.
  - Until phase 4, the page holds the Writer in Stability mode: a callout with a disabled "Write the script" button in the action banner, a disabled button in the Script tab's empty bar, and a guard in the click handler. Off mode is unchanged.
- **I2, the `cleanPattern` bypasses are closed.**
  - `text()` catches every E-id form: `[E001]`, `(E999)`, bare `E777`, and lists like `[E001, E999]` / `[E002 ; E888]`. A disallowed id is removed; a group with no allowed ids left is removed with its brackets.
  - A sentence counts as cited only if it holds an allowed id.
  - The new `RESULT` regex covers money (₹/$/€/£, lakh/crore/k/million), multiples (double, triple, N times, -fold), promises (will increase/boost/grow/double, proven, guaranteed), result phrases (from N to M, N orders/sales/units/customers/leads) and ranges. A BENCH or RESULT sentence stays only when cited. In an illustration example it never stays.
  - `text()` now also runs on pattern_name, `founder_method.summary`, the worksheet title and columns, open_questions, the resource title and the model's offer string.
- **I3, offers.**
  - `offerLines(ch)` splits the CTAs ([label, text]) and the offer and offers fields into whole lines (with "Label: text" parsed). It ignores "—", "To decide" and "not used" lines.
  - The model's offer must equal a line, its label or its text part (normalised), or contain the whole text part (8 characters or more).
  - The stored value is the profile's line, verbatim.
  - Decision: `text()` runs on the model's string before matching, not on the stored profile line, because a price in the founder's own profile is their fact, not a model claim.
- **I4, the decision rule** must match `BASELINE_OK` (`baseline|before|your own|version a|a vs b|than a/before/last/your`) and still carry no number or value word. Otherwise it falls back to the KPI desk's rule (or `BASELINE_RULE`) with a flag that says why.
- **I5, the founder's method.**
  - `founder_method.source` is the founder's own text, set by code.
  - The "Your method" card shows it verbatim ("In your words: …") above "How the pattern builds on it". The model's summary is shown only when there's no source.
  - `ep.context` counts as a method only when `METHOD_SIGNAL` finds a list, steps or "my method / I do / I use…". The founder's notes, input, version and story notes count whenever they exist.
  - When there's a method but no step has `from: "founder"`, a "No step builds on your method" flag is raised (and it says so too when `how_built_on` is empty).
  - Any input section that the cap trims ends in "… (cut)".
- **I6, edits after approval.**
  - The approval stores `sig = JSON.stringify(PAT_KINDS.map(k => live(k).map(x => [x.id, selOf(k, x.id), x])))`.
  - `stale = A && (A.at !== P.at || A.sig !== patSig())`. The callout says "Built again" or "Changed since you approved it", and the Approve button shows.
  - An approval saved before this fix has no sig, so it reads as stale once (approve again).
- **I7, research reads the note as context.**
  - In Stability mode, `draftToResearch1` labels the Kept Draft section "(Stability mode: what they already know: context for research, not the lesson.)".
  - Both the Research 1 handoff prompt and the Input planner prompt get one gated sentence (`STAB_KNOWN_RULE`). The handoff's cache hash uses the gated prompt.
  - `draftBlocks` in Stability mode keeps only blocks whose beat is `KNOWN_BEAT` (or starts with it, which covers the founder-edited note). Otherwise it falls back to the `teach` output only if that output is a Stability note, so an older pre-Stability lesson never leaks in. `KNOWN_BEAT` moved to `desks.ts` (teach imports it) to avoid a new import cycle.

### Re-verification
- **Off mode, harness (old c35210a worktree vs this tree):** teach, angle, news, struct, plan (Input planner), official and draftText are all IDENTICAL. The worktree was removed afterwards.
- **On mode, harness:** 50/50 pass. That's the 30 earlier checks plus new ones for:
  - every E-id form and bracket cleanup
  - RESULT sentences, kept when cited and stripped in illustrations
  - the cleaned worksheet, open questions and name
  - offerLines and the verbatim offer, with a partial name rejected
  - baseline rule fallback and keep
  - `founder_method.source` and the no-founder-step flag; METHOD_SIGNAL
  - `[no retry]` on bad JSON and on no steps, with exactly one call and 5,000 tokens even with `boost: 3`
  - Struct blocked without approval, and its prompt carrying the approved pattern
  - draftBlocks ignoring an old lesson and falling back to the note
  - in Stability mode, the planner prompt carries `STAB_KNOWN_RULE`; off mode doesn't
- **Page (local preview, read-only):**
  - `failWhy` for a `[no retry]` note gives kind "pattern"
  - the fail card has "Build it again" and no 2×/3× buttons
  - an ordinary length-limit note still gives "limit"
  - the Writer hold renders disabled
  - no new console errors
  - the script parses (`node --check`)
- **Typecheck:** `npx tsc --noEmit` is clean. **Spend:** $0 (no real model call).

### Open after the fix round (QC minor items, not fixed)
- **m1:** `text()` joins newline-split parts with spaces, so a numbered `how` collapses into one paragraph.
- **m2:** "exists" for the resource is a substring match. A short title like "worksheet" matches any founder note that mentions one; it should need about 3 words.
- **m3:** Re-OKing the dossier in Stability mode with no approval, and progress past you1, sends the run back to `angle`: a new paid build each time. Add a confirm.
- **m4:** The Stability note is still written to journey memory as `approvedDraft` (`memory.ts`), so future "how the founder teaches" recall can pick it up. Skip it in Stability mode.
- **m5:** The Input reader still runs after the Pattern Builder (one small Haiku call on an empty angles list). Same as open item 6.
- **m6:** Mechanism-register ids count as kept without a founder pick (a phase 2 decision; noted for consistency).
- **m7:** The same workflow-retry gap probably applies to phase 2's Opus desks. Not checked or changed here. The `[no retry]` marker and `NO_RETRY` in `workflow.ts` are ready for them to use.
- Open item 2 above is now partly handled: the Writer is held in Stability mode until phase 4 rewrites it to read `approvedPattern`.
