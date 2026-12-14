# Stability pipeline: build brief for every agent

You are one of two agents per phase: the **Builder** (implements the phase and commits it) or the **QC** (checks it and reports). The founder will QC all six phases at the end. **Do not loop:** each phase gets one build, one QC, and at most one fix round. Whatever is left goes into the phase report as "open".

## Read first (in this order)
1. `docs/prompts/stability-pipeline.md` (v0.3): the stage prompts. **The spec.**
2. `docs/samples/amazon-image-formula-walkthrough.md`: what each stage should produce, by example.
3. `docs/prompts/source/` holds the founder's canonical docs. They outrank everything else:
   - `24P_Stability_Thinking_Existence_Formula.md`
   - `24P_Headline_Intelligence_Formula.md`
   - `24P_01_Headline_Handoff.md`
   - `24P_02_Script_and_Stability_Handoff.md`
4. `docs/HANDOFF.md`, `docs/workers.md`, `docs/script-structure.md`: how Script Desk works today.
5. Earlier phase reports: `docs/build/phase-*.md`.

## The app (Cloudflare Worker `oas-script-desk`)
- **Backend:** `src/*.ts`.
  - Desks are in `desks.ts` (stage 1), `desks2.ts` (struct / news / pack), `desks3.ts` (assets), `teach.ts` (first draft), `www.ts`.
  - `run.ts` runs one desk. `workflow.ts` is the episode run (Cloudflare Workflows), which stops at the "you…" desks.
  - `api.ts` holds the routes. `lens.ts` holds the per-channel thinking. `ai.ts` handles model calls through AI Gateway. Search is `serper.ts`; page reading is `reader.ts`.
  - Memory: `memory.ts`, `journey-memory.ts`, `library.ts` (Vectorize `REFS`).
- **Page:** `public/index.html` (one large file; the Writer runs in the page: `updateApprovedDraft`, `writerVoice`, `ACOS`) and `public/live.js`.
- **Data:**
  - D1 `oas-script-db`: tables `channels` (profile JSON), `episodes` (meta JSON, progress = index into DESK_IDS), `desk_outputs`, `run_events`, `ai_usage`.
  - R2 `FILES`: `episodes/<key>/history.json` holds the founder's History, picks and edits.
- **Models:** see `wrangler.jsonc` vars. Opus is `anthropic/claude-opus-5.5`.

## Hard rules
1. **Stability mode only.** All new behaviour switches on per episode (`meta.stability` true) or lives in new screens. When it's off, every existing episode, desk, prompt and screen behaves **exactly** as before. Old OAS and PGS episodes must not change.
2. **Never reorder or insert into `DESK_IDS`, and never renumber `progress`.** Put Stability behaviour inside existing steps, or in new standalone routes and screens. If a phase truly needs a new run step, append it in a way that doesn't shift existing indices, and explain why in the report.
3. **Migrations are add-only.** New tables or columns only: `migrations/0013_…` onwards. No UPDATE or DELETE of existing rows.
4. **Nothing remote.**
   - No `wrangler deploy`.
   - No `--remote` D1 or R2 commands.
   - No Airtable writes.
   - No writes to live episodes.
   - Test locally: `npx wrangler d1 migrations apply oas-script-db --local`, and `npx wrangler dev --local --port 8787` (or the preview "script-desk" in `.claude/launch.json`).
   - There is no `.dev.vars` (no Serper or Airtable keys locally). Code must degrade gracefully when keys are missing, as it already does.
   - The AI binding may call real models, which costs real money. Keep real model calls to what is needed: **at most about $1 a phase**.
5. **Typecheck must pass:** `npx tsc --noEmit`, with no new errors versus the start of the phase. Note any pre-existing errors in the report.
6. **Founder's content rules go into every new prompt:**
   - Truth: no invented facts, quotes, cases or results, and label the evidence type.
   - Audience as protagonist; no credentials on screen.
   - Optimistic stance (never fear-led).
   - The founder's own method and wording outrank the AI's.
   - ACOS stays unchanged.
   - Plain American English.
   - OAS sells aggressively by default; PGS is a knowledgeable friend (Friends + HIMYM).
   - The shared rules block is stage 0 of the spec.
7. **The UI uses plain words**, in the style of the existing page. Reuse the existing card patterns (Use / Skip / edit, comments, History) and don't invent new design systems.
8. **Keep code in the codebase's own style:** one-job workers, small files, comments explaining why.
9. **Git:** this folder is its own repo, on branch `stability-pipeline`. Builder: commit at the end of the phase, then again after the fix round. End every commit message with:
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
   Never push. Never touch `backups/`.

## Builder: deliverables per phase
- The code, the migration if any, and the prompts (taken from the spec, adapted to the code).
- `docs/build/phase-N.md`:
  - what was built
  - files changed
  - how Stability mode switches it on
  - how to test it locally (steps)
  - what you tested and the result
  - typecheck result
  - real model spend
  - **open** items
  - any deviation from the spec and why
- Commit: `Phase N: <title>`.

