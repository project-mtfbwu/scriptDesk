# Phase 1: ICP Library, Stability mode and ICP Reality card

Builder report, 2026-12-11. Branch `stability-pipeline`.

## What was built
- **ICP Library (D1 `icp_sheets`).** One sheet per channel × sub-niche. Each field is `{value, status, evidence?}`. The status is one of founder / hypothesis / observed_once / observed_repeatedly / verified, and the optional evidence is `{quote, url, date, platform, who, group}`. The table also has `language` (exact phrases; phase 2 fills it), `questions` (what research should check) and timestamps.
- **Fields.** The 25 fields of formula §3, plus 5 from spec stage 1: `maturity`, `decides`, `influences`, `trust` and `their_customers`. That makes 30. `their_customers` is OAS only.
- **ICP sheet drafter (spec stage 1, Haiku).** The founder gives a name and a description, and the drafter returns a draft. Nothing is saved until Save.
  - The code forces every status to founder or hypothesis, so a draft can never say "observed" or "verified".
  - Unknown keys are dropped.
- **CRUD helpers:** list, get, save (insert or update, scoped to the channel) and delete.
- **ICP Reality card (spec stage 3, Haiku).** It narrows one sheet to one episode. The fields are current existence, current stability, desired stability, objective, FOMO, existing pattern, valid part, knowledge gap, candidate pattern, desire and higher stability. It also returns "none" (no sheet fits, and why) and "split" (the headline needs two episodes).
  - **Status is set by code, not by the model.** Each value names the sheet field it came from, and it carries that field's status. The card can never claim more certainty than the sheet has.
  - The candidate pattern is always "hypothesis", and the valid part is "conclusion" (our strategic conclusion).
- **Brief step, Stability mode only.** The Brief desk makes the card alongside its own rows, in a separate call, so the Brief prompt itself is unchanged.
  - The card is saved inside the Brief output as `brief.icp`.
  - A failed card never fails the Brief: it says why.
  - A **Make the ICP Reality card / Make it again** button calls a new route, which makes only the card and merges it into the Brief output. The founder's picks on the other Brief cards stay. A failed call never replaces an existing card.
- **Brief writer.** It changes only in Stability mode, and only when card fields are marked Use.
  - It adds three sections: **Where they stand**, **What they already know and do** and **The gap we think exists**.
  - It adds the stage-0 rules and the channel rule to the prompt.
  - It passes each kept field with its status in brackets. A field the founder edited becomes "founder".
  - The three headings are required, with the same retry-then-refuse check the existing sections have.
- **Page.**
  - The channel profile has an **ICP Library** panel: a list with status counts, **+ New sheet**, Edit and Delete.
  - The sheet editor is a modal: sub-niche name, description, **Draft from my description**, every field grouped (Who / Reality / Decision / Drivers / Thinking / Missing / Outcome / Distribution / Their customers), a status dropdown and status pill per field, read-only evidence, and research questions.
  - The episode header has a **Stability mode** switch (off by default). When it's on, it shows an **ICP sheet** picker: a sheet, or "Let the ICP Reality desk pick".
  - The Brief tab shows an **ICP Reality card** panel in Stability mode. It reuses the Brief item pattern (`bf-item`, Use / Skip, pencil edit, "Edited by you", History steps), with a status pill on each field.
  - Card fields count toward the "N Use · N Skip · N not decided" line, "Skip the undecided", the stale "Rewrite the brief" check, and the approved brief's `kept` list.

## Files changed
- `migrations/0013_icp_sheets.sql` (new): adds a table only.
- `src/icp.ts` (new): stage-0 rules, field list, statuses, storage, drafter and Reality card. It doesn't import `desks.ts`, so there's no import cycle.
- `src/desks.ts`: the Brief desk makes the card when `meta.stability` is on. Adds `stabilityCard()`.
- `src/briefwrite.ts`: the Stability sections and the card input.
- `src/api.ts`, new routes:
  - `GET /api/icp`
  - `GET /api/icp/:id`
  - `POST /api/icp/draft`
  - `PUT /api/icp`
  - `DELETE /api/icp/:id`
  - `PUT /api/episodes/:key/stability` (`{stability, icp}`)
  - `POST /api/episodes/:key/icpcard`
- `public/index.html`: Stability block (`stabilityBar`, `icpCardSection`, `icpLibraryPanel`, `editIcpSheet`), plus `KINDS.icp` and `BRIEF_CARD_KINDS`.
- `public/live.js`: `icpApi`; reads `out.brief.icp` into `ICP_CARD`; loads the library on boot and on channel switch.

