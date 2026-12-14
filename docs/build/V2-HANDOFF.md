# Script Intelligence V2: full handoff

**For:** the founder, to analyse before the next step; also any assistant or builder picking this up.
**Date:** 2026-12-14. **Branch:** `stability-pipeline` (local only, never pushed, not deployed).
**Companion file:** `docs/build/V2-PLAN.md`, the short build checklist. This file is the full reasoning behind it.
**Status:** analysis and planning only. Homework H1 is done; H2–H5 are with the founder. **No application code has changed.**

---

## 0. How to read this

| Section | Answers |
|---|---|
| 1 | Where the system stands today |
| 2 | What came in from the ChatGPT brainstorms |
| 3 | What the code actually does, with file evidence |
| 4 | Every decision made, and who made it |
| 5 | H1: does native web search work in our Cloudflare setup? |
| 6 | All 31 gaps mapped to built / part / later / dropped |
| 7 | The build plan, part by part: what, why, files, what you'll see, done when, cost, risk |
| 8 | What we are not doing, and why |
| 9 | Your homework (H2–H5), with templates to fill |
| 10 | Risks and unknowns |
| 11 | Rules every build follows |
| 12 | Questions worth your analysis before F1 |

---

## 1. Where the system stands today

**Script Desk** is a Cloudflare Worker (`oas-script-desk`). Its parts:
- **D1** holds episodes, desk outputs, ICP sheets, headline candidates, the libraries and the cost ledger.
- **R2** holds history, finals, the page cache and memory. **Vectorize** holds references and journey memory.
- A **Workflow** runs the desks in order. **Browser rendering** reads pages. **AI Gateway** reaches Claude and OpenAI through Unified Billing; DeepSeek runs on Workers AI.

**Two modes per episode:**
- **Off (classic):** the pipeline described in `docs/HANDOFF.md`. Brief → First draft → Research 1 → Anjay input → Research 2 → Dossier → Story → Assets → Script → Final.
- **Stability mode** (`meta.stability`, built in Phases 1–6 on this branch): the same steps, with deeper thinking inside them.

**What Phases 1–6 built (Stability mode only):**

| Phase | Built | Key files |
|---|---|---|
| 1 | ICP Library (sheets of 30 fields with evidence statuses), Stability switch, ICP Reality card | `icp.ts`, migration 0013 |
| 2 | Research questions in the Brief, ICP researcher, evidence types / proves / doesn't prove, Case hunter, KPI desk, Mechanism desk, E-ids | `desks.ts`, `icpresearch.ts`, `evidence.ts`, `stability.ts` |
| 3 | Pattern Builder (steps with what / why / how / example / evidence / measure / fails when, worksheet, DIY, commercial) | `pattern.ts` |
| 4 / 4b | Hook Builder, Stability Writer spine (OAS and PGS), 20-check QC review, example numbers (illustrations) | `hooks.ts`, `spine.ts`, `review.ts` |
| 5 | Headline Intelligence Desk (Improve, Discover, Expand, Investigate, Season Builder, Finalize) | `headlines.ts`, migration 0015 |
| 6 | Evidence / case / pattern / metric libraries, page cache, freshness, learning loop | `libraries.ts`, `learnloop.ts`, `reader.ts` |

**What is and isn't proven:**
- **Proven by the founder:** a script from the local build tested at about 90%.
- **Not proven by real runs:** every phase report lists "no real-model shakedown". The prompts were checked against faked answers and code checks.
- **Production:** the live Worker is the pre-Stability version. I have not checked the live deployment.
- **Recorded cost, older QA run** (OAS-109, classic mode, with reruns): $0.238. There is no clean cost per episode yet for Stability mode.

---

## 2. What came in (four ChatGPT documents)

1. **Master Gap List (27 gaps):** a research engine, ICP and desire, headlines, Airtable, concepts and KPIs, patterns, alternatives, DIY, QC, learning, models, libraries, B-roll, MCP.
2. **Sample output and before/after:** "How to Sell More Without Spending More". It added Gap 28 (contribution log) and Gap 29 (a console to switch modules on and off).
3. **Pain-point method:** your 16-step solution-first, desire-led method. It added Gap 30 (detailed ICP and decision journey).
4. **Research-first architecture and channel intelligence:** use OpenAI's native web search, a separate Research Desk, a skills folder, depth modes, a 20-episode benchmark, channel profiles with offer catalogs. It added Gap 31 (a channel / ICP / commercial registry).

