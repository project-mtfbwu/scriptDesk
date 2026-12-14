# Repeat case search · 14 December 2026

From this checkout's research directory use Node 26 with the existing shorts dependencies. Run `node benchmark-review.mjs` and open the printed path. Run `node --test *.test.mjs` for offline checks. No paid calls are needed to review the frozen results.

## Decision

Hold full educational scripts. Both previous case searches and this repeat found zero cases meeting the exact populations, interventions and outcomes. The archived OAS-109 and PGS-101 case stages in baseline.json each recorded four queries and no candidates. OAS-801 has no comparable production record. Different original scopes, unrecovered original grades and no saved ChatGPT reference prevent a historical quality delta. This measures the case workflow, not the entire 20-topic program.

## Actual run

The public question, model, two-round limit and local provisional profiles match the prior case pilot in case-results.json. The follow-ups vary. The first pilot located 7 of 10 excerpts. This repeat located 5 of 8, including two for furniture, two for Amazon and one for Oxford. Two unreadable pages, one unmatched quote and three rejected duplicate submissions. A lead is not a read. No submitted URL was rejected as unconsulted. That does not certify every lead. Search times were 28.94, 34.29 and 39.82 seconds. No scripts generated.

A separate model saw public questions, proposed tests, caveats, quoted text and source URLs without provider labels or private profiles. It scored seven dimensions with weights 20,20,15,10,10,5,5 divided by 85. Mean 2.02, minimum 1.88. Scores are partial diagnostics. Neither ICP fit nor cost efficiency was graded. Founder review and full 4.5 gate remain outstanding. The first Oxford assessment invented E1 and a third round. Validation rejected the extra ID and a constrained rerun scored E2. The reviewer sometimes confuses factual support with fit and misses detail outside the quote. Treat rationales as model judgments.

Longer excerpts yielded 13 proposed statements. Eight passed local and model support checks as context, including two from a changed Amazon page. Five held. The splitter introduced figures beyond the original claim and a mismatched percentage. No statement cleared exact fit. The Oxford source suggests a useful question about funding priorities, but its author receiving awards cannot establish a choice. Round two repeated the source. Furniture shifted toward date accuracy. Amazon drifted to main images. Next experiment should keep the original decision fixed, request a different primary source on duplicate hits and separate novel facts from claim decomposition. No live writer change.

## Costs and provenance

Each call in repeat.json records UTC time, model, input tokens, output tokens and Gateway cost in USD. Matched by unique token pair in this run window. Six searches, four blind reviews including the invalid assessment and two shared verification calls cost $0.07410777. Prior pilot spend approximately $0.305626. Average research cost here is $0.02470 per topic. No accepted dossier or full-script cost is established.

For a separately budgeted repeat use `CASE_HUNT=1 node run.mjs --paid-openai`, then `node blind.mjs --paid-review UUID` and `node recheck-pilot.mjs --paid-verify UUID`. Local logs are private. This run used ONLY_EPISODE=PGS-101 for the corrected review. freeze.mjs is the snapshot utility for this particular retry layout. It accepts search UUID, initial blind filename prefix, corrected Oxford prefix, expanded report basename and meter JSON path, and refuses to overwrite repeat.json. Do not run paid commands for ordinary QC.

Branch codex/research-benchmark starts at 51ea05f. Separate checkout uses a local link to the original installed dependencies. Changed files are this note, blind.mjs, recheck-pilot.mjs, freeze.mjs, repeat.json, benchmark-review.mjs and repeat.test.mjs. Roll back by returning to codex/oas-calibration. Main, production, Airtable and scripts are untouched. Retain local runs for audit.
