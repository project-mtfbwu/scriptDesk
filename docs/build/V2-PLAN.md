# Script Intelligence V2: decisions and build plan

Date: 2026-12-14. Branch: `stability-pipeline` (Phases 1–6 built locally, not deployed).
Scope: OAS and PGS only. Nilmek is context, not a build target.
Status: **plan only.** Nothing here is built. Each part waits for the founder's go.

The hard rules in `BUILD-BRIEF.md` still apply: Stability mode only, never reorder `DESK_IDS`, add-only migrations, nothing remote, typecheck passes, about $1 of real model spend per part.

---

## A. What we decided in this conversation

1. **The pipeline is ~90% there.** The founder tested a local-build script. V2 is about the last 10%, not a rewrite.
2. **Of the 31 "gaps" from the ChatGPT specs, most already exist in code.** Built: Stability & Existence, ICP sheets (30 fields, 5 evidence statuses), ICP Reality card, Headline Desk (6 modes), Airtable sync, Pattern Builder, hooks, DIY, decision rules, length plan, 20-check review, learning loop, libraries, page cache, swappable models, worked-number illustrations (Phase 4b).
3. **The one real technical gap is research depth.** Today every desk does one pass: Haiku writes up to 4 queries, the desk opens 4–5 pages and reads only 2,500–4,000 characters of each, and nothing follows up on what it found (`desks.ts` `search()`). Research 2 only digs deeper when the founder gives it direction.
4. **Free data is thrown away.** Serper returns "People also ask" and related searches with every query; `serper.ts` keeps only the organic results.
5. **ICP is per channel and deep.** Sub-niche sheets are researched once and reused. They gain: pain-point logline, desire pillar, desire intensity, exposure, budget, buying motivation, decision journey. "Where they hang out" exists (`distribution`, `audience_language`).
6. **The episode card stays thin.** It picks a sheet, one pillar, one desire, one gap, one method, plus the decision journey narrowed to this episode.
7. **Niche first, broad as a subtle touch.** The episode's targeted niche is its North Star: the hook, the ICP, the case and the method are built for that niche. After that, a light touch across the script (a line or a framing) lets a broader audience take the principle with them. A case from another category is fine if the script says where it comes from and why the move transfers. ⚠ Today's review check 4 ("couldn't fit any other niche unchanged") and the case-fit rule in check 10 penalise even that touch. P3 rewords them: the niche must be served first; a transferable framing is allowed, not penalised.
8. **Desire before pain.** A condition is a pain point only when it blocks an active desire. Solution-first is allowed: start from what an offer makes possible, then find who wants it.
9. **The CTA comes from the research, not from what we sell.** It's picked from the channel's offer catalog, and there is always a no-purchase path (check 16).
10. **Research is judged before the script.** The Dossier stop already does this.
11. **The cuts are deliberate.** Things the founder called, or we agreed were, micro-management: the per-episode concept selector, the 14-switch console, the big benchmark, skills folders, depth modes, the 30-field Airtable sync.

## B. What the founder expects ("100/100")

- **It acknowledges what they know.** The script starts from what the ICP already knows and has achieved, never "are you struggling".
- **It has a real discovery.** At least one insight a smart owner didn't already know (e.g. "desire and purchase confidence are different").
- **It found its own complications.** Research followed up by itself and surfaced at least one finding that limits the argument (e.g. the 42% of carts abandoned while just browsing).
- **The evidence fits the claim.** The source proves what the line uses it for, and its category is said out loud.
- **There's a usable method.** A framework, a DIY section, KPIs they can compute, and who should reconsider.
- **The offer follows the research.** The CTA matches what the research pointed to.
- **Other routes become episodes.** Alternative solutions are parked as future episodes, not crammed in.
- **It's affordable at 600 episodes.** We know the cost per episode before scaling.

---

## C. Phases

The founder's way of working: high-level idea → foundation → fill the parts → build part by part, touching nothing else.

