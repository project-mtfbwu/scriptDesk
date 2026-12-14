# V2 P10: real end-to-end run (OAS-802), stopped at the Pattern Builder

Date 2026-12-14. Branch `v2-intelligence`. Local server (`wrangler.v2run.jsonc`), real remote AI, no Serper, no Browser binding. Episode OAS-802, "How to Sell More Without Spending More", Stability on, `research:"v2"`.

**Result: partial.** Brief, premise check, first draft, Research 1, input planner, Research 2 with the v2 web investigator, and the Dossier all ran. The Pattern Builder (desk `angle`, gate `you1`) failed four times in a row, so there is no pattern, hook, script or review. PGS was not run (same builder would hit the same wall). Total spend on OAS-802: **$0.8839**, of which **$0.7042 is the four failed Pattern Builder calls**. Sample output so far: docs/samples/v2-run-oas.md.

## How it was driven
- ICP: no D2C sheet existed; the coordinator's drafted sheet was saved with `PUT /api/icp?ch=OAS` (sheet id 5). The draft only filled 7 fields (icp, niche, sub_niche, maturity, current_existence, current_stability, stability_dependency); the ICP Reality card then filled the rest.
- `POST /api/episodes?ch=OAS` (the channel comes from the query string, not the body; sent `job:"LEAD"`, the only job values are LEAD/SELL/SCALE, no "educational" job), then `PUT .../stability {stability:true, icp:5, research:"v2"}`.
- Gates were driven in the live page (Browser pane), by calling the page's own handlers/commit from the console (`commit`, `[data-www=ok]`, `[data-startres]`, `[data-draftok]`, `[data-r1proof]`, `[data-researchdone]`, `[data-inputsend=send]`, `[data-toangle]`, `[data-dosok]`), so the History snapshots are exactly what the UI saves. HTTP-only was not viable: the page builds the History from scratch client side and runs several steps itself.

## What worked
- ICP Reality card, What/Why/How redraft, premise check (6 premises; P4 ok, 5 "needs evidence"), brief writer and the card gate (409 without a Use line) all worked. The brief honoured "niche first" and parked the broad online-seller touch.
- Research v2, end to end: 2 rounds, 9 native searches, 78 sources seen, 39 claims extracted, **19 verified**, 10 unverified, 10 inaccessible. **3 CONTRADICTS, 17 limits** (stance counts across all 39 records; 3 CONTRADICTS + 7 LIMITS among the 19 verified items). Round 2 followed up by itself on the weak spots: it chased the original source and sample of the "50% repeat within 21 days" figure (found the vendor and that other sites echo it: E010, E011), the 23% WhatsApp vs 4% email figure (E012: aggregated vendor data, own clients), and asked for contradicting evidence for low-repeat categories (E014, E015, E017). That is the "finds its own complications" item in V2-PLAN section B, working. Cost $0.1193 for the investigator (cap $0.60).
- Evidence categories are said out loud ("agency blog on D2C CAC, India", "vendor case study", "Substack analysis of 35 Indian D2C brands") and each item carries a "does not prove" line.
- Cost control: everything before the pattern was cheap ($0.18 for brief through dossier on Haiku, $0.12 of it research).

## Bugs and friction

### 1. BLOCKER: Pattern Builder always cut off at 6,000 output tokens
- File/line: `src/pattern.ts:36` (`MAX_OUT = 6000`), call at `:326` (`maxTokens: MAX_OUT, exact: true`), error at `:330`. Schema grew in P4 (idea underneath, alternative routes 3-6, who should reconsider, formulas, ladder, illustrations, 3-8 steps with 7 attributes each) while the cap only went 5000 to 6000.
- Repro: Stability + v2 episode with a normal dossier (here 31 cards cited, 19 evidence items), build the pattern. `ai_usage`: 4 rows `pattern builder`, `claude-opus-5.5`, input 16,019, output exactly 6000, $0.17 to $0.19 each. The page says "Nothing was saved and nothing was retried ... Build it again", which cannot work: it re-runs the same call with the same cap.
- I tried shrinking the input: dropped 8, then 10 of the 19 evidence items (by setting their research records to "dropped by founder" in local D1, a hand edit), same 6000 cut. So the output is schema-bound, not input-bound. The "Keep fewer research items" advice in `failWhy` (`public/index.html`, the `[no retry]` branch) does not help.
- Fix suggestions: raise `MAX_OUT` (about 9,000) and the $0.50 cap check accordingly, or split into two calls (core pattern, then alternatives/reconsider/formulas/ladder), or let a cut answer be parsed up to the last complete field. At about $0.19 per attempt the real cost of a working pattern is about $0.25 to $0.30 with a larger cap.