**Your stance:** "almost there", "too much micro-management", "we don't need to overwrite the entire thing… mostly better understanding of what I want… change in prompts… the only meaningful tech improvement I see is the research engine."

**The audit's verdict:** your stance holds. Details follow.

---

## 3. What the code actually does (evidence)

### 3.1 Research today (the real gap)

Every research desk goes through `search()` (`src/desks.ts:306`):

1. Haiku (`MODEL_CHECK`) writes **up to 4 queries** (the buyer scout gets 8) from the approved brief. It's one call with a 1,000-token allowance.
2. Serper runs them, and the desk keeps up to 30 hits it hasn't seen before.
3. The desk opens only the top **4–5 pages**, reading a **few thousand characters** of each:

| Desk | Line | Pages opened | Characters read per page |
|---|---|---|---|
| Mechanism | `desks.ts:454` | 4 | 3,000 |
| KPI | `desks.ts:757` | up to 4 | 4,000 |
| Case scout | `desks.ts:794` | 4 | 3,000 |
| Case hunter | `desks.ts:849` | 5 | 3,500 |
| Counterargument | `desks.ts:997` | 4 | 2,500 |

   About 400–600 words per page, so a long research article is mostly read only at its top. `reader.read()` defaults to 7,000 characters, but the desks pass less.
4. One model call turns the hits and reads into cards. **The desk is then done.**

**What is missing:**
- **No autonomous follow-up.** Nothing looks at round 1 and asks "what's still unproven, surprising or contradicting?" The `FOLLOW_UP` set (`desks.ts:279`) only skips links already seen. Research 2 goes deeper only when you give it direction ("Anjay input").
- **Contradictions are found but never acted on.** The Counterargument scout steelmans objections; nothing goes back to research because of them.

### 3.2 Free data thrown away
- `src/serper.ts:32` keeps only `organic` results. Serper's response also carries "People also ask" and related searches: real audience wording, already paid for.
- `src/youtube.ts` reads video metadata only (no comments). It's used only by the Assets lab and reference discovery, never to learn what audiences say.
- Reddit threads are read only when you mark a lead (`leadread.ts`).

### 3.3 ICP and pain-point method: mostly built
- **`ICP_FIELDS`** (`src/icp.ts:28`), 30 fields in groups:
  - Who: icp, niche, sub-niche, maturity
  - Reality: existence, stability, stability dependency, desired stability, objective (protect / maintain / elevate)
  - Decision: who decides, who influences, what makes them trust a source
  - Drivers: threats, pain points, human desires, stability FOMO, opportunity FOMO
  - Thinking: existing knowledge, beliefs, patterns, failed patterns
  - Missing: knowledge gaps, missing patterns, execution barriers
  - Outcome: achievement, recognition, higher stability
  - Distribution: where they learn, audience language
  - Their customers (OAS only)
- **Statuses** (`icp.ts:44`): founder, hypothesis, observed once, observed repeatedly, verified. Observed or verified **cannot be saved without evidence** (`NEEDS_EVIDENCE`).
- **ICP Reality card fields** (`icp.ts:166`): existence, stability, desired stability, objective, FOMO, existing pattern, valid part, knowledge gap, candidate pattern, desire, higher stability. It has a "split" rule: one ICP, one gap, one method.
- **Missing:**
  - a decision journey ("inside their head" stages);
  - a desire pillar on the card (pillars exist only in the headline prompt, `headlines.ts:320` / `:324`);
  - pain-point logline, desire intensity, exposure, budget, buying motivation;
  - a solution-first starting point;
  - a "commercial" evidence level.
- **Card gate:** the Brief writer uses the card only if you kept it (`briefwrite.ts:26` / `:63`). Nothing forces approval, so it can be skipped silently.

