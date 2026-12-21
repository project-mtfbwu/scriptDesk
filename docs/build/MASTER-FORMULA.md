# Script Desk master formula (draft for founder approval, 2026-12-21)

One loop, the **Block Loop**, runs on every block of every stage. A tab is only a group of blocks. Nothing is
written for a single tab that isn't the loop applied to its blocks.

## 1. The Block Loop (8 steps, every block)

| # | Step | What it does | Who does it | Passes when |
|---|---|---|---|---|
| 0 | **Inherit** | Read the parent's chain record (conclusion, because, opens), the locks and the founder's notes. Not just the parent's answers: its reasons. | code | The block can name which parent conclusion it serves. |
| 1 | **Job** | State this block's one job against the North Star: which H-part or KPI it serves and what "done" looks like (its pass tests). | Opus | The job maps to an H-part and has testable pass criteria. |
| 2 | **Think** | Hypothesis first, from reasoning, patterns, the founder's canon and psychology: what we expect and why. | Opus | The expectation is stated before any search. |
| 2b | **Recall** | The model's own trained knowledge is research: it writes what it knows that serves this block's North Star, through the founder lens (studies with publisher and year, figures, cases, patterns, mechanisms, behaviour, objections, parallels), each with its confidence and whether it must be verified. Filed as K-ids. Patterns, mechanisms and behaviour carry the reasoning directly. | Sonnet / Opus | Up to 15 items, specific to the segment, each marked verify or reasoning. |
| 3 | **Gather** | The experienced hire's check, not a fresh search: library and canon first (the founder's knowledge wins), then web and forums only to update what may have changed since training, verify the numbers, quotes and named cases the script states on screen (Haiku reporter, verified quotes), and fill what recall marked unknown. | Haiku reporter, code | Every on-screen number is verified or marked "recall, unverified". |
| 4 | **Analyse** | The six moves: pattern match, triangulate, segment, mechanism, exception, so what. | Opus | Each conclusion has a mechanism and a "so what" for this viewer. |
| 5 | **Check (QC)** | (a) the block's own pass tests, (b) the chain test: does it still serve the parent, and does it contradict anything locked? (c) the sell test: does it move the opportunity grab forward? | Sonnet checker | All three pass. |
| 6 | **Fall back** | On a failure, find which step failed and redo only that step (at most 2 tries). If it still fails, escalate with the exact question: first Opus at higher effort, then the founder or Claude in chat. | code, Opus | The block passes, or it is escalated with a named failure. It never moves on silently. |
| 7 | **Hand on** | Write the chain record (conclusion · because [filing ids] · opens: what the next block must do · confidence), file the evidence to the library, and stop at the founder gate if the block has one. | code | The record is complete and the next block can inherit it. |

Every change the founder makes re-enters the loop through **targeted re-apply** (already built for Tab 1): impact →
only the touched blocks re-run → mismatch check → the founder resolves → only then does the next stage start.

## 1b. Every level runs the loop, each with its own North Star

A tab runs the loop at tab level (its North Star, its blocks in dependency order, its own check and fall back), and
each block inside it runs the same loop for its own North Star. A block's prompt = the house pack + the block card
(North Star, job, pass tests, think hints, gather plan, analysis focus, output) + the chain records it inherits. The
check is done by a separate checker that sees only the block's North Star, its pass tests and its output.

## 1c. Handover (approved 2026-12-21)

A small packet is pushed to the next tab; the detail is pulled on demand. Code assembles it from the chain records
(no AI summary), except a 5-line editor's memo.

1. The lock, word for word.
2. One chain record per block: conclusion · because (filing ids) · confidence · ruled out (+why) · opens (each
   addressed to a named next block).
3. The founder's decisions with reasons, notes, added data, locks.
4. Open gaps (what, how to close, who).
5. Filings index (id, one-line claim, grade); full excerpts stay in the library.
6. Coverage: queries run and pages read, so nothing is searched twice.
7. Editor's memo: what we believe, the strongest and weakest link, what the next tab must not do.

A child block inherits only the opens addressed to it, the lock and the decisions on its items; it pulls detail with
`read_filing` / `read_parent_block`. Inherit test: the child restates the parent conclusions it relies on; a
contradiction is a mismatch for the founder. Packets are versioned; a later parent change follows the opens links into
the child blocks that consumed them (targeted re-apply).

## 1d. Ask Anjay (every failure, with context)

When a step still fails after its fall back, the block does not guess and does not skip silently. It raises an
**Ask Anjay** card and the stage waits on that block only (independent blocks carry on):

- **Where:** stage, block, the step that failed (Think / Gather / Analyse / Check), the block's North Star.
- **What failed:** the pass test that failed, in one line.
- **What was tried:** queries run, pages read, the model's best attempt.
- **What we have / what's missing:** the filings found, and the exact missing piece.
- **Why it matters:** which H-part, KPI or beat depends on it, and what happens downstream if it's skipped.
- **Options:** approve as is · add data or your answer (free text, a link, a file) · research more (with the proposed
  query) · skip (with the stated consequence). A suggested default with its reason.