## How Stability mode switches it on
- `meta.stability` (bool) and `meta.icp` (sheet id or null) are written only by `PUT /episodes/:key/stability`. That route changes only those two keys, with `json_set`.
- The History save's meta whitelist doesn't include them, so page saves never touch them. Start over keeps them.
- When `meta.stability` is off:
  - The Brief desk makes no extra call, and its output is the same shape as before (no `icp` key).
  - The Brief writer's prompt is byte-for-byte the old one, because every insertion is an empty string.
  - `KINDS.icp` returns no cards, so every count, stale check and "skip undecided" on the page is unchanged.
  - The episode header shows a single line, "Stability mode: Off: this episode runs as before." That line is the only visible change on non-Stability episodes; sample (demo) episodes don't show it.
- `DESK_IDS` and `progress` are untouched. Nothing new was added as a run step.

## How to test it locally
1. `npx wrangler d1 migrations apply oas-script-db --local`
2. `npx wrangler dev --local --port 8787` (or the "script-desk" preview).
3. Channel profile → **ICP Library**: + New sheet, or Edit one; change a status; Save.
4. Open an episode whose Brief has run, and switch **Stability mode** on. Pick a sheet, or let the desk pick.
5. Brief tab → **Make the ICP Reality card**. Then Use / Skip / edit its fields, and **Write the brief**.
6. Switch Stability mode off: the card panel disappears and the counts go back to Brief + Premise only.

## What I tested, and the result
- **Typecheck.** `npx tsc --noEmit`: clean before and after. There were no errors at the start of the phase.
- **Migration.** `0013_icp_sheets.sql` applied locally.
- **Routes (local, curl):**
  - list, get, save (insert and update), validation ("Name the sub-niche first.", unknown id), unknown keys dropped, invalid status → hypothesis, delete (and a second delete → 404).
  - A get or delete across channels returns 404.
  - `stability`: rejects an unknown sheet id, and saves `{stability, icp}` (the episode GET shows both).
  - `icpcard`: refuses when Stability mode is off ("Turn on Stability mode first."). When the model fails it returns 502 with the reason and keeps the existing card.
