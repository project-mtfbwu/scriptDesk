# Phase 4: Hook Builder, Stability Writer and QC review

Spec stages 8–11 (`docs/prompts/stability-pipeline.md`), in Stability mode only. Off mode is byte-identical to ddbe589 (tested below).

## What was built

### 1. Hook Builder, inside the Story desk (`struct`)
- `src/hooks.ts` (new). After the CB previews, a Stability episode makes one Haiku call (`MODEL_CHECK`, `exact`, 4000 tokens) with: the stage-0 rules + channel rule (`stabilityRules`), the honesty rules, the approved pattern (`approvedPatternMd`), the kept evidence register, the kept case ids, the sub-niche from the ICP card, the KPI decision rule, and approved examples from journey memory.
- It returns **5 hooks**, one per route (their existing pattern, the market shift, the real case, the mechanism, a moment from their day), each tagged with a Hook Builder mechanism (interest, identity, existing behaviour, opportunity, curiosity, case discovery, demonstration, aspiration, FOMO, investigation).
- Each hook has **PASS/FAIL** on context, stakes, curiosity, connection, coherence (one complete thought), payoff, and sub-niche named. The model judges them; code overrides it where code can tell:
  - sub-niche: a term from the ICP card's sub-niche must be in the hook (in the founder-led format, in the narrator's interest line);
  - coherence: a sentence of 3 words or fewer ("Big win.") is a fragment and fails;
  - stakes: a number, result or promise with no kept E-id fails, and the hook can't be picked;
  - case route: with no kept named case, the hook can't be picked ("never a stand-in");
  - E-ids that aren't kept are removed; E-ids never stay in the spoken words (off-mic, shown beside the card).
