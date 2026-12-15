# Customer decision review · 15 December 2026

Local review only. FULL_ICP=1 node run.mjs --audience with ICP_DB and ICP_CHANNELS as in ICP-LOCAL-QC.md produces new private files. For unknown conditions the interview question comes first. The previous suggestion stays under conditionalNext. Inactive desires stay inactive. Explicit routes keep priority. The paid path is unchanged.

The eleven linked public accounts in audience-voices.json were manually checked against their original pages. They provide self-reported statements. Identity, 24P client status, purchase outcomes, channel habits and private motives remain unverified. One decision per lead. The furniture manufacturer is adjacent to the showroom audience. The pet brand requested a designer without identifying a fit problem. The historical applicant had offers in hand and set costs aside. Confirm segment and stage before applying any recommendation.

| On-device check | Original | Added accounts | Changed question | Changed question without attribution and testimony |
|---|---:|---:|---:|---:|
| Furniture |4|4|5|4|
| Amazon |4|4|4|4|
| Oxford |4|4|5|4|

One greedy pass per input. The five checks cover role, current situation, goal, testimony and conditional action. The generic negative scored 2. The focused Amazon input failed testimony despite a hiring brief. The model provided no explanation. The focused comparison changes the question and the stripped comparison removes context along with quotes. Neither isolates a causal effect. Interviews, format ideas and field notes were added after grading. A fresh independent research quality benchmark remains open. No paid requests or deployment.

## Repeat locally

Use the frozen local baseline directory and compiled icp-check.swift executable described in ICP-LOCAL-QC.md. Keep runs private. Replace NEW_DIRECTORY with the directory printed by the first command.

~~~sh
node voice-local.mjs runs/icp-local-4KUuN8 runs/icp-input-1215/check
node focus-test.mjs NEW_DIRECTORY runs/icp-input-1215/check
node voice-review.mjs NEW_DIRECTORY
node --test *.test.mjs
~~~

Open review.html in the new directory. Original review stored in runs/voice-local-Kpjdso. 120 tests passed, TypeScript passed, 360 and 940 pixel layouts checked with all twelve conditional choices. Roll back by returning to 07c6451 on a separate branch. No database or production migration.

## Amazon follow-up · codex/amazon-seller-desire

Run voice-local-qCek1p uses the same frozen originals, unchanged Apple checklist and three more public accounts. Open review.html#amazon. A4 describes ad dependency, A5 corroborates the goal and A6 describes one shopper's review habits. A1 remains a distinct creative procurement brief. Amazon manager incentives, automatic following, ranking effects and review-driven sales remain unverified. Treat recommendations as experiments.

| Profile | Original | Added accounts | Focused | Stripped |
|---|---:|---:|---:|---:|
| Furniture |4|4|5|4|
| Amazon |4|5|4|4|
| Oxford |4|4|5|4|

The Amazon full input passed the evidence check. Its shorter version still missed that item. No reason was returned. Across three original briefs with accounts the mean is 4.33. The negative fixture remains 2. No broader quality claim. Five Amazon conditions tested on mobile and desktop. 120 tests passed. No API spend. Switch to codex/icp-customer-evidence at a873614 to undo this follow-up.
