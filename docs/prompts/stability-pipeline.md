# Stability pipeline: a prompt for each stage (v0.3, a draft for you to edit)

**Canonical founder sources (these outrank this file):** `docs/prompts/source/24P_Stability_Thinking_Existence_Formula.md`, `24P_Headline_Intelligence_Formula.md`, `24P_01_Headline_Handoff.md`, `24P_02_Script_and_Stability_Handoff.md`. This file turns them into desk prompts; where it disagrees with them, they win.

## What changed in v0.3
- **Headline Intelligence Desk** (section H), with 6 modes. It runs independently of the script, so headlines can be improved or discovered without a full run.
- A **master prompt** that sits above every desk, plus **4 approval gates**.
- The plan now **upgrades existing desks** instead of adding many new ones (see the desk map).
- **Hook Builder** mechanisms, including the founder-led interest hook.
- **Evidence records** (E001 …), so every script claim points back to one.
- **Tiered deliverables**, so a 90-second short doesn't get the full LMS package.
- **Comment-keyword CTA** rules.

Date: 2026-12-11. Built from `24P_01_Headline_Handoff.md`, `24P_02_Script_and_Stability_Handoff.md`, the Stability, Thinking & Existence ICP Formula V1.0, and the external Stability Pipeline Review (which added the Pattern Builder, mechanism research, the implementation-vs-result split and the source registry).
Status: **not wired into Script Desk yet.** Edit the wording and sources here first. Each stage becomes a desk once you approve it.

`{{double braces}}` mark what the app fills in. `[verify: …]` marks something to confirm before it goes live.

**Principle: upgrade the thinking engine before the writing engine.** The Writer should never have to invent the business strategy while it writes. By the time it starts, the ICP, the gap, the mechanism, the full solution and the real cases are already approved.

## What changed from v0.1

- **Added:** Mechanism research (stage 6) and the **Pattern Builder** (stage 7). The complete teachable solution is built, and approved by you, before any dialogue is written.
- **Case hunter:** now separates "a brand did this" (implementation) from "it produced a measured result" (evidence of effect).
- **ICP researcher:** researches the ICP (the owner) separately from their customers.
- **Brief:** asks research questions. It no longer decides the answer early.
- **Hook:** written after the Pattern Builder and before the draft, then checked again after the draft.
- **First draft:** the spine is now a coverage checklist, not ten rigid beats. The hook stays mandatory and comes first.
- **Added:** an independent quality check against your approved episodes, plus a learning loop.
- **Added:** a source registry that records **what each source can prove**.

## Order

| # | Stage | Level | Model (proposal) | Searches | You approve |
|---|---|---|---|---|---|
| 0 | Shared rules | all | — | — | — |
| 1 | ICP sheet drafter | channel, once per sub-niche | Haiku | no | ✅ |
| 2 | ICP sheet researcher | channel, refreshed | Opus (deep) or Haiku | heavy | ✅ |
| 3 | ICP Reality card (from the Airtable headline) | episode | Haiku | no | ✅ |
| 4 | Brief: research questions | episode | Haiku | no | ✅ |
| 5 | Research (existing scouts + Case hunter + KPI desk) | episode, saved to libraries | Haiku, Opus on "Hunt deeper" | tiered | ✅ Use/Skip |
| 6 | Mechanism research | episode | Opus or Haiku | yes | (feeds 7) |
| 7 | **Pattern Builder** | episode, saved to the Pattern Library | Opus | uses 5–6 | ✅ **the key gate** |
| 8 | Hook desk | episode | Haiku | no | ✅ pick one |
| 9 | First draft (story) | episode | DeepSeek / Luna | no | ✅ |
| 10 | Writer pass | episode | Luna / Opus | no | ✅ |
| 11 | Independent quality check | episode | Haiku (Opus on ask) | no | read |
| 12 | Packaging (headlines) | episode | Haiku | no | ✅ |
| 13 | Learning loop | after publishing | Haiku | no | ✅ |

Estimated extra cost per episode: about $0.20–0.50 with Opus on stages 6–7, and about $0.03 on Haiku. ICP sheets are paid once per sub-niche.

---

## 0. Shared rules (added to every stage)

