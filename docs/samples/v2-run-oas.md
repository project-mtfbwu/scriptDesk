# P10 run sample: OAS-802 "How to Sell More Without Spending More" (script and review done; stopped at Packaging)

Status (superseded by the 'Where the run stopped now' section below): the run reached the Pattern Builder (desk angle, gate you1) and could not pass it. It failed four times with `[no retry] The Pattern Builder's answer was cut off` (Opus hit the fixed 6,000-token output cap every time). So there is **no pattern, no hook options, no script and no review-gate results** in this sample. Everything below is real output from the run up to that point. Details of the bug: docs/build/v2-run-P10.md.

Setup: channel OAS, Stability on, `research:"v2"`, ICP sheet 5 "Established Indian D2C founder" (drafted through POST /api/icp/draft, saved with PUT /api/icp), job LEAD (the page offers LEAD/SELL/SCALE only). Gates were driven in the page itself (Browser pane) by calling its own handlers.

## Final script (verbatim, as edited by the founder gate: only the four [confirm] marks were resolved by hand; one hook picked)

Writer: openai/gpt-6-luna (Stability writer). Not packaged: the Packaging desk failed (see run notes). Block names are the desk's.

### 701 · Hook

Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad.

### 702 · Build on what works

Your ads, your site and your repeat buyers already help keep revenue moving. That’s a base worth protecting—not something to throw out. The next question is: before you raise the budget, how much room is there to grow from the customers and traffic you already have?

### 703 · Look before you spend

You don’t need to assume repeat buying will carry the next stage of growth. First, put it next to what it costs to bring in new customers. Those two numbers can show whether this is a real lever for your category—or a small one.

More repeat orders can spread the cost of winning a customer over more sales, but only if your buyers have a reason to come back.

### 704 · Count repeat buyers

Start with your own site. In Shopify, look at the last 12 months and count all customers who ordered. Then count how many ordered two or more times. Divide the second count by the first. That’s your repeat rate for that period. Write down the date range too. Marketplace orders may not show you who the customer was, so this number may cover only your own site.

For example, imagine a tea brand exports its customer list, filters for customers with two or more orders, and writes the result on a sticky note. That’s just an illustration—not a target for your store.

A repeat rate tells you what happened with buyers. Next, compare it with what you paid to bring in new ones.

### 705 · Work out your CAC

For that same 12 months, add your ad spend across Meta, Google and marketplace ads.
Divide it by the number of new customers in that period.
That’s your blended CAC.
Then work it out by channel too, so one channel doesn’t hide what’s happening in another.
Blended CAC can hide differences between channels. [E007]

And check what ad platforms report against what actually settled in your bank account each month.

Once the numbers are on the page, you have a starting line—not a promise about what the next test will do.

### 706 · Save the baseline

Put your repeat rate, blended CAC, channel CACs and date range in one row of a sheet. Add today’s date. Don’t change your budgets this week. If several things change at once, it gets harder to tell what made a difference.

Before choosing a follow-up, check whether your product gives people a reason to buy again soon.

### 707 · Check your category

Look at customers with two or more orders. For each one, note the days between their first and second order, then find the middle value—the median. That gives you a rough picture of your buyers’ timing.

A consumable may have a natural reorder rhythm. A sofa or electronics purchase may not. Vendor commentary describes those categories as having different repeat patterns, but it isn’t a measured rule for every brand. [E014] [E015] If you have very few repeat buyers, that middle number may not mean much.

If buyers do come back on a pattern, a reminder can be timed around their own buying rhythm—not a borrowed benchmark.

### 708 · Time one follow-up

If your numbers show a repeat window, try one post-purchase email or WhatsApp message a few days before that point. For example, a made-up coffee brand might send: “Running low? Reorder in one tap.” That’s an illustration, not a result. Only message customers who have opted in; verify WhatsApp’s current rules in Meta’s policy pages before you use it.

If you don’t have an abandoned-cart reminder, the approved method also suggests adding one. Vendor-reported recovery figures are not a guarantee for your store; one cited example is unnamed and has no holdout. [E013]

A reminder can only help if buyers can complete the order. Also check where paid visitors leave your site.

### 709 · Check one site step

In Shopify Analytics, look at sessions and conversion reports. Find the biggest drop between product page, cart and checkout. Fix one thing there—like showing shipping cost earlier, making the delivery date clear, or showing payment options your buyers use. Change one thing at a time.

A made-up kurta brand might notice lots of carts but few checkouts, then add the delivery date on the cart page. That’s an illustration, not a tested result. Compare conversion rate—orders divided by sessions—for the same traffic source before and after. If traffic is thin, there may not be enough data to read a real change.

Now you have a change to test. The fair question is whether it beat your own starting numbers.

### 710 · Compare with your baseline

Choose a test window and compare it with a period of the same length—ideally the same season. Track repeat rate, blended CAC and returning-customer revenue share. Keep ad budget steady during the test. If a sale or festive period lands in only one window, or several other things change, the comparison gets harder to read.

Keep the change only if it beats your own before-numbers over the same length of time. If it doesn’t, go back or test again. No outside benchmark can tell you what your store should hit.

Even a fair test can show little. The category and the amount of data matter.

### 711 · Know where it’s weak

Repeat flows may add little for a product people buy only once in a long while. Furniture and electronics are examples raised in vendor commentary, not a rule for every brand in those categories. [E014] [E015] In that case, lean less on repeat messages and more on the site conversion check, referrals or add-ons.

And if you have few customers or thin traffic, the numbers may be too small to tell you whether a change helped. Don’t turn a small, unclear result into a big claim.

There’s another measure to keep on a different clock: whether more people are finding you by name.

### 712 · Track recall quarterly

