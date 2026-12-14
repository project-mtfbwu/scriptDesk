# Research Desk · founder review · 14 December 2026

**Decision requested** — Should related evidence be shown as background alongside one practical test, while any exact outcome claim stays blocked? Nothing here authorizes writing or publication.

## What changed

A claim can now have several individual findings. Each needs its own exact passage. A separate model checks the passage and the fit to the public research target. The reader checks offsets, numbers and source changes. A related result can suggest an experiment. It cannot prove that the experiment works. A missing source leaves a visible gap. The existing desk now directs its second search toward inaccessible originals, missing figures or contrary findings. A separate explicit follow-up can investigate a failed fit without sending the private card.

## Live QC

The initial four compound claims all had partial support from their first excerpts. This phase checked 11 smaller statements from those four inputs. Claude extracted the statements and OpenAI reviewed them. Ten were directly supported by the reviewer and local checks, one was partial. These are different units of analysis and include repeated facts. This is not a 91% research quality score. None qualified as exact proof. The Amazon capture changed and remains unsuitable for a strict same-page comparison.

| Pilot | Supported background | Blocked inference | What to do instead |
|---|---|---|---|
| Furniture | [Factory to Home](https://convertica.org/ecommerce-case-study-12-7-increase-in-revenue/) tested bundled FAQs. Order completion rose 18.1% across devices. Mobile was inconclusive. | Moving delivery information before the price alone raises mobile orders. | Keep the estimate identical and randomize its position. Watch completed orders per eligible mobile session and cancellations. |
| Amazon India | [US experiment documentation](https://sell.amazon.com/blog/manage-your-experiments) names metrics. | A size image improves an Indian seller's sales. | Check eligibility in India. Test a single image and monitor returns. |
| Oxford | [English graduate guidance](https://www.english.ox.ac.uk/admissions-process-graduate) ties funding to a January deadline. | Using it as the deadline for [Advanced Computer Science](https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science). | Check the actual course, intake and scholarship requirements separately. |

**Second investigation** — Two new public searches on the furniture question located [Baymard's usability finding](https://baymard.com/research-articles/furniture-and-home-decor-ux-research) at character 23,575, well beyond the old 3,000-character read. Shoppers wanted to factor delivery costs into the purchase decision. That supports making costs knowable. The optimal position remains an open test. The other result repeated the same agency case. A PDF was inaccessible to the text reader. No independent replication found in this run.

## Reproduce

From shorts/research run `node --test *.test.mjs` offline. Paid calls below require Wrangler and an approved budget. Reports are new private files under runs/. Only use public inputs and public targets.

~~~sh
node verify-run.mjs --paid-verify
ONLY_EPISODE=OAS-109 REVIEW_FILE=runs/verification-UUID.json node run.mjs --paid-openai
node verify-run.mjs --paid-verify runs/UUID-0.json 'Public intervention, audience and outcome'
~~~

Use ONLY_EVIDENCE=E2 to check just one omitted source. No automatic paid retry. Reports never grant script approval. Per-invocation call limits remain in place, with no cross-run dollar lock. No Worker changes, schema changes, Airtable writes or new editorial features. Revert the research-only commit to remove this phase. Keep the ignored reports for future comparison.

## Cost and failures

Gateway total for this phase **$0.028156** across nine calls, including the first token-limited extraction and the targeted recheck. Earlier pilot expenditure was $0.184197. See [the live results](qc-results.json) for the claim decisions, source hashes, offsets and metered calls. Full excerpts remain local in runs/.

The first extraction exhausted its output budget. The next used Haiku with extended thinking disabled. The follow-up extraction omitted the repeated agency case. That historical report says needs_review, but the updated code now marks missing coverage incomplete. The targeted recheck found two context-only statements, one partial and two missing quotes. These are separate from the 11-statement benchmark. No evidence here establishes an exact causal claim, independent human rating, or end-to-end script cost.
