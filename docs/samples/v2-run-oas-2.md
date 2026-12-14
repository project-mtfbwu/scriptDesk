# P10 re-run 2: OAS-802 "How to Sell More Without Spending More" (storytelling pass, packaging and review complete)

Date 2026-12-14. Branch `v2-intelligence`. Local server (`wrangler.v2run.jsonc`), real remote AI. Same episode, same approved pattern and the same hook as before (Hook 5, "a moment from their day", picked again: it is already a small scene, and H1/H2/H4 are statements). What changed since docs/samples/v2-run-oas.md: output limits raised, the storytelling pass in the Stability writer prompt, and the P9 panel.

How it was driven: the old draft was cleared (`stabDraft = null`) so the Writer wrote a fresh draft instead of a polish; before that, as the founder, I approved the pattern's example numbers (previously Skipped), edited them to made-up round numbers (the page warned that "1,000" matched a real figure) so the worked scenario could be said aloud tagged `[illustration]`. The first fresh draft (no example numbers) is not kept. The final draft (v5) had three `[confirm: needs a kept source id]` marks and one meta line ("The counter analogy makes the opportunity concrete: ..."); I removed both by hand (v6), then Send to Final. Gates and handlers were driven through the page, as in the last run.

## Final script (revised writer rules) (verbatim, version 8)

### 752 · Hook

Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad.

### 753 · Protect the base

Your Meta and Google ads, your site, your marketplace listings, and your repeat buyers are already helping keep sales moving. That’s a base worth protecting. The next question isn’t just, “How much more should I spend?” It’s, “What can the customers and traffic I already have do next?”

### 754 · The extra sale

Think of a festive rush at your shop. You’ve already brought people through the door; now you want more of them to find what they came for and come back again. Your existing buyers and visitors are like that. The opportunity is to make the base do more work before you decide how much more to spend on reach. So how do you see whether that opportunity is real for your store?

### 755 · Count the base

Start with repeat rate, because it shows whether your own-site buyers are already coming back. In Shopify, look at the last 12 months: count all customers who ordered, then the customers with two or more orders. Divide the second count by the first. Marketplaces usually don’t give you the customer identity for this, so this number covers your own site, not the whole business.

### 756 · Price new customers

Now work out blended CAC for that same 12-month period.
Add your Meta, Google, and marketplace ad spend, then divide by all new customers in the period.
Split CAC by channel too, so one channel doesn’t hide what another is costing [E007].

### 757 · See the difference

Say you’re comparing two stores, just as an illustration, not a forecast. [illustration] Each brought in 800 new customers and spent ₹3,20,000 on ads, so each has a blended CAC of ₹400. One has 240 customers with two or more orders—a 30% repeat rate. The other has 40, or 5%. A timed reorder reminder has more returning buyers to work with in the first store; in the second, that same reminder may add little. These figures leave out marketplace customers without IDs, returns, discounts, seasonality, and other costs.

The same follow-up can have very different room to work, depending on what your own buyers already do.

### 758 · Save the baseline

Before changing a campaign, write down your repeat rate, blended CAC, channel CACs, and date range in one row. That’s your before-number. Keep the ad budget steady while you test, so you’re not changing the test and the thing you’re comparing it with at once.

### 759 · Match the category

Next, check how often buyers come back. For customers with two or more orders, note the days between their first and second order and find the middle value—the median. If your product is used up and reordered, a reminder near that rhythm may make sense. If it’s something people buy once in years, like a sofa, repeat messages may add little. With very few repeaters, that median can be shaky.

### 760 · Try one follow-up

If your buyers do come back, try one post-purchase email or WhatsApp message a few days before your own typical reorder point. Message only people who’ve opted in. Then check repeat rate and returning-customer revenue share; if you add an abandoned-cart reminder, check cart recovery too. A vendor reported a WhatsApp cart-recovery result for an unnamed brand, but without a holdout it can’t show what the message itself caused [E013]. Your own result is what matters.

### 761 · Check one drop-off