### 3.4 Channel profile
- `channelText()` (`desks.ts:82`) loads **only the selected channel**: name, North Star, position, message, ICP, not-ICP, voice, CTAs.
- **Missing:** channel logline, three pillars, an offer catalog with tiers and prices, editorial exclusions. The profile is JSON, so no migration is needed.

### 3.5 Pattern, KPI, DIY, numbers
- **Pattern record** (`pattern.ts:217`):
  - founder method, knowledge gap, name, summary, mechanism;
  - steps (what / why / how / example / evidence / measure / fails when / from: founder, research or ours);
  - cases, validation (self-test, decision rule), limitations;
  - worksheet, pro checklist, commercial (DIY, resource, course or service);
  - higher stability, open questions, illustrations.
- **Example numbers already exist** (Phase 4b): illustrations carry a required "Leaves out:" note and an "Illustrative" pill, and can never back a hook or title.
- **KPI desk** (`desks.ts:722–776`): metric names only as written on the platform's own help pages; no benchmark or "good" number. So **revenue per visit and contribution profit can't appear today**: they're business formulas, not platform metric names.
- **Missing:** the idea underneath (concepts), alternative routes, who should reconsider, business formulas, an offer ladder (free / course / paid).

### 3.6 QC gate (`review.ts:26`)
- 20 checks, about half decided by code (hook word for word, kept evidence ids, no unsourced number, CTA readiness, length).
- **Conflict with your "broad" decision:**
  - check 4: "One ICP, one sub-niche, one message: it couldn't fit any other niche unchanged";
  - check 10: whether a case "fits this ICP's market".
- Check 16 already requires a DIY path and a checklist to judge any provider (the no-purchase path).

### 3.7 Models and costs
- **Variables:** `MODEL_CHECK` and `MODEL_WRITE` = Claude Haiku 5.5, `MODEL_DRAFT` = DeepSeek V4.1 Flash, `MODEL_SCRIPT` = GPT-6 Luna. Opus is optional (Pattern Builder, ICP researcher deep mode).
- **Fallback:** `complete()` (`ai.ts:67`) retries once on `MODEL_CHECK`.
- **Ledger:** every call writes to `ai_usage` (per episode, model, desk). `costOf()` counts tokens only; it would miss a web-search fee.

### 3.8 Headlines, series, Airtable
- **Headline modes:** Improve, Discover, Expand, Investigate, Season Builder (order, builds on, next), Finalize. A "separate episode" is parked as Discovered (`headlines.ts:329`).
- **Airtable:** read-only sync on a 15-minute cron. Write-back is only behind a founder button; it can create fields (`airtable.ts:118` / `:318`).

---

## 4. Decisions log

| # | Decision | By | When |
|---|---|---|---|
| D1 | V2 is the last 10%, not a rewrite. Mostly prompts and fields; the research engine is the one real build. | Founder, confirmed by the audit | Msg 1 |
| D2 | No subagents and no build until the architecture is approved | Founder | Msg 1 |
| D3 | Drop micro-management: concept selector, module console, big benchmark, skills folders, depth modes, model screen, 30 Airtable fields, extra paid APIs, MCP | Agreed | Msgs 1–4 |
| D4 | **Niche first, broad as a subtle touch.** The targeted niche is the episode's North Star; a light framing elsewhere lets others learn the principle. Cases from another category are fine if the script says so and the move transfers. | Founder | Msgs 4, 7 |
| D5 | ICP is per channel and **deep** (sub-niche sheets researched once, reused), adding pain-point logline, where they hang out, desires, what they do, decision journey. The episode card stays thin. | Founder | Msg 4 |
| D6 | Desire before pain; a condition is a pain only if it blocks an active desire. Solution-first starting is allowed. | Founder (pain-point method) | Msg 3 |
| D7 | The CTA follows the research, from the channel's real offer list; a no-purchase path always exists | Agreed | Msgs 3–4 |
| D8 | Research is approved before the script (the existing Dossier stop) | Agreed | Msg 4 |
| D9 | The ICP Reality card must be approved in Stability mode | Founder ("yup") | Msg 7 |
| D10 | Nilmek is out of scope (context only) | Founder | Msg 5 |
| D11 | Way of working: homework → foundation → parts one at a time, each part touching only its files; build is the last step | Founder | Msg 5 |
| D12 | The research investigator uses **Claude's native web search through the existing AI binding** (H1). Serper stays as the fallback. No OpenAI key. | Evidence from H1 | Msg 7 |