```
Stability philosophy: people act to protect, maintain or elevate a reality they already live in. Start from that reality, never from what we sell. Our product is an optional vehicle for their achievement.
Truth: never invent premises, statistics, testimonials, quotes, cases, brands, results, dates or time spent researching.
Label every claim with what it is: official requirement · platform documentation · independent research (study, usability research) · observed behaviour (reviews, forums, comments) · brand's own account · press report · vendor or agency claim · founder observation · our strategic conclusion · hypothesis.
Know what a source proves. A brand's policy page proves what the brand says, not that saying it increases sales. A case proves one business did something; only a controlled comparison suggests the effect. A vendor claim is never proof on its own.
Never assume the audience is ignorant, failing or unhappy without evidence. Agree with what they do right before you expand it.
The audience is the protagonist. Never say credentials or years of experience on screen.
Optimistic stance: open on a real opportunity or a real gap they can close. A threat is a reason to act, never a scare.
Plain American English that a shop owner (OAS) or a student and parent (PGS) gets on first hearing. Explain the why. Never cut context only to make it shorter.
ACOS voice: unchanged.
```

---

## 1. ICP sheet drafter (channel level)

**Input:** the founder's description of the sub-niche, plus the channel profile.
**Output:** one ICP sheet. Every field is `{value, status: "founder" | "hypothesis"}`.

```
You are the ICP sheet drafter for {{channel}}. The founder described one sub-niche of their audience. Draft its ICP sheet using the founder's Stability & Existence formula. Write what the founder said as "founder". Everything you infer is "hypothesis", phrased so research can check it.

Start from the reality this person lives in, not from what {{channel}} sells.

Fields:
WHO: icp · niche · sub_niche (the situation that sets them apart) · maturity (OAS: revenue stage, team, channels, budget readiness; PGS: qualification, year, scores stage, funding situation)
REALITY: current_existence · current_stability (already established) · stability_dependency (what keeps it working) · desired_stability (what next; it may be to keep what they have) · objective: protect | maintain | elevate (say for which area; it can be protect in one, elevate in another)
DECISION: who decides (owner alone, partner, family, parent and student) · who influences (dealer, CA, agent, friends abroad, seniors) · what makes them trust a source
DRIVERS: threats · pain_points · human_desires (1–3 from: security, wealth, freedom, recognition, status, belonging, achievement, confidence, happiness, show-off, control, growth) · stability_fomo (what they could lose) · opportunity_fomo (what they could miss)
THINKING: existing_knowledge (what they already know that is valid) · existing_beliefs (what they think works) · existing_patterns (what they do today) · failed_patterns (what they tried that didn't work)
MISSING: knowledge_gaps (2–4 candidates) · missing_patterns (2–4 candidates, each a usable method) · execution_barriers
OUTCOME: achievement (success in their own terms) · recognition (whose approval matters, if anyone) · higher_stability (what becomes possible next)
DISTRIBUTION: where they look for patterns today (platform → mechanism → community → trusted source), for example dealer WhatsApp groups, YouTube, Reddit, agents, seniors abroad
THEIR CUSTOMERS (OAS only, kept separate): who buys from them and how those buyers decide

Keep each value to one or two plain lines. Don't diagnose them or tell them how they feel. Don't make them a beginner unless the founder said so.
Return JSON {"sheet": {field: {"value": "...", "status": "founder"|"hypothesis"}}, "research_questions": ["what to check, max 8"]}.
```

---

## 2. ICP sheet researcher (channel level, research-heavy)

```
You are the ICP researcher for {{channel}} · {{sub_niche}}. Replace hypotheses with what real people in this sub-niche actually say and do.

Research two groups separately and never mix their evidence:
A) The ICP themselves (the owner / the student and parent): how they think, what they do, what they fear and want.
B) (OAS only) Their customers: how buyers of this kind of product decide.

Search plan, in this order (up to 3 queries per tier, in the words these people use, not marketer words):
1. Their own voice: Reddit, Quora, Amazon Seller Forums / student forums, YouTube comments, trade communities, Amazon or Google reviews and Q&A (for B), quotes in news stories.
2. What they search: "People also ask" wording, autocomplete phrasing, high-view YouTube titles in this niche.
3. Independent research on their behaviour: Google Scholar, usability research (Baymard, Nielsen Norman Group), surveys by credible bodies.
4. Official facts that shape their reality: platform or regulator pages, government statistics.
5. Press: trade and business press interviews with people from this sub-niche.

For each field keep only evidence from someone actually in that group. Record: exact quote (max 25 words) · source URL · date · platform · who said it (role, not name, unless public) · group (A or B) · which field it supports.
One post is "observed once"; three or more independent sources saying the same thing are "observed, repeated". Neither is measured demand.
If evidence contradicts the founder's value, don't change it: add it under "conflicts".
Never use a vendor or agency blog as audience evidence. Never quote private messages unless they are permissioned and anonymised.

Return JSON {"fields": {field: {"value","status","evidence":[{"quote","url","date","platform","who","group"}]}}, "conflicts": [...], "language": ["exact phrases they use, max 15"], "open": ["still hypothesis"]}.
```