You’ve already paid to bring visitors to your site, so look for one step where they leave: product page, cart, or checkout. Fix one thing, like showing shipping cost earlier or making the delivery date clear. Compare orders with sessions for the same traffic source before and after. If there isn’t enough traffic to read the change, don’t pretend the numbers are decisive.

### 762 · Compare fairly

Pick a test window and compare it with your own before-period of the same length—or the same weeks last year. Recheck repeat rate, blended CAC, and returning-customer revenue share. Keep ad budget steady; if you can, leave some customers out of the new message as a holdout. Keep the change only if your own numbers improve against that comparison. A sale or festive rush in just one period can muddy the result, so account for it.

### 763 · Track recall slowly

Brand recall runs on a slower clock than an ad test. Once a quarter, note branded searches, direct traffic, returning-customer revenue share, and how new buyers say they found you. Don’t judge that work on the same short window as a campaign test.

### 767 · Example numbers · Same reminder, two diffe

// visual: On screen, labelled "Illustrative, not real outcomes": Same reminder, two different shops
// visual: | | Shop A (consumable) | Shop B (one-time) |
// visual: |---|---|---|
// visual: | New customers in 12 months | 800 | 800 |
// visual: | Total ad spend | ₹3,20,000 | ₹3,20,000 |
// visual: | Blended CAC | ₹400 | ₹400 |
// visual: | Customers with 2+ orders | 240 | 40 |
// visual: | Repeat rate | 30% | 5% |
// visual: | Contribution per order | ₹200 | ₹200 |
// visual: | Avg orders per customer | 2 | 1.05 |
// visual: | Contribution per customer | ₹400 | ₹210 |
// visual: | CAC cover (contribution ÷ CAC) | 1.0 | about 0.5 |
// visual: A timed reorder reminder has 240 repeaters' worth of rhythm to build on in Shop A. In Shop B, the same reminder has very little to work with.
// visual: Leaves out: Ignores marketplace customers without IDs, returns, discounts, GST, timing of when customers joined during the year, seasonality, organic new customers in the CAC denominator, and the cost of running the follow-up tool.

### 764 · Know the limits

If buyers rarely reorder, repeat flows may not be your main lever; look harder at conversion, referrals, or add-ons. If traffic or customer counts are thin, you may not have enough data to tell a real change from noise. And blended CAC is a useful view, not a perfect channel verdict: attribution can be rough, so treat the split as direction, not precision.

The festive-rush picture only helps if there are buyers likely to return—and enough activity to see what changes.

### 765 · Choose your path

You can run this yourself with your Shopify reports, ad-platform exports, and a simple tracker. Or get help making sense of the numbers. Ask any provider: “Will you write down my repeat rate and blended CAC first, split CAC by channel, and test against my own baseline?”

### 766 · Grow from your base

That’s the move: write down your repeat rate and blended CAC before you touch the budget. Your ads and site can keep bringing people in, while returning buyers and a smoother path to checkout add to the work they’re already doing. Then make the next budget call from your numbers—not just from the urge to spend more.

### 768 · CTA · comment keyword

Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker.
// CTA pending: "Two Numbers Before Budget: Baseline and Test Tracker" isn't listed as ready to send by comment DM in the channel profile. Comment-to-DM delivery and the resource must both exist before this goes out.

### 769 · More: Follow us

For more on this, follow us.

### 770 · Help: Book a GTM assessment call (link pending)

Want help with it? Book a GTM assessment call, if it fits your situation. (Link pending.)


(Second run with the revised writer rules, commit eb950bb: bridges only when they add a reason, per-audience analogy examples, one [illustration] tag per scenario paragraph. Same hook and pattern. The Packaging, Where-this-came-from and cost sections below belong to the previous version; the new review ran on this script.)

## Packaging

### Titles

- How to Sell More Without Spending More  
  Your working headline · kept unchanged · 7 words
- Turn Last Year's Buyers Into Your Next Sales  
  Gain-led directive: the owner's existing · Names the asset the owner already has (past buyers) and the gain (more sales from them). It is positive and specific to D2C, and no number is teased. · 8 words
