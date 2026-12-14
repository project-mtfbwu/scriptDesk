# Research Desk · isolated pilot

**Hold release.** Both native search providers worked through the existing Cloudflare AI Gateway. Both found a relevant furniture experiment, but neither justified the exact intervention. Prioritize the evidence attached to each claim, preserving the existing writer.

Read [the 31-point audit](AUDIT.md), [eight case records](baseline.json), [paired run results and verdicts](benchmark.json), [Gateway ledger](gateway.json) and [assisted pilot briefs](pilots.json). All dates are 14 December 2026 unless specified.

## Real benchmark

Both routes received the same public questions. Each call requested at most one web tool use, with two sequential rounds per topic. OpenAI can expose multiple action items, including opens, per request. Do not price those as separate searches. Lead counts in the JSON are per round, not unique primary sources. Time excludes proxy startup.

| Topic | Route | Rounds | URLs checked | Passages located | Seconds | Gateway USD |
|---|---|---:|---:|---:|---:|---:|
| OAS-109 | OpenAI Luna | 2 | 1 | 1 | 16.8 | 0.02268 |
| OAS-109 | Claude Haiku | 2 | 1 | 1 | 24.0 | 0.02530 |
| OAS-801 | OpenAI Luna | 2 | 2 | 1 | 25.1 | 0.02314 |
| OAS-801 | Claude Haiku | 1 | 0 | 0 | 13.4 | 0.01295 |
| PGS-101 | OpenAI Luna | 2 | 2 | 0 | 24.0 | 0.02299 |
| PGS-101 | Claude Haiku | 2 | 3 | 1 | 40.4 | 0.02805 |

Five of six runs reached a follow-up. Claude returned invalid JSON on Amazon, so the remaining Oxford brief ran separately. Four of nine URL checks located the requested words, one missed the passage and four were inaccessible. Both routes used the same furniture source. There were zero accepted exact cases or approved dossiers. No winner established.

The six runs cost **$0.135106**. Two probes and two preliminary format failures added $0.048568. Two initial HTTP 400s cost zero. Two separate tool-free reviews added $0.000522. **Total $0.184197** from Gateway logs, with no duplicate search surcharge added. No estimate for fixed subscriptions, human review, infrastructure, subsequent writing or eventual cost per accepted script. Six trials cannot establish the ~$1 finished-script target.

A separate Luna call saw claims sorted by excerpt and matching passages without provider identities. All four were partial. This is an automated evidence check, not an independent human rating. Then expand.mjs ranked complementary text on identical page hashes. Three claims qualified, since Amazon's page hash changed. One improved to direct support and two remained partial. The direct one was Oxford English, wrong department for the computing brief. Keep it out. Rejecting a compound assertion does not mean the underlying publisher is wrong. Break assertions down and verify the population, action and result separately.

No authenticated ChatGPT reference, old 2.8 scorecard, full paired Serper rerun or founder rating was available. No weighted 4.5 score assigned. Historical Serper results give diagnostic context only. Do not scale until a blinded comparison measures accuracy, discovery, source fit, ICP fit, recursion, insight, counterevidence, utility and cost under equal conditions.

## Decisions the assisted research changed

These are analyst conclusions from opened public sources. The pilot briefs contain this assisted layer. The native calls used only public questions and did not receive the conclusions.