---

## 5. H1: native web search in our Cloudflare setup

**Question:** can the research model search the web itself (the ChatGPT way) inside our Worker, and at what cost?

**Docs:**
- Cloudflare's [Unified Billing](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/ai-gateway/features/unified-billing.mdx), [Worker binding](https://developers.cloudflare.com/ai-gateway/usage/worker-binding-methods/) and [Aug 2026 changelog](https://developers.cloudflare.com/changelog/post/2026-08-07-workers-ai-unified-billing/) pages don't mention provider tools either way.
- They do say: provider prices pass through with no markup; a **5% fee on purchased credits**; a frontier-model rate limit of **50 requests per minute** per model.
- Anthropic lists web search at **[$10 per 1,000 searches](https://docs.claude.com/en/docs/about-claude/pricing)** plus tokens. OpenAI's Responses API `web_search` is also listed at [$10 per 1,000 calls](https://developers.openai.com/api/docs/pricing) plus content tokens.

**Test (real call, money spent):**
- A throwaway Worker in a temporary folder outside the repo, on the same account and the `default` gateway.
- It called `env.AI.run("anthropic/claude-haiku-5.5", { messages, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 2 }] }, { gateway: { id: "default" } })`.
- The prompt asked for Baymard's "just browsing" cart-abandonment share.

**Result:**
- **It works.** The response had thinking → server_tool_use → web_search_tool_result → text. Usage showed `web_search_requests: 1`.
- **Sources:** 6 result URLs, including `baymard.com/blog/cart-abandonment-rate`.
- **It noticed a conflict on its own:** secondary sites cite 58%.
- **It was vague on the figure:** it said "roughly two in five" instead of the page's exact number. Proof that our own page reader and verbatim-quote check must stay in front.
- **Tokens:** about 14,000 input (search results) + 952 output (766 of them thinking).
- **Cost:** Haiku ≈ $0.01 search + $0.002 tokens = **≈ $0.012 per search**. Opus ≈ $0.01 + $0.06 = **≈ $0.07 per search**. The probe ran twice (the server start-up check also triggered it), so total spend was **under $0.03**.

**Still open:**
- whether the gateway log shows the search fee (P6 records it itself);
- `web_fetch` (Anthropic: no fee beyond tokens) is untested;
- Haiku's research quality across a full desk is untested (that's P10).

---

## 6. All 31 gaps mapped