- Know Your Repeat Rate Before Raising Ad Budget  
  Method-led directive: one named number,  · Tells the viewer the exact step (repeat rate, then budget) and the method stays hidden. Fits the hook's own 'check one more number first' logic. · 8 words
- Your Next Sale Might Not Need Another Ad  
  Reframe statement: an optimistic possibi · Opens a real gap the owner can close without promising a result. The word 'might' keeps it honest. · 8 words

### Thumbnails

- REPEAT BUYERS FIRST
- BASELINE BEFORE BUDGET
- YOUR NEXT SALE

### Spoken hooks (packaging)

- Your ads already brought people in. Now let's see what your buyers can bring back.
- Before you touch a campaign, know what your store already does.
- Your customers may be the next sale you haven't counted yet.

### Finalize options (all)

- KEPT · Turn Last Year's Buyers Into Your Next Sales (Gain-led directive: the owner's existing, 8 words)
- KEPT · Know Your Repeat Rate Before Raising Ad Budget (Method-led directive: one named number, , 8 words)
- KEPT · Your Next Sale Might Not Need Another Ad (Reframe statement: an optimistic possibi, 8 words)
- not kept · Turn Paid Visitors Into Buyers Before Adding Budget (Asset-led promise: traffic already paid , 8 words)
- FAILS GATE · Two Numbers Every Indian D2C Founder Should Track (Numbered method: a clear count of what t, 8 words)
- not kept · Make Your Store Work Harder on Current Customers (Gain-led statement: the store as an asse, 8 words)

### Caption

Work out your repeat rate and blended CAC on your own store before you decide where the next budget goes. Comment BASELINE and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker.

## QC review (revised script) (claude-haiku-5.5)

9 of 20 REVISE. The page offers no "apply fixes" button (suggestions only).

| # | Check | Verdict | Line | Suggested fix |
|---|---|---|---|---|
| 1 | Hook first: one complete thought with context, stakes or FOMO, curiosity and connection; n | PASS |  |  |
| 2 | The script opens on the hook you chose, word for word | PASS (code) | Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad. |  |
| 3 | The hook names the sub-niche, and the script pays off what it opened | PASS |  |  |
| 4 | Serves the target niche first: the hook, ICP, case and method are built for it. One light  | PASS |  |  |
| 5 | Audience questions are observed, or said as hypotheses | PASS |  |  |
| 6 | Agree before expand: their valid existing pattern is respected | PASS |  |  |
| 7 | Enough context for the next idea: each bridge explains the why, not filler | PASS |  |  |
| 8 | Nested curiosity: the HOW is felt as a question before the method answers it | PASS |  |  |
| 9 | Gap → mechanism → method: each link is explained, not just asserted | REVISE | The opportunity is to make the base do more work before you decide how much more to spend on reach. | Add the why in one line: every buyer you already won cost acquisition spend once, and each repeat order adds sales without another acquisition cost. |
| 10 | A real, named case: what they did, what happened, and what it can't prove (implementation  | REVISE | A vendor reported a WhatsApp cart-recovery result for an unnamed brand, but without a holdout it can't show what the message itself caused [E013]. | State plainly that no verified named Indian brand case exists yet for this move: "The one WhatsApp figure is a vendor's own report for an unnamed brand [E013]." |
| 11 | Every claim carries a kept evidence id, and the source proves what it is used for | REVISE (code) | Brand recall runs on a slower clock than an ad test. | Label it as our working view: "We think brand recall moves on a slower clock than an ad test. We have not yet verified that lag from a brand case." |
| 12 | No number, result or promise without a source id; no invented benchmark | PASS (code) |  |  |
| 13 | The method is complete: they can do it without buying anything | PASS |  |  |
| 14 | Self-test with the platform's own metric names and a rule against their own baseline | REVISE | Keep the change only if your own numbers improve against that comparison. | Name the window and the Shopify reports: use an 8-week window, read sessions and conversion in Shopify Analytics, and keep the change only if repeat rate, blended CAC and returning-customer revenue share beat your own before-numbers. |
| 15 | Where it breaks: limits, failure signs and what to fix first; and every visual named in th | REVISE | If traffic or customer counts are thin, you may not have enough data to tell a real change from noise. | Say what to fix first: "If counts are thin, first wait for a full window and count only customers with complete windows before you act." |
| 16 | Two paths: DIY, or help, with a checklist to judge any provider | REVISE | Ask any provider: “Will you write down my repeat rate and blended CAC first, split CAC by channel, and test against my own baseline?” | Add two more checks from the pro checklist: they compare ad-reported revenue with bank deposits, and they respect WhatsApp and email opt-in. |
| 17 | CTA: comment keyword + a named resource (never "a secret"); pending until it's ready | REVISE (code) | Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker. | Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist. |
| 18 | The audience is the protagonist; no credentials or years on screen | PASS |  |  |
| 19 | Voice: ACOS unchanged, the founder's calibration and lines kept, plain American English, n | REVISE | Now work out blended CAC for that same 12-month period. | Explain it in plain words the first time: "Blended CAC is what one new customer costs you on average, across all your ads." |
| 20 | Optimism and length: they leave with a way forward; fully developed, and split into ~90s p | REVISE (code) | 956 words, about 319s | Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook. |