1. **OAS-109.** [Convertica's Factory to Home experiment](https://convertica.org/ecommerce-case-study-12-7-increase-in-revenue/) bundled shipping, warranty and payment below the description. The agency reports 12.7% higher revenue per visitor overall. Mobile was inconclusive. No published duration. [Baymard's product page research](https://baymard.com/research-articles/current-state-ecommerce-product-page-ux) suggests a cost estimate. Ask a shopper to determine the delivered cost to an upper floor before checkout. Then hold rates constant and vary only where the answer appears. Measure contribution per visitor by device and check cancellations. Avoid claiming a policy or this bundle proves a before-price effect.
2. **OAS-801.** [Amazon India](https://sell.amazon.in/brand-registry) includes secondary images in its testing options. [US guidance](https://sell.amazon.com/tools/manage-your-experiments) identifies traffic as a constraint. Check the Indian ASIN's eligibility before commissioning photography. If eligible, test one dimension image and monitor units per unique visitor alongside returns. Otherwise test comprehension without estimating a sales lift. No verified seller case isolated that move.
3. **PGS-101.** Cross-check the [course](https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science), [university deadline guide](https://www.ox.ac.uk/admissions/graduate/application-guide/starting-your-application/when-to-apply) and [funding search](https://www.ox.ac.uk/admissions/graduate/fees-and-funding/fees-funding-and-scholarship-search). Track the earliest relevant award deadline separately from admission. [Nina Bengtsson's Oxford account](https://www.bsg.ox.ac.uk/blog/budget-well-do-your-research-and-dont-give-thinking-creatively-fund-your-year-master-public) describes combining awards after missing others. A Danish MPP experience cannot establish an Indian computing applicant's prospects. The web research tool could open Oxford pages that returned HTTP 403 to the direct reader. Refresh the exact course, intake and funding terms before use.

## Run locally

From shorts/research with the repository dependencies installed and Node 26:

~~~sh
node --test desk.test.mjs
node run.mjs --recheck
~~~

Recheck makes public HTTPS GETs against curated leads, with no model calls. It does not repeat discovery. A failed parent stops dependent checks. JSON and text dossiers are created exclusively under ignored runs/. No parent Worker routes, credentials, bindings or migrations are added. The proxy exposes AI only. Paid commands require Wrangler authentication and incur new charges:

~~~sh
ONLY_EPISODE=OAS-109 node run.mjs --paid-openai
ONLY_EPISODE=OAS-109 node run.mjs --paid-claude
node run.mjs --paid-openai my-brief.json
node expand.mjs runs/REPORT.json
node review.mjs --paid-review runs/REPORT.json
~~~

For a new brief copy one object from pilots.json, change its episode label, objective, solution, alternative, audience and decision context. Set publicQuestion to a safe standalone search question. Omit rounds for a new search. Choose sheet 1 for Amazon, 2 for furniture or masters for PGS, or supply customSheet in sheets.json format. Never include private details in publicQuestion. Review sends just claim text and excerpts to the model. Supply public reports only. The private card stays local after automatic approval review rejected transmitting private profiles and briefs. The search model cannot independently reason over that private context. The first two sheets preserve local draft data. The PGS segment, journey, offer fit and pillar wording are hypotheses. Confirm them before downstream use.

The standalone desk is a CLI. Paid discovery is bounded to two calls per brief and six per invocation, without automatic paid retries. Control-C stops the local process. Attempt files mark possibly charged calls. No cross-process spending lock, hard dollar enforcement, durable resume, authenticated UI, standalone Serper credential, Worker browser fallback, full PDF ingestion or verified commercial data yet. Existing src/serper.ts and src/reader.ts use live bindings and accounting writes. A staging adapter should isolate those first. Provider functions can be swapped without changing the writer. The reviewer and assessCase helper are advisory. The pilot never authorizes publication. Tests cover mechanics, not audience truth.

## Files and rollback

All changes are under research/. The runner is run.mjs, with desk.mjs, providers.mjs, proxy.json, probe.mjs, reader.mjs, check.mjs, expand.mjs, review.mjs and dossier.mjs. Inputs are channels.json, sheets.json and pilots.json. Tests are desk.test.mjs. Evidence is baseline.json, benchmark.json and gateway.json. Documentation is README.md and AUDIT.md. A local .gitignore excludes runs/. The pre-existing parent .gitignore edit is untouched.

Stop local commands, preserve runs/ privately and switch back to stability-pipeline. No remote rollback is needed. If ever integrated, disable the research flag first, retain workflow indices and all historical outputs, and restore the last verified Worker deployment if required. Reconfirm the then-current version before any rollback.

## Test the OAS review locally

On branch `codex/oas-calibration` with the existing shorts dependencies and Node 26, run the following from shorts/research.

~~~sh
node --test *.test.mjs
node preview.mjs
node calibration.mjs OAS-109
~~~

Open the newly printed review.html path. Toggle both topics and expand evidence. The proposals are hand-authored comparisons with the founder's guidance in docs/prompts/source/24P_02_Script_and_Stability_Handoff.md sections on the OAS examples and the actual Amazon paper rehearsal. Neither is a new approved script. The frozen briefs determine focus. The earlier finish/date method and package contents example remain available independently.

For a custom comparison run `node calibration.mjs OAS-801 my-hook.json` with a local file containing `{"narrator":"Do you sell on Amazon?","founder":"This will increase sales by 30%."}`. This deliberate negative control reproduces a Worker blind spot. The extra local pass checks the founder line using the existing single-line result detector. It flags the unsupported number while retaining the exact text. These checks cannot judge truth, spoken quality or audience resonance. No evidence IDs are authorized. The tutorial requires review and the long format lacks an exact case. No writer, network or database call occurs.

Return to the prior phase with `git switch codex/research-desk` from shorts. Generated previews remain private under runs/. No production rollback is needed.
