# Phase 2: Research questions and Stability research desks

Branch `stability-pipeline`. Everything below runs **only in Stability mode** (`meta.stability`, the switch Phase 1 added). With the switch off, every prompt and every output is the same as before. I checked that byte for byte against the Phase 1 code (see "What I tested").

## What was built

**1. The brief's "What research must answer" (spec stage 4, QC minor M7)**
- In Stability mode, the Brief writer adds `## What research must answer`. It asks for 5–8 questions, one per line, each in the form `- question → evidence type[ / type]`.
- The questions cover:
  - whether the existing pattern is real
  - whether the gap matters (on OAS, to the customer's decision too)
  - why the candidate method could work
  - who did it, and with what result
  - how the viewer can test it themselves
  - when it doesn't work
  - the founder's verification requests
- "What they're stuck on" and "What research must find" are dropped in Stability mode (M7).
- A brief only counts as complete if 5–8 tagged questions parse. Otherwise the writer retries once, then refuses and saves nothing, like the existing heading check.
- `researchQuestions(md)` in `stability.ts` reads the questions back for the scouts.

**2. ICP sheet researcher (spec stage 2): "Research this ICP" in the sheet editor**
- **Steps:**
  1. Haiku plans the searches: groups A/B, tiers 1–5 in the spec's order, aimed at the hypotheses first.
  2. Serper runs them.
  3. The top pages of the earliest tiers are opened.
  4. Haiku reads the results; with the **Deep** box ticked, Opus reads them.
  5. Code merges the reply into the sheet (`mergeResearch`, a pure function).
- **The rules are enforced in code, not left to the model:**
  - **Owner and customers are kept apart.** Group B evidence only lands on "Their customers" (OAS only). Group A evidence never lands there. PGS has no group B.
  - **Every quote is checked.** A quote is kept only if it appears word for word on the opened page or in the search snippet of a URL the search actually returned (12+ characters, at most 25 words). Vendor and agency sources are dropped as audience evidence.
  - **Statuses only go up, and only with evidence.** 1–2 distinct pages make *Observed once*; 3 or more make *Observed repeatedly*. Research never sets *Verified* and never downgrades.
  - **Founder values are never changed.** Their status is never changed either. Evidence that disagrees with any value becomes a **conflict** (field, current value, proposed value, why, evidence) for the founder.
  - **Values change only on hypotheses.** A hypothesis value may be restated in the evidence's terms. An observed value keeps its words.
  - **The language list only grows with verbatim phrases.** New phrases are added only if found word for word in what was read. The founder's list stays first.
- **Budget guard:**
  - Every call in a run (model calls and searches) is logged in `ai_usage` under one tag, `icp:<channel>:<sheet>:<timestamp>`.
  - Before each step, the guard adds what the run has spent so far to a worst-case estimate for that step.
  - If the total would pass the cap, the run stops with a plain message and the sheet stays unchanged.
  - Caps: **$0.05** on Haiku and **$0.60** on Opus (Deep).
  - Volume limits: Haiku runs do at most 10 searches and 6 page reads; Deep runs do 14 and 10.
- **Nothing is saved by research.**
  - The route returns the merged sheet. The editor shows it with "Changed by research" tags and a "Last research" line (model, cost, searches, pages, what's still hypothesis).
  - The founder resolves each conflict with **Keep mine** or **Use the research**, then clicks Save. This works like the drafter.
- **Evidence and language can be edited** in the sheet editor (Phase 1 open item):
  - add evidence (quote ≤25 words, link, who) or remove it, per field
  - the language list is a textarea, one phrase per line
- **QC M3:**
  - Choosing Observed or Verified on a field with no evidence shows a warning and keeps it Hypothesis.
  - Removing a field's last evidence item drops it back to Hypothesis.
  - Save refuses with the same message.
  - `saveSheet` does the same on the server as a backstop.

**3. Scouts in Stability mode** (`desks.ts`)
- **Shared input:** every scout's prompt gets the Stability block (`stabilityContext`), which carries:
  - the stage-0 rules and the channel rule (`stabilityRules`)
  - the ICP Reality card rows the founder kept (Use, with edits as *founder*)
  - the brief's research questions, with this desk's own marked "(yours)"
  - the source registry for the channel, as tier guidance (a preference, not a whitelist)
- **Search queries:** the query writer also gets the registry and is told to aim at least one search at the strongest tier.
- **Evidence labels on every item:** `evidence_type` is one of the spec's 13 labels and is normalised by code. Unknown labels become *hypothesis*. An unsourced item can't be stronger than founder observation, conclusion, illustration or hypothesis. Each item also carries `proves` and `doesnt_prove`. This covers:
  - buyer (rows and editorial cards)
  - pain (quotes, hypotheses, founder input)
  - facts after the Fact checker (an interpretation is *our strategic conclusion*)
  - case rows
  - culture refs (a metaphor is *illustration*)
  - parallels (Pop culture or Imagine this is always *illustration*)
  - counter
- **`buyer`, owner vs customers (OAS):**
  - The prompt researches the owner and their customers as two groups that are never mixed.
  - Editorial cards get `group`.
  - Buyer rows (positional arrays) get 5 appended slots, in Stability mode only: [21] "" (not archived), [22] group, [23] evidence_type, [24] proves, [25] doesnt_prove.
  - The page's `KINDS.buyer` and `buyerRows` read them.
- **`case` becomes the Case hunter (5a):**
  - **Search:** one search with tiered query targets. Query 1 is aimed at tier-1 and tier-2 sites (`CASE_SITES`); the others are broad. The top 5 pages are opened.
  - **Per case:** class (implementation / reported result / tested result), tier 1–4, a fit score 0–3 on *same move*, *similar business* and *measured*, what changed, the tool, the result as stated, other changes, and a quote kept only if it is verbatim on the opened page.
  - **Rules applied by code:**
    - An implementation case scores 0 on measured.
    - Tier 4 cases are held.
    - A case is "use" only if its page was opened, it is tier 1–3, and it scores 2+ on same move.
  - **Facts:** only opened tier 1–3 cases become facts for the Fact checker.
  - **None:** if no case is strong, the output says **"None yet: …"** plus what was searched. No stand-in is ever written.
  - **Page:** cases stay M-rows in "Leads from search" with Use / Skip as before. A Case hunter callout sits above them.
- **`official` adds the KPI block (5b):**
  - It searches the platform's own doc sites (`DOC_SITES`) and **reads only pages on those sites**.
  - A metric is kept only if its name appears on its opened page. The test tool works the same way; its duration is kept only if stated on the page.
  - A rule with a percentage or "benchmark" wording is replaced by the baseline rule. Percentages are dropped from limits.
  - The page shows it as a read-only "How they check it worked" panel in Research 2.
- **`data` adds Mechanism research (stage 6):**
  - The data step keeps its Research 1 hypotheses (the buyer gate needs them) and **also** runs the Mechanism desk, stored as `data.mechanism`.
  - The output has: mechanism (labelled *our reading of the evidence*), support, against (source-backed only; an item whose URL wasn't returned is dropped), fails_when, and our_conclusion.
  - The page shows it as a read-only "Why it could work" panel in Research 1.
  - If the Mechanism desk fails, it never fails the hypotheses.
- **`counter` covers limits:** the search ask and the prompt add where the candidate method wouldn't work or wouldn't be enough, and ask for at least one "Limit" card when the sources support one.
- **The founder's content rules** (stage-0 rules, truth, evidence labels, no credentials, optimism through `STANCE`, plain English, channel rule) are in every new prompt through `stabilityRules`, `TRUTH`, `PLAIN` and `STANCE`.

**4. Evidence register (E001…)** (`evidence.ts`)
- **Built automatically.** After any research desk saves in Stability mode, `run.ts` rebuilds the register from all research outputs. It is the new desk output `evidence` (file `09-evidence-register.json`), not a run step, so DESK_IDS and progress are untouched.
- **What gets an id:** every sourced item. That covers:
  - buyer rows and editorial cards
  - pain
  - facts (not dropped, not asks)
  - case rows
  - refs and parallels
  - counter
  - mechanism support and against
  - KPI metrics and the test tool
- **Ids are stable:** an item keeps its id while the same card points at the same source. Ids are never renumbered or reused. A missing item is marked *gone*, never deleted.
- **In the page:**
  - Each card shows its E-id and its evidence line: type, owner or customers, proves, doesn't prove.
  - The Mechanism and KPI panels show their sources' ids.
  - `[E003]` in any text renders as a cite button, **only if the episode's register has that id**, so off-mode text is unchanged. Its popup shows the type, finding, supports, does not support, card, source and date.
  - `[F1]`, `[C2]` and `[R4]` still work.
- **Skipped means skipped:**
  - A skipped card's E-id counts as a rejected citation in the page (`rejectedCitations`), in `dossierMd`, and in the approve route.
- **In the Newsroom dossier:**
  - It gets the kept cards' E-ids, and the Mechanism and KPI output, with two new sections: "Why it could work" and "How they check it worked".
  - The `## Evidence register` section is **written by code** from the register (kept cards plus desk items). Any register the model writes is replaced.

## Files changed
- New:
  - `src/stability.ts`: evidence types, the registry, research questions, the Stability prompt block
  - `src/evidence.ts`: the register
  - `src/icpresearch.ts`: the stage-2 researcher, its merge and its budget guard
  - `migrations/0014_icp_research.sql`
- Changed:
  - `src/briefwrite.ts`: research questions, M7
  - `src/desks.ts`: the scouts, Case hunter, KPI and Mechanism desks, skipped E-ids
  - `src/desks2.ts`: the Newsroom
  - `src/icp.ts`: conflicts and research columns, M3 backstop
  - `src/api.ts`: `POST /api/icp/research`; E-ids in the approve-route check
  - `src/run.ts`: register sync
  - `src/ai.ts`: `PRICES` exported for the budget estimate
  - `public/live.js`: hydrate, `icpApi.research`
  - `public/index.html`: evidence lines, panels, E cites, the ICP editor

## How Stability mode switches it on
- It is the same per-episode switch as Phase 1 (`meta.stability`).
- Every new code path checks `isStab(c)` (`desks.ts`), `meta.stability` (`run.ts`, `api.ts`), or `card.length` (the Brief writer, which needs the approved ICP Reality card).
- The page helpers check `stabEp()`.
- The ICP researcher works on sheets, not episodes. It runs only when the founder clicks it.

## How to test it locally
1. `npx wrangler d1 migrations apply oas-script-db --local` (applies 0014).
2. `npx wrangler dev --local --port 8787` (or the "script-desk" preview).
3. Model calls and Serper can't run locally: there's no `SERPER_API_KEY` locally, and "Binding AI needs to be run remotely". To check the research route's errors: `POST /api/icp/research` with no name returns 400 "Name the sub-niche first."; with a name, it returns 400 "SERPER_API_KEY isn't set…".

## What I tested, and the result
**Scratch harness:** esbuild bundles of the real `src/` with a fake D1, R2, AI binding and `fetch` (Serper results plus 6 fake pages). It isn't committed.
- **Off mode, old (HEAD 256f381) vs new, byte-identical:**
  - **Brief writer:** prompt and output identical.
  - **All 9 research desks:** data, buyer, pain, official, case, culture, parallel, counter and fact, run in sequence with stubbed replies that produce real items (28 hypotheses, a buyer row, pain, facts, a lead, counter, checked facts). Every prompt and every output was identical (121 KB of JSON).
  - **Newsroom:** prompt, user input and dossier identical, and no register was made.
- **Brief, on (11 checks):**
  - the prompt has the questions section, and drops "What they're stuck on" and "What research must find"
  - OAS gets the customers clause and PGS doesn't; no placeholder is left
  - 6 questions pass in 1 call
  - 4 or 9 questions get 1 retry, then a refusal
  - an old-shape brief is refused
- **Pure functions (all passed):**
  - **Evidence-type aliases:** "agency case study" maps to vendor claim (this test found an ordering bug, now fixed); unknown maps to hypothesis; unsourced can't be research.
  - **Question parsing:** dashes, numbers, bold, "->", and two types per question.
  - **The Stability block:** marks the desk's own questions.
  - **Register:**
    - E001…E009 assigned
    - a rerun keeps the ids; a missing item becomes gone with its id kept; a new item gets E010; a returning item becomes active with the same id
    - skipped refs map to E-ids
    - `registerMd` lists only kept cards
  - **`mergeResearch`:**
    - 3 distinct pages make Observed repeatedly
    - unverifiable quotes, vendor items, group B on owner fields, unknown fields and unfound URLs are all dropped
    - the founder value is untouched and a conflict is created
    - an observed value is not overwritten
    - customers take group B evidence only
    - PGS gets no group B
    - language is verbatim only
    - never Verified
    - a rerun dedupes evidence and conflicts
  - **Budget:**
    - A full Haiku run did 10 searches and 2 model calls, logged under the run tag; the fake spend stayed under the cap.
    - With a tiny cap, the guard stopped before any model call.
    - With no Serper key, there's a clear error and no spend.
    - Research writes nothing to `icp_sheets`.
  - **`saveSheet`:** Verified without evidence is saved as Hypothesis; Observed with evidence is kept; Founder is kept; conflicts and research are stored.
- **On mode, desks:**
  - **Buyer:** rows have 26 slots with group "customer" and evidence fields; the group text and the Stability block are in the prompt; registry tiers are in the query prompt.
  - **Mechanism:** an invented-URL support item was dropped; the vendor "against" item is labelled vendor claim.
  - **KPI:**
    - only the Seller Central page was read
    - "Made Up Metric" (not on the page) and a metric from a non-platform page were dropped
    - the "12% benchmark" decision rule was replaced by the baseline rule
    - "8 weeks" (not on the page) was blanked; the "5%" limit was dropped
  - **Case hunter:**
    - Acme kept: tier 3, reported result, fit 3/2/1, verbatim quote, "use"
    - a non-result URL was dropped
    - `hunter.strong` = 1
    - opened tier 1–3 cases became facts
  - **Counter:** the limits text is in the prompt.
  - **Fact checker:** checked facts carry evidence fields.
- **On mode, register and Newsroom:**
  - The register was saved as a desk output and a file, with 10 ids; a resync was stable.
  - With M1 skipped:
    - the Newsroom input had the kept cards' E-ids only
    - the mechanism and KPI lines had their own ids ([E007] support, [E009] metric, [E010] test tool)
    - the dossier's register section was code-built, the model's fake [E999] was removed, and the skipped card's id was absent
- **Migration:** 0014 applied locally. `icp_sheets` has `conflicts` and `research`. `GET /api/icp` returns both.
- **Page (local preview, temporary local test episode `OAS-903` seeded with the harness's on-mode outputs, then removed; no local R2 file was written):**
  - Research 1: the "Why it could work" panel with E007/E008; buyer and pain cards with E-ids and evidence lines ("their customers").
  - Research 2: the KPI panel (metric, test tool, rules, limits, E009/E010); the Case hunter callout; the M1 card with class pill, tier, fit, what changed, also changed, quote and E005.
  - `inlineText("[F1][E003] [E999] [E7]")`: F1 and E003 became cite buttons, and the unknown ids stayed text. The E003 popup showed type, finding, supports, does not support, card, source and date.
  - `rejectedCitations` with M1 skipped gave E005.
  - **ICP editor** on a local sample sheet:
    - Verified with no evidence: warned and kept Hypothesis.
    - Added evidence, then Observed once: kept.
    - Removed the evidence: back to Hypothesis.
    - Research with a stubbed reply: the "Changed by research" tag, the conflict box, the merged language and the "Last research" line all showed.
    - "Use the research" applied the value, evidence and status, and cleared the conflict.
    - Save was stubbed, so nothing was written; it carried conflicts, language and research.
  - The Deep checkbox label was laid out wrong (a column); that's fixed.
  - No console errors from this session.
- Read-only toward the real episodes copied in the local DB; nothing touched them.

**Typecheck:** `npx tsc --noEmit` is clean.

## Real model spend
**$0.00.** No model or Serper call ran. Locally there's no AI binding and no Serper key, and nothing remote was used.

## Open
- **Real-model shakedown.** No real Haiku or Opus reply has been seen yet. The first remote run should check:
  - how often Haiku's quotes survive the verbatim checks (ICP researcher, case quotes, KPI metric names)
  - whether 5–8 questions come back in the arrow format
  - whether Haiku's budget estimate is too cautious with the real prompt sizes (a Haiku run's worst case is ~$0.01–0.02, well under the cap)
- **Case hunter, tier by tier.** It does one search with tiered targets, not "stop at the first strong tier". If tier 1–2 hits are thin in practice, run the tiers sequentially.
- **"Hunt deeper (Opus)" on the Case hunter.** Not built (the spec marks it on request). The ICP researcher has the Opus option.
- **Writer and Hook Builder citing E-ids** belongs to later phases. The dossier and page already resolve them.
- **The register refreshes when a research desk saves, not when the founder clicks Use or Skip.** That's by design: ids are about sources, and picks are read at dossier and approve time. It is still worth a look in QC.
- **KPI and Mechanism are read-only panels, not Use / Skip cards.** Their sources get E-ids and always reach the dossier in Stability mode. If the founder wants to strike one, that needs picks: open.
- **Buyer rows grow to 26 slots in Stability mode.** The archive marker stays at [21] (`keepCardDecisions`, `buyerRows`, the register all read it there), and the page and `buyerRows` read the new slots by position. Any new reader must use the named mapping (`buyerRows`, `KINDS.buyer`), not a fixed length.
- **The ICP researcher is scoped to the sheet, not the episode.** It doesn't read an episode's brief questions; it targets the sheet's hypotheses and "What research should check".

## Deviations from the spec, and why
- **`data` keeps its Research 1 hypotheses and adds Mechanism research,** instead of being replaced by it. The buyer gate and the Research 1 approval depend on the hypotheses. Replacing them would break the existing machinery and the "keep card decisions working" rule.
- **The Case hunter runs one search with tiered targets** (tier-1/2 sites on the first query), not a strict tier-by-tier loop that stops at the first strong tier. It costs the same as the old case step, and the 5a rules (class, fit, "none", no stand-in) are enforced in code either way.
- **The Mechanism and KPI output are read-only panels** with E-ids, not new card kinds. That avoids new pick kinds and id prefixes in `keepCardDecisions`.
- **The evidence register is a desk output, not a run step,** so `DESK_IDS` and `progress` are untouched. It is rebuilt in `run.ts` after each research desk saves.
- **The research route returns a proposal; the founder saves it.** This follows the drafter's pattern and the "never overwrite the founder" rule. Research results and conflicts are persisted with the sheet when saved (migration 0014).