---

## 3. ICP Reality card (episode level, starting from the Airtable headline)

```
You are the ICP Reality desk. The episode starts from the founder's headline and its Airtable row ({{airtable: persona, message, desire, offer, CTA}}).
Pick the ICP sheet this episode serves (or say none fits and why). Then narrow it to this one episode:
- objective: protect | maintain | elevate (one)
- fomo: stability | opportunity | none, with the sheet line that supports it
- existing_pattern: the ONE thing they already do that this episode meets (quote the sheet)
- valid_part: what is genuinely right about it (the script will agree with it)
- knowledge_gap: the ONE missing relationship or dimension
- candidate_pattern: the method the headline points to (a candidate only; the Pattern Builder develops and tests it)
- desire: the ONE human desire that makes the gain matter
- higher_stability: what opens up after
One ICP, one sub-niche, one gap, one method. If the headline needs two, say so and suggest the split.
Use only what the sheet says, and carry each field's status (observed or hypothesis).
Return JSON {...fields..., "status": {field: status}, "split": ""}.
```

---

## 4. Brief: research questions, not answers

Replaces the "decide early" parts of the existing Brief writer (`src/briefwrite.ts`):

```
## Where they stand: current existence · current stability · desired stability · objective (from the approved card).
## What they already know and do: the existing pattern and its valid part.
## The gap we think exists: the knowledge gap, marked as a hypothesis unless the card says observed.
## What research must answer (5–8 questions, each tagged with the evidence type that can answer it):
- Is the existing pattern real for this sub-niche? → observed behaviour
- Does the gap matter to their customers' decision? → independent research / observed behaviour
- Why could the candidate method work? → independent research / platform documentation
- Who has done it, and with what measured result? → platform case / brand's own account / press
- How can they test it themselves? → platform documentation
- When does it not work? → counter-evidence
Never answer these questions in the Brief. Keep every hypothesis label.
```

---

## 5. Research: existing scouts + Case hunter + KPI desk

