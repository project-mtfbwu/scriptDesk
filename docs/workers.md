# OAS Script Desk — Workers v0.1

Date: 2026-11-23. Status: spec for the Cloudflare build. Built (2026-11-24): stage 1 (Brief → Angle) and stage 2 (Structure, Writer, Polish, parallel check, Flow & gaps + Opus, QA, Packaging). Stage 3: Assets lab (Haiku + Serper web/images/videos, your @ asks), Add to final scripts folder (R2 final/<channel>/<episode>/), References library (every reference marked Use, Vectorize recall in the Reference scout), Approve → Airtable (off until AIRTABLE_TOKEN, AIRTABLE_BASE and AIRTABLE_TABLE are set). The UI prototype (`script-desk-prototype.html`) shows each worker's output and the user's controls.

**Stack:**
- **Runtime:** Cloudflare Workers + Workflows (one Workflow step per worker).
- **Data:** D1 for episodes, history and selections; R2 for the episode folder and the References library; Vectorize for reference recall.
- **Models:** AI Gateway in front of all model calls.
- **Search:** Serper only. No Firecrawl, no Google Cloud APIs.
- **Login:** Cloudflare Access email PIN.

**Rules for every worker:**
- **One job.** Each worker reads only its episode folder and writes one file.
- **Nothing is final until you choose.** Every output item carries a **recommendation** (use / optional / hold, plus one line of why) and can be **selected** (Use or Skip), **edited**, or **sent back** with a note ("Ask again").
- **Every choice is a History step** and can be undone.
- **Truth guard:** never invent premises, statistics, testimonials or brand claims. Unsourced material is labelled hypothesis, interpretation or to-verify.
- **Case studies come from the original source only:** the business itself (its site, post, listing or interview) or whoever first published the result (e.g. Google's own case study). Agency write-ups, aggregators and blogs that retell a result are **leads**: the Case-study scout searches for the original, and if none exists the lead never becomes a case and its numbers are never cited. Your own first-hand screenshots of a live listing count as original.

## The formula every writing worker follows: "Shorts by Anjay" (he talks like he should)

**Voice:** direct and charming, optimistic, with authority but no ego. ACOS voice (Notice → Question → Explore → Humanize → Nuance → Land) and MDEA flow (Introduce → Explore → Repeat & Develop → Build Tension → Payoff → Release → Resolve).

**Never:**
- backstory or confession lines ("I learned the hard way")
- know-it-all lines
- requests or begging
- agency or AI phrasing
- fact dumps

**Beats:** the real problem they're missing (with a curiosity gap) → how their customers actually buy → a famous reference → a simple numbered fix (ELI5) → before and after → the free asset → the CTA rungs picked for this episode → "tag us when it works".

**The script is words only.** Visuals, shots and B-roll come later, at the shot-card stage the filmmaker writes.

**Opening device by topic awareness:**

| Topic awareness | Device |
|---|---|
| High (everyone knows it, e.g. Google listing) | In medias res: open mid-framework |
| Medium | Straight power hook |
| Low / new (e.g. explaining a new design) | Red herring: features on top, emotion underneath |
| Story-led (one object or result carries it) | MacGuffin |

## Workers

| # | Worker | Model | One job | Writes | What you do |
|---|---|---|---|---|---|
| 1 | Brief desk | DeepSeek V4.1 Flash | Turn headline + context + channel profile into the brief (persona defaults to the channel ICP) | `01-brief.json` | Edit any field |
| 2 | Premise checker | Haiku 5.5 | Mark every assumption supported / needs evidence / reject | `02-premise.json` | Edit, change a verdict |
| 3 | Problem scout | Haiku 5.5 + Serper | **Lane 1:** what owners at this stage aren't doing, with checkable evidence | `03-problem.json` | Use / Skip, edit, ask again |
| 4 | Buyer-psychology scout | Haiku 5.5 + Serper | **Lane 2:** how their customers actually decide, stage by stage (awareness 1–5), naming the mechanism (social proof, loss aversion, effort cost, uncertainty, visual-first) and backing it with real behaviour (reviews, forums, search, studies) | `04-buyer.json` | Use / Skip, edit, ask again |
| 4b | Case-study scout | Haiku 5.5 + Serper | **Lane 1 proof:** India first, then Asia, then global. Tags each result Original or Retold; for a retold one it searches for the original, otherwise it stays a lead | `05-cases.json` | Use / Skip, Find original, add your own |
| 5 | Reference scout | Haiku 5.5 + Serper, DeepSeek ranks | **Lane 3:** famous references, India first, top names only, in one list (brand, person, film/TV, culture), plus **real-life parallels** (mode Parallel: signboard → Google listing). Answers `@parallel` asks from the script | `05-references.json` | Use / Skip, Use all / Skip all, edit, ask again |
| 6 | Fact checker | code + Haiku 5.5 | Open every source; verified / softened / dropped. Only literal references need proof. **Parallel check** for every parallel in the script: the "then" side is true, every "now" fact is sourced (numbers and "most/all" claims are to-verify), and the fit is Holds / Holds but undersells / Breaks, with where it holds and where it breaks. Suggests a fixed line that keeps the founder's words (e.g. "your signboard, and more") | `06-dossier.json` | See the verdicts; nothing is cited without a source. Use theirs / Keep mine on a parallel's suggested line |
| 7 | Angle desk | DeepSeek V4.1 Flash | 4–8 angles on the four-factor card; missing evidence = hold | `07-angles.json` | Pick one (or edit) |
| 8 | Structure desk | DeepSeek V4.1 Flash | Suggest the opening device from topic awareness, plus the story order. Each option gets a brief: opening line, how the script runs, recommendation | `08-structure.json` | Pick device + order |
| 9 | You: Story checklist | — | Research decided, angle, device, order, references, free asset, CTA rungs | `09-story-pick.json` | **Make script** unlocks when everything is decided; the Writer writes one block per beat of the story order you picked, with your approved lines and Use parallels in their beat unchanged |
| 10 | Writer | DeepSeek V4.1 Flash | Write the words in the "Shorts by Anjay" format. Cite dossier IDs only. Up to 3 repair rounds with the Fact checker | `10-script.vN.json` | Edit any line; accept or keep each check |
| 10b | You: edit | — | Edit in Markdown: blank lines kept, **bold**, lists, `//` notes (not spoken, read by the Assets lab), `@ref` → `[R#]`, `@parallel`, `@image/@video/@link/@file` asks. ∥ Parallel blocks open ready from the scout's parallels. "Polish, keep my words" (Writer) fixes grammar and flow only and shows both versions. Then **Done, check it** | `10-your-edit.md` | Edit, rename, duplicate, move, delete blocks |
| 11 | Flow & gaps desk | DeepSeek V4.1 Flash (Opus 5.5 when you click "Ask Opus too", or always if the channel switch is on) | Finds gaps in the flow, missing proof, a missing desire beat, better order, CTA asks you didn't pick. Suggests, never rewrites. Prompt: `docs/prompts/flow-gaps.md` | `11-flow-gaps.json` | Use, write your own, keep yours, undo |
| 11b | QA desk | code + Haiku 5.5 | Cited sources marked Use and verified, founder voice, words only, CTA matches your rungs, spoken word count | `11-qa.json` | See and fix |
| 12 | Packaging desk | DeepSeek V4.1 Flash | 3 titles, 3 thumbnails, 3 hooks (none repeats another) | `12-package.json` | Pick |
| 13 | Assets lab | Haiku 5.5 + Serper | Reads the script, your `//` notes and the reference folders; finds images, videos, links and files to make | `13-assets.json` + R2 `assets/` | Preview, choose, reject, ask for more, add your own |
| 14 | You: Final | — | Everything in one place: export Markdown, download all as ZIP, add to the final scripts folder (R2 `final/<channel>/<episode>/`), approve and write back to Airtable | `14-final/` | Export, save, approve |

## Reference card (worker 5 output)

| Field | Notes |
|---|---|
| Reference | Brand, person, film/TV or culture |
| Mode | **Metaphor** (instant shorthand: "dance like Hrithik"), **Literal** (a real move: how Reliance positioned Jio), **Logic** (why it worked, carried over to the owner). Often more than one |
| Recall | GOAT / Strong / Niche (Niche is dropped) |
| Line it powers | The sentence it would sit in |
| Bridge | How it connects to this owner's problem in one step |
| Beat | Hook, customer behaviour, proof, fix or payoff |
| Field fit | Same industry, or general |
| Proof | Literal only: link or screenshot, checked by the Fact checker |
| Risk | Rights (no footage or logos without permission), tone, not misrepresenting the person or brand |

Approved references are saved to the **channel References library** (R2 object + Vectorize embedding), so later episodes can recall and reuse them.

## CTA rungs (picked per episode in Story)

Comment for the free asset · Courses / guides · Done for you · Follow for the next episode · Tag us when it works.

QA flags "too many asks" only for rungs you didn't pick.