## Previous version

### Final script (verbatim, version 6)

#### 733 · Hook

Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad.

#### 734 · Your engine already works

Your Meta and Google ads bring people in. Your site and marketplace listings help turn them into buyers. And some customers come back. That’s a working base—not something to throw out. The next question is how much more that base can do before you raise the budget.

#### 735 · Look beyond the counter

Think of your store like a shop counter. You can bring more people through the door, or make it easier for the people who already know you to buy again. Ads help with the first. Repeat orders and a smoother store can help with the second. The point isn’t that one replaces the other. It’s that your next sale might not need another ad.

#### 736 · Start with your numbers

So how do you actually find out? Start with two numbers from your own business: repeat rate and blended CAC. No outside benchmark can tell you what’s right for your category. Your own numbers give you a starting line.

Before changing a campaign, you need to know what your current customers and current ad spend already show.

#### 737 · Count who came back

First, count your own-site customers over the last twelve months, then count how many placed two or more orders. Divide the second count by the first. That’s your repeat rate for your own site. Marketplace orders may not show customer identity, so keep them out of this count and be clear about what it covers.

A repeat rate only makes sense when you know which customers are in the count and which sales are missing.

#### 738 · Find your acquisition cost

Next, add your ad spend across Meta, Google and marketplace ads for that same period.
Divide it by the number of new customers in that period.
That gives you blended CAC.

The repeat count shows what your customer base is doing; blended CAC puts the cost of winning new customers beside it.

#### 739 · Write before you act

Put repeat rate, blended CAC and the date range in one row. Save it before changing a campaign. Otherwise, later, it’s hard to tell whether the result came from your change or something else. You don’t need to change the ad budget this week. First, make the starting line visible.

A saved baseline lets you compare the same store with itself, rather than guess from memory.

#### 740 · Check the buying rhythm

Now ask whether your product is something people use up and buy again, or something they may buy once and keep for years. Look at the time between a customer’s first and second orders. A short, repeatable window may give you a reason to time a reminder. A long window—or very few repeat buyers—means a repeat flow may add little. Furniture and skincare can have very different buying rhythms; that comparison is vendor commentary, not a benchmark for your store. [E014] [E015]

The same follow-up can fit a product people regularly use up and miss the mark for a product bought only once in a long while.

#### 741 · Test one follow-up

If your customers tend to reorder around a certain time, try one email or WhatsApp reminder a few days before that window. Send only to people who have opted in. If you don’t have an abandoned-cart reminder, that’s another possible test—but change one thing at a time. A vendor reported a WhatsApp cart-recovery result for an unnamed brand, but there was no holdout, so it can’t tell you what your store will get. [E013]

Your customers’ own order timing is a better guide for your test than a date borrowed from another category.

#### 742 · Find one site drop-off

You’ve already paid to bring visitors to your store. So check where they leave: product page, cart or checkout. Find one step with a clear friction point—like shipping cost showing up late—and fix just that. Then compare conversion rate, orders divided by sessions, for the same traffic source before and after. That’s a test, not a promised lift.