Brand recall is a slower measure than an ad test, and I don't have a source for how long it takes, so watch it over quarters, not days. Once a quarter, note direct traffic, branded searches, returning-customer revenue share, and how many new customers say they found you by name. Review the pattern quarter to quarter. Don’t judge it on the same 30-day window as an ad test—or cut brand work based on that first month.

Keep the fast store tests and the slower brand signals separate, so one short window doesn’t decide the whole story.

### 713 · Choose your next move

You can run this yourself with your Shopify data, ad-platform exports and a simple tracker. Or, if you want help, ask any provider: “Will you start with my repeat rate and blended CAC, split CAC by channel, and test against my own baseline?”

The point isn’t to add a new campaign before you know what your current numbers say.

### 714 · Grow from your base

The stronger position is to make budget decisions with your own repeat rate and blended CAC in front of you. Then you can see whether your customers and site are doing more of the work—and decide how much ad spend you need.

### 715 · CTA · comment keyword

Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker.
// CTA pending: "Two Numbers Before Budget: Baseline and Test Tracker" isn't listed as ready to send by comment DM in the channel profile. Comment-to-DM delivery and the resource must both exist before this goes out.

### 716 · More: Follow us

For more on this, follow us.

### 717 · Help: Book a GTM assessment call (link pending)

Want help with it? Book a GTM assessment call, if it fits your situation. (Link pending.)

## Hook options (Hook Builder, 5 routes; picked H5)

- **H1 (pattern, interest, pickable=True)**: Indian D2C founders, you already run Meta ads, marketplace listings and a repeat-buyer base, and that base keeps revenue moving.
Protecting that base is smart work, and your own last twelve months will show how much it can carry. Let's count.
  - evidence: none; checks: context:PASS ; stakes:PASS ; curiosity:PASS ; connection:PASS ; coherence:PASS ; payoff:PASS ; subniche:PASS
- **H2 (shift, FOMO, pickable=True)**: Indian D2C founders, social ad prices in India rose over the last year for every advertiser, so the buyers you already won are the next place to look before the budget grows.
  - evidence: E001; checks: context:PASS ; stakes:PASS ; curiosity:PASS ; connection:PASS ; coherence:PASS ; payoff:PASS ; subniche:PASS
- **H3 (case, case discovery, pickable=False)**: Indian D2C founders who want more sales without a bigger ad bill need a named brand to learn from, and I'm still searching for one that shows its repeat-buyer numbers. Here's how to check yours in the meantime.
  - evidence: none; checks: context:PASS ; stakes:FAIL ; curiosity:PASS ; connection:PASS ; coherence:PASS ; payoff:PASS ; subniche:PASS
- **H4 (mechanism, curiosity, pickable=True)**: Indian D2C founders, the cheapest order in your store may come from someone who already paid to win once, and some founders now say repeat buying matters as much as new customers.
  - evidence: E006; checks: context:PASS ; stakes:PASS ; curiosity:PASS ; connection:PASS ; coherence:PASS ; payoff:PASS ; subniche:PASS
- **H5 (day, existing behaviour, pickable=True)** PICKED: Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last year's buyers came back without a new ad.
  - evidence: none; checks: context:PASS ; stakes:PASS ; curiosity:PASS ; connection:PASS ; coherence:PASS ; payoff:PASS ; subniche:PASS

Flags: Hook 3: the case route has no kept case, so it can't be picked. Never a stand-in.
Length plan: 41 words (hook only counted), one part.

## Evidence register (research v2 items, as registered before any pruning)

Status column is the register status (`active`). All 19 had `verified` research-record status (our code found the quote on the page or in the search excerpt, and every number in the quoted passage). CONTRADICTS items are marked.

