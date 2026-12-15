# Decision-first ICP library

The ranking is an editorial proposal based on fit with the channel, urgency of the decision and ability to test a useful intervention. Public examples cover Amazon, family furniture and Oxford. The family account concerns manufacturing and the Oxford account concerns an applicant with offers. Neither represents everyone in that segment. Seventeen other decisions need firsthand research. No profile is presented as a verified client.

Open the private preview in runs/priority-AZJS5n/index.html or run `node priority-review.mjs` from research with Node 26 to generate a fresh one. Choose OAS or PGS, then a profile. Each card includes a question that could change the recommendation, an independent action, a stopping condition and an outcome measure.

In the branch UI open ICP Library and add a new sheet. Choose a starter before typing or use the custom option. All proposed fields begin as hypotheses. Save is explicit. The six questions also guide drafting and research. Saved questions have the existing 12-line cap, with user text first. They are prompts for investigation, not proof of completed research. The editor does not force answers. Existing sheets are not backfilled. Choose a saved sheet explicitly for a specific episode, as automatic matching still considers the first six saved sheets.

Local testing should use the checked-in public assets directly with `npx wrangler dev --local` from shorts. The existing npm dev and build commands regenerate public/index.html from an older prototype lacking the ICP editor. Resolve that mismatch before release.

## Checks

- 20 profiles at 360 and 1080 pixels, with all 20 editor submissions intercepted in a local browser harness.
- Sheet save, reload and update tests using the real sheet functions, the two ICP migrations and SQLite in memory. No production writes.
- Three FULL_ICP audience preview runs include the matching decision hypothesis alongside their existing evidence.
- No new model benchmark or paid calls. These checks measure workflow behavior only.

Changes cover src/icp-priorities.ts, src/api.ts, src/icp.ts, src/icpresearch.ts, public/live.js and the research preview, runner, tests and this note. Return to codex/amazon-seller-desire at 9fbd967 to roll back. No migrations or deployment.

## Evidence review · 15 December 2026

The new report is runs/priority-xkLSvk/index.html. Run node priority-review.mjs to regenerate. Twenty primary accounts are mapped by profile name in src/icp-priorities.ts. Each excerpt was checked on its public page. The six 4/5 profiles also have a second account in priority-comparisons.json for human review after scoring. These are separate people, including buyers and operators. Identity, geography, motive and willingness to pay are only supported as far as the accounts state. The source check date is distinct from the publication date. Historical examples do not establish current policy.

| Audience | Original | First pass | Retest | Full marks |
|---|---:|---:|---:|---:|
| OAS | 4.00 | 4.50 | 4.70 | 7/10 |
| PGS | 4.00 | 4.70 | 4.70 | 7/10 |
| Combined | 4.00 | 4.60 | 4.70 | 14/20 |

One greedy Apple Foundation Models pass per arm using the unchanged icp-check.swift executable. Each input retains all original fields. The first pass adds priority-first-accounts.json. The retest uses the current account, with two replacements and five excerpt refinements. The score covers role, situation, goal, direct evidence and action. All losses were on direct evidence. The result is in-sample, sensitive to wording and uncalibrated for motive strength. It does not score the whole research system or establish customer demand. The profile-specific questions, service recommendations and KPIs require customer testing.

Run node priority-benchmark.mjs with baseline, updated or retest followed by the compiled checker path in a fresh output directory containing priority-first-accounts.json and the frozen priority-baseline.json for the two later arms. The runner refuses to overwrite scores. Tests check exact input hashes. No paid calls. The previous page build warning still applies. Revert to 40756b1 to undo this branch. No remote writes.