The founder's answer is filed as **founder knowledge** (kind `founder_insight`, approved at once, embedded in the
channel's library) and the block re-enters its loop at the failed step. Later runs read founder knowledge first, so
the system learns the founder's experience over time.

## 1e. The founder lens (every prompt, every model)

Models already hold the broad data; the lens tells them how to use it (docs/prompts/founder-lens.md, short version
for Haiku and DeepSeek). It holds the ICP, their silent doubts, India-first, and the founder's theories (stability,
token exchange, pattern selling, observation and doing, desire to glory, opportunity grab, shift and FOMO, pre-aware).
It is prepended to every system prompt by the shared AI helper, after the stance, so no desk or block runs without it.

## 1f. Model roles

The founder plus the headline = owner. **Opus = architect:** Tab 1 only, one review of the whole chain before the
final, and the last escalation. **Sonnet = team lead:** every other block, from Opus's handoff. **Haiku = reporters:**
reading, extraction, checks, handovers. Escalation: Sonnet → Ask Anjay → Opus. Target about $1–1.3 for a first run,
hard stop at $2.

## 2. Stages and their blocks (the parent → child chain)

**Stage 1. Tab 1 Home (the parent).** Built.
Lock (North Star, type, scope, CTA) · PMF hypothesis H0–H6 · KPIs · Parallels · FOMO chain and before/after.

**Stage 2. Tab 2 Brief (continues the parent).**
- B1 Viewer: who watches, where they hang out, how they buy today (from H1/E/P).
- B2 Promise and angle: opportunity-headline candidates from the headline blocks.
- B3 Story intent: what the story must prove, in order (from H0–H6).
- B4 Research plan: which H-parts and KPIs Research 1 must close, and why.

**Stage 3. Research 1 (closes the plan), with your check at the end.**
- R1.1 Shift evidence (H1).
- R1.2 **Opportunity Gap** (H2), its own block: how customers buy now vs how this owner sells, measured.
- R1.3 Belief: cases and mirrors (H5).
- R1.4 **Objection handling**, its own block: the owner's doubts in their own words, the answer, and which doubts are parked as their own episodes.
- R1.5 Doability: the E2E steps and the numbers to watch (H6).
- R1.6 Parallel proof.
- Founder check (gate): approve, add data, or ask for variations, objections or more proof on any card. That re-enters the loop for that card only.

**Stage 4. Research 2 (gap-only).** Reads R1's open gaps. If none are left: a simple pass (a freshness and consistency check, no new research). Otherwise it runs only the blocks with open gaps.

**Stage 5. Story.**
- S1 Headline: from the headline blocks (24P formula, opportunity hook).
- S2 Spine: from the storytelling blocks (e.g. Promise → Recognition → Context → Curiosity gap → Demonstration → Discovery → Formula → DIY → Validation → Limitations → Two paths → Finale; the 6-step sales sequence; the sliders).
- S3 Beats: each beat cites its H-part and filing ids.
- S4 Voice: ACOS and MDEA.

**Stage 6. Final.**
- F1 Script block (teleprompter-ready).
- F2 Assets block: per beat, the shot, b-roll, overlay and its source, taken from that beat's filings.
- F3 Packaging: title, thumbnail, hooks.
- F4 **Final logic check** against Tab 1 (below).

## 3. The final logic check (does it sell?)

1. North Star delivered: the opportunity grab is clear in the first seconds.
2. Each of H0–H6 maps to at least one beat, and each beat maps back to one.
3. FOMO comes from the shift plus the parallel, not from fear.
4. Belief has a mirror and proof. Vendor claims are labelled.
5. E2E: the steps are doable, and the CTA matches the lock.
6. Every number carries a filing id. Parked topics stayed out.
7. Stop, stay, share, follow, act: one line each on why the viewer would.

If any test fails, the loop falls back to the block that owns it.

## 4. Implementation order (each phase: logic → build → QC → approve)

- P0 Fix the `public/index.html` drift (it blocks every deploy).
- P1 **Block engine:** the loop coded once, from the Tab 1 code (tool loop, reporter, re-apply, mismatch check), plus the chain record and the QC/fallback steps. Each block is a config: job, pass tests, inputs, gate.
- P2 Tab 1 moved onto the engine; Stage 2 blocks.
- P3 Stage 3 blocks, including Opportunity Gap and Objection handling.
- P4 Stage 4 gap-only.
- P5 Block libraries (storytelling and headline blocks, editable) and the Stage 5 blocks.
- P6 Stage 6, including the assets block and the final logic check.
- P7 A full JFA sample, reported block by block: what each step did, its QC result, fallbacks and cost.

## 5. Cost shape

Opus only for Job, Think and Analyse. The Haiku reporter reads pages. A Sonnet checker does QC. The library is read first, so later episodes mostly pay for reasoning.
