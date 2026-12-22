# Archived: the V3 newsroom chain and the Tab 1 board (2026-12-22)

The founder asked (2026-12-22) to dump the old Tab 1 board into an archive. Nothing here is compiled or deployed.

What lives here:
- `tab1.ts`, `tab1.html`: the Tab 1 board (the "home tab" editor run, its board page, locks, notes and mismatch cards) and its `oas-tab1-run` workflow.
- `dossier.ts`, `tabs.ts`, `cards.ts`, `engine.ts`, `reapply.ts`: the per-tab heads, the block cards and block engine, the old Ask Anjay block cards, and the board's targeted reapply.
- `enrich.ts`: the Terra link-finding and Gemini video pass over a tab dossier.

What the live flow kept (copied out, unchanged):
- `src/newsroom/links.ts`: `pastBeats`, `libraryMatches`, `linksOf` (from `dossier.ts`).
- `src/newsroom/tools.ts`: `fullUrlOf`, `linkLive`, `tierOf` (from `engine.ts`).
- `src/newsroom/enrich.ts`: `watchVideo` (from `enrich.ts`).

The live flow is the old tab bar (Brief → First draft → Research 1 → Anjay input → Research 2 → Dossier → Story → Assets →
Script → Final), with each tab's Helium research in `src/tabbrief.ts` and Ask Anjay cards in `src/askanjay.ts`.
The D1 tables `tab1_runs`, `block_runs` and `asks`, and the R2 files under `episodes/<key>/tab1/` and
`episodes/<key>/<stage>/dossier-v*.json`, are kept as data; nothing writes to them any more.