### 2. Research-v2 evidence cannot be rejected in the page
- `public/index.html:2399-2402` `stabKept()`: `!x.ref || ...` keeps every research-v2 item (no ref) unconditionally, and `rejectedCitations` (`:3649`) only maps skipped cards with a `ref`. `sel["evidence:E003"]="skip"` is ignored (checked: all 19 stayed kept). A demanding founder cannot drop an anecdote or an ill-fitting source (e.g. E016, an electronics CAC range filed as CONTRADICTS), and the server agrees (`evidence.ts` `rejectedEvidence` only follows refs). Needed: a Use/Skip card per research item.

### 3. Inaccessible pages cost the best sources
- 10 of 39 records were `inaccessible`, including R13 (repeat rate by category, independent study) and R14 (1,500+ Shopify stores), the two best fits for the "low-repeat categories" limit. R7 was `inaccessible` while R26 (same quote, same URL) verified, so the same page was both unreadable and readable. No Browser binding locally explains some of it, but the duplicate shows the reader/excerpt path is inconsistent. Duplicate claims across rounds (R7/R26, E010/E011 echo) are not merged.

### 4. Dossier cut off at 20,000 tokens, first attempt
- `news` desk: "Dossier was cut off at the length limit (20000 tokens)", cost $0.011, then the page's "Rerun with 2x limit" worked (6,122 words, 31 cards cited). A 6,000-word dossier is long for a 7-card-per-claim register; first-run failure is avoidable.

### 5. Prototype demo data shows in a real episode
- Research 2 "culture" cards (Fevicol ads, "Sharma ji ka beta", Ranganathan Street, Shark Tank) are static prototype seed data (`public/index.html:1030, 1171`), not output of the culture desk, and one of the 3 "reference" cards is the same kind of seed. They have text like "Block 4, fix two (photos)". I skipped them. They should not render for an episode whose desk produced nothing.

### 6. Smaller friction
- `found_while` on round-2 records is "Q1"/"Q2" (the question label), not the question text; `investigate.ts:205` stores `x.question`, which the extractor returns as a label. Register lines read "found while following up on: Q1".
- `language` (audience wording) came back empty: without Serper, native-search `language` claims did not materialise in 2 rounds. The planner also asked it as the 8th question in round 1.
- Job picker has no "educational/founder-led long-form" job: LEAD/SELL/SCALE only; LEAD makes the brief end on "book a GTM assessment call".
- Page cost/`status.cost` lags `ai_usage` while a desk runs (0.027 shown vs 0.0165 + later); use `ai_usage` for the cap.
- ICP draft produced only 7 of the 14+ fields (no pillar, journey, desire, etc.); the card still rendered. Sheet needs the Research or a second draft pass for "deep ICP".
- `POST /api/episodes` returns "Airtable isn't connected" in the body (harmless locally).

## Quality observations against V2-PLAN section B
- Acknowledges what they know: brief and the "what they already know" note start from existing ads, site and repeat buyers (good). The What/Why/How redraft still says "Many founders feel the squeeze of rising ad costs" and "The pain is real", which breaks the desire-before-pain rule; the brief writer tidied it but kept "relying only on ads makes each new sale more expensive".
- Real discovery: not reached (pattern never built). Research did surface "repeat is category-bound" (durable goods 7-18% vs consumables 22-44%, E014/E015) which is a candidate discovery.
- Own complications: yes, strongly (see "What worked"). Weak spot: E016 is mislabeled as a contradiction.
- Evidence fits the claim: mixed. Verification is genuinely word-for-word, but 12 of 19 verified items are `vendor or agency claim`; only 3 are independent research, and the strongest independent ones were inaccessible.
- Usable method, offer follows research, other routes parked: not reached.
- 600-episode cost: research v2 about $0.12, everything before the pattern about $0.18. A pattern at the current schema cannot be priced because it never completes; the failed attempts alone cost $0.70, which is the real risk at scale (no-retry design, but each manual rebuild repeats the loss).

## Update after MAX_OUT 6000 to 12000 (coordinator change)
- Cause confirmed by the coordinator: Opus thinking shared the 6000-token budget.
- I restored all 19 research records in local D1 (the pre-pruning copy), so the register again has all 19 verified items.
- Rebuild now fails earlier, with no model call and $0: `[no retry] Budget guard: the Pattern Builder could cost up to $0.79, over the $0.50 cap. Nothing ran.` (`src/pattern.ts:34` `PATTERN_CAP = 0.5`, check at `:322-323`; input trimming bottoms out at scale 0.3 and still estimates $0.79 at 12000 output tokens on Opus). `PATTERN_CAP` is a const, not env-overridable, so the run cannot continue without a code change. Needed: raise `PATTERN_CAP` to about 0.90 (or make it an env var like `RESEARCH_CAP_USD`) together with `MAX_OUT`. The two constants must move together; the P4 note "inside the unchanged $0.50 cap" is no longer true at 12000.
- Total spend still $0.8839.