| Phase | What | Build? |
|---|---|---|
| 0. Homework | Answer the unknowns. No code. | No |
| 1. Foundation | The data slots every later part fills: fields, flags, one model variable. No new behaviour. | Yes, one part |
| 2. Parts | One part at a time, each its own build + QC + one fix round. | Yes, 5 parts |
| 3. Proof | Real test on real headlines; the "Where this came from" panel. | Yes, 2 parts |
| 4. Later | Only if Phase 3 says it's needed. | Decide after the test |

### Phase 0: Homework (no build)

| # | Question | Who | Why it blocks |
|---|---|---|---|
| H1 ✅ | Can our AI Gateway route a model's native web search? What does it cost? | Done 2026-12-14 (see H1 result below) | Decides how P6 is built |
| H2 | The current OAS and PGS offer catalog with prices | Founder | P1. The docs say the prices quoted were only "previously discussed" |
| H3 | The three desire pillars per channel, in the founder's words | Founder (draft exists in the specs) | P1, P3 |
| H4 | 3 test headlines: 2 OAS, 1 PGS. Suggested: "How to Sell More Without Spending More", "Where Should Your Next Marketing Rupee Go?", "Which Marketing Master's Moves Your Career Forward?" | Founder | P10 |
| H5 | Save the ChatGPT research and script for those headlines as reference files | Founder | P10 |

#### H1 result (2026-12-14)

**Answer: yes, Claude's native web search works through our existing AI binding and Unified Billing, with no new keys or accounts.**

- **Docs:** Cloudflare's AI Gateway docs (unified billing, Worker binding methods, the Aug 2026 changelog) don't mention provider tools either way. The question could only be settled by a test.
- **The test:** a throwaway local Worker (`wrangler dev`, the same account and `default` gateway) called `env.AI.run("anthropic/claude-haiku-5.5", { messages, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 2 }] }, { gateway: { id: "default" } })`. The request shape is the same one `ai.ts` already sends.
- **What came back:**
  - The answer had the parts expected from a working search: `server_tool_use` → `web_search_tool_result` → text, and usage reported `server_tool_use.web_search_requests: 1`.
  - It returned 6 result URLs, including the Baymard cart-abandonment page, plus an answer that named its source.
  - It also noticed that some sites cite a different figure (58%) on its own. That is the kind of complication we want.
- **Why we still verify:** it wrote "roughly two in five" instead of the page's exact figure. Our own page reader and verbatim-quote check stay in front of anything that reaches the Dossier.
- **Cost seen:**
  - Each search pulls in about 14,000 input tokens of results, plus the search fee. Anthropic lists $10 per 1,000 searches; Unified Billing passes provider prices through, plus a 5% fee on credit purchases.
  - Haiku: about $0.01 for the search plus about $0.002 for tokens, so about $0.012 per search.
  - Opus: about $0.01 plus about $0.06, so about $0.07 per search.
  - The probe ran twice, so total spend was under $0.03.
- **Not confirmed:** whether the AI Gateway log shows the $0.01 search fee. `costOf()` in `ai.ts` ignores `server_tool_use`, so P6 must add $0.01 × `web_search_requests` to `ai_usage` itself.
- **Not tested:** Anthropic's `web_fetch` tool (no fee beyond tokens, per Anthropic). OpenAI's Responses API was not needed, since the binding accepts the Anthropic shape we already use.

**Effect on P6:** the investigator is Claude with `web_search` through the existing binding. Haiku runs rounds by default; Opus is optional for "War Room" depth. Serper stays as the fallback and for "People also ask". No OpenAI key or new provider is needed.

---

### Phase 1: Foundation

**F1. The slots** (one build)

