# Investigation pilot · 14 December 2026

Run `node loop-review.mjs` from research for the saved interactive comparison, then open the printed path. No network is required to view the report. Use `node --test *.test.mjs` for offline tests.

The opt-in mode reuses existing audience, provider, reader and dossier code. Three public questions are pinned to the first requested case in case-targets.json. All local audience sheets remain provisional. Each new question uses missing terms from the best single matched quote, excludes unsupported numbers and asks for a source change or challenge. These topic-specific heuristics can miss synonyms or match a negative statement. They do not establish truth. Even full coverage can only trigger a review. Local action suggestions are authored hypotheses. The AI suggestions appear separately under each round.

## Live outcome

Nine Gateway requests cost $0.103316505. Meter rows contain UTC, model, input tokens, output tokens and USD, matched by unique token pair. Seven pages checked, three excerpts located and unchanged on recheck. Four unreadable pages included an unsupported PDF and two Oxford 403s. One furniture URL absent from provider citations was rejected. Zero exact cases. The furniture confidence label required surrounding context. The Amazon excerpt did not support the reported figure. Two manually reviewed Oxford pages in the report are background only. No credit awarded for them. All runs hit three rounds. No demonstrated quality gain. Earlier pilot had 5 of 8 matches with fallback cases allowed and two rounds. The changed constraints preclude a controlled comparison.

## Reproduce and roll back

Paid only with an available budget — `INVESTIGATE=1 node run.mjs --paid-openai`. Optional ONLY_EPISODE limits discovery to one topic. For a complete three-topic run, `node capture-loop.mjs UUID meter.json` reopens matched pages and creates a new private summary using the meter format above. Use `node loop-review.mjs runs/UUID-summary.json`. Manual annotations appear only on the frozen report. The cap counts calls, not dollars. No automatic retries. The historical two-round blind evaluator is unchanged and needs a separate compatible benchmark adapter for three rounds.

Changes under research include desk.mjs, run.mjs, dossier.mjs, investigation.mjs and investigation.test.mjs, capture-loop.mjs, loop-results.json, loop-review.mjs and this note. Omit INVESTIGATE for legacy mode or switch to codex/research-benchmark at a6bc88e. No Worker deployment, database, writer or editorial changes.
