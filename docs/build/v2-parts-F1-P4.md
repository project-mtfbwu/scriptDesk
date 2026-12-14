# V2 parts F1, P3, P2, P4: what was built

Branch `v2-intelligence`. Commits: F1 `b7a53e6`, P3 `2a05b92`, P2 `618f8ed`, P4 `3b8b9b9`. `npx tsc --noEmit` passes after each. No migrations, no deploy, no remote calls, no real model calls.

## F1: the slots
- `src/channelplan.ts` (new): `DEFAULT_PLAN`, `planOf(ch)`, `planText(ch)`, `cleanOffers`, `offerLine`. Channel profile JSON gains `logline`, `pillars[3]`, `offers[]` (`name, tier free|course|paid, price, solves, ready, status`), `exclusions[]`. Saved through `PUT /api/channel` (`api.ts`); `GET` returns the plan merged over the defaults. Profile form (`public/index.html` `editProfile`) has four new fields; one offer per line: `name | tier | price | solves | ready | provisional`.
- `src/icp.ts`: seven new `ICP_FIELDS` in group "Deep ICP": `pain_logline, pillar, desire_intensity, exposure, budget, buying_motivation, decision_journey` (one thought per line). Sixth status `commercial` (needs a note as evidence; `isLocked()` makes research and the learning loop skip it, like `founder`). The sheet editor reads fields from the server, so no editor change was needed.
- `MODEL_RESEARCH` in `wrangler.jsonc` and `worker-configuration.d.ts` (unused until P6). `meta.research` "v1"|"v2" is saved by `PUT /episodes/:key/stability` (`research` body key) with a small select in `stabilityBar`. No behaviour reads it yet.
- `channelText()` is deliberately NOT changed (it would change off-mode prompts). Stability prompts add `planText(ch)` instead.

## P3: card, gate, niche-first
- `icp.ts` `CARD_FIELDS`: new rows `pillar`, `journey` (3-5 steps from `decision_journey`), `start` (headline or solution-first). `stabilityCard` (`desks.ts`) passes `planText`.
- `briefwrite.ts`: `writeBrief` throws `CardGateError` (route returns 409 with `CARD_GATE_MSG`) in Stability mode unless at least one card line is marked Use. UI: the Write/Rewrite brief buttons are disabled with a callout until then. "Approved" = at least one line kept (my reading of open question Q3).
- `review.ts`: check 4 reworded to "serves the target niche first; one light broad framing allowed"; check 10 case-fit half now "says where the case comes from and why the move transfers" (a foreign or other-category case is fine; the niche must still be served first). The PGS rows were untouched.
- `hooks.ts`: both prompts ask at least one hook to acknowledge what they already know. `stabilityRules` gained the "desire before pain, never 'are you struggling'" line (all Stability prompts).

## P2: deep ICP prompts
- `draftSheet` (`icp.ts`) describes and fills the seven fields (journey = founder only if the founder said it, else hypothesis; maxTokens 5000 to 6500). `researchSheet` (`icpresearch.ts`) searches for wording of each journey step and may give a line evidence only with a real quote. "People also ask" counts as a lead only. Drafter and researcher callers pass `planText` (`api.ts` `chPlanText`).

## P4: Pattern Builder (`pattern.ts`)
New optional `Pattern` fields: `idea_underneath {concepts, taught}`, `alternative_routes [{route, headline, why_separate}]`, `who_should_reconsider [{who, why, evidence}]` (no kept evidence id = shown as "our conclusion"), `formulas [{name, formula}]` (code drops any with a digit, %, target or benchmark word), `commercial.ladder {free, course, service}` (course and service must be ready catalog offers of that tier, else dropped and flagged). `offerLines()` now also reads the F1 catalog objects. `MAX_OUT` 5000 to 6000, inside the unchanged $0.50 worst-case cap (inputs trim to fit); watch for cut-off answers (known Phase 3 risk).
- Parking: `parkRoute()` in `headlines.ts` plus `POST /api/episodes/:key/parkroute {index}` create a Discovered candidate (mode discover, `separate_episode` set, idempotent per episode and route). Page: "Other routes to the same desire" list with "Park as episode"; not part of the approval signature.
- Cards (Use/Skip/edit): Offer ladder, The idea underneath, Who should reconsider, Our formulas.

## Provisional defaults for the founder to confirm
All in `src/channelplan.ts` `DEFAULT_PLAN` (shown as provisional until edited; offers per line while the word `provisional` is on it):
- OAS logline; pillars: FOMO and the changing online world / Sell better online / Online PR and repeat purchases; exclusions (no guaranteed sales, no fake urgency or fear).
- OAS offers (H2 prices from V2-HANDOFF section 9): Courses from ₹1,499; Course bundle ₹3,999; Campaign Blueprint ₹20,000; Campaign Run ₹55,000; Product Launch Kit ₹49,000; Lead Gen Launch Kit ₹64,000; Stay Visible ₹29,000 a month; Instagram Brand & Video Ads ₹59,000; plus a free resource by comment DM. All marked ready.
- PGS logline; pillars: Aspiration / Future stability / Show-off and recognition; exclusions; offers: PurpleCourses ₹999 to ₹4,999, Full course from ₹14,999, PurplePremium (price not set), free resource.
- "Ready" for every offer is an assumption.

## Not done / caveats
- `public/index.html` was edited directly. It has diverged from `docs/script-desk-prototype.html`, and `npm run build` / `npm run dev` / `npm run deploy` overwrite it from the prototype, which would wipe all Stability UI. Do not run them on this branch until that is reconciled (pre-existing, not new).
- No UI run or real model call was made; `cleanPattern` was smoke-tested with a throwaway script. The page edits are type-unchecked JS.
- `decision_journey` is one text field with one status, not a status per step (the spec said "each with a status").
- The sheet editor is longer by seven fields (Phase 1 open item 5).
- Existing sheets have no deep fields until redrafted or researched; the card then says "no journey on the sheet yet".

## For the P6 research agent
- Evidence a desk can use: `Register` items (`evidence.ts`: `id` E###, `kind`, `ref`, `source`, `finding`, `status`); the Pattern and Hook Builder only cite ids in the kept register built by `stabDossier(c, sn, dat, fa?.facts)` (`desks2.ts`). New research must land in that register, or it cannot be cited.
- Pattern reads: `approvedResearchBrief`, `stabDossier` text and register, Case hunter rows (`c.get("case").mentions.rows` plus `hunter.none`), KPI rule (`c.get("official").kpi.decision_rule`), counterarguments (`c.get("counter")`), `dossierMd`. Output is `c.get("angle").pattern`.
- Brief research questions: `researchQuestions()` and `QUESTIONS_HEADING` in `stability.ts`; the brief writes "- question → evidence type".
- Audience wording for ICP sheets: field keys `audience_language`, `distribution`, `decision_journey`; `language[]` on the sheet; evidence shape `IcpEvidence` (`icp.ts`).
- `meta.research` is "v1" or "v2" (`getEpisode(...).meta.research`); `env.MODEL_RESEARCH`. `ai.ts` `costOf` ignores `server_tool_use`; P6 must add $0.01 per `web_search_requests` itself.
- Channel plan for prompts: `planText(c.ch)` and `planOf(c.ch)`.
