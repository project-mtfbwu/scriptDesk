# Script Desk research audit · 14 December 2026

## Decision

Keep the existing pipeline. Add an independent research step outside the episode workflow while testing. A good run should change one decision for one real audience and show why. Compare the discovery and its limits before touching the writing. The master file and ZIP master matched. The older V2 plan deferred standalone research, selected Claude and dropped some controls. This audit follows the current request for standalone research and an OpenAI comparison. A proposed feature in either document is not treated as implemented or approved.

## Live and local checks

- Production read via Cloudflare API. Deployment 52c1bf62-0ca5-4a66-86f8-4e2de8ac65d5 routes 100% to v133, 4fa59fdf-57cb-4bcd-996f-3ce97599457c (9 Dec, 09:15 IST). AI, BROWSER, DB, FILES, REFS, RUN, ASSETS and Airtable/Serper secret names present. Gateway default collects logs. Haiku check/write, DeepSeek draft and Luna script match wrangler.jsonc. Binding presence alone does not test Vectorize. Local 844ec8a is labelled pre-Stability, not proven byte-identical to the deployment.
- D1 oas-script-db has six application/migration tables through 0012. Nine episode keys have outputs, seven waiting, one failed, one idle. No progress or workflow IDs changed. src/workflow.ts retries steps and can push to Airtable. Do not run a production episode to test research.
- Local shorts repository at a3e588f on stability-pipeline contained Phases 1–6 including 4b, with an existing .gitignore edit. New branch codex/research-desk. One local SQLite store has 0016, ten episodes, two ICP sheets and empty case and evidence libraries. The other has 0002 and eight episodes. Local OAS-109 is about an Instagram bio. The production title is about website sales. Match on environment, revision and title as well as key. OAS-801 is a local Amazon walkthrough with no saved desk outputs. npm run typecheck passed.
- R2 oas-script-files has episode files and four requirements addenda. Read the creator/search addendum and PGS-101 archived case, brief and empty fact output. brainstorm has a later nilmek/season-01/2026-12-13-v1.1/00_MASTER.md whose internal title still says v1.0. It preserves 10 War Rooms and 42 episodes. Leave both versions and the ten WR files intact.
- docs/prompts/stability-pipeline.md is v0.3. Separate v0.1/v0.2 files were not located. docs/prompts/source/24P_PGS_Episode01_Spine.md and src/spine.ts preserve question, friend, recognition, discovery, validation, solution and CTA. A research case can inform validation. Do not force a new case beat into PGS. OAS retains its own spine. Calibrate the choice of evidence, especially whether a case transfers to an Indian showroom.
- Historical ai_usage across the database includes 324 Serper web and 7 video entries, 90 browser entries logged at zero, 109 DeepSeek, 415 Haiku, 15 Opus and two Luna entries. Zero ledger value is not proof of zero browser cost. OAS-109 accumulated $0.24018 and PGS-101 $0.04422. PGS-105 accumulated $2.08091. Includes retries, different stages and reruns. These totals are not per-script prices. See baseline.json.

## Airtable read-only reconciliation

Checked both bases, table fields and record counts via Airtable. No field updates, automations or write tests. A row count does not establish approval or complete mapping.

| Brand | Parent V2 | Queue | Worker execution source |
|---|---|---|---|
| OAS | tblb4ny2LVfj0VSlB · 100 | tblULSmrc8L9aoO8Y · 300 | Season 1 Content Calendar tbl9BuukDzcrZ8NJu |
| PGS | tblnmu1WwLJEaQr38 · 125 | tblYmGKG2mnTcbVWb · 300 | Content Library tblGjPRZV7QnVUOdQ |

OAS uses the default and PGS has a D1 profile override. The six reported PGS IDs are not the active parent mapping. Parent fields below follow Who, Pain analysis, Headline variations (all multiline), Concept, KPI and Pain Point ID. PGS concept is single line, OAS multiline. KPI and ID are single line. Neither parent ID should be substituted for the queue Episode ID.

- OAS — fldnYximT9ZrCjNpd, flduqVzKDDkRmyIVB, fld9F3aSAON3eF2mF, fldPIS7QQblodabXD, fldTWYOSzXFUvWEm4, fldllTzwFU5ZkYFd8.
- PGS — fldfE0t7KngJY7HhF, fld9r6p7zxT0cTQGc, fldkJcfMLprEEjZCc, fldCwZnoEbDS8iqKD, fldqT0Wb95URTnPpM, fldQtmOoPLpgYHt5j.

OAS Parent Pain Point is linked. PGS Master Pain Point is text. Resolve that join before previewing any V2 write. Existing src/airtable.ts has pull, PATCH/POST and pushQuiet. A config switch alone could redirect writes.

## Why the old research fell short