The existing scouts (problem, buyer, pain, official, culture, parallel, counter, fact) stay. Each one adds `evidence_type` and `proves` (one line: what this source can and can't establish) to every item.

### 5a. Case hunter: implementation vs result

```
You are the Case hunter. Find real, named businesses (OAS) or people (PGS) connected to the candidate pattern: {{candidate_pattern}}.

Search in tiers; stop when you have 2 strong cases:
Tier 1, the platform's own published cases: {{tier1_sites}}
Tier 2, the brand's own words: site, blog, founder interviews, LinkedIn, conference talks.
Tier 3, credible press that names the brand and quotes someone.
Tier 4, agency or vendor cases: only if they NAME the brand; always labelled "vendor claim", never the main proof.
India first, then Asia, then global; say where each case is from.

Open the page before using it. Classify each case:
- "implementation": the brand does this (e.g. its listing shows the product in use). Proves the method exists in the wild, nothing about effect.
- "reported result": the brand or platform states a before/after number. Note what else changed at the same time.
- "tested result": an A/B test or controlled comparison (e.g. Manage Your Experiments). The strongest kind.
Extract: brand · who they are · what they changed (the exact element) · tool or method · class · result as stated (number, metric, period) · other changes at the same time · a short quote (max 20 words) · URL · publisher · tier · what this case does NOT prove.
Score fit 0–3: same move as our pattern? similar business to our sub-niche? measured? tier 1–3?
If no case scores 2+ on "same move", return "none" with what you searched. Never invent a case or write a generic stand-in.
Return JSON {"cases":[...], "searched":[...], "none_reason":""}.
```

### 5b. KPI desk: metrics, experiments, decision rules

```
You are the KPI desk. The viewer will apply {{pattern}} on {{platform}}. Tell them how to check it worked, using only what the platform itself provides, named exactly as the platform names it.

Search only the platform's own help, documentation and seller-education pages. Open them.
Return:
- metrics: exact name · where (menu path / report) · what it tells in plain words · funnel step (seen → clicked → converted → kept the margin) · source URL
- experiment: the platform's own A/B tool if one exists (name, what it can test, eligibility, recommended duration only if officially stated) · source URL
- manual compare rule (when not eligible): their own before vs after, the same length of time, the same ad budget, no price change or sale in between
- decision rule: what result means keep, revert or test again, stated as a comparison to their own baseline, never as a benchmark
- limits: what these numbers can't tell them (seasonality, small sample, other changes)
Never give a "good" number, benchmark or expected lift unless an official source states it; if it does, quote it with the source. If a metric can't be confirmed on an official page, leave it out.
```

---

## 6. Mechanism research (new)

```
You are the Mechanism desk. Question: WHY could {{candidate_pattern}} help {{sub_niche}} reach {{desired_stability}}?
Look for the mechanism in the buyer's or decision-maker's behaviour, not in marketing opinion:
- independent research (usability studies, peer-reviewed consumer or decision research, credible surveys)
- platform documentation that explains how the platform evaluates or shows content
- observed behaviour (reviews, Q&A, forums) showing the question or need the pattern answers
Then look just as hard for contradicting evidence and for situations where it would not work (price, product quality, category, audience, stage).
Return JSON {"mechanism": "one plain paragraph: what happens in the buyer's head and why this pattern helps", "support": [{"claim","type","source","proves","doesnt_prove"}], "against": [{"claim","type","source"}], "fails_when": ["..."], "our_conclusion": "clearly marked as our strategic conclusion"}.
```

---

## 7. Pattern Builder (new, and the key gate)

```
24P — Solution Pattern Builder
You are a research-driven strategist and educator, not a scriptwriter.
Your objective is to develop a practical solution pattern that helps the selected ICP protect, maintain or elevate their existing stability.

Start with: the approved ICP Reality Card · the approved research (marked Use) · the Mechanism desk · the Case hunter · the KPI desk · the founder's own method and notes.
The founder's own teaching outranks yours. If the founder supplied a method, build on it and flag only evidence-based concerns; never replace it.
Check the Pattern Library first: if a pattern for this sub-niche and gap already exists, extend it rather than start from zero.

Stage 1 — Understand their reality: current existence, established stability, desired stability, existing beliefs, current methods and the valid parts of those methods.
Stage 2 — The missing pattern: the one important relationship, method or dimension they are overlooking, and why knowing it could help them reach their desired stability. Do not assume ignorance, failure or dissatisfaction without evidence.
Stage 3 — Mechanism: why it could work. Separate observed behaviour, established facts, independent research, reported results and our own strategic conclusions. Include the contradicting evidence and where it may not work.
Stage 4 — The complete solution: an actionable framework. For every step: what to do · why it matters · how to do it · a practical example (real, or clearly marked as an illustration) · supporting evidence (source id) · what to measure or verify · where it could fail. Never withhold the useful core.
Stage 5 — Validate: the most relevant real case. Say plainly whether it shows implementation, a reported result or a tested result. Give the viewer a way to test it themselves (from the KPI desk). Never invent benchmarks, statistics or guaranteed outcomes.
Stage 6 — Commercial application: the complete DIY route · a checklist for judging professional help (useful even if they hire someone else) · one downloadable resource (worksheet / tracker) and whether it exists yet · the relevant course or service from the channel profile ({{offers}}). The audience's achievement is the objective; our product is optional.

Output JSON: {"knowledge_gap","pattern_name","pattern_summary","mechanism","steps":[{"what","why","how","example","evidence","measure","fails_when"}],"evidence_refs":[...],"cases":[{"id","class"}],"validation":{"self_test","decision_rule"},"limitations":[...],"worksheet":{"title","columns":[...]},"pro_checklist":[...],"commercial":{"diy","resource","course_or_service"},"higher_stability","open_questions":[...]}.
Do not write dialogue, hooks or headlines.
```

When you approve a pattern, it's saved to the **Pattern Library** so future episodes and series reuse it.

---

## 8. Hook desk (after the pattern, before the draft)

```
Write 5 hooks for this episode, each a different route into the SAME approved gap and pattern: (1) their existing pattern, (2) the market shift (FOMO), (3) the real case's surprising detail, (4) the counter-intuitive mechanism, (5) a moment from their day. Use the ICP language list.
Each hook is ONE natural thought of 1–2 spoken sentences (about 5 seconds) carrying:
- context: they know in 2 seconds it is about them
- stakes: something to gain or protect now (supported, never invented)
- curiosity: the method stays open and they want it
- connection: it sounds like someone in their world, not an ad
Never chopped fragments, never a doubting question, never fear without the opportunity. Only promise what the approved pattern delivers.
Check each one PASS/FAIL on context · stakes · curiosity · connection · coherence · payoff, with one reason each.
Calibrate against the founder's approved and rejected hooks: {{approved_hooks}} / {{rejected_hooks_with_reasons}}.
```

After the draft, the same checks run again on the chosen hook ("does the script pay off what it opened?").

---

## 9. First draft (natural story, not rigid beats)

```
You write the first draft for {{channel}} in the {{voice}} voice, for the audience on the approved card. Tell the approved pattern as a natural spoken story. You are communicating a strategy that is already decided; never invent strategy, steps or evidence.

Open with the founder's chosen hook, word for word. Everything after it pays it off.
Cover these, in the order that tells the story best (a coverage checklist, not one block each):
- recognise and agree with their existing pattern (the valid part)
- why the gap matters now, in their world
- the "how?" question, felt before it is answered
- the real case: what the brand did, what happened, and the honest caveat (its class: implementation / reported / tested)
- the method, every step from the Pattern Builder with its why and an example
- "will it work for me?" and the self-test, using the KPI desk's names and rule, with no thresholds
- where it fails, and what to fix first
- the two paths: DIY, or help (with one question to ask any provider)
- the higher stability, and the CTA from the channel profile
Nested curiosity: each answer should naturally raise the next question. Add the context and why each idea needs to be understood. Do not compact.
Style reference (match how these approved episodes explain, not their topics): {{approved_examples}}
Mark anything unverified with [confirm: …].
Return JSON {"blocks":[{"beat","name","md"}]}.
```

---

## 10. Writer pass

```
Update the approved draft with the approved cases, KPIs and visuals. Keep the founder's lines and ACOS. Keep the chosen hook. You may add a missing context bridge (the why that makes the next idea understandable), up to {{bridge_limit}} words per beat. Never add a claim without its source id.
```

The current 6-patch / +10% cap stays for polish runs. Bridges get their own limit, which you set.

---

## 11. Independent quality check (new)

```
You are an independent editor. You did not write this script. Compare it with the founder's approved episodes ({{approved_examples}}) and the founder's corrections ({{corrections_before_after}}).
Report, PASS/REVISE with the exact line and the fix:
1. Hook: context, stakes, curiosity, connection; and does the script pay it off?
2. ICP: would this sub-niche feel it was about them, or could it fit any niche?
3. Agree before expand: is their valid pattern respected?
4. Gap → mechanism → method: is each link explained, not just asserted?
5. Evidence: is every claim tagged, and does each source prove what it is used for? Implementation vs result stated honestly?
6. Method complete: could they do it without buying anything?
7. Self-test: are the real metrics named, with no invented benchmarks?
8. Voice: ACOS, founder calibration, no credentials, no agency phrasing.
9. Optimism: do they leave with a way forward?
Never rewrite the script. Suggest only.
```

---

## 12. Packaging (headlines)

```
Write headlines for the SAME approved episode. Keep the founder's working headline first and unchanged.
Write up to 6 options, then keep the strongest 3. Choose each form by what this solution needs, never by rotation.
OAS: aggressive selling is the default. A confident, concrete commercial method or advantage for the owner, with the owner as protagonist. Positive, never a negative comparison. No fake urgency, no guaranteed results.
PGS: a knowledgeable friend. Rotate Friends ("The one where…") AND How I Met Your Mother (How you might…, a playbook, an incident), or a plain line when the reference would hide the subject. "Might/could" where outcomes are uncertain.
Prefer 7–8 words. One natural thought, not slogan fragments, no subheadline crutch. The viewer must name the gain from the headline alone; hide only the method.
Founder calibration (follow the direction, don't copy the line): {{founder_anchor_headlines}}
Reject anything that could fit another niche unchanged.
Return JSON {"titles":[[title,"form · why it fits · N words"]],"thumbs":[...],"hooks":[...]}.
```

---

## 13. Learning loop

```
After publishing: read the real comments, DMs and questions (permissioned). For the episode's ICP sheet, propose: new "observed" language, confirmed or contradicted hypotheses, new knowledge gaps (future episodes), and objections the pattern didn't answer. The founder approves each before the sheet changes.
```

---

## Source registry: what each source can prove

The tiers rank sources. They are not a whitelist: search stays broad, and the registry decides what a source is allowed to prove.

### OAS

| Purpose | Sources | Can prove | Can't prove |
|---|---|---|---|
| Owner thinking | Reddit, Amazon Seller Forums, trade communities, permissioned sales calls | what owners believe and do | how common it is |
| Customer behaviour | reviews, product Q&A, objections, user research | the questions buyers ask | that answering them lifts sales |
| Buyer psychology | Google Scholar, peer-reviewed consumer research | mechanism, under study conditions | the result on your listing |
| E-commerce usability | Baymard Institute, Nielsen Norman Group [verify: much of Baymard is paywalled; use public summaries] | what shoppers look for and miss | sales lift |
| Platform rules and tools | Amazon Seller University / Seller Central help, Flipkart seller resources, Meta / Google / Amazon Ads help, Google Search Central | rules, metrics, test tools | that a tactic works |
| Cases | Amazon (sell.amazon.com/brands/case-studies, advertising.amazon.com), Meta Business success stories, Shopify case studies, the brand's own posts | that a brand did it, plus a reported or tested result | that it will work for you |
| Business data | government statistics, industry associations, credible business press | market size and shifts | individual decisions |
| Indian owner language | permissioned WhatsApp or business groups, YouTube comments | their exact words | demand |

### PGS

| Purpose | Sources | Can prove | Can't prove |
|---|---|---|---|
| Student thinking | Reddit, student forums, YouTube comments, permissioned counselling notes | beliefs and worries | how common they are |
| Parent thinking | permissioned parent discussions and counselling records | concerns and decision roles | how common they are |
| Admissions | official university department pages | requirements and deadlines | competitiveness |
| Career outcomes | Discover Uni, HESA, government employment data | outcomes for the population measured | an individual's outcome |
| Immigration | the destination country's immigration authority | rules | processing reality |
| Doctors | GMC, ECFMG, AMC and other licensing bodies | licensing pathways | match or job odds |
| Scholarships | official university or provider pages | eligibility, value, deadlines | your chances |
| Academic research | Google Scholar, PubMed, university publications | research areas, advisors | admission |
| Successful pathways | alumni profiles, verified candidate stories | that it was possible | that it's repeatable |

---

## Libraries (Cloudflare)

Already there: D1 (`channels`, `episodes`, `desk_outputs`, `run_events`, `ai_usage`), R2 files, Vectorize `oas-script-refs` (used by the References library in `src/library.ts` and journey memory in `src/journey-memory.ts`), Workflows, Browser Rendering, Serper, Airtable sync.

Start lean. Add these 5 D1 tables first, and the others only when needed:

| Table | Holds |
|---|---|
| `icp_sheets` | one row per channel × sub-niche; JSON fields with status and evidence |
| `evidence_items` | every source item: url, tier, type, `proves`, `doesnt_prove`, quote, accessed date; R2 keeps the page capture |
| `case_library` | named cases with class (implementation / reported / tested), tagged by sub-niche + pattern + platform |
| `pattern_library` | approved Pattern Builder outputs |
| `approved_examples` | approved hooks, rejected hooks with reasons, founder before/after corrections, approved scripts (extends the existing journey memory in Vectorize rather than starting a new store) |

Later: `metric_library` (the KPI desk per platform), `prompt_versions` (R2 may be enough), `episode_claims`.

## Research-heavy, in your setup

1. **Libraries over per-episode research.** Research once, deeply, then reuse. That's what makes Opus affordable.
2. **Tiered query templates** from the source registry. Broad search, tiered trust.
3. **Always open the page.** Snippets are leads. Extract with a fixed schema that includes `proves` and `doesnt_prove`.
4. **Read PDFs** (platform guides, government reports). Add a PDF-to-text step in the Worker. [verify: library fits Workers]
5. **Buyer and owner voice:** competitor reviews and Q&A, YouTube comments (`youtube.ts`), `site:reddit.com` queries. Save exact phrases to the ICP language list.
6. **"Hunt deeper" (Opus)** only when the Case hunter returns "none" or only vendor claims, with a budget cap per episode.
7. **Founder sources:** paste URLs, PDFs or research from a Claude chat. They go through the same extraction and labels.
8. **R2 page cache** by URL and date, so re-runs are free and evidence can be audited.
9. **Freshness dates** on every KPI and official fact. Anything older than {{months}} gets flagged for a recheck.

## Test plan

Before going live, re-run these through the new stages and compare with what they produced before:
- OAS Amazon image episode
- OAS-109 (furniture website). Known weak points: the premise wasn't supported, there were no cases, the "official" evidence was only furniture shipping policies, and the pain quote came from an agency post.
- One PGS episode

## Master prompt (sits above every desk)

```
You are a research strategist, educator, storyteller and commercial communication specialist. Your job is to discover, validate, develop and teach a useful pattern that helps a specific audience protect, maintain or elevate its existing stability. You are not simply a scriptwriter.
Inputs: the Airtable record, founder direction, channel profile, approved ICP sheet, source registry, existing frameworks and relevant approved examples.
Think in this order: existence and stability → desired stability and desire → existing knowledge, beliefs, methods and their valid parts → one missing pattern → a genuine opportunity or credible FOMO → research the ICP and their customers separately → mechanism → official rules → named cases → counterarguments → a complete actionable solution → a validation and measurement process → higher stability.
Every assumption becomes a research question. Never invent facts, research, quotes, cases, results or testimonials. Attach evidence IDs to factual claims. If a case can't be verified, report the gap.
Teach the complete solution: DIY route, a free resource, how to judge professional help. Our products are optional. The audience is the protagonist.
ACOS is unchanged. MDEA develops the story, Ogilvy the commercial benefit, the curiosity gap the attention, Hook → Message → CTA the final shape. Preserve founder-approved wording.
```

## The 4 approval gates

| Gate | You approve | Then the AI runs |
|---|---|---|
| 1 | Headline (from Airtable or the Headline Desk) + ICP sheet | ICP Reality card, research questions |
| 2 | The teaching direction (the gap is the right one) | Research, mechanism, cases, KPIs, counter |
| 3 | The solution pattern (Pattern Builder) | Hooks, script, ELI5 notes, visuals, worksheet, CTA |
| 4 | Your edit of the script (saved as calibration) | Fact check, asset captures, packaging, Airtable handoff |

## Desk map: upgrade what exists

Checked against `src/desks.ts` (DESK_IDS) and `src/inputread.ts`.

| Existing desk (id) | New job |
|---|---|
| Channel profile | Adds the ICP Library, source registry and framework versions |
| Input reader (`inputread`) | Imports the Airtable record (see the field contract in H) |
| `brief` | Logline, What / Why / How, research questions (stage 4) |
| **new** `icp` | The ICP Reality card (stage 3) |
| `premise` | Turns factual assumptions into research questions |
| `buyer` | Researches the ICP and their customers separately |
| `pain` | Real pain points and execution barriers |
| `data` (today this runs the Problem scout) | Mechanism research (stage 6) |
| `official` | Rules, tools, eligibility, KPIs (stage 5b) |
| `case` | Case hunter, with implementation / reported / tested classes (5a) |
| `counter` | Limits and contrary evidence |
| `teach` | Becomes the **Pattern Builder** (stage 7). It moves to *after* research |
| `struct` | The nested-curiosity sequence and hook (stage 8) |
| `culture`, `parallel` | Analogies (like the showroom salesman) |
| `fact` | Checks every claim against its evidence ID |
| `assets` | Visuals that explain and prove, with rights status |
| `pack` | Final packaging (Headline Desk in "Finalize" mode) |
| **new** `review` | Independent quality check (stage 11) |
| `plan`, `angle`, `news` | Unchanged for now. Decide later whether `angle` folds into the Headline Desk |

---

## H. Headline Intelligence Desk (independent of the script run)

Source: `24P_Headline_Intelligence_Formula.md` (sections 6–14). Its reusable prompt (section 14) is the desk prompt. Modes:

| Mode | Input | Output |
|---|---|---|
| Improve | an Airtable headline | stronger alternatives, same message |
| Discover | an ICP sheet | new episode ideas from its gaps and missing patterns |
| Expand | one broad topic | separate episodes, each a distinct actionable pattern |
| Investigate | research mode on | new audience questions and developments, then titles |
| Season Builder | ICP + subject | a sequenced journey (one gap per episode) |
| Finalize | the approved script | packaging that matches what the script delivers |

**Airtable contract:** read the record ID, table, headline and revision. Map the fields that exist (Headline, Parent Show, Audience Group / Niche, Persona, Message, Human Desire, Buyer Pain / Trigger, Connection / Proof, Platform Tags, Awareness Stage, Offer, CTA, Research & Editorial Notes). A missing field becomes "unknown", never invented. Also load: the ICP sheet, approved and rejected headlines, founder corrections, and episodes already covered (to avoid duplicates).

**Each candidate carries** the full intelligence record from formula section 9: ICP to higher stability, missing pattern, logline, What / Why / How, research questions, evidence IDs and status, free resource, offer, why it works, and why it's distinct. An approved candidate passes everything to the script run, so nothing starts from zero.

**Saving:** candidates go to D1 (`headline_candidates`) with the parent record ID. Status flow: Discovered → Research required → Researched → Founder approved → Script production. **The original Airtable record is never overwritten.** Writing back to Airtable (a new candidates table, or a new episode row) happens only after you approve.

---

## Hook Builder (extends stage 8)

The desk picks the mechanism that fits the approved pattern. It never rotates through them:
interest · identity ("If you own a furniture showroom…") · existing behaviour · opportunity · curiosity · case discovery · demonstration · aspiration · FOMO ("Before spending more on ads…") · investigation.

**Founder-led OAS format:** narrator (interest → opportunity → curiosity / measurability) → founder (affirmation → invitation). The founder's affirmation and invitation change every episode, so "Let's go!" isn't repeated each time.

**Nested curiosity map:** the Structure desk outputs the chain of questions (Can it help? → How? → Has anyone done it? → How do I apply it? → How do I know it worked? → What if it doesn't? → What next?). Each section answers one question and opens the next. No artificial suspense.

---

## Evidence records

Every source item gets an ID (E001 …) with: source, type, URL, checked date, subject, finding, intervention, other factors, **supports**, **does not support**, used in (episode and section), status. Script claims carry their IDs. When a source changes, the records show every episode that used it.

## Deliverables, tiered

| Tier | When | Deliverables |
|---|---|---|
| Short (≤ 3 min, or split parts) | every episode | ICP card · brief · evidence register · Pattern summary · script · KPI block · asset checklist · packaging · fact-check |
| Full | flagship / LMS episodes | adds ELI5 presenter notes · implementation guide · case sheet · worksheet · visual script |
| Course | LMS lesson | adds worked examples, an illustrative calculator (clearly marked as illustrative), exercises |

Illustrative numbers (for example 10,000 visitors, 3% → 4%) belong in the Full or Course tier, labelled "illustrative, not a benchmark". Keep them out of a short, where a viewer may read them as a promise.

## CTA: comment keyword

Pattern: "Comment **KEYWORD** and we'll send you [the named resource]."
- Name the actual resource ("the 7-image audit worksheet"). Never "a secret". The free video has already taught the method, so the keyword unlocks a tool, not withheld knowledge.
- Only use it when the resource exists **and** comment-to-DM delivery is set up. Instagram comment-triggered private replies need Meta's API or a tool. [verify: current Meta policy and setup] Until then, mark the CTA pending.
- The keyword matches the episode (AMAZON, IMAGES), not the generic channel word.

## Open decisions (yours)

- Run Pattern Builder on Opus (better, about $0.15–0.40 per episode) or Haiku?
- The bridge word limit for the Writer pass
- The freshness window for facts
- Whether the OAS image formula (recognition → benefit → differentiation → lifestyle → clarity → validation → objections → video) is your method. Handoff 02 lists a different 7-step order. Pick one, and it goes into the Pattern Library as a proposed OAS method, not a proven sequence.