| Id | Stance | Claim | Category | Source type | URL |
|---|---|---|---|---|---|
| E001 | supports | Social media CPMs in India rose 10.2% year-on-year, against 7.1% for linear TV. | digital ad cost benchmarks, India, citing WARC | press report | https://bestmediainfo.com/insights/digital-ad-costs-in-india-rise-by-up-to-114-outpace-tv-warc-12863443 |
| E002 | supports | Meta ad CAC for Indian D2C brands rose about 32% in one year, from roughly ₹380 to ₹502. | agency blog on D2C CAC, India | vendor or agency claim | https://www.adtitudemedia.com/blog/rising-cac-platform-dependency-d2c-profitability |
| E003 | supports | A founder said the D2C market had its hardest October in memory and that brands were rethinking marketplace ad spend. | founder post on X, reported in press, India | brand's own account | https://bestmediainfo.com/mediainfo/mediainfo-marketing/hardest-october-for-d2c-brands-rethink-marketplace-ad-spends-12756512 |
| E004 | supports | A founder said increasing ad spend no longer produces proportional growth. | founder quote in trade press, India | brand's own account | https://bestmediainfo.com/mediainfo/mediainfo-marketing/hardest-october-for-d2c-brands-rethink-marketplace-ad-spends-12756512 |
| E005 | supports | A founder's platform ROAS can overstate what reaches the bank; reconcile to bank deposits monthly. | vendor advice, measurement, India | vendor or agency claim | https://growthlife.in/our-meta-cpms-tripled-in-three-years-where-should-a-small-indian-d2c-brand-actually-put-its-money-in-2026/ |
| E006 | supports | Founders say repeat buying is becoming as important as acquiring new customers. | founder view in trade press, India | brand's own account | https://bestmediainfo.com/mediainfo/mediainfo-marketing/hardest-october-for-d2c-brands-rethink-marketplace-ad-spends-12756512 |
| E007 | LIMITS | Blended CAC can hide the truth; break it down by channel. | vendor advice, unit economics, India | vendor or agency claim | https://cfomatrix.in/insight/unit-economics/d2c-unit-economics-16-metrics-every-e-commerce-startup |
| E008 | LIMITS | The Substack study's repeat-rate figures for named brands are researcher estimates, not disclosed by the brands. | Substack analysis of 35 Indian D2C brands | independent research | https://thecpglab.substack.com/p/i-studied-35-indian-d2c-brands-heres |
| E009 | LIMITS | No brand in the dataset discloses its repeat rate. | Substack analysis of 35 Indian D2C brands | independent research | https://thecpglab.substack.com/p/i-studied-35-indian-d2c-brands-heres |
| E010 | supports | Half of eventual repeat customers return within 21 days, according to the Shelf Index. | India D2C retention benchmark report, vendor | vendor or agency claim | https://benchmark.anphonic.ai/shelf-index.html |
| E011 | LIMITS | The 21-day figure is repeated by other sites, but they echo the same source. | Indian repeat-rate benchmark article | press report | https://www.clickpost.ai/blog/repeat-purchase-rate-india |
| E012 | LIMITS | The WhatsApp recovery figures come from aggregated vendor data, with the sample based on Chatarmin's own client brands. | WhatsApp cart recovery, vendor aggregate | vendor or agency claim | https://chatarmin.com/en/blog/how-to-recover-abandoned-carts-via-whatsapp |
| E013 | supports | A Pune supplement brand reported cart recovery rising from 3.8% to 17.2% after moving from email to WhatsApp. | Indian D2C case, vendor article | vendor or agency claim | https://www.cunnekt.com/blog/whatsapp-abandoned-cart-recovery-how-d2c-brands-do-it |
| E014 | **CONTRADICTS** | Furniture may not repeat for years, while skincare may repeat in 45 days. | D2C contribution margin benchmarks by category, vendor | vendor or agency claim | https://base.com/en-IN/blog/contribution-margin-d2c-benchmarks-by-category/ |
| E015 | **CONTRADICTS** | Considered purchases such as furniture and electronics show a 10 to 15% repeat rate. | D2C marketing guide for Indian brands | vendor or agency claim | https://abhilashbabbili.com/ecommerce-business-marketing |
| E016 | **CONTRADICTS** | Published CAC ranges run from ₹1,000 to ₹2,500 for consumer electronics. | Indian D2C CAC benchmarks, agency | vendor or agency claim | https://www.buzzlab.in/post/cac-benchmarks-india-d2c |
| E017 | LIMITS | A brand at a low AOV that hits the benchmark can still lose money on each customer. | Indian D2C CAC benchmarks, agency calculation | vendor or agency claim | https://www.buzzlab.in/post/cac-benchmarks-india-d2c |
| E018 | LIMITS | A brand with a ₹700 CAC can still work if customers spend several thousand rupees over time with a healthy margin. | Indian D2C profitability commentary | press report | https://startupwired.com/2026/09/10/indian-d2c-startups-making-customer-acquisition-profitable/ |
| E019 | supports | Brands with a repeat rate above 25% reported profit margins 3.4 times higher than those below 15%, per a Growww study. | Growww Tech study, press summary | press report | https://startupwired.com/2026/09/10/indian-d2c-startups-making-customer-acquisition-profitable/ |

Which are CONTRADICTS: E014, E015, E016. LIMITS: E007, E008, E009, E011, E012, E017, E018. (E016 is weak as a contradiction: a CAC range for electronics, not a contradiction of the claim.)

### Records that did not become evidence (20 of 39)

| Rec | Status | Claim | URL |
|---|---|---|---|
| R3 | unverified | Meta's Asia-Pacific ad prices rose only 1% in Q3 2026, against 14% globally. | https://www.exchange4media.com/digital-news/cheap-reach-costly-intent-indias-mobile-ad-rates-split-across-formats-160660.html |
| R6 | inaccessible | An agency said the right measure is incremental business generated against incremental spend. | https://www.storyboard18.com/advertising/meta-gets-pricier-for-indian-advertisers-as-d2c-brands-rethink-the-performance-playbook-ws-o-111034.htm |
| R7 | inaccessible | Half of customers who will ever repeat do so within 21 days of their first order. | https://benchmark.anphonic.ai/shelf-index.html |
| R8 | inaccessible | Making UPI the default checkout option lifted conversion about 25% on its own. | https://bighelpers.in/case-studies/ecommerce-store-rebuild/ |
| R9 | unverified | The two-touch WhatsApp sequence recovered 23% of opted-in abandoned carts, against about 4% from the old email flow. | https://blueticks.co/blog/whatsapp-ecommerce-at-scale-shopify-case-study |
| R10 | unverified | Recovering carts on WhatsApp depends entirely on having the customer's permission to message them. | https://blueticks.co/blog/whatsapp-ecommerce-at-scale-shopify-case-study |
| R11 | inaccessible | A Shopify fashion store reported a 32% sales increase in one quarter with no increase in ad spend. | https://ominiflow.com/blog/case-study-fashion-d2c-sales |
| R12 | inaccessible | Repeat-order share in a 90-day window rose from 19% to 43% for one clean-beauty brand. | https://richautomate.in/case-studies/d2c-beauty-brand |
| R13 | inaccessible | Repeat purchase rates for durable goods run 7% to 18%, and fashion 10% to 17%, against 22% to 44% for consumables. | https://henkanpartners.ai/en/insights/ecommerce-acquisition-retention-channels/ |
| R14 | inaccessible | Average repeat purchase rate across 1,500+ Shopify stores was 25%, with a median of 22.5%. | https://www.metricuno.com/retention-rate-benchmarks |
| R15 | inaccessible | Gifting and sweets repeat rates sit near parity, because gifting is occasion-driven. | https://benchmark.anphonic.ai/shelf-index.html |
| R16 | unverified | Meta's WhatsApp service messages beyond 1,000 free per month are charged from 1 October 2026. | https://www.growthlife.in/our-meta-cpms-tripled-in-three-years-where-should-a-small-indian-d2c-brand-actually-put-its-money-in-2026/ |
| R18 | inaccessible | The Shopify cohort repeat rate can be read at 30, 60 and 90 days from Sales by customer with a date filter. | https://benchmark.anphonic.ai/shelf-index.html |
| R20 | unverified | Brands that rely on paid acquisition struggle to justify CAC unless repeat rate is high. | https://cfomatrix.in/insight/unit-economics/d2c-unit-economics-16-metrics-every-e-commerce-startup |
| R22 | inaccessible | The Shelf Index is a vendor report that splits repeat rate by category but does not name the brands in those rows. | https://benchmark.anphonic.ai/shelf-index.html |
| R25 | unverified | Foxtale is reported to have a 50% repeat purchase rate in a secondary summary. | https://mohitmohan1.substack.com/p/the-indian-d2c-shakeout-what-the |
| R28 | unverified | Email recovery conversion is typically 5 to 12%, with a mean around 8%, while optimized WhatsApp setups land between 18 and 23%. | https://chatarmin.com/en/blog/how-to-recover-abandoned-carts-via-whatsapp |
| R30 | unverified | Opt-in rates limit WhatsApp recovery, typically 30 to 50% of checkout abandoners have consented, versus nearly 100% for email. | https://bossbot.uk/blog/whatsapp-abandoned-cart-recovery |
| R37 | unverified | Ads Manager shows cost per purchase, not cost per new delivered customer, and returns can push the real cost higher. | https://www.buzzlab.in/post/cac-benchmarks-india-d2c |
| R39 | unverified | Two of the five variables in the 35-brand framework are estimated from benchmarks and commentary, not measured. | https://thecpglab.substack.com/p/i-studied-35-indian-d2c-brands-heres |

