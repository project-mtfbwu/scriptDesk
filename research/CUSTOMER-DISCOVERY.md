# Customer discovery QC

Draft for review. The release threshold is 4.5 on each dimension. Both are below threshold. No production changes, private runs, Airtable writes or automatic script approvals.

## What the searches found

Two live passes used public Shopify, College Confidential, Hacker News and Academia Stack Exchange searches. 270 successful queries returned 6,206 results including repeats. Two rate limits, 88 cooldown skips and 12 errors are preserved in customer-search-audit.json. A missing-array handling bug was corrected after collection. The 765 first-pass lexical matches across both files reduce to 729 after within-profile thread and excerpt deduplication. These are leads, not verified pains.

The strict filter processed the 765 rows, kept four, rejected 31 promotional, 137 missing a customer voice, 115 missing a decision and 478 missing the required service fit. All four were checked at source. An additional 13 reports were recovered by manual reading, including thread roots where snippets were vendor replies. The strict filter therefore misses genuine problems. Twenty older reviewed sources remain in the existing library. These 37 reports include indirect and overseas examples, may overlap and do not establish exact audience membership, frequency or willingness to pay. No profile reaches 200 distinct verified problems.

## Paired benchmark

OpenAI GPT-6 Luna and Claude Haiku 5.5 each scored original and expanded packets for furniture delivery, marketplace sizing and Oxford admissions, without browsing or arm labels. Same nine-dimension rubric, two runs, 24 total calls. The topics and model reviewers repeat. The second pass responds to first-pass feedback and is exploratory. No held-out generalisation or automated script quality is established. See customer-paired-audit.json for hashes, reasons and critical flags.

| Run | Accuracy baseline → expanded | Discovery baseline → expanded | Estimated USD |
| --- | --- | --- | --- |
| Initial | 3.33 → 3.67 | 2.33 → 2.67 | 0.009054 |
| Expanded | 3.67 → 3.50 | 2.17 → 3.17 | 0.010248 |

Costs apply repository rates to reviewer usage only. Search time, staff, hosting, acquisition and script costs are excluded. Prior 3.83 used an earlier Oxford judgment. Reviewed evidence includes human web research alongside collector results. The score cannot be attributed to the collector alone.

The three questions still lack matched shopper, quote and handover records, a returned unit linked to its ordered variant and original listing, and applicant-specific status and award decisions. Seek permissioned evidence before drawing outcome conclusions. No seller sales lift or admissions guarantee. DM ONLINE is a draft CTA with manual follow-up only.

## Reproduce from research with Node 26

Run npm ci in the parent checkout. Run node --test *.test.mjs from research. Public collection uses node harvest.mjs 1 and node harvest.mjs 1 shop,college. Respect source cooldowns. Pass their fresh directories to node customer-triage.mjs runs/leads.json RUN1 RUN2. Review every proposed row. The viewer uses reviewed public paraphrases and no raw lead text in this release.

To reproduce this viewer offline, run the following from research.

```sh
mkdir -p runs
node -e 'const fs=require("node:fs"); fs.writeFileSync("runs/replay.json",JSON.stringify(require("./customer-paired-audit.json").runs[1]),{flag:"wx"});fs.writeFileSync("runs/replay-pending.json","[]",{flag:"wx"})'
node live-qc-data.mjs customer-script.json runs/replay.json runs/replay-pending.json customer-reviewed.json runs/replay-qc.json
node live-qc.mjs runs/replay-qc.json runs/replay-site
```

For a new paired test use node customer-bench.mjs to freeze the public prompts. Inspect before sending. Only node customer-bench.mjs --paid-public RUN_DIR calls the configured AI Gateway. Preserve all scores and flags. The original first pass used customer-evidence-initial.json as customer-evidence.json. The live QC shows the second pass.

The isolated preview uses customer-discovery-qc-4da0cf6 with no production bindings. Roll back by removing only that Worker. Reverting the new branch commit restores the previous local behavior.