## QC: checks per phase (report only; never edit code)
Write `docs/build/phase-N-qc.md` with findings ranked most severe first. Each finding gets a severity (**blocker / important / minor**), the file and line, what's wrong, and the fix. Check:
1. **Spec coverage:** every item in this phase's scope (below) against `stability-pipeline.md` and the founder sources.
2. **Off-mode unchanged:** read the diff (`git diff <prev phase commit>..HEAD`). Does any path change behaviour when `meta.stability` is off? DESK_IDS order and progress untouched? Migrations add-only?
3. **No remote actions:** no deploy, no `--remote`, no Airtable writes in code paths that run without an explicit founder action.
4. **Prompt quality:** do the new prompts carry the stage-0 rules, the evidence labels and the founder's channel rules? Any invented examples presented as facts?
5. **It runs:** typecheck; apply the local migration; start local dev; read-only checks of the new routes and screens.
6. **Fit with the existing code:** reuse, style, no dead code, no duplicated logic.
7. **A verdict:** PASS, or FIX (list only blockers and important items for the single fix round).

## Phase scope

**Phase 1: ICP Library + Stability mode + ICP Reality card**
- D1 table `icp_sheets`: channel, name (sub-niche), fields JSON (the 25 fields of formula §3, each with `value` + `status` from founder / hypothesis / observed once / observed repeatedly / verified, plus optional evidence), language, timestamps.
- `src/icp.ts`: the ICP sheet drafter (spec stage 1, Haiku, from the founder's description; nothing saved until Save), plus CRUD helpers.
- API: list, get, save, draft and delete sheets per channel. Save `meta.stability` and `meta.icp` (sheet id) on an episode.
- Page:
  - Channel profile gets an **ICP Library** section (list, draft from description, edit fields with status badges, save, delete).
  - The episode gets a **Stability mode** switch (off by default) and an ICP sheet picker.
- The Brief step, in Stability mode only: also produces the **ICP Reality card** (spec stage 3) as Brief cards the founder can Use / Skip / edit, approved at the existing "Your brief" stop.
- Brief writer (`briefwrite.ts`), in Stability mode with the card approved: adds the sections *Where they stand*, *What they already know and do*, *The gap we think exists* (spec stage 4 headings; the full research-question list comes in Phase 2).
- Seed nothing into the live DB. For local testing, create two OAS sheets ("Indian brand owner on Amazon.in", "Furniture showroom owner") in the **local** DB only.

**Phase 2: Brief research questions + research upgrades** (Stability mode only)
- Brief: "What research must answer" (5–8 questions, each tagged with an evidence type), spec stage 4.
- ICP sheet researcher (spec stage 2) as a "Research this ICP" action on a sheet: owner vs customer kept separate, statuses upgraded, `language` list, conflicts.
- Scouts:
  - every item gains `evidence_type` + `proves` + `doesnt_prove`
  - `buyer` separates the owner and their customers
  - `case` becomes the Case hunter (5a: tiers, classes implementation / reported / tested, fit score, "none" instead of a stand-in)
  - `official` adds the KPI desk output (5b)
  - `data` becomes Mechanism research (stage 6)
  - `counter` covers limits
- Evidence IDs (E001…) on the episode's evidence register. The script's citation tags can reference them (keep the existing F/C tags working).
- The source registry (spec section) becomes the scouts' tier guidance.

**Phase 3: Pattern Builder** (Stability mode only)
- Spec stage 7, on Opus. It runs **after** research. In Stability mode, put it in an existing step after the research desks (for example the Angle step, approved at the existing "you1" stop). Its output shows as an approvable pattern table (steps with what / why / how / example / evidence / measure / fails_when, plus self-test, worksheet, pro checklist, DIY, commercial).
- The founder's own method (from the episode context, notes or Brief) is built on, never replaced.
- In Stability mode the old pre-research `teach` draft must not drive the script. Decide the cleanest way (skip it, or reduce it to a short "what they already know" note) and document it.
- Later stages read the approved pattern.

**Phase 4: Hooks, Stability Writer, QC desk** (Stability mode only)
- Hook Builder in Structure (spec stage 8 plus the Hook Builder mechanisms): 5 hooks with PASS / FAIL checks, the founder-led interest format, the nested curiosity map.
- Writer (in the page), Stability spine (spec stage 9):
  - opens on the founder's chosen hook word for word
  - covers the coverage checklist
  - follows the length plan (more than 3 minutes → parts of about 90 seconds)
  - context bridges get their own word limit (a setting, default 40 words per beat)
  - polish runs keep the existing caps
- New QC review (spec stage 11) that compares against approved examples (journey memory) and reports PASS / REVISE per check. Suggest only.

**Phase 5: Headline Intelligence Desk**
- A new channel-level screen with the 6 modes (formula §7; spec section H). Reads Airtable rows through the existing integration (read only), the ICP sheets, and approved / rejected headlines.
- Candidates carry the full intelligence record (formula §9) and are saved to D1 `headline_candidates` with status Discovered → Research required → Researched → Founder approved → Script production.
- "Develop this episode" creates a new local episode carrying the record (Stability mode on).
- Airtable write-back only behind an explicit founder button. Never during testing.
- Packaging (`pack`) in Stability mode = **Finalize** mode, following the headline handoff (spec stage 12), not the old 7 fixed styles.

**Phase 6: Reuse libraries + page cache + learning loop**
- D1 tables `evidence_items`, `case_library`, `pattern_library`, `metric_library`.
- Approved and rejected hooks and founder before/after corrections are stored by extending the existing journey memory (Vectorize `REFS`), not a new store.
- Desks check the libraries before searching.
- `reader.ts` caches opened pages in R2 by URL and date.
- Freshness flag on facts older than the window (a setting, default 6 months).
- Learning loop (spec stage 13): after an episode is approved, propose ICP sheet updates for the founder to approve.