- **At least one hook in the founder-led interest format** (Narrator: interest → opportunity → curiosity/measurability; Founder: an affirmation specific to their reality → invitation). The prompt asks for it, and code flags the set when none came back.
- The founder's hook rules are in the prompt in his words: hook first, one complete thought, context + stakes/FOMO + curiosity + connection, no fragments, "No hook means the reel fails.", evidence is how real named brands did it, KPIs only from platform metrics with no invented benchmarks.
- **Nested curiosity map**: per section, the question it answers, the question it opens, an estimated word count, and a short restart line.
- **Length plan** (`lengthPlan`, code, not the model): words ÷ 3 per second (the page's `SAY_WPS`). Over 180 s it groups sections greedily into parts of about 90 s; part 2 onward gets its own short hook (the restart line of its first section).
- Page (Story tab, under the approved pattern): hook cards in the CB card pattern with the check pills and the reasons for any FAIL, **Edit** (the existing editor; new `hook` kind) and **Use this hook**. The checklist and the Story banner count gain "Hook picked" (Stability only). Failure shows a callout with "Make the hooks again"; the CB previews are kept.

### 2. Stability Writer (in the page)
- The Phase 3 hold is lifted when the approved pattern is fresh (same `at` and `sig`) **and** a hook is picked; otherwise the bar says which is missing.
- **First run** (or after the pattern or hook changes): `stabilityDraft` sends one prompt that starts `Stability script draft` + `writerVoice(...)` (so **ACOS is included unchanged**) + the coverage checklist, nested curiosity, bridge limit, length plan, evidence rule and founder-lines rule, with the approved pattern, kept evidence, dossier, founder lines and curiosity map as JSON. The api route recognizes it (Stability episode + that first line), uses the Writer's models (`MODEL_SCRIPT`, DeepSeek fallback), 7000 tokens, and the current-handoff check.
- Code then builds the script:
  - the **chosen hook, word for word**, as the first block (`**Narrator:** … **Founder:** …` for the founder-led format), locked (`hookLock`);
  - each later part opens on its own short hook (locked), or a `[confirm: …]` placeholder plus a note if none exists;
  - each block is tagged with its spine beat (recognize/agree, gap, real case, method, self-test, where it breaks, two paths, next level); missing beats are listed in the notes;
  - non-kept E-ids are removed; a sentence with a number/result/promise and no id gets `[confirm: needs a kept source id]` (approval already refuses open `[confirm:]` markers);
  - **context bridges** come back in their own field and are cut to the bridge limit by whole sentences. The limit is a per-episode setting (`bridgeCap`, default **40 words per beat**), editable on the Writer bar and on the draft notes;
  - founder lines (Your version, Story notes) that didn't make it in word for word are listed, never rewritten;
  - the **comment-keyword CTA** (below), plus the other picked CTA rungs as before.
- The commit mirrors `updateApprovedDraft` (version + 1, youedit, scope brief, handoff version 2, `writtenBlocks` so later founder edits lock) and stores `stabDraft` (sig, parts, bridge cap, resource, CTA readiness, flags, blocks).
- **Later runs are polish runs** through the existing `updateApprovedDraft` with its caps unchanged (6 patches, +10% or the length cap, founder-edited blocks locked). Stability-only additions: hook blocks are locked too, kept E-ids are citable, a patch may grow by the bridge limit instead of 70 words, the prompt gets the Stability polish rules, the comment CTA stays as written, and no hook variants are offered (the hook is the founder's pick). `trimScript` and "Polish this block" leave the hook blocks alone.
- E-id tags stay off-mic like the F/C tags: they already match the page's citation regex `[A-Z]{1,2}\d+`, so read-aloud, word counts and exports treat them the same way.

### 3. QC review (spec stage 11), inside Packaging (`pack`)
- `src/review.ts` (new). After the titles, a Stability episode with a script makes one Haiku call (no Opus, so the Opus cost guard isn't triggered; the run carries the normal desk retry). Inputs: sub-niche, chosen hook, approved pattern, kept register, `memoryText` (approved episodes from journey memory + the founder's edit patterns), and the script.
- It reports **PASS / REVISE** on a **20-check gate**, each REVISE with the line and a suggested fix. **Suggestions only: it never edits the script** (the prompt says so and nothing writes its output back).
- Five checks are decided by code and win over the model when they fail: 2 opens on the chosen hook word for word, 11 only kept E-ids, 12 no unsourced number/benchmark and no open placeholders, 17 comment-keyword CTA with a named resource (and readiness), 20 length and parts.
- Page: a "QC review" table at the top of the Packaging tab, a staleness note when the script changed, and "Review again" (reruns Packaging, the existing refresh). A failure shows a callout; the titles are saved.

### 4. CTA: comment keyword
- `Comment **KEYWORD** and we'll send you the <resource>.`: the episode keyword from the Story desk's CTA and the free resource named in the approved pattern (else the Story pick). Never "a secret": the review flags it.
- It's **pending** (an off-mic `// CTA pending: …` line, and the review's check 17) unless the resource exists and is listed in the channel profile's new field **"Ready to send by comment DM"** (`dmReady`, one resource per line). The page and the server use the same match rule.

## Decisions (no questions asked; recorded here)
- **The "20-item quality gate"**: no 20-item list exists word for word in the brief or sources. The gate merges spec stage 11's 9 review checks, 24P_02 §16's questions, the founder's hook rules, and the CTA and length rules into 20 (`GATE` in `src/review.ts`).
- **Hooks run in `struct`** (one Haiku call), the slot the spec gives stage 8; no new desk. **The review runs in `pack`**, a post-writer slot; no new DESK_IDS entry.
- **Haiku for both** (cheap, `exact`, like the Phase 2–3 desks). No Opus anywhere in Phase 4.
- **CTA readiness** lives in the channel profile (`dmReady`), because readiness is a channel fact (DM automation), not an episode fact. It's add-only in the profile PUT whitelist.
- **Bridge limit**: per episode, default 40 (the spec's open decision), clamped 0–120.
- **Length** is estimated at 3 words a second, the page's existing rate. The model's per-section word counts are estimates; the parts are recomputed by code.
- **Stage-0 + channel rules in every prompt**: the Hook Builder and review prompts include `stabilityRules`; the page's Stability Writer and polish calls get it from the sample route's system prompt (only for Stability episodes' editorial calls).

## Files changed
- `src/hooks.ts` (new): Hook Builder: mechanisms, routes, checks, `cleanHooks`, `lengthPlan`, `buildHooks`.
- `src/review.ts` (new): QC review: `GATE`, `ctaReadyFor`, `codeChecks`, `reviewScript`.
- `src/desks2.ts`: `struct` attaches `hooks` in Stability; `pack` attaches `review` in Stability; Snap type gains `chosenHook`, `stabDraft`, `bridgeCap`.
- `src/api.ts`: `dmReady` in the channel profile whitelist; the sample route recognizes the Stability draft and adds `stabilityRules` for Stability editorial calls.
- `src/run.ts`: the run note adds "N hooks, M part(s) planned" / "review: N to revise" (or "failed") when present.
- `public/index.html`: the Phase 4 block (hooks section, hook kind, hook check, Stability Writer bar and draft, draft notes, polish rules, review panel); the gated changes in `updateApprovedDraft`, `trimScript`, `polishBlock`, `writeFromDossier`, `tabPackage`, the channel profile editor; the Phase 3 `STAB_WRITER_HOLD` removed.
- `public/live.js`: hydrates `HOOKS` from `out.struct.hooks` and `REVIEW` from `out.pack.review`.
- No migrations (all new data rides in existing JSON outputs, the snapshot and the channel profile).

## How Stability mode switches it on
Everything is gated on the episode's `meta.stability` (server `isStab`, page `e.stability` / `stabEp()`): `struct` only builds hooks when `approvedPatternMd` returns a pattern (Stability only); `pack` only reviews in Stability with a script; the sample route only treats a prompt as a Stability draft, and only adds the Stability rules, for Stability episodes; every page helper returns "" / [] / the old behaviour otherwise.

## How to test it locally
`npx wrangler dev --local --port 8787`. Turn on Stability for a local test episode, approve a pattern (Phase 3), run the Story desk: the hook cards, curiosity map and length plan show under the pattern. Pick one; the Writer bar unlocks. Write needs the live sampler (no local AI binding). Send to Final: Packaging runs the review.

## What I tested, and the result
- **Typecheck** `npx tsc --noEmit`: clean. The page's inline scripts and `live.js` parse (`node --check`).
- **Off mode byte-identical, server** (scratch harness, esbuild bundles of `src` at ddbe589 vs now, fake D1/R2/AI that records every model call): `struct`, `pack`, the sample route (page ask, writer update, and a prompt starting "Stability script draft" on an off episode) and a channel-profile save: identical outputs, model calls, prompts and writes. **IDENTICAL** on all 6.
- **Off mode byte-identical, page**: ddbe589 served on :8788 (worktree, copy of the local state) and the current page on :8787; every tab of all 9 local episodes and the channel page rendered and hashed: **all identical**.
- **On mode, server**: struct's first call is unchanged from Phase 3, then the Hook Builder call (stage-0, OAS rule, ACOS note, founder-led format, no fragments all in the prompt; the pattern, sub-niche and kept E002 in, the skipped E003 out). Code checks caught: an unsourced "doubled" (stakes FAIL, unpickable), a case hook with a non-kept E999 (removed, unpickable), "Big win." (fragment). Length plan: 902 words → 3 parts with their own hooks. Pack: titles unchanged, then the review with 20 rows; code rows caught the non-kept E003 and an unsourced "30% lift", passed the hook word for word and the ready CTA. The Stability draft route got `MODEL_SCRIPT`, 7000 tokens and the stage-0 rules. 20 unit checks on `lengthPlan`, `ctaReadyFor`, `codeChecks`, `cleanHooks`: 20 pass.
- **On mode, page** (in memory, nothing saved): the hook section, cards (one disabled), the review table, the Writer bar with the bridge setting all render with no errors. `stabilityDraft` with a stubbed model and a stubbed commit: the hook word for word and locked, a non-kept E777 removed and its "30%" marked `[confirm: …]`, a bridge cut to the 12-word limit (flagged), Part 2 opening on its own hook (locked), the missing beats listed, and the CTA `Comment **IMAGES** and we'll send you the 7-image audit sheet.` marked pending because `dmReady` was empty.
- Nothing was written to any episode; the temporary worktree, state copy and launch entry were removed.

## Real model spend
$0. Every model call in testing was faked; the local AI binding refuses calls without `--remote`.

## Open
- No real-model shakedown yet: the hook quality, the check calibration and the Writer's coverage need one real Stability episode (spec stage 12, the founder's QC).
- Learning from rejected hooks (spec: Phase 6) isn't built; edits to hooks are kept but not fed back.
- "Review again" reruns the whole Packaging desk, so the titles are remade too (one Haiku call each).
- The Writer's visual placement (`placeApprovedVisuals`) matches beats by name; the Assets lab's beats come from the CB frame, not the Stability spine, so visuals may attach less often.
- The length plan's word counts are the model's estimates per section; the real script's length is checked by the review (check 20) after writing.
- `dmReady` matching is by normalized title; the founder should name the resource the same way in the pattern and the profile.
- A Stability polish run doesn't recheck coverage; the review does, at Packaging.

## Deviations from the spec, and why
- The QC review uses Haiku, not Opus (cost: $0 guard not needed; the spec allows any independent model). The Opus cost guard and `[no retry]` marker therefore don't apply.
- The "brief's 20-item quality gate" was assembled from the sources (see Decisions), since no list of 20 exists word for word.
- The hook is picked on the Story tab rather than on a separate stage-8 screen, to reuse the existing card pattern and the you3 checklist.

## Fix round (QC verdict FIX, `docs/build/phase-4-qc.md`)

### Fixed
- **I1, remaking the hooks no longer wipes the founder's edits.** `stabSig` is now only the pattern's `at` and `sig` plus the chosen hook's text, so a new hook set alone keeps later runs as polish runs. When a full redraft would replace a script the founder edited (any block differing from `writtenBlocks`), `writeStability` asks first: "Your pattern or hook changed. Write a new draft? Your edits stay in History." Cancel changes nothing.
- **I2, no kept case means the founder is told before writing.** `writeStability` asks "No real case kept yet. Hunt deeper on the Research tab, or OK to write without a case beat." before a new draft when no kept case exists. A kept case is a `leads` Use card with an active register item (`stabCaseIds`). The Writer prompt now says "With no kept case id, write no case block; the app tells the founder." In code, a `case` block that cites no kept case E-id is flagged in the draft notes. A case block that cites one gets an off-mic `// Can't prove: <the register's doesn't-support text>` line.
- **I3, kept E-ids count as proof in Stability polish runs.** Kept E-ids are added to `proofIds`, so a patch citing one can clear a `[confirm:]` mark. The polish rules also list the kept evidence (id, finding, supports) and tell the model to ignore the shared alternative-openings request (QC M5).
- **I4, an empty `dmReady` is never saved on a channel that never set one.** The field is shown only when the channel already has `dmReady` or a Stability episode exists. On submit, an empty list is dropped when the channel never set one. Off mode, the profile form and its request body are therefore unchanged, so the stored profile and the chdraft prompt are too.
- **Also fixed:**
  - `draftBlock` refuses the locked hook (QC M1).
  - The gate's check 10 now asks whether the case fits this ICP's market, and check 15 whether every visual named is one we have rights to show (QC M8).
  - The single-hook sub-niche check reads the first sentence only (QC M6).
  - The review comment now says five code checks (QC M7).

### Re-verification
- `npx tsc --noEmit`: clean. The page's inline scripts parse.
- **Off mode, page.** ddbe589 and the current page were served side by side on local state copies. Every tab of all 9 local episodes and the channel page hashed identically. **The real form-to-request path** was tested: the profile form was opened and submitted as it stands, with the save stubbed to capture the request body. The form HTML and the request body were identical, with no `dmReady`.
- **Off mode, server.** I rebuilt the scratch harness against ddbe589. It covered `struct`, `pack`, the sample route (ask, writer update, a "Stability script draft" prompt on an off episode), and the channel save. The save was fed the **captured form body** and followed by "Draft from my description" on the same channel. All were **IDENTICAL**, including the stored profile and the chdraft prompt.
- **Stability, page.** These were run in memory, with the commit, sampler and confirm stubbed, so nothing was saved.
  - The Form shows the field. Submitted empty it sends no `dmReady`; submitted with a value it sends it.
  - `stabSig` stays the same across a new hook set.
  - A redraft over an edit asks first and makes no model call on Cancel. With no kept case, it asks before writing.
  - A case block with no kept case id is flagged. One with E050 gets `// Can't prove: …`.
  - A polish patch that replaces `[confirm: needs a kept source id]` with `[E050]` is accepted, and the polish prompt lists E050.
- **Stability, server:** the gate text carries the market-fit and visual-rights checks; the single hook "Big win. On Amazon…" now fails sub-niche (the first sentence names none).
- Real model spend: $0. The temporary worktree, state copies and launch entry were removed.

### Still open (QC minor items, not fixed)
- **M2:** part openers' hooks are locked but not run through the number, fragment or sub-niche checks (the review's check 12 catches unsourced numbers later). The model's part count is followed even when it differs from the plan.
- **M3:** an edited hook becomes pickable even with an unsourced number. The founder owns his words; the review catches it after writing.
- **M4:** the bridge limit is enforced per block, not per beat across blocks, and the "ran over" flag can misfire on whitespace. Note: in Stability the per-patch growth cap in polish runs is the bridge limit for every patch (40 by default, stricter than off mode's 70).
- **M9:** "Make the hooks again" reruns the whole Story desk (the CB previews too), and "Review again" reruns Packaging (new titles). Both are Haiku.
- Duplicated rules that could drift: the CTA-ready matcher (page and `review.ts`) and the number regex (`STAB_NUM` and `BENCH`/`RESULT`).