| # | Gap | Status today | V2 action |
|---|---|---|---|
| 01 | Deep research | One pass, shallow reads | **P6** |
| 02 | Recursive research | None | **P6** |
| 03 | Evidence / link validation | Built (E-ids, reader, verbatim checks, proves / doesn't prove) | P6 verifies native citations the same way |
| 04 | Stability & Existence | Built | — |
| 05 | ICP intelligence | Built (30 fields) | **P2** deep fields |
| 06 | Desire-led pain points | Built (drivers, objective) | **P2 / P3** pillar, intensity |
| 07 | Who am I talking to | Built (card) | **P3** card gate + journey |
| 08 | Audience search and sentiment | Partial (forum scouts, ICP researcher) | **P6** "People also ask"; P7 later; paid APIs ignored |
| 09 | YouTube / competitor intelligence | Metadata only, for assets | P7 later |
| 10 | Headline engine | Built (6 modes) | — |
| 11 | Headline variations | Built (8 titles, Finalize) | — |
| 12 | Airtable V2 | Built (sync, gated write-back) | 6 fields, later |
| 13 | Concepts and KPIs | KPI built (platform only) | **P4** idea underneath + business formulas |
| 14 | Founder concept selection | — | Dropped: an editable field in P4 instead |
| 15 | Pattern builder | Built | — |
| 16 | Curiosity gap / hooks | Built | **P3** journey-led "acknowledge what they know" hook |
| 17 | Alternative solutions | Only via headline Improve | **P4** alternative routes → park as episode |
| 18 | Separate DIY | Built | — |
| 19 | Pending variations / series | Built (Season Builder, Discovered) | P4 parking feeds it |
| 20 | Decision frameworks | Built (decision rule, fails when, limitations) | **P4** who should reconsider |
| 21 | Short / long formats | Built (length plan, ~90 s parts) | — |
| 22 | QC agent | Built (20 checks) | **P3** reword checks 4 and 10, gate additions |
| 23 | Learning loop | Built (Phase 6) | — |
| 24 | Replaceable models | Built | **F1** `MODEL_RESEARCH` |
| 25 | Libraries and caching | Built | — |
| 26 | Block-wise B-roll | Assets lab + `// visual:` lines | Covered; one `// b-roll:` note per block is optional, later |
| 27 | MCP and usage controls | — | Dropped |
| 28 | Contribution log | Data exists (E-ids, pattern `from`, desk outputs, ledger) | **P9** read-only panel |
| 29 | Module on/off benchmarking | Stability on/off exists | Dropped; **F1** v1/v2 research switch |
| 30 | Detailed ICP and decision journey | Mostly built | **P2 / P3** |
| 31 | Channel / ICP / commercial registry | Partly (profile) | **F1** logline, pillars, offers, exclusions |

**Count:** 17 built as is · 11 get a part (F1 / P2 / P3 / P4 / P6 / P9) · 3 dropped · 2 covered or later.

---

## 7. The build plan, part by part

**Order:** H2–H5 → F1 → P2 → P3 → P4 → P6 → P9 → P10 → decide Phase 4.
Each part: build → QC → at most one fix round → your check. A part touches only its listed files.

### F1. Foundation: the slots (no new behaviour)

| | |
|---|---|
| **What** | (a) Channel profile: `logline`, `pillars[3]`, `offers[]` (name · tier free / course / paid · price · what it solves · ready yes/no), `exclusions`. (b) ICP sheet: `pain_logline`, `pillar`, `desire_intensity` (casual / active / urgent), `exposure`, `budget` (money and time), `buying_motivation`, `decision_journey` (5–8 thoughts, each with a status). (c) A 6th status, `commercial` (our inquiries, sales, conversions; founder-set, with a note). (d) A `MODEL_RESEARCH` variable and an episode flag `meta.research` (v1 / v2, default v1). |
| **Why** | Every later part fills these. Building them first stops each part from inventing its own fields. |
| **Files** | `icp.ts` (fields, statuses), `desks.ts` (`channelText`), the channel profile and sheet editor in `docs/script-desk-prototype.html` → build, `wrangler.jsonc`, `env.d.ts`, `api.ts` (save the flag) |
| **You'll see** | New fields in Channel profile and the ICP sheet editor; a v1/v2 switch beside Stability mode |
| **Done when** | Fields save and reload; existing episodes and sheets behave exactly as before; typecheck passes |
| **Cost** | $0 (no model calls) |
| **Risk** | Low. Watch the sheet editor's length (it's already a long scroll, Phase 1 open item 5). |
| **Verdict** | **DO** |

### P2. Deep ICP drafting and research

| | |
|---|---|
| **What** | The drafter fills the new fields from your description: the founder's words become "founder", inferences "hypothesis". The researcher looks for evidence of the decision journey (forum posts, comments, "People also ask" wording) and upgrades statuses only with quotes. |
| **Why** | Per D5: deep work per sub-niche, done once, reused by every episode |
| **Files** | `icp.ts` (drafter prompt), `icpresearch.ts` (researcher prompt and plan) |
| **You'll see** | E.g. "D2C fashion founder running ads": pain-point logline "Wants to grow but can't tell which part of marketing deserves the next rupee"; pillar Sell better online; a 7-step journey (observation → desire → knowledge → exploring → tried → uncertainty → looking for expertise), each step marked hypothesis or observed, with quotes |
| **Done when** | One OAS and one PGS sheet drafted and researched; every observed status has a real quote and URL |
| **Cost** | Haiku cents per sheet; Opus deep mode ≈ $0.3–0.5 (Phase 2 estimate) |
| **Risk** | Journey steps being invented as "observed". The existing `NEEDS_EVIDENCE` rule guards this. |
| **Verdict** | **DO** |

