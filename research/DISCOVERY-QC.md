# Phase 8 · Reading more of the same search results

Run `node discovery-review.mjs` in research and open the printed path. Both trials are saved for offline QC. Run `node --test *.test.mjs` to check the mechanics.

## What changed

The isolated reader ranked the 45, 77 and 91 distinct URL strings returned in each Phase 7 search by topic terms and likely case pages. It skipped earlier reads, query-bearing links and PDFs. Up to two pages per host and ten per topic. Of 30 additional checks, 13 yielded readable extracts. One social post was withheld from model input. The remaining 12 are leads. URL scoring can favor misleading titles, and the highest keyword density in one 430-character window can miss a critical limitation elsewhere.

Both arms used identical public objectives, instructions and models. Original means stable Phase 7 excerpts with nearby context, synthesized afresh. Expanded adds those extra passages. No new web searches or manual Oxford findings were added. Private cards stayed local. OpenAI generated findings and tests, then a separate Anthropic model graded only selected claims, quoted words, URLs, gaps and proposed actions without arm labels or provider identity. Trial one randomly happened to run expanded first on every topic. Trial two reversed the order using the same pages. These are repeated model judgments, not independent new searches. No human score, full-paper audit or accepted reference from ChatGPT.

## What to conclude

The four equally weighted measures are quote support, relevance, discovery and action. Each is 0–5. The mean across topics and trials moved from 0.92 to 1.38. This narrow diagnostic cannot be compared with the 2.8 historical rating or used for the nine-dimension release gate. Furniture tied at 1.875. Amazon rose from 0.5 to 1.5 with [first-party size chart guidance](https://www.aboutamazon.in/news/small-business/how-to-start-selling-on-amazon). Oxford moved from 0.375 to 0.75 entirely on action with zero selected facts. None of the three exact cases was established. Hold writer integration. The next useful test should seek actual experiments or first-person decisions, mark unavailable evidence explicitly, and separate mechanism or policy support from observed outcomes.

The 24 text-only Gateway calls cost $0.0059459 in total. Bills store UTC, model, input and output tokens, and USD matched uniquely within each trial window. Previous searches are sunk costs. No estimate of cost per approved script is implied.

## Reproduction and rollback

Run `node discovery.mjs 47847aac-8d0e-47e7-a617-41e9052a12b8` only with the original ignored Phase 7 logs in place and public network access. For paid reproduction use `node paired.mjs --paid runs/discovery-ID` and optionally set BASELINE_FIRST=1 for fixed control-first order. Each invocation uses up to 12 text-only calls. Run `node summarize-pair.mjs PREFIX METER.json` with the printed path prefix and a bill array per trial. The original frozen files remain untouched. Use only reviewed local inputs. No service endpoint was added.

New files are discovery.mjs, paired.mjs, summarize-pair.mjs, paired-results.json, paired-repeat.json, discovery-review.mjs, discovery.test.mjs and this note. Return to codex/investigation-loop at c42c830 for rollback. All changes are local. No Worker, Airtable, writer, D1 or R2 changes.