Note: R13 (repeat rate by category, durable goods 7-18% vs consumables 22-44%) and R14 (1,500+ Shopify stores) were the best independent sources and both came back `inaccessible`, so they were never usable. R7 inaccessible while R26 (same quote, same URL) verified.

## Web investigator rounds

### Round 1: 5 searches, 43 sources, $0.0619
Questions:
- Is the paid-reach-first pattern real for D2C brands on Shopify and marketplaces in India?
- Does the gap matter to the decision these founders make about ad budget?
- Why could repeat purchase, email/WhatsApp follow-ups and on-site conversion work for this segment?
- Who has run these levers, and what measured result did they get?
- How can a founder test these levers on their own traffic and customers?
- A real, named case of this move: D2C brands on Shopify and marketplaces in India that published repeat-rate or cohort data by category, including low-repeat categories. Brand case studies that report a lag before brand recall showed in revenue, with the timeframe. Look at brand accounts, platform case studies and press reports, wit
- Where it fails or is contradicted: Where doing it yourself breaks: in categories where people buy once (for example, large or occasional purchases), repeat rate stays low and repeat flows add little. Thin traffic means cohort numbers are too small to read. Blended CAC can hide weak new-customer economics. Brand recall lags, so a foun
- How does the audience word this question or pain, in their own words?

Searches used:
- India D2C brands repeat purchase rate share of revenue from repeat customers
- Meta ads CPM India rising cost trend advertisers
- Shopify brand case study repeat customers email WhatsApp revenue India
- repeat rate by product category low repeat purchase categories e-commerce study
- Indian D2C founders ad costs rising forum discussion

### Round 2: 4 searches, 35 sources, $0.0506
Questions:
- Which named Indian D2C brands on Shopify or marketplaces have published repeat-rate or cohort data by category, including low-repeat categories like durable goods, fashion, and large or occasional purchases?
- What is the original source and sample definition behind the 'half of customers who repeat do so within 21 days' retention benchmark for Shopify-based India cohorts, and does it hold for non-consumables?
- What is the original source, sample size, and time window for the 23% opted-in WhatsApp cart recovery versus 4% email figure, and was it measured against a holdout group?
- What evidence contradicts the 'repeat is as important as acquisition' and 'high repeat rate justifies paid CAC' claims for low-repeat categories such as furniture, electronics, or occasional fashion in India?

Searches used:
- Indian D2C brand repeat purchase rate by category cohort data
- Shopify India retention half of repeat customers within 21 days benchmark
- WhatsApp cart recovery 23% opt-in vs email 4% source
- repeat customers low repeat category furniture electronics India D2C CAC

Round 2 records carry found_while = Q1/Q2 (the label, not the question text). Audience-wording (`language`): empty (no Serper key; native search returned no `language` claims). Total research v2 cost $0.1193 for 9 searches.

## Review-gate results
None (no script).

## Pattern (built by Opus after MAX_OUT 12000 and PATTERN_CAP 0.90; approved in the page)

**Two Numbers Before Budget**: Before adding ad budget, write down two numbers from your own last 12 months: repeat rate and blended CAC. They tell you whether growth from existing buyers and traffic is a real lever for your category, or a small one. Then add one timed follow-up, test it against your own baseline, and track brand recall on a slower, separate clock.

**Idea underneath** (named): Every repeat order spreads a customer you already paid for over more sales; Measure your own baseline before you change budget

**Knowledge gap:** Founders already know ads, listings and repeat buyers all bring revenue. What may be missing (hypothesis, founder view P2/P4) is one simple view that puts repeat rate next to blended CAC. That view shows how much of next quarter's growth can come from people they already paid to win, and when that lever is weak for their category.