A follow-up works on customers who may return; a site fix works on visitors who are already there.

#### 748 · Example numbers · Same reminder, two diffe

// visual: On screen, labelled "Illustrative, not real outcomes": Same reminder, two different shops
// visual: | | Shop A (consumable) | Shop B (one-time) |
// visual: |---|---|---|
// visual: | New customers in 12 months | 800 | 800 |
// visual: | Total ad spend | ₹3,20,000 | ₹3,20,000 |
// visual: | Blended CAC | ₹400 | ₹400 |
// visual: | Customers with 2+ orders | 240 | 40 |
// visual: | Repeat rate | 30% | 5% |
// visual: | Contribution per order | ₹200 | ₹200 |
// visual: | Avg orders per customer | 2 | 1.05 |
// visual: | Contribution per customer | ₹400 | ₹210 |
// visual: | CAC cover (contribution ÷ CAC) | 1.0 | about 0.5 |
// visual: A timed reorder reminder has 240 repeaters' worth of rhythm to build on in Shop A. In Shop B, the same reminder has very little to work with.
// visual: Leaves out: Ignores marketplace customers without IDs, returns, discounts, GST, timing of when customers joined during the year, seasonality, organic new customers in the CAC denominator, and the cost of running the follow-up tool.

#### 743 · Compare your own store

Here’s an illustration, not a forecast. [illustration] Say Shop A has 800 new customers, ₹3,20,000 in ad spend and 240 customers with two or more orders. [illustration] Its repeat rate is 30%, and its blended CAC is ₹400. [illustration] Say Shop B has the same 800 new customers and ₹3,20,000 in ad spend, but 40 customers with two or more orders. [illustration] Its repeat rate is 5%, and its blended CAC is also ₹400. [illustration] The same reminder has more repeat buyers to work with at Shop A; Shop B has much less repeat activity to build on. [illustration] Those figures leave out marketplace customers without IDs, returns, discounts, GST, seasonality, customer timing, organic customers in the CAC count and the cost of the follow-up tool. They’re here to show why your own category and numbers matter—not to set a target.

The shop-counter question comes back: is there a line of returning buyers to serve, or is most of the opportunity somewhere else?

#### 744 · Judge the test fairly

Pick a test window and compare it with a window of the same length—ideally the same season. Keep ad budget steady while you test. Afterward, check repeat rate, blended CAC and returning-customer revenue share against your own before-numbers. If a sale or festive rush lands in only one window, or the budget changes mid-test, the comparison gets harder to read. Keep the change only if it beats your own baseline; otherwise, adjust or try again. That’s a decision rule for your store, not a guarantee.

A fair comparison needs the same business, a clear before-number and enough consistency to see what changed.

#### 745 · Know when it adds little

If your product is bought once every few years, repeat reminders may not be the lever to lean on. If traffic or customer counts are thin, a small change can be hard to distinguish from noise. Start with the part you can actually measure; for a low-repeat product, that may mean looking more closely at the store experience, referrals or add-ons. And don’t judge brand recall on the same short clock as an ad test. It’s a slower line to track, not a quick result to promise.

A low repeat number isn’t automatically a problem; it may simply reflect what people buy and how often they need it.

#### 746 · Choose your next move

You can run this yourself with your Shopify customer and analytics data, ad-platform exports and a simple tracker. Or you can get help. If you speak with a provider, ask: “Will you start with my repeat rate and blended CAC, and test changes against my own baseline?” A qualified founder can decide whether an optional GTM assessment call is useful for their situation.

The useful path is the one that starts with your numbers and respects what your category can—and can’t—repeat.

#### 747 · Grow on a steadier base

The aim isn’t to stop advertising. It’s to know what your existing customers and traffic can contribute, so each budget decision starts from a clearer picture. Keep brand recognition on a longer clock, and look at it over several quarters—not just the first month. Your ads brought people in; now your customer base and your store can help carry more of the next sale.

You keep the engine you built, and make the next growth decision with more than ad spend alone in view.