| Slot | Where | Notes |
|---|---|---|
| Channel profile: `logline`, `pillars[3]`, `offers[]` (name, tier free / course / paid, price, what it solves), `exclusions` | Profile JSON (no migration), channel profile screen, `channelText()` | |
| ICP sheet fields: `pain_logline`, `pillar`, `desire_intensity`, `exposure`, `budget`, `buying_motivation`, `decision_journey` (5–8 thoughts, each with a status) | `ICP_FIELDS` in `icp.ts`, the sheet editor | Fields only. The drafter and researcher learn them in P2. |
| Sixth evidence status (after founder, hypothesis, observed once, observed repeatedly, verified): `commercial` (our inquiries, sales calls, conversions; set by the founder with a note) | `ICP_STATUS`, `NEEDS_EVIDENCE` | |
| `MODEL_RESEARCH` variable and an episode flag `meta.research = "v1" \| "v2"` (default v1) | `wrangler.jsonc`, `env.d.ts`, the Stability switch area | No behaviour yet |

**Done when:** you can type the new fields, save and reload them, and every existing episode and sheet behaves exactly as before.
**Verdict: DO.** Everything else plugs into this.

---

### Phase 2: Parts (one at a time)

**P2. Deep ICP drafting and research**
- **What:** the ICP drafter and researcher fill the new fields. The researcher looks for evidence of the decision journey (real wording from forums, comments, "People also ask"), never invents it.
- **Files:** `icp.ts`, `icpresearch.ts`.
- **You'll see:** for "D2C founder running ads", a sheet with a pain-point logline, the pillar "Sell better online", and a 7-step decision journey. Each step is marked hypothesis or observed, with quotes where found.
- **Cost:** one sheet ≈ cents on Haiku; Opus "deep" is optional.
- **Verdict: DO.**

**P3. Episode card + broad-audience rule**
- **What:**
  - The card gains: pillar, a 3–5 step journey for this episode, and a solution-first start (begin from an offer or outcome instead of the headline).
  - In Stability mode the card must be approved before the Brief writer runs. Today it's used only if kept (`briefwrite.ts`), so it can be skipped silently.
  - Review checks 4 and 10 change to "broad lesson, named example, say where the example comes from, the move is transferable".
- **Files:** `icp.ts` (card), `briefwrite.ts`, `review.ts`, `hooks.ts` (it reads the journey for the "acknowledge what they know" hook).
- **You'll see:** hooks like "You probably already know ads, content and your website matter. Which one deserves your next rupee?" A fashion case passes review when the script frames it as a principle.
- **Verdict: DO.** The gate change matters most: without it, the broad decision fails review.

**P4. Pattern prompt pass**
- **What:** additions to the Pattern Builder prompt and record. No new screens; everything is an editable field on the existing pattern card.
  - `idea_underneath`: 1–2 concepts (e.g. uncertainty reduction), stated or taught implicitly. This replaces the concept selector.
  - `alternative_routes`: other solutions for the same desire. "Park as episode" saves one as a Discovered headline candidate, reusing the existing `separate_episode` code.
  - `who_should_reconsider`: next to `fails_when`.
  - KPI business formulas (revenue per visit, contribution profit), labelled "our formula", never with a target number. Platform metric names stay as they are.
  - The commercial block picks free / course / paid from the channel's `offers`, and only one the research supports.
- **Files:** `pattern.ts`, `desks.ts` (KPI desk wording only).
- **Verdict: DO.**

**P6. Research engine v2** (the main build)
- **What:** in Stability mode with `meta.research = "v2"`, the Mechanism, Case and Counter desks use an investigator:
  1. **Round 1:** Claude (`MODEL_RESEARCH`, Haiku by default) searches with the native `web_search` tool through the AI binding (confirmed in H1), guided by the brief's research questions. If the tool call fails, it falls back to the Serper loop.
  2. **Follow-up:** it lists what's still unproven, surprising or contradicting, and runs follow-up searches. At most 2 rounds by default, with a cost cap per desk.
  3. **Verification by our code:** `reader.ts` opens every URL it cites, reading the 2 best sources up to about 12,000 characters. The existing verbatim-quote, "proves / doesn't prove" and E-id checks run unchanged. Anything not confirmed on the page stays a lead.
  4. **Research log:** questions, rounds and sources, saved with the desk output.