**Mechanism:** Our strategic conclusion: every customer you already won was paid for once. Each extra order from them adds revenue without a new acquisition cost, so the cost per sale across the business falls. That only works if your category gives people a reason to buy again. What the evidence says, kept apart by type. Press report: social media CPMs in India rose year on year for all advertisers (E001). This is not D2C-specific. Agency claim, sample not stated: Meta CAC for Indian D2C brands rose in one year (E002). Brand's own account: founders say more ad spend no longer brings proportional growth (E004) and that repeat buying is becoming as important as new customers (E006). These are opinions, not measured shifts. Press summary of a study, method not stated: brands with higher repeat rates reported higher profit margins (E019). That is a link, not proof that raising repeat rate causes the margin. Vendor benchmark covering 12 consumable Shopify brands only: half of eventual repeat customers came back within 21 days (E010). Other sites repeat the same source (E011), so it is one source, not two. Contradicting evidence: furniture may not repeat for years while skincare may repeat in about 45 [evidence E001, E002, E004, E006, E019, E010, E011, E014, E015, E017] (text is cut mid-sentence in the saved output)

**Founder method used:** Pull the last 12 months of orders. Count customers who bought twice or more. Divide total ad spend by all new customers for the same period. Write down those two numbers, repeat rate and blended CAC, before touching any campaign. Compare a consumable with a high repeat rate and a one-time purchase with a low one: the same follow-up flow adds little in the second, and thin traffic makes the numbers too small to read. Brand recall is real but slow. It builds over several quarters, so track it on a longer window than ads and don't cut it on the first 30 days.

How built on: We keep the founder's two numbers, their order (measure first, then act) and their honesty about limits. Research adds three checks: split blended CAC by channel (E007), check ad-reported revenue against the bank (E005), and time follow-ups to when your own buyers come back (E010, E014). We add (ours) one timed follow-up flow, one conversion check, a before/after test on the owner's own baseline, and a separate quarterly brand-recall line.

### Method (steps)

1. **Count your repeat buyers from the last 12 months.** (from: founder; evidence: none)
   - Why: This tells you how much of your base already comes back without a new ad. It is your starting line.
   - How: In Shopify admin, open Customers and filter by number of orders (more than 1). Set the date range to the last 12 months. Note two counts: all customers who ordered, and customers with 2 or more orders. Repeat rate = the second count ÷ the first. Marketplace orders usually don't give you customer identity, so do this for your own site and note that marketplaces are left out.
   - Measure: Repeat rate (own site, last 12 months), written down with the date range.
   - Fails when: Customers who first bought in the last few weeks haven't had time to return, which pulls the number down. If most sales are on marketplaces, the number covers only part of the business.
2. **Work out blended CAC for the same 12 months, then split it by channel.** (from: founder; evidence: E007, E005)
   - Why: Blended CAC shows what each new customer costs across the whole business. The channel split shows which channel is pulling it up (E007).
   - How: Export 12 months of spend from Meta Ads Manager, Google Ads and each marketplace ad console. Add them up. Divide by all new customers in the same period. Then do the same per channel, using that channel's spend and the new customers it brought. Check the revenue those ads claim against bank deposits each month (E005).
   - Measure: Blended CAC, CAC by channel, and the gap between platform-reported revenue and bank-settled revenue.
   - Fails when: Channel attribution is messy, so the per-channel split is rough. Treat it as direction, not precision.
3. **Write both numbers down before you touch any campaign.** (from: founder; evidence: none)
   - Why: Without a written before-number, every later change is a guess. This is your baseline for every test that follows.
   - How: Put repeat rate, blended CAC and the date range in one row of a sheet. Add today's date. Don't change ad budgets this week.
   - Measure: One saved baseline row.
   - Fails when: The team changes campaigns at the same time as the test, so you can't tell which change did what.
4. **Check if repeat buying fits your category: consumable or one-time.** (from: founder; evidence: E014, E015, E010)
   - Why: The same follow-up flow can work well for a product people run out of and add little for one bought every few years (E014, E015).
   - How: Take customers with 2+ orders. For each, note the days between first and second order. Find the middle value (median). A short gap means a consumable-style rhythm. A long gap or very few repeaters means a one-time category. In that case, lean less on repeat and more on referrals, add-ons or conversion.
   - Measure: Median days from first to second order, and how many repeaters that is based on.
   - Fails when: Very few repeaters (thin data) make the median unreliable. The 21-day benchmark (E010) covers only 12 consumable brands and is not a target.
5. **Add one follow-up timed to your own repeat window.** (from: ours; evidence: E013, E012, E010)
   - Why: If buyers tend to return around a certain day, a reminder just before it gives them an easy reason to reorder. One vendor case reported higher cart recovery after moving to WhatsApp (E013). It was unnamed, with no holdout.
   - How: In your email or WhatsApp tool (Shopify Email, or a WhatsApp Business API tool connected to Shopify), build one post-purchase message sent a few days before your median repeat day. Add an abandoned-cart reminder if you don't have one. Message only customers who opted in. WhatsApp's opt-in rules are to verify in Meta's own policy pages.
   - Measure: Repeat rate and returning-customer revenue share over the test window, plus cart recovery rate if you added that flow.
   - Fails when: One-time categories, customers without opt-in, or sending too often. Vendor recovery figures come from vendors' own clients (E012), so judge only by your own results.
