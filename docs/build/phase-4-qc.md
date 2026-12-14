# Phase 4 QC: Hook Builder, Stability Writer and QC review

Reviewed: `git diff ddbe589..fc59780` (commit fc59780), against `BUILD-BRIEF.md`, the spec (stages 8–11, the Hook Builder, the CTA rules and the open decisions), the sample run (stages 8–12), `24P_02` §7, §8, §12 and §16, the memory note `script-hook-first-real-cases`, and `phase-4.md`. Report only: no code was changed and nothing was committed.

## Verdict: **FIX**

There are no blockers. Four important items go into the fix round (I1–I4). The minor items can wait or go to "open".

---

## Findings, most severe first

### I1 · important · `public/index.html:2152` (`stabSig`): making the hooks again wipes the founder's script edits on the next Write
`stabSig` includes `HOOKS[e.key].at`. Every rerun of the Story desk ("Make the hooks again", or previewing the CBs again) creates a new hook set with a new `at`. That changes the signature, even when the chosen hook and the pattern are unchanged. On the next "Write the script", `writeStability` sees `D.sig !== stabSig(e)` and calls `stabilityDraft`, which replaces `layout`, `blocks` and `writtenBlocks`. Every block the founder edited is lost (only History can bring it back), and no warning is shown.
**Fix:** drop `(HOOKS[e.key] || {}).at` from `stabSig`, so the signature is the pattern `at` and `sig` plus `chosenHook.text`. Also, in `writeStability`, before `stabilityDraft` runs on an episode where `ES.made` is true and some blocks differ from `ES.writtenBlocks`, ask with a `confirm("Your pattern or hook changed. Write a new draft? Your edits stay in History.")`.