### P3. Episode card, card gate, broad-audience rule

| | |
|---|---|
| **What** | (a) The card adds: `pillar`, a 3–5 step `journey` narrowed from the sheet, and a `start` option (headline or solution-first: "what does this offer make possible, and for whom?"). (b) In Stability mode, Write Brief refuses until the card is approved. (c) Review check 4 becomes "Serves the target niche first; a broader framing is allowed if it's light and doesn't change the niche's hook, case or method." Check 10 becomes "Says where the case comes from and why the move transfers to this niche." (d) Hooks get a route that acknowledges the journey's "what they already know". |
| **Why** | D4, D6, D9. Without (c), a niche-first-plus-broad script fails review. |
| **Files** | `icp.ts` (card), `briefwrite.ts` + `api.ts` (gate), `review.ts`, `hooks.ts` |
| **You'll see** | A hook like "You already know ads, content and your website matter. Which one deserves your next rupee?" A fashion case passes when the script frames it as a principle. Write Brief is greyed until the card is approved. |
| **Done when** | An off-mode episode is unchanged; a Stability episode can't skip the card; a review of a broad-touch script passes 4 and 10 |
| **Cost** | Card ≈ one Haiku call |
| **Risk** | Over-loosening check 4 so scripts drift generic. The wording keeps "niche first". |
| **Verdict** | **DO** |

### P4. Pattern prompt pass

| | |
|---|---|
| **What** | The Pattern Builder record adds: `idea_underneath` (1–2 concepts, e.g. uncertainty reduction; stated or taught implicitly) · `alternative_routes` (other solutions for the same desire, each with "Park as episode", which creates a Discovered headline candidate) · `who_should_reconsider` · `formulas` (business formulas like revenue per visit = revenue ÷ sessions, labelled "our formula", never with a target) · commercial picks free / course / paid from the channel's `offers`, only what the research supports |
| **Why** | Gaps 13, 17, 20 and the offer ladder, without new screens |
| **Files** | `pattern.ts` (prompt, record, checks), the pattern card in the prototype, `headlines.ts` (reuse the parking code) |
| **You'll see** | The pattern card shows "The idea underneath: purchase confidence ≠ desire", 4–8 alternative routes with park buttons, "Who should reconsider: low-traffic stores (<1,000 sessions a month) can't A/B test reliably" (only if sourced, else marked as our conclusion) |
| **Done when** | A parked route appears in Headline Desk as Discovered; formulas never carry a number target; the offer pick matches the catalog |
| **Cost** | It's within the existing Pattern Builder call (Opus ≈ $0.45 worst case, per Phase 3) |
| **Risk** | A longer pattern answer may hit the token limit (Phase 3 open item 1). Watch it. |
| **Verdict** | **DO** |

### P6. Research engine v2 (the main build)

| | |
|---|---|
| **What** | With `meta.research = v2` in Stability mode, the Mechanism, Case hunter and Counterargument desks use a new `investigate.ts`: |
| | **Round 1:** `MODEL_RESEARCH` (Haiku) with native `web_search` (`max_uses` ≈ 3), aimed at the brief's research questions. |
| | **Follow-up:** the model lists what's unproven, surprising or contradicting, then searches again. Default 2 rounds; a "War Room" setting allows 4. |
| | **Verify:** `reader.ts` opens every cited URL, reading the top 2 sources at about 12,000 characters. The existing verbatim-quote, E-id and proves / doesn't prove checks run unchanged. Anything not confirmed on the page stays a lead. |
| | **Log:** questions → rounds → sources, saved with the desk output and shown in the Dossier. |
| | **Cost:** `ai_usage` adds $0.01 × `web_search_requests`; a cap per desk stops further rounds. |
| | **Fallback:** if the tool call fails, the Serper path runs as today. |
| | **Also:** `serper.ts` keeps "People also ask" and related searches and passes them to the Pain and Buyer scouts as audience wording. |
| **Why** | D1, D12. This is the 10%. |
| **Files** | new `investigate.ts`; small hooks in `desks.ts` (3 desks), `ai.ts` (tools in the request, search cost), `serper.ts`, the Dossier view for the research trail |
| **You'll see** | Dossier items marked "found while following up on …", at least one complication (like the "just browsing" share), and a cost per desk |
| **Done when** | v1 episodes are byte-for-byte unchanged in behaviour; a v2 run shows ≥1 follow-up round with new sources; no unverified number reaches a card; cost is recorded |
| **Cost** | Estimate: 3 desks × 2 rounds × ~3 searches × $0.012 ≈ **$0.22 per episode on Haiku** (search fees plus tokens), before reading and card calls. Measured in P10. |
| **Risk** | Haiku may stay shallow (then try Sonnet or Opus for round 2 only); web pages containing instructions (the existing rule treats sources as data, never instructions); rate limit 50 requests a minute |
| **Verdict** | **DO** |

