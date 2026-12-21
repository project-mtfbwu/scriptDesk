# Script Desk V3: reasoning chain, not instructions

**Date:** 2026-12-21. **Branch:** `claude/nice-cori-mge6vz` (built on the V2 work from `local-mac-updates`).
**Status:** plan only, for the founder's go-ahead. No code changed.
**Inputs:** the founder's notes of 21 Dec, the approved 13 Dec script ("Make Your Next Ad a Better Salesperson", OAS Preproduction Kit), the rebuilt JFA master script, the Sequence + Sliders note.

---

## 1. What the founder said, in one place

1. Each tab is the parent of the next. The tab before that is the grandparent. One leads to another.
2. Everything that stays in the script is logic and reasoning.
3. A hypothesis is not just "prove or drop". The founder approves it and asks for more: variations, suggestions, objection handling. The desk researches or reasons and brings it back. This is why an LLM is in the loop.
4. Research has three sources: Google search, our own database (which grows with every episode), and LLM reasoning.
5. Assets are not researched or populated.
6. The hooks and headlines are missing an **opportunity** route.
7. The script has no meat. It expands the headline. The 13 Dec script and the JFA rebuild show the progression wanted: promise → recognition → context → gap → investigation → before/after → why it worked → demonstration → formula → DIY → validation → where it breaks → two paths → finale.
8. Write the complete master script first. Compress to the timed short afterwards.

## 2. Why the current build fails (from the code)

| Founder's point | What the code does now | Where |
|---|---|---|
| Tabs as parents | Each desk gets the **kept cards** of earlier desks as flat lists (`sel[...] = "use"`). It never gets *why* a card was kept or what the previous tab concluded. Nothing asks a desk to build on its parent's conclusion. | `desks.ts` (`mine`, `keep`), `desks2.ts` (`keptBy`, `stabDossier`) |
| Logic and reasoning | Prompts are rule lists: "Write 5 hooks… routes in this order… never X". The Writer fills a fixed spine from kept items. A beat has no field saying what it adds to the beat before. | `hooks.ts:139`, `desks2.ts:115`, `spine.ts` |
| Develop a hypothesis | A card is Use or Skip. There is no "give me variations / objections / suggestions" action and no child cards. | page `sel` model, `research1-handoff.ts` |
| Three research sources | Search only (Serper, native web search in V2). The Phase 6 libraries exist but are read by only three desks, and LLM reasoning is not offered as a labelled lane. | `investigate.ts`, `libraries.ts` |
| Assets | Haiku lists needs per block, then 2–3-word stock queries. In the P10 run, 9 of 13 assets were irrelevant (cupcakes, pizza, "Team Meeting"). No shot list, no camera, no overlay, no generation prompt. | `desks3.ts:114–200` |
| Opportunity hook | OAS hook routes are pattern, shift, case, mechanism, day. "Opportunity" is only a mechanism label. Headlines have an "Opportunity" form, but hooks don't. | `hooks.ts:39,139` |
| No meat | The Hook Builder's length plan and the Writer aim at the timed short from the start. The P10 review flagged "nested curiosity before the method" and "the why of the mechanism" as REVISE, which is the same complaint. | `hooks.ts:31–68`, `docs/build/v2-run-P10.md` |

## 3. The design

### A. The reasoning chain (the spine of V3)

Every tab ends with a short **conclusion** the founder approves, not just a pile of kept cards:

```
conclusion: { says: "one or two lines: what this tab established",
              because: [ids of the parent's conclusion lines and the cards that support it],
              opens:  "the question this leaves for the next tab" }
```

- A tab receives its **parent's** conclusion in full, its **grandparent's** in one line, and the earlier thread as a numbered list. Every prompt starts with: "Here is what we have established so far, and the question it left open. Your job is to answer that question, not to restate what came before."
- The chain is stored on the episode (`meta.chain`), one entry per tab, and shown at the top of each tab as "Where we are".
- Each script block carries `from: [chain ids, evidence ids]`. That makes the "Where this came from" panel exact instead of guessed by wording (fixes the P9 limit in `v2-run-P10.md`, item 8).
- Every prompt also gets a **reasoning frame** in place of most rule lists: what the viewer believes now, what they should believe after this tab, and the step in between. The hard rules that stay are the honesty rules (no invented facts, figures, cases or quotes; illustrations labelled).

**Tab order** (each one parent of the next):
Brief (promise, stability objective, central KPI) → Hypotheses → Research → Investigation (the case) → Discovery (the insight the case shows) → Method (formula, DIY, validation, where it breaks) → Story (the progression) → Master script → Compress → Shots and assets → Packaging.

### B. The hypothesis workbench

On every hypothesis (and every research card), beside Use / Skip:

| Action | Returns |
|---|---|
| Prove | evidence for and against |
| Variations | 3–5 alternative framings of the same idea |
| Objections | the strongest doubts (price, trust, effort, timing, plus anything specific to this audience), each with an honest answer |
| Suggestions | adjacent ideas, cases or demonstrations worth testing |
| Ask… | the founder's own instruction, in free text |

Each action lets the founder tick the **lanes**:
- **Web**: Serper and native web search, verified word for word as in research v2.
- **Library**: our D1 libraries (evidence, cases, patterns, metrics, plus a new *hypotheses* table). The library grows each time the founder approves something.
- **Reasoning**: the model thinks it through. The output is labelled "reasoning, not evidence". It can shape the argument, the order and the demonstration, but a fact in the script still needs a Web or Library source.

