# ICP review · 15 December 2026

Branch codex/icp-local-review, prior checkpoint 18d0724. Switch this isolated checkout to codex/core-evidence-qc to roll back. Default execution and all live records unchanged. No paid calls. No production workflow or script test. Only local audience selection and evaluation were exercised.

## Inputs

The 30-field contract comes from src/icp.ts. Production D1 supplied read-only channel snapshots filtered to exclude Airtable configuration and automation settings. The local OAS sheets matched the 13 furniture and 20 Amazon fields in the branch. Two furniture fields reflect founder knowledge. Other sheet values are hypotheses. The seven-field PGS computing segment remains provisional. There are 90 field positions including one OAS-only field in PGS. Forty contain values. Missing evidence is never backfilled from a different episode.

The OAS-109 and PGS-101 production titles matched their pilot briefs and Airtable calendar or library titles. Their local D1 episode titles differed. The OAS-801 walkthrough matched local D1 only. Title checks against production and Airtable were performed manually for this dated snapshot. Refresh before reuse. No direct permissioned customer record proving the three decisions was located. The PGS parent role does not establish a payer.

## Evidence and scores

Local model comparisons use the same prior public observations and recommendations with and without additional ICP context. The compact control is distinct from historic public grading. Numeric output collapsed to 1, free text failed label validation, and the constrained holistic judge gave the positive fixture 2 and all six pilots 2. Rejected for calibration. The separate checklist credited 5 items to the strong control and 2 to a generic negative control. Basic briefs received 4, 3 and 4 items, enriched briefs 4 each. Direct evidence of the target person's desire was missing across all three. No defensible 4.5 quality result or evidence of sales impact. The scenario checks verify routing, not actual willingness to act.

## Reproduce locally

In research with Node 26, set ICP_DB to the local Wrangler SQLite path and ICP_CHANNELS to the private, sanitized channel JSON keyed by OAS and PGS. For this checkout the snapshot is runs/icp-input-1215/channel.json. Keep the inputs and generated cards private. Run FULL_ICP=1 node run.mjs --audience with the two environment variables exported. Use ONLY_EPISODE=OAS-801 ICP_CONDITION=lowTraffic for a specific OAS scenario, or ONLY_EPISODE=PGS-101 NEEDS_FUNDING=no for the independent route. Paid mode remains opt-in and was not exercised. Public questions are curated independently of the private values. Cases and custom briefs remain on their existing routes without the new flag.

On a compatible Mac compile icp-check.swift with swiftc into runs/check. Run node icp-local.mjs "$ICP_DB" "$ICP_CHANNELS" runs/check then node icp-review.mjs RUN_DIRECTORY. The private report requires that run's cards and checklist output. icp-judge.swift is the separate failed holistic evaluator kept for audit. icp-local.test.mjs adds regression coverage. Run node --test *.test.mjs and in shorts npm run typecheck. Review all scenarios locally before considering any additional steps.