6. **Check one step where paid visitors drop off on your site.** (from: ours; evidence: none)
   - Why: You already paid for that traffic. A smoother step can turn more of those visits into orders without more spend (our conclusion; no tested case in kept evidence).
   - How: In Shopify Analytics, open the sessions and conversion reports. Find the biggest drop between product page, cart and checkout. Fix one thing there: shipping cost shown early, a clear delivery date, or the payment options your buyers use. Change one thing at a time.
   - Measure: Conversion rate (orders ÷ sessions) for the same traffic source, before vs after.
   - Fails when: Thin traffic: too few sessions to tell a real change from noise. Run it longer or skip it.
7. **Test against your own before-numbers over the same length of time.** (from: ours; evidence: none)
   - Why: The only fair comparison is your own business, same season and same length of window.
   - How: Pick a window, for example 8 weeks. Compare repeat rate, blended CAC and returning-customer revenue share with the 8 weeks before, or the same weeks last year. Keep ad budget steady during the test. If you can, leave a small share of customers without the new message as a holdout.
   - Measure: Repeat rate, blended CAC, returning-customer revenue share: after vs your own before.
   - Fails when: A festive season or a sale lands inside one window and not the other, or ad budget changes mid-test.
8. **Track brand recall on a slower clock than ads.** (from: founder; evidence: none)
   - Why: Brand recall is real but slow. It builds over several quarters, and last-click reports can hide it.
   - How: Once a quarter, note: direct traffic and branded search (Shopify Analytics and Google Search Console, searches for your brand name), the share of revenue from returning customers, and new customers who say they found you by name, using a post-purchase 'How did you hear about us?' question. Review it every quarter. Don't cut brand work on the first 30 days.
   - Measure: Quarter-over-quarter branded search, direct traffic and returning-customer revenue share.
   - Fails when: It is judged on the same 30-day window as ads, or other changes at the same time blur the signal.

### Who should reconsider

- Brands in low-repeat categories such as furniture or electronics. Buyers may not return for years, so repeat flows add little; lean on conversion, referrals or add-ons instead. (evidence: E014, E015)
- Low order-value brands where CAC already exceeds what a customer brings.  (evidence: E017, E018)
- Stores with thin traffic or few customers. The counts are too small to tell a real change from noise. (evidence: our conclusion)
- Sellers whose revenue is mostly on marketplaces. Marketplaces usually don't share customer identity, so repeat rate and follow-ups are hard to run. (evidence: our conclusion)

### KPI formulas

- Blended CAC = total ad spend across all channels ÷ all new customers in the same period
- CAC by channel = spend on one channel ÷ new customers attributed to that channel
- Returning-customer revenue share = revenue from returning customers ÷ total revenue
- Conversion rate = orders ÷ sessions

### Alternative routes parked as future episodes

- Bigger first orders from the buyers you already win: Raise order value with bundles and add-ons for first-time buyers. Why separate: It works on the first purchase, not repeat behaviour, and needs its own pricing and margin method.
- Let your happiest customers bring in the next ones: Build a referral programme so happy customers bring new ones. Why separate: It is a new-customer channel with its own reward design and tracking.
- Turn more marketplace browsers into buyers this quarter: Improve marketplace listings and reviews to convert more marketplace traffic. Why separate: Marketplace rules, data and levers differ from the own-site work taught here.
- Make buyers search for your brand by name: Run a deliberate brand-recall campaign with video and creators. Why separate: It is a slow, multi-quarter brand build with its own creative and measurement plan.
- Take your online brand onto real store shelves: Add offline retail or showroom distribution alongside online. Why separate: Distribution economics and partners are a separate go-to-market decision.

### Validation and limits
- Self-test: Write down repeat rate and blended CAC for the last 12 months (also split blended CAC by channel). Add one timed follow-up, keep ad budget steady, and after a fixed window recompute repeat rate, blended CAC and returning-customer revenue share for the same length of time.
- Decision rule: Keep the new version only if it beats your own before-numbers over the same length of time; if it doesn't, go back or test again.
- Limit: No verified case in this research shows an Indian D2C brand moving repeat buyers or brand recall before ad budget, with a measured result.
- Limit: Repeat rates for named Indian D2C brands are estimates, not disclosures (E008, E009), so there is no outside benchmark to aim for.
- Limit: The 21-day repeat figure covers 12 consumable brands and is echoed, not confirmed, by other sites (E010, E011).
- Limit: Low-repeat categories (furniture, electronics) may gain little from repeat flows (E014, E015).
- Limit: WhatsApp recovery figures are vendor data without a control group (E012, E013).
- Limit: Ad-cost rise figures are all-advertiser (E001) or agency claims with unstated samples (E002).
- Limit: The margin link to repeat rate (E019) is a correlation from a press summary, method not stated.
- Limit: Marketplace sales usually don't show customer identity, so repeat rate covers the own site only.

### Commercial
- DIY: Run steps 1–8 with Shopify admin and Analytics, your ad-platform exports, one email or WhatsApp tool, Google Search Console and the tracker sheet. No purchase needed.
- Free resource: Two Numbers Before Budget: Baseline and Test Tracker (to make)
- Course/service rung: none (the GTM assessment call was left out because it is not a line in the channel profile CTAs)

### Builder flags
- Step 7: removed "No outside benchmark fits you." (a number, result, benchmark or promise with no kept source).
- Offer: "Book a GTM assessment call (optional, for founders who want help reading their n" isn't a line in the channel profile, so it was left out. Add the offer to the profile's CTAs to use it.
- Concern: removed "Compare the number with your own past, not with someone else's benchmark." (a number, result, benchmark or promise with no kept source).
- Example numbers 1: It names "Blended CAC". Use placeholder names only (University A / B, Option A / B).
- Example numbers 1: "1,000" matches a figure in your kept evidence, so it may read as real. Use made-up round numbers.
- Who should reconsider: removed "Hitting a cost benchmark can still lose money per customer; check contribution o" (a number, result, benchmark or promise with no kept source).
- Formula "Repeat rate": removed because it carried a number or a target. Formulas are written without benchmarks.
- Pro checklist: removed "Do they avoid guaranteeing sales or quoting vendor benchmarks as targets?" (a number, result, benchmark or promise with no kept source).

