# Sample run: "Sell Better on Amazon With This Image Formula"

**One episode, run through every stage of the Stability pipeline v0.3, by hand.** For each stage you'll see what the desk is, what it gets, what it returns (a sample), and what you approve. The final script is at stage 10. This is a paper rehearsal: nothing runs on Cloudflare yet.

**Honesty labels used throughout**
- ✅ **Verified.** I opened or checked the source in this session.
- 🔎 **To research.** A real run would fill this in. I show the search, not an invented answer.
- 💭 **Hypothesis.** A reasonable guess that the run must check.
- 🎨 **Illustration.** A teaching example, never presented as evidence.

**Cost per stage (proposal):** Haiku is about $0.002–0.01 a call, Opus about $0.12 a call, Serper search about $0.001.

---

## Stage 0: The input (the Airtable row)

**What happens:** the Input reader pulls the row and keeps its ID. Nothing in Airtable is changed.

| Field | Value (sample row) |
|---|---|
| Record | rec_SAMPLE01 · OAS · Season 1 |
| Headline | Sell Better on Amazon With This Image Formula |
| Persona | Established Amazon seller |
| Message | Product images can do different selling jobs |
| Human desire | Growth, profit |
| Buyer pain / trigger | *(empty → "unknown")* |
| Platform | Amazon.in |
| Offer | OAS listing design bundle |
| CTA | DM / comment keyword *(pending: DM handling isn't built)* |

---

## Stage 1: ICP sheet (channel level, written once and reused)

**What happens:** this sheet already exists in the OAS ICP Library, so every Amazon episode reuses it. You approve it once.

**Sub-niche: Indian brand owner selling on Amazon.in (Brand Registry, steady sales)**

| Layer | Value | Status |
|---|---|---|
| Current existence | Runs a product brand. Amazon.in is one of their sales channels | 💭 |
| Current stability | Live listings, reviews, regular orders, a photo shoot already paid for | 💭 |
| Stability dependency | Listing traffic (organic + ads), stock, price, ratings | 💭 |
| Desired stability | More profitable sales from the listings they already have | 💭 |
| Objective | **Elevate** listing performance while **protecting** ad spend | 💭 |
| Desire | Growth, wealth, control (deciding from data, not guesses) | 💭 |
| Stability FOMO | Paying for ads that send visitors to a page that doesn't answer their questions | 💭 |
| Opportunity FOMO | More orders from traffic they already get | 💭 |
| Existing knowledge | Images matter. Amazon has image rules. A white-background main image | 💭 |
| Existing belief | "Professional, attractive photos sell" | 💭 |
| Existing pattern | One shoot → upload the best-looking shots → run ads | 💭 |
| Failed pattern | Re-shooting for "better looking" photos without a way to tell whether sales changed | 💭 |
| Knowledge gap | Each image can answer a *different buying question*, and the result can be tested | 💭 |
| Execution barrier | "Not sure what to shoot." "Don't know if it worked." "Testing sounds technical" | 💭 |
| Recognition | Being seen as a real brand, not just another listing | 💭 |
| Higher stability | A tested image system across the whole catalogue | 💭 |
| Language | ASIN, listing, main image, conversion, "my photos look good but…" | 🔎 |

**ICP researcher (stage 2) would run:** 🔎
- `site:sellercentral.amazon.in/seller-forums product images`
- `site:reddit.com/r/FulfillmentByAmazon images conversion`
- `amazon seller india product photography problems`

Each 💭 above only becomes "observed" once real posts are attached. **I haven't run this research, so I'm not showing any owner quotes.** That is the rule: no invented quotes.

**You approve: Gate 1a (the sheet).**

---

## Stage H: Headline Desk (mode: Improve)

**What happens:** your headline stays first. The desk writes alternatives from the ICP sheet and checks each one.

| # | Candidate | Form | Words | Check |
|---|---|---|---|---|
| 0 | **Sell Better on Amazon With This Image Formula** (yours) | Formula | 8 | ✅ Specific (Amazon), a gain (sell better), the method left open (formula) |
| 1 | Make Every Amazon Image Answer a Buying Question | Demonstration | 8 | ✅ Strong. Promises the method's mechanism |
| 2 | Test Your Amazon Images Before Scaling Ads | Experiment | 7 | ⚠️ A different episode (testing). **Parked** for Expand mode |
| 3 | Your Listing Photos Can Do Seven Different Jobs | Formula | 8 | ⚠️ "Can do" is softer than OAS aggressive selling |
| 4 | Turn Product Photos Into Your Amazon Salesperson | Direct advantage | 7 | ✅ Good. Uses the showroom analogy |

**Rejected by the gate:** "Are Your Amazon Photos Costing You Sales?" Negative, a doubting question, fear-led.

**Desk note:** #0 stays as the working title. #2 is a separate episode (its own gap), so it goes to the Headline Library with status "Discovered".

**You approve: Gate 1b. Headline = #0.**

---

## Stage 3: ICP Reality card (this episode only)

| Field | Value |
|---|---|
| ICP sheet | Indian brand owner on Amazon.in |
| Objective | Elevate (listing sales), protect (ad spend) |
| FOMO | Opportunity: more from traffic they already pay for |
| Existing pattern | Upload the best-looking photos from one shoot |
| Valid part | Clear, professional photos *do* matter. Keep that |
| Knowledge gap | Each image can do a different *selling job*, and they can measure which version sells |
| Candidate pattern | Assign each image one buyer question, then A/B test |
| Desire | Growth + control |
| Higher stability | A tested image brief for every product |
| Hook seed | "If you sell on Amazon, every image you've already paid for can work toward a sale, and you can measure it." |

---

## Stage 4: Brief (logline, What / Why / How, research questions)

- **Logline:** Indian brand owners on Amazon learn to give each listing image one selling job and test whether the new images sell better.
- **What:** product image strategy. **Why:** get more from listings and traffic they already have. **How:** buyer questions → one image per question → A/B test.
- **The one message:** your images can each do a different selling job, and you can prove which ones work.

**Research must answer:**

| Question | Evidence type needed |
|---|---|
| Do buyers use images to judge things like size and use? | independent research |
| Who has tested images and reported a result? | platform case |
| What are the main-image rules? | platform documentation |
| Can Indian sellers A/B test images, and who is eligible? | platform documentation |
| Which metrics show whether it worked? | platform documentation |
| When won't better images help? | counter-evidence |

**You approve: Gate 2 (the teaching direction).**

---

## Stage 5: Research (results)

### Evidence register

| ID | Source | Finding | Supports | Does NOT support | Status |
|---|---|---|---|---|---|
| E001 | [Amazon: Onkata case study](https://sell.amazon.com/brands/case-studies/onkata) | Onkata (a hardware store founded 1962, Bellingham, WA) manages Amazon accounts for brands. For AccuTec's American Line razor blades, the main image changed from the package alone to **the blade in front of the package**. Titles were also tested with Manage Your Experiments. Refill-pack sales went from **$15,000 (2021) to $122,000 (2022)**. Multipacks and cases were added, and stock was raised. Doorstud: adding "front door" to the title raised conversion 8% | brands test and improve listing images; a real before/after | that one image caused the whole growth | ✅ |
| E002 | [Baymard: In Scale images](https://baymard.com/blog/in-scale-product-images) | In usability testing, **42% of users** tried to judge a product's size from its images. With white-background cut-outs only, users drew wrong conclusions about size | buyers use images to answer questions (size) | a sales lift | ✅ |
| E003 | [Amazon: Manage Your Experiments](https://sell.amazon.com/tools/manage-your-experiments/) | Brand-registered sellers can A/B test images, titles, bullets, descriptions and A+. Version A is current, version B is new, and traffic is split | how to test | that a test will win | ✅ (US page) |
| E004 | [India seller forum](https://sellercentral.amazon.in/seller-forums/discussions/t/4b583bf9-f436-4fa1-9b1f-7b0b346512e6), [EU forum list](https://sellercentral-europe.amazon.com/seller-forums/discussions/t/213d359c-0553-45ec-a399-fb56e6c1d50c) | India listed among MYE countries; Brand Registry needed | MYE likely available on Amazon.in | official India eligibility | ⚠️ forum only. [verify on sellercentral.amazon.in] |
| E005 | Amazon image requirements (Seller Central help) | Main image on a pure white background, product only | compliance | — | 🔎 [verify category rules on .in] |
| E006 | Business Reports help | Sessions, Unit Session Percentage, Units Ordered, Ordered Product Sales | baseline metrics | — | 🔎 [verify names on .in] |

### Case hunter output

| Case | Class | Fit (0–3) | Use? |
|---|---|---|---|
| American Line / Onkata (US) | **Tested result** (MYE), with other changes at the same time | Same move 3 · similar business 2 · measured 3 · tier 1 | ✅ Main case |
| Doorstud / Onkata (US) | Tested result (title) | Same move 1 (title, not image) | Side note only |
| Indian brand | — | none found yet | 🔎 "Hunt deeper" (Opus) before publishing |

### KPI desk output
- **Before:** Business Reports → product level → note Sessions, Unit Session Percentage and Ordered Product Sales (E006 🔎).
- **Test:** MYE, A = current image, B = new image. Let it run to the end and don't judge early swings (E003).
- **Decision rule:** keep B only if it sells more than A in the same test, *and* the extra margin covers the cost of the new images. No benchmark number.
- **Limits:** seasonality, small traffic, price or stock changes during the test.

### Counter
Price far above similar products, weak reviews, stock-outs, slow delivery, or the wrong traffic: images won't fix these.

---

## Stage 6: Mechanism

**Mechanism:** online, a buyer can't pick the product up. So they use the images to inspect it and to answer "what is it, does it fit, will it work for me?" (E002). If an image answers the question they're holding, they can decide on this page instead of leaving to look elsewhere. *(Our strategic conclusion; E002 shows the behaviour, not the sales effect.)*

**Against it:** a stronger image can't beat a much better price or rating next to it. Some categories are bought on brand or price alone.

---

## Stage 7: Pattern Builder (the solution, before any dialogue)

**Pattern: the Visual Salesperson Formula (a proposed OAS method, not a proven sequence).**

| # | Image job | Buyer's question | How | 🎨 Example (water bottle) | Evidence | Measure | Fails when |
|---|---|---|---|---|---|---|---|
| 1 | Recognition | What am I buying? | Product alone, clear, per main-image rules | the bottle on white | E005 | — | breaks the rules → suppressed |
| 2 | Benefit | What does it do for me? | Show the benefit, only if tested | "cold for X hrs" with your own test | own test | MYE | claim not tested |
| 3 | Difference | Why this one? | The one real difference (lid, build) | leak-proof lid close-up | — | MYE | no real difference |
| 4 | Lifestyle | Where does it fit my life? | In use, in a real setting | on a desk, in a gym bag | E002 (people in use helps scale) | MYE | a staged, unreal scene |
| 5 | Clarity | How big is it? | Dimensions + a familiar object or hand | next to a hand, "750 ml" | **E002** | MYE | wrong numbers |
| 6 | Trust | Why believe it? | Real specs, real certificates | food-grade steel spec | own documents | — | an unprovable badge |
| 7 | Objection | What might stop me? | Answer the top question from reviews and Q&A | "fits a car cup holder?" | own reviews | MYE | guessing the objection |
| + | Video | Show me | It working | pour test | — | — | — |

- **Self-test:** Business Reports baseline → MYE A vs B → keep only if it sells more *and* pays for itself.
- **Worksheet columns:** image slot · buyer question · source (review / Q&A) · what to show · claim proof · status · test result.
- **Pro checklist (if hiring a designer or agency):** Do they start from your customers' questions? Do they follow the image rules? Do they propose a test?
- **DIY:** your phone + a plain background + the worksheet. **Paid option:** the OAS listing design bundle.

**You approve: Gate 3 (this is what we teach).**

---

## Stage 8: Hook desk

| Route | Hook | Context | Stakes | Curiosity | Connection | One thought |
|---|---|---|---|---|---|---|
| A · Founder-led interest | N: "If you're selling on Amazon, there's a way to make every product image work toward your sales. And you can actually measure how well it works." F: "It's very important to sell effectively online. Let's go!" | ✅ | ✅ | ✅ | ✅ | ✅ |
| B · Case discovery | "One small change to a razor blade photo, and this brand's refill sales went from $15,000 to $122,000 a year." | ✅ | ✅ | ✅ | ⚠️ | ✅ (⚠️ implies the image alone did it, so it needs the caveat soon after) |
| C · Showroom | "In your showroom, a salesman answers every question. On Amazon, your images have to." | ✅ | ⚠️ | ✅ | ✅ | ✅ |

**Pick: A** (your format; the affirmation stays in your words). B becomes the opening of Part 2.

### Nested curiosity map
Can my images sell better? → How? (the salesman idea) → Has anyone done it? (American Line) → How do I do it? (7 jobs) → How do I know it worked? (MYE) → What if it doesn't? (counter) → What next? (worksheet)

---

## Stage 9: Length plan

About 800 words in total, roughly 4½ minutes at 3 words a second. That splits into **3 parts of about 90 seconds**. Each part resolves its own question and opens the next.

---

## Stage 10: The script (first draft after the Writer pass)

`[E00X]` tags are off-mic. They're shown for fact-check.

### PART 1: "Your images can sell" (~90s)

**HOOK**
**Narrator:** If you're selling on Amazon, there's a way to make every product image work toward your sales. And you can actually measure how well it works.
**Founder:** It's very important to sell effectively online. Let's go!

**CONNECTION**
You've already done the hard part. You've made a good product, paid for a photoshoot, written your listing, and you're bringing people to the page. That's a real foundation.

Now let's get more out of it.

**CURIOSITY**
Picture a customer in your showroom. They pick up the product. You show them what it does, how big it is, why it's better than the one next to it, and you answer the one doubt they still have. Then they buy.

On Amazon, nobody's standing there. So who does that job?

Your images can. People really do use product photos to work things out. In Baymard's usability testing, 42% of shoppers tried to judge a product's size just from its images. [E002]

So the question isn't "are my photos good-looking?" It's "**which question is each photo answering?**"

And has anyone actually tested this? Next part.

### PART 2: "Who did it, and the formula" (~100s)

**HOOK (Part 2)**
One razor blade photo. Here's what this brand changed.

**EVIDENCE**
American Line sells razor blades in the US. Their Amazon partner, Onkata, started as a single hardware store in 1962. They looked at the main image. It showed only the packet. So they tested a new one, with the actual blade in front of the packet, the way a salesman would hold it up. [E001]

According to Amazon's own case study, refill-pack sales went from $15,000 in 2021 to $122,000 in 2022. [E001]

To be fair, they also tested titles and added multipacks in that time, so the image isn't the whole story. [E001] But here's the lesson: **they treated their photos as something to test, not just something to make pretty.**

**THE FORMULA**
So let's build yours. Take a water bottle. Before you shoot anything, write down seven questions your buyer has, and give each image one job.

1. **What am I buying?** A clear main image, following Amazon's rules. [E005]
2. **What does it do for me?** Show the benefit, like how long it stays cold, but only if you've tested it.
3. **Why this one?** Show the one real difference: the lid, the build.
4. **Where does it fit my life?** On a desk, in a gym bag.
5. **How big is it?** Next to a hand, with the capacity on it. Remember that 42%. [E002]
6. **Why should I believe you?** Real specs, real certificates.
7. **What might stop me?** Read your reviews and questions. "Does it fit a car cup holder?" Answer it in a picture.

And if you can add video, show it working.

That's not a set of photos anymore. That's your salesman, on the page.

But how do you know it's working? Part 3.

### PART 3: "Prove it works" (~90s)

**HOOK (Part 3)**
Now my favourite part. Let's measure it.

**VALIDATION**
First, write down where you are today. In Business Reports, note your product's sessions, its unit session percentage (how many visitors bought), and its sales. [E006]

If your brand is registered, Amazon has a tool called Manage Your Experiments. [E003][E004] Your current image is version A. Your new image is version B. Amazon shows each one to a share of your visitors. Let the test run to the end. Don't judge it on the first few days.

Then look at which version sold more, and check one more thing: did the extra sales pay for the new photos? If not, it's not a win yet.

**WHERE IT BREAKS**
Images are one part of selling. If your price is far above similar products, your reviews are weak, or you're running out of stock, better photos won't fix that. That's why we test first.

**PAYOFF**
Once you know which images help people decide, you can use that on every product. A tested image brief for your whole catalogue. That's a system that keeps getting better.

**CTA**
Want the worksheet? Comment **IMAGES** and we'll send you the 7-image audit sheet. *(pending: the worksheet and comment-to-DM delivery aren't built yet)*
And if you'd rather have a team research, shoot and design your listing, that's what we do at oru altHouse studio.
Stories build brands. Strategy builds sales.

---

## Stage 11: Writer-pass changes (what changed from the first draft)

| Where | Before | After | Why |
|---|---|---|---|
| Evidence | "…so we can't attribute it all to the image" | "…also tested titles **and added multipacks**…" | the full caveat from E001 |
| Hook | "If you're selling online" | "If you're selling **on Amazon**" | context check (the sub-niche) |
| Validation | "Look at conversion rate" | "unit session percentage (how many visitors bought)" | the platform's own name + ELI5 |
| CTA | "DM us AMAZON" | "Comment IMAGES… the 7-image audit sheet" | names the resource; marked pending |

---

## Stage 12: Independent QC

| Check | Result | Note |
|---|---|---|
| Hook pays off | ✅ | images working toward sales + measuring it are both delivered (Part 2 + 3) |
| One ICP / one message | ✅ | |
| Agree before expand | ✅ | "You've already done the hard part" |
| Gap → mechanism → method | ✅ | the showroom question → 42% → the 7 jobs |
| Evidence honest | ✅ | caveat said aloud |
| Method complete without buying | ✅ | |
| Self-test, no benchmarks | ✅ | |
| Founder voice, no credentials | ✅ | |
| **Indian case** | ⚠️ REVISE | only a US case. Run "Hunt deeper" for India before publishing |
| **MYE in India** | ⚠️ REVISE | forum evidence only. Confirm on sellercentral.amazon.in |
| **CTA** | ⚠️ HOLD | the worksheet and DM delivery don't exist yet |
| Visual rights | ⚠️ | Onkata's before/after images come from Amazon's page. Rights check needed |

---

## Stage 13: Fact-check report

| Claim in script | ID | Status |
|---|---|---|
| 42% judged size from images (usability testing) | E002 | ✅ |
| Onkata started as a hardware store in 1962 | E001 | ✅ |
| Blade-in-front-of-packet image, tested | E001 | ✅ |
| $15,000 (2021) → $122,000 (2022), refill packs | E001 | ✅ |
| Titles tested + multipacks added | E001 | ✅ |
| MYE: brand-registered, A vs B, split traffic | E003 | ✅ (US) |
| MYE available in India | E004 | ⚠️ verify |
| Main-image rules | E005 | 🔎 verify |
| Business Reports metric names | E006 | 🔎 verify |

---

## Stage 14: Packaging (Headline Desk, mode: Finalize)

- **Headline (kept):** Sell Better on Amazon With This Image Formula
- **Part titles:** 1 · Your Amazon Images Can Do More Selling · 2 · How One Blade Photo Got Tested · 3 · Prove Your New Images Actually Sell
- **Thumbnails:** "7 IMAGE JOBS" · "$15K → $122K"* · "TEST IT"
  *Only alongside the caveat in the video. Otherwise use "ONE PHOTO CHANGE".*
- **Caption:** Your images can each answer a buying question. Here's the 7-job formula, a real tested case, and how to measure it on Amazon. Comment IMAGES for the worksheet.

## Stage 15: Deliverables (Short tier)
ICP card ✅ · brief ✅ · evidence register ✅ · pattern ✅ · script ✅ · KPI block ✅ · asset list (bottle shots ×7, Onkata before/after *rights*, Business Reports screen recording, MYE screen recording) · packaging ✅ · fact-check ✅

---

## How a change flows through (what you'll see when you edit)

| You change… | What re-runs | What stays |
|---|---|---|
| The headline to "Test Your Amazon Images Before Scaling Ads" | Card (gap → testing), Pattern Builder (the test becomes the method), hooks, script | ICP sheet, evidence E001–E006 (reused) |
| The sub-niche to "furniture showroom owner, own website" | Everything from the card down; new evidence (Baymard furniture, the website platform, not MYE) | the Stability method and your voice |
| The objective to Protect (ad spend) | Card FOMO → "before spending more on ads", hook route, Part 3 emphasis | the pattern and the evidence |
| One line in the script | Only the fact-check for that line | everything else |
| A rejected hook | Saved as "rejected + why" → used to calibrate future hooks | — |