- **Two OAS sample sheets, created in the LOCAL DB only:** "Indian brand owner on Amazon.in" (20 fields, all hypothesis, from the sample run's stage 1) and "Furniture showroom owner" (13 fields; 2 founder lines taken from the founder's own showroom context in the page's New episode form, the rest hypothesis). Nothing was seeded into the live DB, and the migration seeds nothing.
- **Page (local preview):**
  - The ICP Library lists both sheets with status counts. The editor opens with 30 fields on OAS and 29 on PGS (no "Their customers"). A status change re-paints its pill and saves (checked through the API). Draft with an empty description shows "Name the sub-niche and describe them first."
  - Stability switch on and off: saved on the server, and the header text changes.
  - ICP Reality card on a temporary local test episode (`OAS-901`, with a hand-made card from the sample run's stage 3):
    - Use, Skip and edit work and record History steps. An edit marks the field Use and shows the "Founder" pill.
    - The counts include the card fields when Stability mode is on and drop them when it's off.
    - "Make it again" without a model shows the reason and keeps the card.
  - On a non-Stability episode (OAS-108), the Brief tab is unchanged and the header says "Off".
  - The browser console showed no errors apart from that expected 502.
  - After the tests, the temporary episode's rows and local R2 files were removed. OAS-108 was only read.
- **Model workers, through a scratch harness with a fake AI binding:** esbuild bundle of the real `icp.ts` and `briefwrite.ts`; not committed.
  - The drafter forces "verified" to hypothesis, drops unknown keys, keeps `their_customers` only on OAS, and its prompt carries the stage-0 rules, ACOS, "OAS sells aggressively" and the PGS "knowledgeable friend" rule.
  - Card statuses follow the source field (founder, observed_repeatedly and hypothesis carried over; candidate → hypothesis; valid part → conclusion; an unknown source field → hypothesis). A "none" answer gives no rows and keeps the sheet name.
  - Brief writer, off: no Stability sections and no card in the prompt.
  - Brief writer, on: the 3 sections and the rules are in the prompt, and kept fields arrive with their status (the edited one as `[founder] … [edited by the founder]`).
  - Brief writer, when the model leaves the sections out: it retries once and then refuses to save.

## Real model spend
**$0.00.** `wrangler dev --local` can't reach the AI binding ("Binding AI needs to be run remotely"). Plain `wrangler dev` tries to open a remote proxy session, which is blocked by Cloudflare Access in a non-interactive shell. I didn't work around it, because the brief says nothing remote. No real Haiku call ran.

## Open
1. **The drafter, the card and the new Brief sections are untested against a real model.** The prompts are wired and the parsing and status rules are checked offline, but output quality is unchecked. QC or the founder should run one draft and one card on a machine where the AI binding works: about $0.01 to $0.02 on Haiku.
2. **The Airtable fields for the card** (persona, message, desire, offer, CTA) reach the card only through the headline, the founder's context and the existing meta in `episodeText`. The full Airtable record import is phase 5 (the Input reader / Headline Desk contract). Missing fields are never invented.
3. **The card is made with the Brief only when Stability mode is on before the Brief runs.** For an episode switched on later, the founder clicks **Make the ICP Reality card**, which doesn't redo the Brief.
4. **Evidence on sheet fields** is stored and shown read-only. Adding evidence by hand isn't in the editor yet; the ICP researcher fills it in phase 2. The `language` list is also read-only for now, for the same reason.
5. **The editor's textareas are tall** (the page's global textarea style), so a 30-field sheet is a long scroll. This is cosmetic.
6. **Sheet deletion leaves a stale `meta.icp`** on any episode that picked the deleted sheet. (Corrected in the fix round: before the fix, this blocked the Stability switch; see QC I1.) Now the switch sends the id only if the sheet still exists, otherwise null, and clears it on the episode. Until the switch is next used, the stored id stays, and the card falls back to letting the desk pick.
7. **QC minor items left for later** (from `docs/build/phase-1-qc.md`):
   - **M3:** the editor lets anyone set Observed or Verified with no evidence.
   - **M4:** drafter wording. `failed_patterns` should be only what the founder said they tried, and Founder only for what the description says. The code still forces every other status to hypothesis.
   - **M6:** Undo doesn't bring back the previous card, same as the Brief rows.
   - **M7:** "What they're stuck on" stays in Stability briefs. This is for phase 2, when stage 4 replaces the decide-early parts.
   - **M8:** deploy order. Apply migration 0013 remotely before deploying, or the ICP Library shows "Couldn't load".
   - **M1 (partly open):** when a channel has more than 6 sheets and none is picked, only the first 6 are offered, with no note.

## Deviations from the spec, and why
- **The sheet has 30 fields, not 25.** Formula §3 lists 25. Spec stage 1 adds maturity, the decision fields and their customers, and the brief says the spec and the founder sources both count, so I kept both. "Who decides / influences / trust" are three fields instead of one DECISION line, so each can carry its own status.
- **The card also carries current existence, current stability and desired stability** (not in the stage-3 field list), because stage 4's "Where they stand" takes them "from the approved card".
- **The sample's "Hook seed" line isn't on the card.** It isn't in the spec, and hooks come in phase 4.
- **Card statuses come from code** (from the sheet field each value cites), not from the model. This is stricter than "carry each field's status", and the model can't upgrade a hypothesis.
- **The card lives in the Brief output (`brief.icp`)** and is approved through the Brief's own Use / Skip at the existing "Your brief" stop. No new desk id and no new run step.

## Fix round (after QC: FIX)
- **I1 (Stability switch stuck after a sheet is deleted).** The switch sends the sheet id only if the sheet is still in the library, otherwise null. It also clears `e.icp`.
  - Tested locally: a test episode pointing at a deleted sheet switched off, and the server saved `{stability:false, icp:null}`.
- **I2 (card status raised by citing an unrelated field).** `CARD_FROM` in `src/icp.ts` lists the sheet fields each card field may cite, using the QC map. Citing anything else gives "hypothesis". The candidate pattern is still always hypothesis, and the valid part is still always conclusion.
  - The card prompt now says: "Narrow the sheet line; never add to it. If you add anything the sheet doesn't say, cite no field."
  - Harness: a knowledge gap citing `desired_stability` (founder) now comes out as hypothesis.
- **I3 ("Make it again" kept old picks).** The remake's History step deletes every `icp:*` key in sel, edit and drop. The founder decides again, and an existing written brief turns stale.
  - Tested in the page with a stubbed card call: the `icp:Objective` Use and edit were cleared, and `brief:Logline` was kept.
- **M1.** With a founder pick, only that sheet is used: the model can only say "none". Without a pick, only the sheets the model was shown count.
- **M2.** Evidence URLs are kept only if they start with http(s). Tested: a `javascript:` URL was stored as empty.
- **M5.**
  - `stability` must be boolean `true`. Tested: the string "false" saves off.
  - `icpcard` re-reads the Brief output just before saving, so a Brief that re-ran meanwhile isn't overwritten.
- **Checks.** Typecheck clean. Real model spend for the fix round: $0.00, since there's still no model locally.
- **Cleanup.** The temporary local episode OAS-902 and its local files were removed, and so was the temporary sheet. The two OAS sample sheets remain in the local DB only.