### P7. YouTube comments — **LATER**
Do it only if P10 shows audience wording is still thin after "People also ask". It needs `YOUTUBE_API_KEY`.

### P9. "Where this came from" panel

| | |
|---|---|
| **What** | On Final, read-only: each block → hook id, E-ids, pattern step (`from` founder / research / ours), illustration, your edits; plus cost per desk from `ai_usage` |
| **Why** | Gap 28; shows where a weak script went wrong |
| **Files** | `api.ts` (one read route), the Final view in the prototype |
| **Done when** | Every block of a test episode shows at least one origin; total cost matches the ledger |
| **Cost** | $0 |
| **Verdict** | **DO** |

### P10. The test (the gate before deploying)

| | |
|---|---|
| **What** | 3 headlines (2 OAS, 1 PGS) × 3 systems: v1, v2, ChatGPT reference |
| **Scored by** | The 20 review checks · your 1–5 rating on discovery, evidence fit, usefulness, commercial fit · real cost per episode · number of follow-up discoveries and complications |
| **Pass** | v2 > v1 on discovery and complications; v2 ≥ ChatGPT on evidence fit; zero unsupported claims; cost known and acceptable to you |
| **Cost** | About 6 Stability runs (3 × v1, 3 × v2): estimate $3–6 in total, to be confirmed |
| **Verdict** | **DO** |

### Phase 4: decide after P10

| Item | Default |
|---|---|
| Standalone "Research this question" route (no episode), reusing `investigate.ts` | Later |
| YouTube comments (P7) | Later |
| 6 Airtable fields: pillar, exact ICP, active desire, missing knowledge, validation status, research confidence | Later |
| A short card for all 600 headlines in a batch (Haiku, no search) | Later |
| A `// b-roll:` note per block | Later, optional |
| Deploy to production (migrations 0013–0016 remotely, then deploy) | After P10, with your go |

---

## 8. Not doing, and why

| Proposal | Why not |
|---|---|
| Concept selector (Keep / Background / Exclude × 6) | Micro-management; one editable `idea_underneath` field does the job |
| 14-switch module console | The modules depend on each other (the Writer needs the pattern, the pattern needs research), so most combinations can't run; the v1/v2 switch is the one comparison that matters |
| 20 episodes × 5 systems blind benchmark | About 100 research runs; 3 × 3 answers the question |
| Separate Research Desk app | The Dossier stop already approves research before the script; a standalone route comes later |
| Skills folder tree, 13 R2 files per run | A refactor with no quality gain; outputs are already saved per desk |
| Four depth modes with search quotas | A round cap plus a cost cap; the model stops when answered |
| Model control center screen | Variables plus gateway fallback already exist |
| 30 pain-point fields per Airtable row | Unmanageable at 600 rows, and it drifts; 6 fields later |
| DataForSEO, Trends, X, Instagram, Search Console, 50-source watchlist | Free "People also ask" first; revisit with P10 data |
| Combined priority score | No performance data yet |
| MCP authorization | No external assistant needs access |
| Nilmek | Out of scope (D10) |

---

## 9. Your homework (fill before F1)

### H2: offer catalog (per channel)
| Offer name | Tier (free / course / paid) | Price | What it solves (one line) | Ready now? |
|---|---|---|---|---|
| | | | | |