## Review-gate results (Stability review, Haiku, 20 checks; run on the script above)

PASS: checks 1-7, 13, 15, 19. REVISE: 8, 9, 10, 11, 12, 14, 16, 17, 18, 20. Nothing was revised afterwards (the run stopped), so these REVISE notes stand.

| # | By | Verdict | Check | Line | Fix |
|---|---|---|---|---|---|
| 1 | editor | PASS | Hook first: one complete thought with context, stakes or FOMO, curiosity and connection; n |  |  |
| 2 | code | PASS | The script opens on the hook you chose, word for word | Indian D2C founders, when you open Meta Ads Manager to raise the budget, check one more number first: how many of last y |  |
| 3 | editor | PASS | The hook names the sub-niche, and the script pays off what it opened |  |  |
| 4 | editor | PASS | Serves the target niche first: the hook, ICP, case and method are built for it. One light  |  |  |
| 5 | editor | PASS | Audience questions are observed, or said as hypotheses |  |  |
| 6 | editor | PASS | Agree before expand: their valid existing pattern is respected |  |  |
| 7 | editor | PASS | Enough context for the next idea: each bridge explains the why, not filler |  |  |
| 8 | editor | REVISE | Nested curiosity: the HOW is felt as a question before the method answers it | Start with your own site. In Shopify, look at the last 12 months and count all customers who ordered. | Add a question before it, such as "So how do you find your own repeat rate?", so the viewer wants the how before the method answers it. |
| 9 | editor | REVISE | Gap → mechanism → method: each link is explained, not just asserted | More repeat orders can spread the cost of winning a customer over more sales, but only if your buyers have a reason to c | Add the why: a repeat order brings in revenue with no new acquisition cost, so the cost already paid to win that customer is spread over more sales (label it as our strategic conclusion). |
| 10 | editor | REVISE | A real, named case: what they did, what happened, and what it can't prove (implementation  | For example, imagine a tea brand exports its customer list, filters for customers with two or more orders, and writes th | Add one line saying no verified Indian D2C case has been found yet for this move, so the examples are illustrations only and the real case is still to be sourced. |
| 11 | code | REVISE | Every claim carries a kept evidence id, and the source proves what it is used for | And check what ad platforms report against what actually settled in your bank account each month. | Add the tag [E005] and say it is advice from a vendor, leaving out the unsourced 30–60% figure from the same piece. |
| 12 | code | REVISE | No number, result or promise without a source id; no invented benchmark | If buyers do come back on a pattern, a reminder can be timed around their own buying rhythm—not a borrowed benchmark. | 3 lines carry a number or result with no source id. Cite a kept id or cut the number. |
| 13 | editor | PASS | The method is complete: they can do it without buying anything |  |  |
| 14 | editor | REVISE | Self-test with the platform's own metric names and a rule against their own baseline | Track repeat rate, blended CAC and returning-customer revenue share. Keep ad budget steady during the test. | Name where each number lives (Shopify Analytics for repeat and returning revenue, Meta and Google Ads for spend, bank deposits for settled revenue), and mark the exact Shopify report names as to verify. |
| 15 | editor | PASS | Where it breaks: limits, failure signs and what to fix first; and every visual named in th |  |  |
| 16 | editor | REVISE | Two paths: DIY, or help, with a checklist to judge any provider | Or, if you want help, ask any provider: “Will you start with my repeat rate and blended CAC, split CAC by channel, and t | Give the viewer the fuller provider checklist (category and reorder timing, bank reconciliation, WhatsApp and email opt-in), not one question. |
| 17 | code | REVISE | CTA: comment keyword + a named resource (never "a secret"); pending until it's ready | Comment **BASELINE** and we'll send you the Two Numbers Before Budget: Baseline and Test Tracker. | Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist. |
| 18 | editor | REVISE | The audience is the protagonist; no credentials or years on screen | Brand recall is a slower measure than an ad test, and I don't have a source for how long it takes, so watch it over quar | Drop the first-person confession and state the gap plainly: "Brand recall is a slower measure than an ad test. No verified source gives its timing yet, so watch it over quarters, not days." |
| 19 | editor | PASS | Voice: ACOS unchanged, the founder's calibration and lines kept, plain American English, n |  |  |
| 20 | code | REVISE | Optimism and length: they leave with a way forward; fully developed, and split into ~90s p | 1190 words, about 397s | Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook. |

## Approved brief (kept by the founder gate)

## What · Why · How

- **What:** This episode shows how established Indian D2C founders can grow revenue from the customers they already reach, so sales rise without ad spend rising at the same pace.
- **Why:** You already have ads, a website and customers, so you already have reach. The next step is turning that reach into more sales without paying for every extra one. Ad costs keep climbing, and relying only on ads makes each new sale more expensive.
- **How:** Start from the problem: rising ad costs squeeze growth, and most founders focus on paid reach. Then show the non-ad levers (repeat purchase, email and WhatsApp follow-ups, on-site conversion) and how to make your current site, customers and ads do more work.

## Who it's for

Established Indian D2C founders who already run Meta and Google ads, marketplace listings and a Shopify site, with a team of 2 to 15 and revenue that already flows every month (persona: channel ICP, Established Indian D2C founder). Broad online sellers are parked (see Parked angles). Strategy job: LEAD. The episode moves a qualified founder to book a GTM assessment call, offered as optional.

## Where they stand