Reconstructed eight available case outputs from seven current D1 rows and one R2 archive. The original scoring sheet and its exact cohort were unavailable. The historical 2.8/5 cannot be reproduced. All eight recorded four planned queries. Six had no mentions. PGS-105 and 106 had two each and one candidate fact each. Only 2/8 yielded any lead. No claim that all 32 searches executed successfully. Both classic and Stability code return cases: [] deliberately. Count mentions, original candidates, fact-check outcomes and matched interventions separately.

OAS-109 constrained its first query to LinkedIn. Others mixed buyer surveys, button position and cart abandonment. Of eight fact rows, three were labelled Verified, four Softened and one To verify. A ground-floor delivery policy describes service conditions. It cannot establish a sales effect. PGS-101 looked for alumni outcomes, work permits and cost stories instead of the three-page application decision. Its current D1 contains only a brief. The archived four searches produced no rows or facts.

src/desks.ts appends hits in query order, caps them at 30 and opens the first four at 3,000 characters in classic, five at 3,500 in Stability. A single query can consume every slot. Anchor and URL matching can silently remove candidates. No saved prefilter trace establishes which filter fired historically. The new local hunter adds tiers, fit and a case library, but still has no autonomous second round. src/serper.ts discards related questions. src/reader.ts falls back to a browser and optionally caches, with no specific expiry for changing admissions rules. Start by ranking across queries, reading result sections and logging rejections.

## 31 requirements

Status describes the local implementation including this pilot. Complete means code exists for the stated narrow capability. No row certifies production quality. Paths below are under src unless prefixed research.

| ID | Status | Evidence and remaining boundary |
|---|---|---|
|01|Partial|research/desk.mjs runs independently. Useful discovery still needs human review.|
|02|Partial|Two linked rounds, no durable frontier or semantic reranking.|
|03|Partial|reader.ts, evidence.ts, research/check.mjs locate passages. Action links and compound entailment remain open.|
|04|Partial|icp.ts tracks existence, dependencies and next stability. Field provenance incomplete in pilot.|
|05|Partial|icp.ts and research/sheets.json identify sub-niche. Journey is provisional.|
|06|Partial|research/pilots.json connects desire to barriers. No market validation.|
|07|Partial|icp.ts card and briefwrite.ts. Card can be skipped in legacy flow.|
|08|Partial|icpresearch.ts and serper.ts. No comparable volume, sentiment and readiness measures.|
|09|Partial|youtube.ts metadata. No qualified creator watchlists or comment sampling.|
|10|Complete|headlines.ts independent six-mode engine, migration 0015.|
|11|Partial|headlines.ts gates and editable candidates. Immutable original across all sync paths unproven.|
|12|Blocked|airtable.ts targets execution tables. Missing reviewed V2 joins, revision diff and idempotency proof.|
|13|Partial|desks.ts KPI desk, pattern.ts measures. No complete evidence-linked concept set.|
|14|Missing|No keep/background/exclude and delivery controls. Prior plan deferred this.|
|15|Complete|pattern.ts cleanPattern and approvedPatternMd carry method, steps, checks and limits.|
|16|Complete|hooks.ts and review.ts implement recognition, gap and payoff checks.|
|17|Partial|Pilot has a separate alternative. No reviewed solution tree.|
|18|Complete|pattern.ts and approved OAS flow separate DIY from paid execution.|
|19|Partial|headlines.ts season and dedupe. No automatic parking of research alternatives.|
|20|Partial|pattern.ts decision rules and failure conditions. Suitability and cost trade-offs incomplete.|
|21|Partial|spine.ts and length planning exist. No live short/long regression comparison.|
|22|Partial|review.ts editorial checks and research/review.mjs excerpt audit. No publication authorization.|
|23|Partial|learnloop.ts proposal decisions. No performance attribution.|
|24|Partial|ai.ts and research/providers.mjs support swapping routes. Missing dynamic pricing and full capability registry.|
|25|Partial|libraries.ts, reader.ts, migrations 0016. No pilot cache or dynamic-rule refresh policy.|
|26|Partial|desks3.ts and public/index.html visual notes. Per-block coverage unverified.|
|27|Partial|access.ts, ai_usage, local call caps. No MCP mutation surface added, no atomic dollar reservations.|
|28|Partial|evidence.ts and pattern provenance. No per-script-element contribution trail.|
|29|Partial|Three paired public questions, recorded costs. No controlled ablations or saved ChatGPT comparator.|
|30|Partial|research/pilots.json proposes solution, desire, connected barriers, journey and test. Buyer validation and corrections pending.|
|31|Partial|research/channels.json and sheets loaded before search. Catalog, exact PGS ICP and pillar wording provisional. Nilmek context only.|

No editing or production features added. No production backup or restore drill performed. The local evidence snapshot is deliberately limited. Before rollout, take protected backups, verify restoration, test separate staging bindings, reconfirm mappings and require founder approval. No migrations or changes to DESK_IDS in this branch.