#### 749 · CTA · comment keyword

Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker.
// CTA pending: "Two Numbers Before Budget: Baseline and Test Tracker" isn't listed as ready to send by comment DM in the channel profile. Comment-to-DM delivery and the resource must both exist before this goes out.

#### 750 · More: Follow us

For more on this, follow us.

#### 751 · Help: Book a GTM assessment call (link pending)

Want help with it? Book a GTM assessment call, if it fits your situation. (Link pending.)

### QC review (claude-haiku-5.5)

13 of 20 REVISE. The page offers no "apply fixes" button (suggestions only).

| # | Check | Verdict | Line | Suggested fix |
|---|---|---|---|---|
| 1 | Hook first: one complete thought with context, stakes or FOMO, curiosity and connection; n | PASS |  |  |
| 2 | The script opens on the hook you chose, word for word | PASS (code) | Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad. |  |
| 3 | The hook names the sub-niche, and the script pays off what it opened | PASS |  |  |
| 4 | Serves the target niche first: the hook, ICP, case and method are built for it. One light  | PASS |  |  |
| 5 | Audience questions are observed, or said as hypotheses | REVISE | The shop-counter question comes back: is there a line of returning buyers to serve, or is most of the opportunity somewhere else? | Drop the question format, since no audience question was observed. Use your own check instead: 'Check your own numbers: is there a line of returning buyers to serve, or is most of the opportunity somewhere else?' |
| 6 | Agree before expand: their valid existing pattern is respected | PASS |  |  |
| 7 | Enough context for the next idea: each bridge explains the why, not filler | PASS |  |  |
| 8 | Nested curiosity: the HOW is felt as a question before the method answers it | PASS |  |  |
| 9 | Gap → mechanism → method: each link is explained, not just asserted | REVISE | Repeat orders and a smoother store can help with the second. | Add the why in one sentence: 'Each repeat order comes from someone you already paid to win, so it adds revenue without a new ad cost, and your cost per sale across the business can fall.' Label it as our conclusion. |
| 10 | A real, named case: what they did, what happened, and what it can't prove (implementation  | REVISE | A vendor reported a WhatsApp cart-recovery result for an unnamed brand, but there was no holdout, so it can’t tell you what your store will get. | Say on screen that no verified, named Indian D2C case is available yet, and keep the vendor report only as a labelled vendor claim, not as a case. |
| 11 | Every claim carries a kept evidence id, and the source proves what it is used for | REVISE (code) | Marketplace orders may not show customer identity, so keep them out of this count and be clear about what it covers. | Label the platform point as to verify in the platform's own documentation, or present it as our conclusion, so the claim has a source label. |
| 12 | No number, result or promise without a source id; no invented benchmark | REVISE (code) | No outside benchmark can tell you what’s right for your category. | 3 lines carry a number or result with no source id. Cite a kept id or cut the number. |
| 13 | The method is complete: they can do it without buying anything | REVISE | Look at the time between a customer’s first and second orders. | Add the median step: 'Take the middle value of those days for customers with two or more orders, and note how many repeat buyers it is based on.' |
| 14 | Self-test with the platform's own metric names and a rule against their own baseline | REVISE | check repeat rate, blended CAC and returning-customer revenue share against your own before-numbers. | Name the source of each number, such as the Shopify order export and Shopify Analytics sessions, and mark report names as to verify until confirmed. |
| 15 | Where it breaks: limits, failure signs and what to fix first; and every visual named in th | REVISE | Start with the part you can actually measure; for a low-repeat product, that may mean looking more closely at the store experience, referrals or add-ons. | Add the fix-first step: 'If the test doesn't beat your baseline, fix the first step your numbers flag, such as the biggest drop in the funnel, before you change anything else.' |
| 16 | Two paths: DIY, or help, with a checklist to judge any provider | REVISE | If you speak with a provider, ask: “Will you start with my repeat rate and blended CAC, and test changes against my own baseline?” | Give a short checklist of three questions from the Pro checklist, for example: do they split CAC by channel, do they check platform revenue against bank deposits, and do they respect WhatsApp and email opt-in. |
| 17 | CTA: comment keyword + a named resource (never "a secret"); pending until it's ready | REVISE (code) | Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker. | Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist. |
| 18 | The audience is the protagonist; no credentials or years on screen | REVISE | A qualified founder can decide whether an optional GTM assessment call is useful for their situation. | Put the viewer in charge: 'You decide whether an optional GTM assessment call fits your situation.' |
| 19 | Voice: ACOS unchanged, the founder's calibration and lines kept, plain American English, n | REVISE | but there was no holdout, so it can’t tell you what your store will get. | Replace the jargon with plain English: 'there was no group left out for comparison, so it can’t tell you what your store will get.' |
| 20 | Optimism and length: they leave with a way forward; fully developed, and split into ~90s p | REVISE (code) | 1233 words, about 411s | Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook. |

