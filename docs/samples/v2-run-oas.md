# P10 run sample: OAS-802 "How to Sell More Without Spending More" (PARTIAL: stopped at the Pattern Builder)

Status: the run reached the Pattern Builder (desk angle, gate you1) and could not pass it. It failed four times with `[no retry] The Pattern Builder's answer was cut off` (Opus hit the fixed 6,000-token output cap every time). So there is **no pattern, no hook options, no script and no review-gate results** in this sample. Everything below is real output from the run up to that point. Details of the bug: docs/build/v2-run-P10.md.

Setup: channel OAS, Stability on, `research:"v2"`, ICP sheet 5 "Established Indian D2C founder" (drafted through POST /api/icp/draft, saved with PUT /api/icp), job LEAD (the page offers LEAD/SELL/SCALE only). Gates were driven in the page itself (Browser pane) by calling its own handlers.

## Final script
None produced.

## Hook options
None produced (Hook Builder runs after the pattern).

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

## Pattern
Not built (see status). Idea underneath, method, who should reconsider, KPI formulas and parked routes: none.

## Review-gate results
None (no script).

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


## Cost per stage (ai_usage, episode OAS-802, USD)

| Stage (`what`) | Calls | USD |
|---|---|---|
| pattern builder | 4 | 0.7042 |
| research v2 round 1 | 1 | 0.0619 |
| research v2 round 2 | 1 | 0.0506 |
| newsroom | 2 | 0.0198 |
| research 1 hypotheses | 4 | 0.0165 |
| research v2 extract 1 | 1 | 0.0034 |
| research v2 extract 2 | 1 | 0.0028 |
| counterargument scout | 1 | 0.0028 |
| input planner | 1 | 0.0025 |
| parallel finder | 1 | 0.0024 |
| buyer scout | 1 | 0.0024 |
| brief writer | 1 | 0.0022 |
| case hunter | 1 | 0.0017 |
| pain scout | 1 | 0.0016 |
| draft → research 1 handoff | 1 | 0.0016 |
| ICP Reality card | 1 | 0.0016 |
| reference scout | 1 | 0.0012 |
| premise | 1 | 0.0011 |
| brief | 1 | 0.0011 |
| official data scout | 1 | 0.001 |
| what why how | 1 | 0.0006 |
| research v2 follow-up | 1 | 0.0005 |
| premise: assumptions | 1 | 0.0005 |
| **Total (incl. 4 failed Pattern Builder calls = $0.7042)** | | **0.8839** |

Plus ICP sheet draft $0.0031 (episode `icp:OAS`). Without the four failed pattern calls the run to the pattern cost about $0.18; a successful pattern would add about $0.18 at this size.
