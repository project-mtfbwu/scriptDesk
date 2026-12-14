# Research transfer and writer compatibility · 14 December 2026

From research on codex/quality-transfer, run `node transfer-qc.mjs`. Open review.html in the printed directory. handoff.json records three blocked previews. Run `node --test *.test.mjs` for the offline suite and run `npm run typecheck` from shorts. No service calls are made by the QC command.

## What passed

The unchanged quality-review.mjs rubric compared prior versus revised proposals in both orders using two models. The edited pilots averaged 4.58/5 (55/12). Furniture and Amazon each scored 4.75 and Oxford 4.25. The prior versions scored 3.58 against these revisions, different from the earlier 4.17 against weaker alternatives. Presentation and comparator effects make these relative diagnostics. Scores are repeated observations on three topics, not 12 independent topics. The 4.5 mean is a usefulness result only. No full nine-dimension grade, exact case, or publication clearance was granted.

Three new questions reused existing audience segments and public-only searches. First suggestions scored 2.00. The first synthesis averaged 4.33 (52/12), with 4.00 for access and 4.50 for each other topic. The first suggestion had less evidence and typically included a guardrail in its action text. This measures the whole change, not only writing. All synthesis outputs are unedited. Initial retrieval yielded no usable excerpt for two topics. After seeing these failures, I added a bounded macOS PDFKit reader and keyword retrieval on existing leads. This is a development set, not a sealed independent test. Recovered excerpts include old or category-specific guidance. They cannot authorize a title change. The Oxford source is department-specific. A second synthesis pass scored 4.17 (50/12) against the same first suggestions. The raw Oxford revision invented a hypothetical paid reference service. This is retained only for audit. The narrow veto and prompt correction were added after grading, and tested against that recorded failure. They cannot catch every unsupported assertion. No revised answers were adopted.

The pilot comparison carries forward earlier captures except for a new furniture passage and manual [Oxford Optiver](https://www.ox.ac.uk/admissions/graduate/fees-and-funding/fees-funding-and-scholarship-search/optiver-foundation-scholarships) checks. The [course](https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science) and [Clarendon](https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants) pages were also checked. 13,809 visitors per arm is the earlier calculator's illustration, not a universal sample requirement.

## Integration and cost

Contract tests parse public/index.html and src/spine.ts, compare both serialized prompt paths and reject key, beat and outline drift. Real pilot previews hold. Positive serialization is synthetic. No writer invocation, live channel override check, deployment, customer communication or production mutation. Next release gate requires separate factual verification, representative unseen topics, full scoring and real approved packets.

48 Gateway calls cost $0.089162895. That includes six web calls, three first syntheses, three draft revisions and 36 text reviews. The pilot and fresh report includes 33 metered calls. The second report includes 15. Each tuple is UTC, model, input and output tokens and USD. The logs were matched uniquely by token pair in each time window. This excludes local compute and Codex use. No cost per accepted script is established.

## Files and rollback

- Reader and recovery: reader.mjs, pdf-reader.mjs, pdf-text.swift, recovery.mjs, transfer-rescue.mjs. PDF extraction is opt-in, requires macOS Swift/PDFKit, retains the size and URL controls, and skips locked, non-copyable or over-100-page files. No OCR.
- Pilot and transfer: refinement.mjs, refinement-results.json, transfer.mjs, transfer-review.mjs, revision-pass.mjs, transfer-gate.mjs, transfer-summary.mjs, transfer-results.json, transfer-revision.json.
- Offline QC: contract-check.mjs, contract-check.test.mjs, transfer-qc.mjs, transfer.test.mjs and this document.

Paid commands are optional. For an authorized rerun, use `node transfer.mjs --paid` to create a fresh directory, `node recovery.mjs FRESH` to recheck public leads, and `node transfer-rescue.mjs --paid FRESH RECOVERY` to synthesize missing answers. `node transfer-review.mjs --paid` grades pilots, or pass the rescued directory as a final argument to grade fresh topics. An optional `node revision-pass.mjs --paid RESCUED` drafts an audit version. Compare separately. Keep raw outputs private in runs. No automatic budget reset or paid retry is provided. Switch back to codex/research-quality at eb778a0 to roll back. The earlier worktree and main are untouched.
