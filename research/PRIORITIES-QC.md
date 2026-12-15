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