Results come back as **child cards** under the hypothesis. Approving a child makes it a parent for the next tab.

### C. Opportunity route for hooks and headlines

- Add `opportunity` as a sixth OAS hook route and as a PGS route. Definition: it names a real opening the viewer can take now with what they already have (an asset, a demand, a channel), then leaves the method open. Same honesty checks as the other routes: the opening must be supported by a kept source or the founder's own input.
- Shape only, from the JFA script: "Your customers already trust you. What if they could buy from you without coming back to the shop?"
- Packaging's eight title slots already include "practical opportunity". The Headline Desk's Discover mode gets an "opportunity" lens too.

### D. Master script first, then compress

- The OAS spine becomes the **14-beat progression** from the JFA rebuild. Each beat has a job, written as what the viewer experiences (the founder's editorial-logic table: Recognition = "he understands my business", Curiosity = "is my location limiting my growth?", Discovery = "I hadn't thought about it that way", and so on).
- The Writer writes the **master script with no word cap**. Each block states its job, `from`, and what it adds that the previous block did not.
- A new **meat check** runs before Final:
  - Code: flag any block whose words overlap the headline by more than half (we already have `wordOverlap` in `spine.ts`).
  - Model: for each block, "what does the viewer know after this block that they didn't know before?" An empty answer is a REVISE.
- **Compress** is a separate step after approval. It turns the master into the timed short, like the 13 Dec script (about 105 seconds, 22 beats). It never drops a beat's reasoning link, only its length.

### E. Selling DNA (the Sequence and the 8 sliders): as a lens, not a rule

- An optional panel in the Brief: set the 8 sliders for this episode's subject. The top 3 shape emphasis; the bottom 2 are kept out. The four objection buckets feed the Objections action in B.
- **Evidence note:** this framework is a practitioner heuristic, not peer-reviewed research. Its parts echo common sales teaching (feature → benefit, objection handling, risk reversal, urgency). I'd use it to guide emphasis and to generate objections, not as a scoring rule or a QC check.

### F. Shots and assets, researched like the kit

The Preproduction Kit is the target output. From the approved script (master or short), the Assets tab produces a **shot list** with:
- shot id, beat, A-roll / B-roll / graphic
- action and camera
- on-screen overlay text and audio role
- the reference to use
- a stock search query
- a generation prompt and a negative prompt

Then the asset research runs per shot:
- **Proof assets first:** the source page of every cited case or figure (screenshot, title, date, link), and the founder's or company's own video with a timestamp where one exists.
- **Stock:** queries written from the shot's action, not 2–3 generic words. The relevance check rejects anything that doesn't match the shot.
- **Make / shoot tasks** for what can't be found, each with its generation prompt.

Export: CSV and JSON in the kit's format, plus captions (SRT).

## 4. Build order

| Part | What | Main files | Done when |
|---|---|---|---|
| V3-1 | Chain: conclusion per tab, stored and passed down, "Where we are" bar | new `chain.ts`, `desks.ts`, `desks2.ts`, `run.ts`, page | Every desk prompt opens with the chain; the founder can edit a conclusion |
| V3-2 | Hypothesis workbench: actions, lanes, child cards, hypotheses library | new `develop.ts`, `libraries.ts`, `api.ts`, migration, page | Variations / Objections / Suggestions / Ask return child cards from each lane |
| V3-3 | Opportunity route (hooks, PGS, headline lens) | `hooks.ts`, `headlines.ts`, `review.ts` | An opportunity hook appears and passes the same checks |
| V3-4 | 14-beat master script, `from` per block, meat check, Compress step | `spine.ts`, Writer prompt, `review.ts`, page | The JFA topic produces a master script whose blocks each add something; Compress gives a timed short |
| V3-5 | Shot list and asset research, kit export | `desks3.ts`, `images.ts`, `finalize.ts` | The kit's columns are filled for every shot, and proof assets come first |
| V3-6 | Selling DNA panel | `briefwrite.ts`, page | Sliders saved per episode and read by Story and Objections |

**Test topic:** the JFA episode ("Why should an established offline business sell online?") on OAS, then a PGS episode. Compare against the 13 Dec approved script and the founder's JFA master.

## 5. Things to know before building

- **The JFA figures are not verified yet.** These are: founded in Chennai in 1937, six showrooms, under 1% of revenue from earlier online sales, and $200,000 in the first three months. They come from Zoho's own case study (a vendor claim), and I couldn't open zoho.com from this session. Research v2 should verify them word for word before they go into a script, and the script should say it's Zoho's case study.
- **`public/index.html` has drifted** from `docs/script-desk-prototype.html`. `npm run build`, `dev` and `deploy` would wipe the Stability UI. This needs fixing before any deploy (it is a prerequisite, not part of V3).
- **Cost:** the chain adds a few hundred input tokens per desk. The workbench is pay-per-click, and the Reasoning lane on Haiku costs under a cent a call. The master script plus Compress is one extra Writer call. Expected change per episode is small next to the Pattern Builder ($0.26).
- **The open P10 bugs** (research evidence can't be rejected, prototype seed cards, the Brief starting before Stability is set, Packaging's silent empty arrays) are worth fixing inside V3-1, since they touch the same code.