- **Files:** a new `investigate.ts` (one job), small hooks in the 3 desks, `ai.ts` (prices), `serper.ts`.
- **Also in this part:** `serper.ts` keeps "People also ask" and related searches (free), passed to the Pain and Buyer scouts as audience wording.
- **You'll see:** a Dossier where at least one item says "found while following up on …" and at least one complication, with the trail visible.
- **v1 stays exactly as today.**
- **Verdict: DO.** This is the 10%.

**P7. YouTube comments as audience wording**
- **What:** for the top 3 niche videos, read top comments as observed language. Needs your existing optional `YOUTUBE_API_KEY`.
- **Verdict: LATER.** Do it only if P10 shows audience wording is still thin after "People also ask".

---

### Phase 3: Proof

**P9. "Where this came from" panel**
- **What:** on Final, read-only. Each block maps to its hook, E-ids, pattern step, illustration or founder edit, plus the cost of each desk from `ai_usage`. No model calls.
- **Verdict: DO.** It's cheap, and it's how you'll see where a weak script went wrong.

**P10. The test**
- **What:** 3 headlines × 3 systems: v1, v2, and the ChatGPT reference.
- **Scored with:**
  - the 20 review checks;
  - your 1–5 rating on discovery, evidence fit, usefulness and commercial fit;
  - the real cost per episode.
- **Pass:** v2 beats v1 on discovery and contradictions, matches or beats ChatGPT on evidence fit, and has no unsupported claims at a known cost.
- **Verdict: DO.** This is the gate before deploying or scaling.

---

### Phase 4: Later (decide after P10)

| Item | Verdict | Why |
|---|---|---|
| Standalone "Research this question" route (no episode) | LATER | Useful, but only once v2 is proven. It reuses `investigate.ts`. |
| YouTube comments (P7) | LATER | Only if wording is thin |
| 6 Airtable fields (pillar, exact ICP, active desire, missing knowledge, validation status, research confidence) | LATER | Write-back already exists behind a button |
| Short card for all 600 headlines in a batch | LATER | Cheap (Haiku, no search), but only after the card is proven |

---

## D. Not doing (overkill or already covered)

| Proposal | Verdict | Reason |
|---|---|---|
| Concept selector (Keep / Background / Exclude × 6 per episode) | OVERKILL | One editable `idea_underneath` field instead (P4) |
| 14-switch module console (Gap 29) | OVERKILL | The modules depend on each other. The v1/v2 flag is the one comparison needed. |
| 20-episode × 5-system blind benchmark | OVERKILL | 3 × 3 in P10 |
| Skills folder tree, 13 R2 files per run | OVERKILL | Prompts live in the desks; outputs are already saved per desk |
| Four research depth modes | OVERKILL | One round cap plus a cost cap |
| Model control center screen | COVERED | `MODEL_*` variables plus AI Gateway fallback; `MODEL_RESEARCH` is added in F1 |
| Separate Research Desk app | OVERKILL | The Dossier stop already approves research before the script; standalone route later |
| 30 pain-point fields per Airtable row | OVERKILL | 6 fields, later |
| DataForSEO, Trends, X, Instagram, Search Console, 50-source watchlist | IGNORE for now | "People also ask" first; revisit with P10 data |
| Combined priority score in Airtable | IGNORE | No performance data yet |
| MCP authorization (Gap 27) | IGNORE | No external assistant needs access |
| 20-point pre-production audit screen | COVERED | The 20 review checks plus approval gates; P3 adds what's missing |
| Nilmek channel | IGNORE | Context only |

## E. Build order

H1–H5 → F1 → P2 → P3 → P4 → P6 → P9 → P10 → decide Phase 4.

One part per build. Each part: build → QC → at most one fix round → founder check, the same as Phases 1–6. A part touches only its listed files.