The specs list OAS offers (Campaign Blueprint ₹20,000, Campaign Run ₹55,000, Product Launch Kit ₹49,000, Lead Gen Launch Kit ₹64,000, Stay Visible ₹29,000/month, Instagram Brand & Video Ads ₹59,000, courses from ₹1,499, bundle ₹3,999) and PGS offers (PurpleCourses ₹999–₹4,999, full course ₹14,999+, PurplePremium). They're marked "previously discussed". Confirm or correct.

### H3: three desire pillars per channel, in your words
| Channel | Pillar | One line: what they want |
|---|---|---|
| OAS | FOMO and the changing online world | |
| OAS | Sell better online | |
| OAS | Online PR, recognition and repeat purchases | |
| PGS | Aspiration | |
| PGS | Future stability | |
| PGS | Recognition / show-off | |

### H4: three test headlines
Suggested: OAS "How to Sell More Without Spending More" · OAS "Where Should Your Next Marketing Rupee Go?" · PGS "Which Marketing Master's Moves Your Career Forward?"

### H5: ChatGPT reference outputs
For each H4 headline, save ChatGPT's research and script as `docs/samples/ref-<slug>.md`. The OAS sample from the brainstorm can be the first.

---

## 10. Risks and unknowns

| Risk | Mitigation |
|---|---|
| Phases 1–6 have no real-model shakedown | P10 is the first real end-to-end check; expect some fix work there |
| Haiku research may be shallow | P6 lets the follow-up round use a stronger model; measured in P10 |
| Native search answers are approximate ("roughly two in five") | Our reader and verbatim-quote check stay in front; nothing unverified becomes a fact |
| The search fee may not show in our ledger | P6 records $0.01 × searches itself |
| Cost creep from follow-up rounds | Round cap plus cost cap per desk |
| Loosening check 4 makes scripts generic | The wording keeps "niche first"; P10 checks it |
| A longer Pattern Builder answer gets cut off | Watch the token limit; split if needed (Phase 3 known risk) |
| Web pages containing instructions | The existing rule treats sources as evidence, never editorial instructions |
| Production is older than this branch | Deploy only after P10, migrations first (Phase 1 open item M8) |

---

## 11. Rules every build follows (from `BUILD-BRIEF.md`)
1. Stability mode only; off mode is unchanged.
2. Never reorder `DESK_IDS` or renumber progress.
3. Migrations are add-only. V2 likely needs none (profile and sheet fields are JSON).
4. Nothing remote: no deploy, no `--remote`, no Airtable writes, no live episodes.
5. `npx tsc --noEmit` passes, with no new errors.
6. The founder's content rules go into every new prompt (truth, evidence labels, audience as protagonist, optimistic, ACOS, plain English, OAS aggressive / PGS friendly).
7. Plain-word UI reusing the existing card patterns.
8. The codebase's own style: one-job files, comments on why.
9. Commit at the end of each part, with the attribution line; never push; never touch `backups/`.
10. About $1 of real model spend per part (P10 excepted, with your OK).

---

## 12. Questions worth your analysis before F1

1. **Offer catalog:** is it OK that the CTA can only name offers in the catalog marked "ready"? An episode whose research points to an offer that isn't ready would then use the free resource only.
2. **Decision journey length:** 5–8 steps on the sheet, 3–5 on the episode card. Right size, or fewer?
3. **Card gate strictness:** must every card line be decided (Use / Skip / Edit), or is approving the card as a whole enough?
4. **Who should reconsider:** keep it in every OAS episode, or only where research supports it? I recommend only where supported, otherwise it's our labelled conclusion.
5. **Research model:** start v2 on Haiku (cheap, ≈ $0.22 per episode in searches) and only upgrade if P10 says so? I recommend yes.
6. **The test's pass bar:** is "v2 ≥ ChatGPT on evidence fit, no unsupported claims" enough, or do you also want v2 to match ChatGPT on "discovery"? I'd treat discovery as your 1–5 rating, not a hard gate.
7. **Deploy:** stay local until P10 passes? I recommend yes.