## Where this came from (the P9 panel on the Final tab, read from saved data, no model calls)

Pattern "Two Numbers Before Budget", 8 steps. Hook set of 5. Evidence register of 19 items. Step matches are "closest match by wording" (the Writer does not tag blocks with steps).

- **1 · Hook**: route "A moment from their day", picked as Hook 5; said word for word, locked.
- **2 · Your engine already works**: step 1 (count repeat buyers); no evidence cited.
- **3 · Look beyond the counter**: step 4 by wording; **analogy: "Think of your store like a shop counter."**; you edited it after the Writer.
- **4 · Start with your numbers**: step 1; no evidence; you edited it (removed one `[confirm]`).
- **5 · Count who came back**: step 1; none.
- **6 · Find your acquisition cost**: step 2 (blended CAC); none.
- **7 · Write before you act**: step 3 (write both numbers down); none.
- **8 · Check the buying rhythm**: step 4 (category check); E014 base.com (vendor, contradicts), E015 abhilashbabbili.com (D2C guide, contradicts), both active and kept; you edited it.
- **9 · Test one follow-up**: step 5; E013 cunnekt.com (Indian D2C vendor article, supports), active, kept.
- **10 · Find one site drop-off**: step 6; none.
- **11 · Example numbers**: the approved illustration "Same reminder, two different shops", on screen only.
- **12 · Compare your own store**: **worked scenario, 6 sentences tagged [illustration]** (Shop A 800 new customers, 240 repeaters, 30%; Shop B 40 repeaters, 5%); analogy callback to the counter picture from block 3.
- **13 · Judge the test fairly**: step 7; none; you edited it.
- **14 · Know when it adds little**: step 4 by wording; none.
- **15 · Choose your next move**: step 3 by wording (really the two-paths beat; the match is weak); none.
- **16 · Grow on a steadier base**: step 8; none.
- **17-19 · CTAs**: comment keyword BASELINE (resource pending, not in the channel's DM-ready list), follow, GTM assessment call (link pending).

What the panel shows at a glance: only 3 of 16 spoken blocks cite evidence (E007 was dropped this time; E013, E014, E015 remain). The strongest research (E001, E002, E010, E012) is again not in the script.

## Cost per stage (from `ai_usage`, OAS-802, whole episode including the failed attempts of the earlier run)

| Stage | Calls | Model | USD |
|---|---|---|---|
| Brief and premise | 6 | haiku-5.5 | 0.0071 |
| Research (incl. research v2 rounds 1 and 2: 0.0619 + 0.0506) | 19 | haiku-5.5 | 0.1542 |
| Dossier | 2 | haiku-5.5 | 0.0198 |
| Pattern (5 calls: 4 cut-off at 6000 tokens = 0.70, 1 good = 0.2588) | 5 | opus-5.5 | 0.9629 |
| Hooks and structure | 11 | haiku-5.5 | 0.0471 |
| Writer (3 drafts: one earlier, two in this run) | 3 | gpt-6-luna | 0.0067 |
| Review, packaging and checks | 13 | haiku-5.5 | 0.0446 |
| **Whole episode** | | | **1.2422** |

New spend in this re-run (writer x2, finalize, review, plus the failed first packaging attempt): about $0.03. Clean cost for this episode, without the cut-off pattern attempts and with one pattern build: about $0.55.