### I2 · important · `public/index.html:2202` and `2119`: no real case means the Writer fills the slot instead of stopping
The founder's rule (memory `script-hook-first-real-cases`; spec stage 9; sample stage 12) says: evidence is a real, named case; never a placeholder or a generic fallback; *"If no real case exists, tell the founder before writing; don't fill the slot."* The Writer prompt instead says *"With no real case … say plainly that no named case was found yet"*. That puts an on-mic placeholder in the script. Code doesn't enforce the other half either: nothing checks that the `case` block cites a kept case E-id, or that it says what the source can't prove.
**Fix:**
- In `stabWriterReady` (or as a `confirm` in `writeStability`), when there is no kept case id, show "No real case kept yet: hunt deeper on the Research tab, or confirm writing without a case beat". No kept case id means no `leads` Use card with an active register item, and `HUNTER[e.key]?.none`.
- Change the prompt line to: "With no kept case id, write no case block; the app tells the founder."
- In `stabilityDraft`, when a block's beat is `case`, flag it if its md carries no kept `leads` E-id. When it does carry one, append an off-mic `// Can't prove: <doesnt_support of that register item>` line so the caveat travels with the beat.

### I3 · important · `public/index.html:3416` (`updateApprovedDraft`): the Writer pass can't resolve the Stability Writer's own `[confirm:]` marks
`stabCites` marks every number, result or promise without a kept id as `[confirm: needs a kept source id]`. In the polish run, a patch whose `from` contains `[confirm:` is accepted only if it cites an id in `proofIds`, and `proofIds` holds verified F facts only. Kept E-ids are added to `allowed` (line 3421) but never to `proofIds`. In Stability mode, the Writer pass (spec stage 10: "update with the approved cases, KPIs…") can therefore never clear these marks with the evidence ids the Stability pipeline uses. They stay open, and approval refuses them.
**Fix:** inside the existing `if (e.stability)` line (3421), also `proofIds.add(x.id)` for each `stabKept()` item. Optionally, list the kept E-ids (id, finding, supports) in the polish `input` so the model knows what it may cite. `stabPolishRules` says "ids … in selected", but E-ids aren't there.

### I4 · important · `public/index.html:4798` (`editProfile`): the channel profile save changes in off mode
The new "Ready to send by comment DM" field is shown on every channel and always submitted. A `list` field returns `[]`, so any profile save on any channel, including OAS and PGS channels with no Stability episode, now writes `"dmReady": []` into the stored profile JSON. Before this phase it didn't. Off-mode prompts mostly ignore it (`channelText` doesn't read it), but `chdraft.ts:21` sends `JSON.stringify(profile)` to Haiku on "Draft from my description", so that off-mode prompt changes. This breaks hard rule 1 (off mode behaves exactly as before). The builder's byte-identical harness used the same request body for both versions, so it couldn't catch this.
**Fix:** in the `submit`, `if (!(v.dmReady || []).length && c.dmReady === undefined) delete profile.dmReady;`, so an empty field is never persisted on a channel that never set it. Optionally show the field only when the channel has ICP sheets or a Stability episode.

### M1 · minor · `public/index.html:3510` (`draftBlock`): a block rewrite can still change the chosen hook
`polishBlock` and `trimScript` skip `hookLock` blocks. `draftBlock` doesn't: the "draft" brief action (line 5223) and the research-and-rewrite path (line 5308) can rewrite the hook block. Both are founder-clicked, so this isn't silent, but it's the one model path that can change the hook. A polish run can't change it, and the Writer can't move or drop it, because code places it first.
**Fix:** add the same guard at the top of `draftBlock`: `if (stabEp() && def(n).hookLock) { toast("This is your chosen hook: it stays word for word."); return; }`.

### M2 · minor · `public/index.html:2231`: part hooks are locked but never checked
A part opener's hook (from the plan's `restart` line or the model's `p.hook`) is locked (`lock:!!h`), so polish can't fix it. It never goes through `stabCites` (unsourced numbers), the fragment check or the sub-niche check. The review's check 12 does catch an unsourced number later.
**Fix:** run `h` through `stabCites(clean(h), ok)` before placing it. Optionally flag when the model's part count differs from `plan.parts.length` (today the code silently follows the model's count).

### M3 · minor · `public/index.html:2087` and `2226`: an edited hook skips the number check
`can = edited || x.pickable`: editing a hook makes it pickable even if it still holds an unsourced number. `hookMd` is placed without `stabCites`. The founder owns his words, so this is acceptable, but the card should say so. The review's check 12 catches it after writing.
**Fix:** in `pickHook`, run the server's rule (`STAB_NUM` with no `[E…]`) on an edited hook and show "This hook has a number with no kept source" before committing.

### M4 · minor · `public/index.html:2236–2238`: the bridge limit is per block, not per beat, and the flag can misfire
Bridges are capped per block. Two blocks with the same beat can each carry a full bridge, so the spec's "{{bridge_limit}} words per beat" isn't enforced across blocks. After capping, a bridge is merged into the block's md, so later passes can't tell it apart. `kept !== br` also flags a bridge that fits but contains a newline or double spaces, because `capBridge` rejoins sentences with single spaces.
**Fix:** track the bridge words used per beat key across blocks. Compare `kept` with `br.replace(/\s+/g," ")`.
Polish caps: the 6-patch, +10% and length-cap rules are unchanged, and off mode keeps the 70-word growth per patch (line 3448). In Stability mode the per-patch growth becomes the bridge limit for every patch, not only bridges: 40 by default, which is stricter than 70. That fits the spec's "bridges get their own limit". Record it in the phase report.

### M5 · minor · `public/index.html:3435` and `stabPolishRules`: contradictory polish prompt
In Stability mode the unchanged prompt still asks for "3 to 5 alternative openings", then the added rules say `return "hooks": []`. Code discards the hooks, so nothing breaks, but the request wastes tokens and gives the model conflicting instructions. Leaving the shared string untouched keeps off mode identical, which is right; the contradiction is only in Stability.
**Fix:** none required. Optionally make `stabPolishRules` say explicitly "Ignore the alternative-openings request above."

### M6 · minor · `src/hooks.ts:99`: the sub-niche check for single hooks reads the whole hook
The prompt says "name the sub-niche in every hook's first sentence". The code checks only the first sentence for founder-led hooks, but the whole text for single hooks.
**Fix:** use the first sentence of `line` for single hooks too.

### M7 · minor · `src/review.ts:9`: the comment says six code checks; there are five
`GATE` marks five checks `code`: 2, 11, 12, 17 and 20. Open placeholders are folded into check 12. `phase-4.md` correctly says five.
**Fix:** change "Six" to "Five" in the comment.

### M8 · minor · the gate misses two items from the sample's QC
Sample stage 12 flags the case's market fit ("only a US case … India") and visual rights. Neither is in the 20 checks.
**Fix:** widen check 10 to "…and whether the case fits this ICP's market", and check 15 or a note to "visual rights checked". Or record both as open.

### M9 · minor · reruns cost more than needed
"Make the hooks again" reruns the whole Story desk (the CB previews too), and "Review again" reruns Packaging (8 new titles). Everything is Haiku, so the cost is small. The second is already listed as open; add the first.

---

## The checks

1. **Spec coverage:** covered.
   - Hook Builder: 5 routes, the 10 mechanisms, PASS/FAIL on context, stakes, curiosity, connection, coherence and payoff (plus sub-niche); at least one founder-led hook with the shape example; the nested curiosity map; a length plan computed by code.
   - Stability Writer: opens on the chosen hook, locked and word for word; the coverage checklist with missing beats listed; parts with their own hooks; the bridge limit as a setting, default 40.
   - Polish runs keep the existing caps.
   - The 20-check review suggests only.
   - The comment-keyword CTA names a resource, is never "a secret", and is pending unless `dmReady`. This matches the sample, which also shows the CTA in the script with a pending note.
   - Gaps: I2 (no-case handling against the founder's rule) and M8.
2. **Off mode unchanged:**
   - `struct` and `pack` return the same object when off (`if (!patternMd) return out` / `!isStab(c)`).
   - The sample route: `stabDraft` needs `meta.stability`, and `what`, `model`, `system` and `maxTokens` are unchanged off.
   - In `updateApprovedDraft`, every change is gated on `e.stability`, and the prompt string is unchanged apart from the gated suffix.
   - `polishBlock`, `trimScript`, `writeFromDossier`, `nextBar`, `actionBanner`, the checklist (`storyChecks()` returns `STORY_CHECKS`) and the hook `KINDS` entry (`hookItems()` returns `[]`) are all off-safe.
   - `live.js` only fills `HOOKS` and `REVIEW`. The `run.ts` summaries are unchanged when `out.hooks` and `out.review` are missing.
   - `writerVoice` and ACOS aren't in the diff.
   - DESK_IDS and progress aren't touched. No migrations.
   - **Exception: I4** (the `dmReady` profile save).
3. **No remote actions:** none. No deploy, no `--remote`, no Airtable in the new paths.
4. **Prompt quality:**
   - Both new server prompts carry `stabilityRules` (stage 0 + channel rule), `TRUTH` and `PLAIN`.
   - The Writer and polish calls get `stabilityRules` through the sample route's system prompt.
   - The founder's hook rules are there in his words: hook first, one complete thought, context + stakes/FOMO + curiosity + connection, no fragments, "No hook means the reel fails", named brands, KPIs only by the platform's metric names.
   - The example hook is labelled "shape only, never to copy".
   - The sub-niche, fragment, unsourced-stakes and case-route checks are enforced by code. Founder-led format: the prompt asks for it, and code flags the set when none came back.
   - Weak spot: I2.
5. **It runs:**
   - `npx tsc --noEmit` is clean.
   - The local preview was skipped: the builder hashed every tab of 9 local episodes against ddbe589, and this QC reviewed the code paths directly.
6. **Fit with the existing code:**
   - It reuses the card pattern, the `openEditor` kinds, `commit` and History, `updateApprovedDraft`, `placeApprovedVisuals` and `requireCurrentHandoff`.
   - Small duplication: the CTA-ready matcher exists in both `review.ts` (`ctaReadyFor`) and the page (`stabResource`), and the number regex in both `STAB_NUM` and `BENCH`/`RESULT`. Both are documented as "the same rule", but they can drift. This is acceptable for now.
7. **Cost:**
   - The Hook Builder and the review are one Haiku call each (`MODEL_CHECK`, `exact: true`, so no BOOST), and the fallback is Haiku too.
   - `complete`'s inner retry only fires on an empty, cut-off answer.
   - The Stability draft uses the Writer's existing models (`MODEL_SCRIPT` = gpt-6-luna, DeepSeek fallback), 7000 tokens.
   - No Opus anywhere in Phase 4, and no retry or boost path to Opus. Real spend was $0.
8. **The 20-check gate:**
   - It's reasonable. It contains spec stage 11's 9 checks, the full 24P_02 §16 question list, the founder's hook and case rules, the CTA rule and the §12 length rule.
   - Code decides 5 checks: **2** (opens on the chosen hook word for word), **11** (only kept E-ids), **12** (no unsourced number, result or benchmark, and no open placeholders), **17** (comment-keyword CTA with a named resource, never "secret", and readiness) and **20** (the length and split half).
   - A failing code check wins. A passing code check still lets the editor's REVISE through. That's the right merge.
   - Check 20's code half checks only that a script over 3 minutes is split, not that each part is about 90 seconds. Acceptable for a short.

## Fix list for the single round
- **I1:** take `HOOKS.at` out of `stabSig`; confirm before a full redraft over the founder's edits.
- **I2:** no kept case means telling the founder before writing, and no on-mic filler; code-check that the case block carries a kept case E-id plus a "can't prove" note.
- **I3:** add kept E-ids to `proofIds` in Stability polish runs.
- **I4:** don't persist an empty `dmReady` on channels that never set one.
