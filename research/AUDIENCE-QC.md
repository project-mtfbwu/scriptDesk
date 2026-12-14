# Audience and decision journey · founder review

Three provisional plans reuse the channel registry and audience sheets. The plan is selected locally before research. The only new outbound input is a curated public question. Profiles, notes and payer details stay local. This is an opt-in pilot in the standalone desk. The writer, approved headlines, channel structures and hosted Worker are unchanged.

## PGS-101 · the decision before the checklist

The working audience is an Indian computing graduate shortlisting a taught UK MSc for 2027–28. Funding need and study history are scenario variables. No parent is assumed to be paying. We have not interviewed this student.

* **Existing strength** — comparing university pages and keeping a domestic route available.
* **Desired future** — a career-relevant, reachable shortlist. Test whether funding is actually essential.
* **Potential barrier** — counting funding before checking the application process and the applicant's own study history.
* **Candidate method** — mark each funding route as discovered, conditions checked, under consideration or awarded. Only written confirmation goes into the confirmed funding column. Keep the unfunded amount visible.
* **Evidence that changed the question** — one [public computing applicant discussion](https://www.thestudentroom.co.uk/showthread.php?page=6&t=7556926) asked whether a scholarship email was automatic. Replies repeating it are not independent observations. The writer's identity, nationality and exact circumstances are unknown. This does not establish general demand.
* **First master’s** — check financial need, prior study at this level, nationality and ordinary residence, degree history and other [Felix requirements](https://www.ox.ac.uk/admissions/graduate/fees-and-funding/fees-funding-and-scholarship-search/felix-scholarships?link=out). No separate initial form does not imply an award.
* **Second master’s** — exclude Felix for another master’s. Check [Clarendon](https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants) independently. The example of a current Oxford student applying for another master’s cannot confirm a particular overseas applicant's eligibility.
* **Funding unnecessary** — prioritize skill fit, course requirements and reference readiness on the [actual course page](https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science). The funding pain and service suggestion disappear.

These are dated, manually checked sources. Refresh before acting. The independent local text reader returned HTTP 403 on both award pages. No scholarship or funding decision was automatically verified. The commercial connection stays optional and no CTA is selected.

## OAS checks

OAS-109 separates the showroom owner’s investment decision from a shopper’s ability to calculate delivery. OAS-801 separates a seller’s decision about another shoot from buyer uncertainty about scale. Validate each with the business before proposing execution. All journeys are hypotheses. No price, sales signal, time budget or willingness to pay is inferred.

## Live test and reproduction

On 14 December 2026 the second-master’s scenario issued two OpenAI rounds. The follow-up asked about a prior degree completed outside Oxford. Gateway logs recorded $0.011369020 and $0.011811895, totaling $0.023180915. The other scenarios were checked locally. No human quality rating is implied.

From shorts/research run `node run.mjs --audience` for all three local plans. For an alternative scenario use `ONLY_EPISODE=PGS-101 NEEDS_FUNDING=yes PRIOR_MASTERS=yes node run.mjs --audience`. Use yes, no or unknown. ACTIVE_DESIRE=absent suppresses the pitch and prevents paid guided research. For a separately authorized paid run use AUDIENCE_GUIDED=1 with the existing paid route. No review override or custom brief in guided mode. Run `node --test *.test.mjs` for regression tests.

Current limitation — the three journeys and routing questions are curated. New topics require a reviewed plan. This phase is local and removable by reverting its commit. No migration or remote rollback required.