## Update 2: Pattern Builder works at MAX_OUT 12000 and PATTERN_CAP 0.90; Hook Builder blocks next
- Pattern built on the first try: 8 steps, 8 flags, Opus, 10,326 output tokens, $0.2588 (all 19 evidence items back). Approved in the page (parts Use, example numbers Skip). Content is in docs/samples/v2-run-oas.md. It is good: two-numbers method built on the founder's note, limits stated, 5 parked routes, 4 reconsider lines, contradicting evidence E014/E015 cited.
- Pattern defects: the mechanism text is cut mid-sentence ("...skincare may repeat in about 45", `mechanism.text` is truncated by a char clamp in `cleanPattern`); the "Repeat rate" formula, the most important one, was removed by the no-numbers filter (it mentioned "12 months"/"2+"), leaving Blended CAC, CAC by channel, returning share, conversion rate; one reconsider line has an empty "why"; step 8 (brand recall, "slow") is marked `from: founder` though the founder only said it in one clause; the optional GTM assessment call offer was dropped because it is not in the channel CTAs (the brief and the LEAD job both say to book it, so the CTA and the brief disagree).
- **BLOCKER 2: Hook Builder always cut off.** `src/hooks.ts:37` `MAX_OUT = 4000`, call at `:206` (`exact: true`, Haiku), error at `:208`. `ai_usage`: 4 `hook builder` rows, output 4000 then 8000 (second is the retry), two clicks of "Make the hooks again" (`[data-refresh="struct"]`). Same cause as the Pattern Builder (thinking shares the budget). Fix: raise `MAX_OUT` to about 12000; cost stays under a cent on Haiku. The struct desk reports "done" with "hooks failed", and the run goes idle at gate `you3`, so nothing flags it as a failure except the text.
- Not run: hooks, writer, review, final, PGS. Total spend $1.1768 of the $2.50 allowed.

## Update 3: hooks, writer and review ran; Packaging blocks
After the coordinator's fixes (Hook MAX_OUT 12000, review 10000, mechanism clip 2400, formula filter): hooks came back (5 hooks, 4 pickable, H3 correctly unpickable: no kept case), I picked H5 ("when you open Meta Ads Manager to raise the budget, check one more number first"), a CB (founder), free asset a1, three CTA rungs (comment, follow, GTM call), 4 of 13 assets (the other 9 are irrelevant stock photos: cupcakes, pizza, soup aisle, "Team Meeting" x3). The Stability Writer wrote a 17-block script (about 1,000 words, $0.0022, gpt-6-luna). Four `[confirm: ...]` marks were left in the draft; "Send to Final" refuses scripts with them, so I resolved them by hand (removed unsourced lines, one made honest: "I don't have a source for how long it takes"). Script and review are in docs/samples/v2-run-oas.md.

**BLOCKER 3: Packaging (finalize) always cut off.** `src/finalize.ts:23` `MAX_OUT = 3000`, call at `:120` with `exact: true` (so the page's 2x/3x "Rerun with bigger limit" buttons cannot raise it, and they are offered anyway), error at `:122` "Finalize's answer was cut off. Run Packaging again." `ai_usage`: 4 `packaging (finalize)` rows, output 3000 (and one 4423 on a boosted try, still cut). Fix: raise `MAX_OUT` to about 10000 (Haiku, under a cent) and drop `exact` or honour the boost. The run is at desk `pack` (progress 28), failed. Hand-written titles/thumbnails are not possible from the API, so Final is not reached.

Script quality observations (V2-PLAN B):
- Acknowledges what they know: yes, hook and block 2 start from what they run. Method usable: yes (repeat rate, blended CAC by channel, bank reconciliation, category check, timed follow-up, site step, own-baseline test, quarterly recall) with where-it-breaks and two paths.
- Discovery: weak. "Two numbers before budget" is a sound method but not a surprising insight; the category-dependence of repeat (E014/E015) is the nearest, and the script hedges it as "vendor commentary".
- Complications found: yes (limits block, thin traffic, one-time categories, attribution).
- Evidence-fit: the script cites only E005 (not tagged), E007, E013, E014, E015; the strongest research (E001, E002, E010, E012) never reached the script. The review's own checks 11 and 12 flag untagged claims. The writer cites vendor commentary honestly.
- Offer follows research: partial. CTAs are the comment keyword (flagged "pending", resource not ready in the profile), follow, and the GTM call (link pending); the brief says LEAD but the pattern dropped the call, then the structure re-added it as a CTA rung.
- Other routes parked: 5 routes exist in the pattern; none was parked as an episode in this run (the Park button was not used).
- Review: 10 of 20 checks REVISE: nested curiosity before the method (8), the why of the mechanism (9), no named case (10; honest, none found), untagged claims and numbers (11, 12), self-test metric homes (14), provider checklist (16), CTA pending (17), 18 and 20 as listed in the sample. No revision pass was run.
- Cost: pattern is the only expensive stage ($0.26 per good build); everything else is under $0.15 in total apart from research ($0.12). With no failed attempts the episode would have cost about $0.55.
- Total spend $1.2122 of $2.50. PGS not run.