- **Current existence:** A live D2C brand with its own site and marketplaces, a working sales engine, returning buyers, and a team already running ads and listings. [hypothesis]
- **Current stability:** Revenue flows every month across own site and marketplaces, and repeat customers keep buying. [founder]
- **Desired stability:** Revenue keeps growing without ad spend rising in step, with repeat buyers and brand recognition doing more of the work. [hypothesis]
- **Objective:** Elevate revenue growth and brand recognition without ad spend rising in step. [hypothesis]

## What they already know and do

- **Existing pattern:** Paid ads on Meta and Google, plus marketplace listings and the repeat-buyer base, keep revenue moving. [hypothesis]
- **Valid part:** Paid ads, marketplace listings and repeat buyers really do keep revenue moving, so the base is worth protecting. [conclusion]
- **Journey and Pillar lines:** Not kept, so no further steps are listed here.

Start from what they built. Their ads, site and repeat buyers already work. The episode adds to that base.

## The gap we think exists

How repeat buyers and brand recognition can add sales on their own, so revenue no longer rises only when ad spend rises. (hypothesis)

## What research must answer

- Is the paid-reach-first pattern real for D2C brands on Shopify and marketplaces in India? → observed behaviour
- Does the gap matter to the decision these founders make about ad budget? → independent research / observed behaviour
- Why could repeat purchase, email/WhatsApp follow-ups and on-site conversion work for this segment? → independent research / platform documentation
- Who has run these levers, and what measured result did they get? → platform case / brand's own account / press report
- How can a founder test these levers on their own traffic and customers? → platform documentation
- When do these levers fail or add little? → counter-evidence
- Have ad costs (CPM, CPC, cost per purchase) risen for Indian D2C advertisers on Meta and Google over several years? → independent research
- How large is the share of revenue from repeat customers, email and WhatsApp for brands like this? → observed behaviour / brand's own account

## The one message

- **Niche:** Established Indian D2C founders who already run ads and a website.
- **Idea:** Revenue from existing customers and traffic can grow before ad budget does. (hypothesis)
- **Message:** Grow from the customers you already reach, then decide how much ad spend you need.

## Never claim

- Don't say ad costs have risen for Indian D2C brands. That trend has no source here yet.
- Don't say most founders ignore non-ad levers. That is the founder's view, not a segment statistic.
- Don't say sales will grow without ad spend rising. Any gain depends on the viewer's own repeat rate and conversion.
- Don't say the GTM assessment call is right for every founder. Qualification is for the founder to judge.
- Don't put a size on repeat, email or WhatsApp revenue without data.

## Needs proof first

- **P1, rising ad costs:** A multi-year series of CPM, CPC and cost per purchase for Indian D2C advertisers on Meta and Google, or a published CAC trend report.
- **P2, founders under-use existing customers:** Survey or account-level data on repeat-customer share and revenue from existing customers versus paid traffic.
- **P3, non-ad levers add meaningful sales:** Before-and-after results from retention flows, email/WhatsApp revenue share, and conversion tests on the same traffic.
- **P4, most founders focus on paid reach:** Founder observation so far. Needs a survey or observed pattern before it is stated as fact.
- **P5, sales can grow without ad spend rising at the same pace:** The viewer's own cohort repeat rate, conversion baseline and blended-CAC trend, shown as a worked framework, not a promise.
- **P6, GTM assessment call suits a qualified founder:** Outcomes from prior assessment calls, or clear qualification criteria stated openly.

## Founder's firsthand experience

- **P4 (founder observation):** Most founders in this segment focus mainly on paid reach and have not mapped non-ad levers. Scope: the founder's view from working with this segment. It is not a verified statistic.
- **P2 (founder view):** Established founders under-use the ads, website and repeat base they already have. Scope: the founder's view, to be tested.

## Parked angles

- A broad touch for any online seller (second audience, for a future episode).


## Cost per stage, final (ai_usage, episode OAS-802)

| Stage | Calls | USD |
|---|---|---|
| pattern builder | 5 | 0.9629 |
| research v2 round 1 | 1 | 0.0619 |
| research v2 round 2 | 1 | 0.0506 |
| hook builder | 5 | 0.0238 |
| structure | 6 | 0.0233 |
| newsroom | 2 | 0.0198 |
| research 1 hypotheses | 4 | 0.0165 |
| packaging (finalize) | 4 | 0.0115 |
| stability review | 1 | 0.0051 |
| research v2 extract 1 | 1 | 0.0034 |
| research v2 extract 2 | 1 | 0.0028 |
| counterargument scout | 1 | 0.0028 |
| input planner | 1 | 0.0025 |
| parallel finder | 1 | 0.0024 |
| buyer scout | 1 | 0.0024 |
| stability writer | 1 | 0.0022 |
| brief writer | 1 | 0.0022 |
| assets plan | 1 | 0.0021 |
| case hunter | 1 | 0.0017 |
| pain scout | 1 | 0.0016 |
| draft → research 1 handoff | 1 | 0.0016 |
| ICP Reality card | 1 | 0.0016 |
| input reader | 1 | 0.0013 |
| reference scout | 1 | 0.0012 |
| premise | 1 | 0.0011 |
| brief | 1 | 0.0011 |
| official data scout | 1 | 0.001 |
| what why how | 1 | 0.0006 |
| research v2 follow-up | 1 | 0.0005 |
| premise: assumptions | 1 | 0.0005 |
| assets relevance | 1 | 0.0004 |

Total OAS-802: **$1.2122** (pattern builder 5 calls $0.9630 of which four cut-off calls $0.7042; research v2 $0.1193; review $0.0051; hooks 5 calls $0.0225; packaging 4 failed calls about $0.0115). The script itself cost $0.0022 (writer).
