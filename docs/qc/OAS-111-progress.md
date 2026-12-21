# OAS-111: progress, models, cost and where it's saved

## Steps

| Step | Version | Status | Now | Cost | Saved at |
|---|---|---|---|---|---|
| Tab 1 board | v1 | running | web_search: decades old family shop started selling online orders from across India story SMBStory | $0.167 | R2 `episodes/OAS-111/tab1/` · D1 `tab1_runs` |

## Cost by model

| Model | Cost |
|---|---|
| Opus | $0.222 |
| serper/search | $0.007 |
| Haiku | $0.006 |
| **Total** | **$0.235** |

## Every call (in order)

| Model | What | Calls | Cost |
|---|---|---|---|
| Haiku | brief | 1 | $0.0011 |
| Haiku | what why how | 2 | $0.0013 |
| Haiku | premise: assumptions | 1 | $0.0007 |
| serper/search | India small shop owners online presence WhatsApp Google Business Profile adoptio | 1 | $0.0010 |
| serper/search | India consumers check Google Maps reviews before visiting local shop survey | 1 | $0.0010 |
| serper/search | Indian small retailers social media sales results survey | 1 | $0.0010 |
| serper/search | Google Business Profile local shops India new customers case study | 1 | $0.0010 |
| Haiku | premise | 1 | $0.0016 |
| Haiku | brief writer | 1 | $0.0016 |
| Opus | Tab 1 editor v1 | 3 | $0.2218 |
| serper/search | Bain Flipkart "How India Shops Online 2025" e-retail shoppers tier 2 cities | 1 | $0.0010 |
| serper/search | Amazon India zero referral fee products under Rs 300 sellers 2025 | 1 | $0.0010 |
| serper/search | decades old family shop started selling online orders from across India story SM | 1 | $0.0010 |

Final script and assets, once Assets is approved: R2 `final/OAS/OAS-111/`. Research items and script beats: vector library `oas-script-refs` (namespace OAS). Calls and costs: D1 `ai_usage`.