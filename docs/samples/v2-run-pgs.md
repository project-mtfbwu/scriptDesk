# P10 run: PGS-101 "Which Marketing Master's Moves Your Career Forward?" (end to end through Final, one go)

Date 2026-12-14. Branch `v2-intelligence`. Local server (`wrangler.v2run.jsonc`), real remote AI, no Serper (so no Google searches, no Browser binding; Research v2 uses the model's native web search). Channel PGS, Stability on, `research:"v2"`, job LEAD (the only choices are LEAD/SELL/SCALE). Total cost **$0.4693**, no failed attempts.

## Setup and how the gates were driven
- ICP: `POST /api/icp/draft?ch=PGS` drafted a full sheet from "Indian marketing professionals, 2 to 5 years' experience, considering a master's abroad" (this time all 14+ fields came back, not 7); saved with `PUT /api/icp?ch=PGS` (sheet id 6). Then `POST /api/episodes?ch=PGS` and `PUT .../stability {stability:true, icp:6, research:"v2"}`.
- **Order bug:** `POST /api/episodes` starts the Brief desk at once, so the brief ran before the stability flag was set and had no ICP Reality card and no What/Why/How. I used `POST .../restart` (it keeps the meta) and the brief then ran in Stability mode. Setting the flag has to happen before the run, or the create call should accept `stability`/`icp` in its body.
- Gates were driven through the page's own handlers, as a demanding founder:
  - Brief: skipped the channel-profile Persona ("students and parents", wrong audience for this ICP), the generic Core message and the student's/parent's desire cards; edited the Logline to the marketing professional; the What/Why/How redraft was good; Premise check: P7 (a site as the right next step) rejected and kept as a never-claim rule, P1-P6 Use.
  - Research 1: kept 14 of 28 hypotheses (the ones that serve "which master's moves a career"); skipped cost-only, parent-endorsement and "reusable method" ones.
  - Anjay input: told the desks to compare by roles/modules/outcome data not rankings, to show one worked example (a performance marketer aiming at an analytics lead role), and to say plainly that outcome data is partial and that staying in India is an option.
  - Research 2 (v2 investigator), dossier (first try, 6,469 words, no cut-off this time), pattern (all parts Use, example numbers Use), hook (Hook 1, the question hook; the PGS spine needs a question, and it matches the title), story (CB "founder", free asset a1, rungs comment + follow), assets (kept the three relevant "to make / to shoot" visuals, skipped the stock brochure photo), write, resolved the one `[confirm]` and the Discover Uni coverage note by hand, Send to Final.
- Not done: "Approve and sync to Airtable" (Airtable is not connected here). The page offers no "apply review fixes" button, so none were applied.

## Evidence register (14 items)

| id | source | category | stance | round | finding | supports / does not support |
|---|---|---|---|---|---|---|
| E001 | uscholars.in | study-abroad vendor page, India | language | 1 | An Indian study-abroad vendor says over 70% of Indian alumni from top marketing programmes report enhanced job prospects. | Indian alumni of unnamed top marketing programmes, survey unnamed / No named survey, sample, or year, and the source sells the programme. |
| E002 | uscholars.in | study-abroad vendor page, India | contradicts | 1 | A study-abroad vendor says graduates secure salaries two to three times higher than domestic peers. | Unspecified graduates of marketing master's abroad / No data source, sample, or method is given for the salary multiple. |
| E003 | karangupta.com | study-abroad consultancy blog, India | supports | 1 | A consultant guide says MSc digital marketing narrows the focus to online channels, while analytics covers statistics, predictive modelling and tools like R, Python and SQL. | Author's general description of programme types / It describes curriculum emphasis, not role outcomes after each degree. |
| E004 | business.wright.edu | university admissions page, US | limits | 1 | The Wright State MS in Marketing Analytics and Insights requires two years of work experience or comparable. | Applicants to one US programme / It applies to one programme and does not show outcomes. |
| E005 | discoveruni.gov.uk | UK government course data | limits | 1 | For a Derby course, the platform says there was not enough data to publish information specifically for that course. | New or small UK courses / Absence of data here is a limit on comparing outcomes. |
| E006 | huntukvisasponsors.com | visa rule explainer, UK, secondary source | limits | 1 | The UK Graduate route lasts two years if applied for by 31 December 2026 and eighteen months if applied for from 1 January 2027. | International graduates applying for UK Graduate route / Secondary source; must be checked against gov.uk before publishing. |
| E007 | huntukvisasponsors.com | visa fee explainer, UK, secondary source | limits | 1 | The UK Graduate route visa application fee is £937 from 8 April 2026. | Applicants to UK Graduate route / Secondary source; fee must be verified on gov.uk. |
| E008 | gowesteducation.in | study-abroad consultancy blog, India | supports | 1 | A guide says without a clear specialisation, MiM or business analytics are broad options. | Students after BBA or B.Com / Opinion from a consultancy, no outcome data. |
| E009 | researchgate.net | meta-analysis of studies on study abroad and earnings | contradicts | 2 | A meta-analysis finds the wage premium associated with studying abroad is approximately 3%. | 17 studies, 166 estimates, pooled across countries / Does not isolate Indian marketing master's graduates or Indian domestic comparisons. |
| E010 | researchgate.net | meta-analysis of studies on study abroad and earnings | limits | 2 | The literature has no clear consensus on whether study abroad programmes improve labour market prospects. | 17 studies in the literature review / Does not show a zero effect; it shows the evidence is mixed. |
| E011 | freepressjournal.in | graduate outlook survey, India | language | 2 | The CFA Institute's Graduate Outlook Survey 2026 found 70 per cent of Indian graduates are considering or planning to study abroad. | Indian graduates, 2026 / Measures intention to study abroad, not alumni job outcomes; not the vendor's 70% claim. |
| E012 | gmac.com | alumni perspectives survey, global graduate business programmes | limits | 2 | The 2016 GMAC alumni survey covered 14,279 alumni from more than 275 graduate business programs at 70 universities. | 14,279 graduate business alumni, 20 locations worldwide, 2016 / Covers MBA-style business programmes, not Indian marketing master's graduates; its 70% is a different metric. |
| E013 | research.com | online degree directory, marketing analytics master's programmes | limits | 2 | Over 60% of graduates from data analytics-focused marketing analytics master's programs move into hybrid roles rather than narrow technical jobs. | unspecified graduates of marketing analytics master's programmes / No source, method or sample is given; not Indian cohort data. |
| E014 | marketing.utdallas.edu | university placement table, MS Marketing, LinkedIn-sourced | limits | 2 | The UT Dallas MS Marketing placement table, sourced from LinkedIn, lists graduates by citizenship, job title and company. | MS Marketing graduates, citizenship recorded / MS Marketing, not analytics; shows titles without before-and-after career change; a university's own account. |

## Research v2 investigator rounds

Model anthropic/claude-haiku-5.5; 22 claim records (3 inaccessible, 14 verified, 5 unverified); investigator cost $0.1099, 9 native searches. Trail: Round 1: 5 searches, 36 sources, 12 claims, 8 confirmed · Round 2: 4 searches, 37 sources, 10 claims, 6 confirmed

### Round 1: 5 searches, 36 sources seen

Questions put to the investigator:
- Is asking seniors the real pattern, and do Indian marketing professionals with 2 to 5 years actually weigh a marketing master's abroad (P1)?
- Do MSc Marketing, MSc Digital Marketing and MSc Marketing Analytics differ in curriculum and career outcome enough to change the role reached (P2)?
- Why could comparing by curriculum and outcomes work, and who has done it with what measured result?
- Do universities publish enough outcome data to compare before committing (P4), and how can a viewer test a programme's fit themselves?
- When does this fail: when the career goal is not set (P3), or when post-study work rules by country change (P6)?
- A real, named case of this move: Find one real or documented example of a performance marketer moving into a marketing analytics lead role after a master's abroad, with what the person did before and after. Read 10 to 15 current job postings for marketing analytics lead and senior performance roles, in India and abroad (LinkedIn, N
- Where it fails or is contradicted: Where doing it yourself breaks: (1) job postings are employer-specific and can be outdated or inflated, so one posting is not a market; (2) published outcome data is partial and self-selected (respondents only, often in-country salaries, varying definitions and periods), so it cannot settle a compar
- How does the audience word this question or pain, in their own words?

Searches: "Indian marketing professionals MSc abroad after work experience survey"; "MSc Marketing vs MSc Digital Marketing vs MSc Marketing Analytics curriculum"; "Discover Uni graduate outcomes marketing courses"; "UK Graduate Route post-study work visa length 2026"; "Reddit MSc marketing abroad worth it India work experience"

### Round 2: 4 searches, 37 sources seen

Questions put to the investigator:
- Find the actual survey or methodology behind the '70% of Indian alumni report enhanced job prospects' claim from the study-abroad vendor page: sample size, who ran it, response rate, and whether it covers marketing master's graduates only or all programmes.
- Locate the original source of the '2 to 3 times higher salaries than domestic peers' figure: the dataset, year, currency, whether it compares in-country or Indian salaries, and whether it controls for prior experience.
- Find independent evidence (not vendor or consultancy content) that Indian marketing professionals with 2 to 5 years' experience who completed an MSc Marketing Analytics abroad moved into analytics lead roles, including any cohort tracking by LinkedIn, a university alumni survey, or a named case with
- Find the returning-talent study's full methodology: sample size, sampling frame, the exact definition of 'significant career advancement', and whether the comparison group included Indian professionals who did not work abroad.

Searches: "uscholars 70% Indian alumni enhanced job prospects survey methodology"; "study abroad salaries two to three times higher than domestic peers source dataset"; "MSc Marketing Analytics graduates Indian marketing professionals moved to analytics lead role LinkedIn alumni"; "returning talent study significant career advancement methodology sample size"

Stance counts across all records: {"limits":13,"language":2,"contradicts":3,"supports":4}

Records:

| id | status | stance | source type | claim | does not prove |
|---|---|---|---|---|---|
| R1 | inaccessible | limits | independent research | A study of returning Indian talent reports that over half of respondents saw significant career advancement from overseas employment. | It measures overseas employment, not a marketing master's, and does not show who weighs the move. |
| R2 | verified | language | vendor or agency claim | An Indian study-abroad vendor says over 70% of Indian alumni from top marketing programmes report enhanced job prospects. | No named survey, sample, or year, and the source sells the programme. |
| R3 | verified | contradicts | vendor or agency claim | A study-abroad vendor says graduates secure salaries two to three times higher than domestic peers. | No data source, sample, or method is given for the salary multiple. |
| R4 | verified | supports | vendor or agency claim | A consultant guide says MSc digital marketing narrows the focus to online channels, while analytics covers statistics, predictive modelling and tools like R, Python and SQL. | It describes curriculum emphasis, not role outcomes after each degree. |
| R5 | unverified | supports | brand's own account | The Exeter MSc Marketing and Business Analytics module list includes Marketing Analytics and Applied Digital Marketing Analytics. | It covers one programme, not a comparison across degree names. |
| R6 | verified | limits | official requirement | The Wright State MS in Marketing Analytics and Insights requires two years of work experience or comparable. | It applies to one programme and does not show outcomes. |
| R7 | unverified | limits | official requirement | Discover Uni shows 90% of Marketing graduates at Derby going on to work or study fifteen months after the course. | It covers a BA, not an MSc, and the cohort is very small. |
| R8 | verified | limits | official requirement | For a Derby course, the platform says there was not enough data to publish information specifically for that course. | Absence of data here is a limit on comparing outcomes. |
| R9 | verified | limits | official requirement | The UK Graduate route lasts two years if applied for by 31 December 2026 and eighteen months if applied for from 1 January 2027. | Secondary source; must be checked against gov.uk before publishing. |
| R10 | verified | limits | official requirement | The UK Graduate route visa application fee is £937 from 8 April 2026. | Secondary source; fee must be verified on gov.uk. |
| R11 | inaccessible | supports | brand's own account | A founder's account of a Digital Marketing and CRM master's in France led to a later senior growth role in Berlin. | Single unverified self-report, not an analytics-lead move and not repeatable evidence. |
| R12 | verified | supports | vendor or agency claim | A guide says without a clear specialisation, MiM or business analytics are broad options. | Opinion from a consultancy, no outcome data. |
| R13 | unverified | limits | press report | Students who studied abroad earned a 6.3% earnings differential in starting salary, based on 8,000+ US undergraduate business majors graduating 2021-2025. | Does not cover Indian master's graduates or any comparison with Indian domestic salaries. |
| R14 | unverified | contradicts | brand's own account | Graduates who studied abroad earned about $1,000 more per year than similar graduates three years after finishing, which the source equates to roughly a 2-3% higher salary in the early career stage. | Does not compare Indian salaries or control for prior work experience in India. |
| R15 | verified | contradicts | independent research | A meta-analysis finds the wage premium associated with studying abroad is approximately 3%. | Does not isolate Indian marketing master's graduates or Indian domestic comparisons. |
| R16 | verified | limits | independent research | The literature has no clear consensus on whether study abroad programmes improve labour market prospects. | Does not show a zero effect; it shows the evidence is mixed. |
| R17 | verified | language | independent research | The CFA Institute's Graduate Outlook Survey 2026 found 70 per cent of Indian graduates are considering or planning to study abroad. | Measures intention to study abroad, not alumni job outcomes; not the vendor's 70% claim. |
| R18 | verified | limits | independent research | The 2016 GMAC alumni survey covered 14,279 alumni from more than 275 graduate business programs at 70 universities. | Covers MBA-style business programmes, not Indian marketing master's graduates; its 70% is a different metric. |
| R19 | unverified | limits | independent research | A study of 116 skilled Indian emigrants used convenience sampling, and 54.3% reported significant career advancement from overseas work. | Convenience sample of 116 workers abroad; no comparison group shown; does not establish a causal master's effect or any figure for Indian marketing professional |
| R20 | inaccessible | limits | independent research | Over half (54.3%) of the emigrant respondents reported significant career advancement due to overseas work. | Self-reported; the definition of 'significant advancement' is not found in the notes. |
| R21 | verified | limits | vendor or agency claim | Over 60% of graduates from data analytics-focused marketing analytics master's programs move into hybrid roles rather than narrow technical jobs. | No source, method or sample is given; not Indian cohort data. |
| R22 | verified | limits | brand's own account | The UT Dallas MS Marketing placement table, sourced from LinkedIn, lists graduates by citizenship, job title and company. | MS Marketing, not analytics; shows titles without before-and-after career change; a university's own account. |

## Pattern: Goal-First Programme Match (anthropic/claude-opus-5.5, approved in the page: all parts Use, example numbers edited none)

Start from the role you want next, written as a real job title. Check each programme's modules against the skills real postings ask for, and read its published outcomes with their limits. Then score every option on one checklist, including staying in India, and the best match for your goal wins, not the biggest name.

**Knowledge gap.** Hypothesis: the viewer may know these programmes as names but not as different paths. MSc Marketing, MSc Digital Marketing, MSc Marketing Analytics and an MBA marketing track stress different skills, and one kept guide describes digital as channel-focused and analytics as statistics, modelling and tools like R, Python and SQL (E003, vendor claim, curriculum only). Nothing kept shows that these differences change the role reached. The method lets the viewer check fit against their own target role, and it does not promise an outcome.

**Why it works.** Our strategic conclusion: a programme can only move you toward a role if it teaches what that role asks for. Job postings tell you what the role asks for, and module outlines tell you what the programme teaches. Comparing the two turns a brand decision into a fit decision you can check yourself. Curriculum emphasis does differ by programme type, according to one consultancy guide (E003, vendor claim; it describes modules, not outcomes). Entry rules differ too: one US marketing analytics programme requires two years of work experience (E004, official requirement, one programme). Outcome claims need care. Vendor pages claim strong results: over 70% of alumni reporting better prospects (E001) and salaries two to three times domestic peers (E002). Neither names a source or a sample. Independent research is more modest. A meta-analysis of 17 studies puts the wage premium linked to studying abroad at about 3% (E009), and it finds no clear consensus on whether studying abroad improves job prospects (E010). Neither study isolates Indian marketing master's graduates. Published outcome data also has limits: some courses have too little data to publish (E005), and placement tables can show titles without the before-and-after (E014). Where this may not work: if the viewer has no target role yet, if the target role changes during the course, or if the decision really rests on a visa route whose rules change (E006).

**Steps**

1. Know the four options before you compare them. (from: founder; evidence: E003, E008)
   - why: MSc Marketing, MSc Digital Marketing, MSc Marketing Analytics and an MBA marketing track are different kinds of degree. If you compare across types without knowing this, you compare names, not paths.
   - how: Write the four names as four columns on a page or sheet. Under each, write one line on what it mostly teaches, taken from the programme pages you are looking at. Mark which column your target role sits closest to. Keep the MBA column even if you lean MSc, so you have checked it once.
   - example: One consultancy guide describes MSc Digital Marketing as narrowing the focus to online channels, and analytics programmes as covering statistics, predictive modelling and tools like R, Python and SQL. That is one author's general description of curriculum, not a claim about jobs after the degree. [E003]
   - measure: For each of the four types, you can say in one line what it mostly teaches and whether it points toward your target role. · fails when: You rely on a programme's title alone. Two programmes with the same title can teach very different modules, so always open the module list.
2. Write the goal as a job title from a current posting. (from: founder; evidence: none)
   - why: A real title gives you a fixed yardstick. 'A bigger role abroad' can't be checked. 'Marketing Analytics Lead' can.
   - how: Open LinkedIn Jobs, Naukri or a company careers page. Search the title you want next, in the country you would study in and in India. Pick the title that keeps appearing and save one posting's link. Write the title at the top of your sheet, with the date you found it.
   - example: Illustration: Priya, a performance marketer at a made-up D2C brand, searches for analytics roles and settles on 'Marketing Analytics Lead' as her target title. [illustration]
   - measure: One target title written down, with a saved posting link and the date. · fails when: You can't choose between two very different titles. Then run the method once for each title, or decide the role before the programme.
3. List the skills and tools from 10 postings and match them against each programme's module outline. (from: founder; evidence: E003)
   - why: Postings show what employers ask for. Modules show what the programme teaches. The overlap is the part of the degree that serves your goal.
   - how: Save 10 current postings for your target title. In a sheet, list every skill and tool they ask for, one per row, and count how many postings mention each. Then open each programme's module list (usually on the course page under 'Modules' or 'Curriculum'). Tick each skill a module clearly teaches. Note the skills you already use at work, because the degree does not need to teach those.
   - example: Illustration: Priya finds that most of her postings ask for SQL, experiment design and attribution. Programme A teaches all three in core modules. Programme B offers SQL only as an elective and has no attribution module. [illustration]
   - measure: Skill coverage for each programme (see formulas), plus a list of the skills nobody teaches that you will need to learn elsewhere. · fails when: Module titles are vague, so you can't tell what is taught. Ask the admissions team for module descriptions, or mark the skill as 'unclear', never as 'covered'.
4. Check the entry requirements against the experience you already have. (from: research; evidence: E004)
   - why: Your 2 to 5 years in marketing are an asset. Some programmes ask for work experience, and some are built for fresh graduates, which changes who sits next to you and what the classes assume.
   - how: On each course page, find 'Entry requirements' or 'Admissions'. Note whether work experience is required, preferred or not mentioned. Note too whether the programme looks designed for career starters or for people already working.
   - example: The Wright State MS in Marketing Analytics and Insights lists two years of work experience, or comparable, as a requirement. This is one US programme and says nothing about outcomes. [E004]
   - measure: For each programme, a note on whether your experience is required, valued or not considered. · fails when: You read an entry requirement as proof of quality. It tells you who the programme is built for, not what it leads to.
5. Read each programme's published outcome table and note its year, sample size and what it leaves out. Then state what the evidence does and does not show. (from: founder; evidence: E014, E005, E001, E002, E009, E010, E013)
   - why: Outcome data is the closest thing to proof a university gives, but it is partial. Knowing its limits stops a nice table from deciding for you.
   - how: Look for 'Careers', 'Career outcomes' or 'Employment' on the programme site. For UK courses, also check the government course data. For each table, write down the year, how many graduates it covers, where the data came from, and whether it shows roles before the course. Count how many listed roles look like your target title. Put any big headline claim from an agency or directory next to independent research before you trust it.
   - example: The UT Dallas MS Marketing placement table is sourced from LinkedIn and lists graduates by citizenship, job title and company. It does not show what each person did before the course, and it is the university's own account. [E014]
   - measure: For each programme: the table's year, sample size and source, the share of listed roles similar to your target, and one line on what it does not show. · fails when: No course-level data exists (E005), or you treat a vendor figure with no named source (E001, E002, E013) as fact. Independent research on studying abroad and earnings is mixed (E010) and smaller than vendor claims suggest (E009).
6. Test each shortlisted programme by asking seniors specific questions. (from: founder; evidence: none)
   - why: Asking seniors on LinkedIn and Reddit is already the right instinct. Specific questions turn their stories into facts you can put on your sheet.
   - how: Find two or three graduates of each programme on LinkedIn (search the programme name under 'Education'). Send a short message with three questions. What was your role before the course? What role did you land within a year? Which modules did you actually use at work? Add the answers to your sheet next to the outcome table.
   - example: Illustration: Priya messages three graduates of Programme A. Two say the experiment design module came up in interviews, and one moved from a channel role into an analytics role. [illustration]
   - measure: For each programme, a few before-and-after role pairs from people who finished it. · fails when: You only hear from graduates who did well, because happy alumni reply more often. Treat answers as stories, not statistics.
7. Check the post-study work route on the official government site on the day you decide. (from: founder; evidence: E006, E007)
   - why: Global exposure and a work route are part of what you want. Rules and durations change, so an old blog post can be wrong by the time you apply.
   - how: For each destination, open the official immigration site (for the UK, gov.uk). Search the graduate or post-study work route. Note the duration, the fee and any date-based changes, with the date you checked. Ignore figures from agents or explainers until the official site confirms them.
   - example: Both must be confirmed on gov.uk before anyone relies on them. [E006]
   - measure: For each destination: route length, fee and conditions, each with the official link and the date you checked. · fails when: Your whole plan depends on one route length staying the same. Plan for the shorter case too.
8. Score every option on one checklist, including staying in India and growing. Your checklist decides. (from: founder; evidence: none)
   - why: Staying in India and growing toward the same role is a real option, and it is your baseline. A programme earns its place only if it beats that baseline on the things you care about.
   - how: Make one row per option: Programme A, Programme B, and 'stay and grow in India'. Columns: skill coverage, entry fit, outcome data quality, similar roles in outcomes, senior answers, work route, and total cost and time away (fill in current figures yourself). Score each column simply, for example yes / partly / no. Pick the option that serves your target role best, and write one line on why.
   - example: Illustration: Priya's sheet shows Programme A covers most of her target skills, and Programme B mostly repeats what she already does at work. For 'stay and grow', she notes which skills her current job could teach her and which it can't. [illustration]
   - measure: One filled checklist, with a chosen option and a one-line reason tied to your target title. · fails when: You leave the 'stay and grow' row empty, or score a programme on brand instead of the columns.

**Limitations**
- Published outcome data is partial and often self-selected. Some courses have too little data to publish (E005), and placement tables may show titles without what graduates did before (E014).
- Independent research on studying abroad and pay is mixed (E010). One meta-analysis puts the wage premium around 3% (E009), but it does not isolate Indian marketing master's graduates.
- Vendor and directory outcome figures (E001, E002, E013) have no named source, sample or method and cannot be used as proof.
- Curriculum differences between programme types come from a consultancy description (E003), not from outcome data. We have no evidence yet that a given type leads to a given role.
- Visa route details come from a secondary source (E006, E007) and must be checked on the official site.
- No verified real case of a performance marketer moving into an analytics lead role after a master's abroad was found.
- The method checks fit to a goal.

**Who should reconsider**
- People who don't yet have a target role in mind.: The method uses the role as its yardstick. Without one, there is nothing to match modules against. Decide the role first, or look at broader options. One consultancy suggests broad programmes when the specialisation is unclear, though that is an opinion with no outcome data. [E008]
- People with less than about two years of work experience aiming at experience-based analytics programmes.: Some programmes require work experience, so check entry fit early. [E004]
- People expecting the degree alone to multiply their pay.: Independent research shows a modest and mixed link between studying abroad and earnings. Large salary multiples come from unsourced vendor claims. [E009,E010,E002]
- People whose whole plan depends on a specific post-study work route length.: Route lengths can change by application date, so plan for change and verify on the official site. [E006]

**Formulas**
- Skill coverage = skills from your postings taught in the programme's modules ÷ total skills listed in your postings
- Outcome data response rate = graduates included in the outcome table ÷ graduates in that cohort
- Payback period = total cost of the move ÷ (expected yearly pay after the programme − current yearly pay)

**Illustration**
Skill match: Programme A vs Programme B (Illustrative, not real outcomes)

| Skill from 10 postings | Postings asking | Programme A | Programme B |
|---|---|---|---|
| SQL | 8 | Core module | Elective |
| Experiment design | 6 | Core module | Not taught |
| Attribution | 6 | Core module | Not taught |
| Python | 4 | Elective | Not taught |
| Paid media | 4 | Not taught | Core module |
| **Skill coverage** | | **4 of 5** | **2 of 5** |

Leaves out: Made-up programmes and counts. Leaves out module depth and quality, skills you already have, cost, time away from work, entry requirements, outcome data and visa routes.

**Real case.** none. The pattern's own note: No search results were supplied for this run, so I found no case that I can verify. Under the rules, a page not opened is only a lead, and nothing here has been opened. I have not invented any performer, job posting, outcome table, quote, salary or result. Nothing in this run can be labelled as evidence. What is still needed, by research question: (1) Case hunt for P2 and the Input planner's ask: a documented performance marketer who moved into a marketing analytics lead role after a master's abroad, with the before and after stated. Search LinkedIn posts, university alumni profiles and press features, and open each page before using it. (2) Job postings: 10 to 15 current postings for marketing analytics lead and senior performance roles in India and abroad (LinkedIn, Naukri, company careers pages), with the skills, tools and years each asks for. Record the posting date and location. (3)

**Alternative routes (parked)**
- Grow into a marketing analytics role in India through your current job and focused upskilling.
- Choose the destination by its post-study work route.
- Plan the full cost of the degree and protect your savings.
- Do a part-time or online master's while keeping your job.
- Go for an MBA instead of a specialist MSc for broader leadership roles.

**Flags**
- Step 7 example: removed "A secondary explainer says the UK Graduate route lasts two years if applied for " (a number, result, benchmark or promise with no kept source).
- Formula "Target-role share in outcomes": removed because it carried a number or a target. Formulas are written without benchmarks.
- Limitations: removed "It cannot guarantee admission, a job, a salary or a visa." (a number, result, benchmark or promise with no kept source).


## Final script (revised writer rules) (verbatim, version 5)

### 709 · Hook

**Narrator:** If you're a marketer with 2 to 5 years in, planning a master's abroad, which degree could actually move your career forward?

**Founder:** That's the question I'd want answered first too, so let's work through it together, one module at a time.

### 710 · The right first question

Asking people who finished a programme what changed for them makes sense. And rankings can help you narrow your options. But before choosing between MSc Marketing, MSc Digital Marketing, MSc Marketing Analytics or an MBA marketing track, there’s another question worth asking: what role do you want next?

### 711 · Start with the destination

Think about a job switch. You wouldn’t choose the next job just because the company name sounds impressive; you’d look at what you’d actually be doing. A degree is a bigger decision, so let’s use the role you want as the yardstick—not the name alone.

### 712 · Picture the comparison

[illustration] Say you’re a performance marketer aiming for a marketing analytics lead role, comparing two programmes. This is an illustration, not a forecast: on the screen, Programme A covers four of five example skills from ten example postings; Programme B covers two of five. In this made-up comparison, SQL is a core module in A and an elective in B, while experiment design and attribution are core modules in A and not taught in B. The numbers are illustrative, not real outcomes—and they leave out module depth, what you already know, cost, entry requirements, outcome data and work routes.

### 713 · Match role to modules

So how do you actually find out? First, write your goal as a job title from a current posting. Then look at current postings for that role, note the skills and tools they ask for, and check which ones each programme’s module outline clearly teaches. If a module title is too vague to tell, mark the skill unclear—not covered.

A job title makes the comparison concrete: you can check what the role asks for against what each course says it teaches.

### 714 · Check what outcomes show

Then read each programme’s published outcome table. Note the year, sample size and what the table leaves out. A university’s own placement table can show job titles and companies, for example, but it may not show what those graduates did before the course. [E014] And some courses may not have enough data for course-specific figures at all. [E005] So treat outcomes as useful evidence with limits—not as a promise that a degree leads to a particular role.

### 715 · Check the other fit

Also check entry requirements against the experience you already have. One US marketing analytics programme requires two years of work experience or comparable; that tells you about that programme’s entry rule, not its outcomes. [E004] And if a post-study work route matters to your plan, check the current rule on the destination’s official government site when you decide. Don’t rely on an old explainer for a rule that may change.

### 716 · Let your checklist decide

Now bring it back to that job-switch question. Put each programme beside your target role, the skills its modules cover, its entry fit and whatever its outcome data can—and can’t—show. Put staying in India and growing in marketing on the same checklist too. The strongest choice isn’t automatically the biggest name; it’s the option that best fits the career you want, based on what you can actually check.

A checklist makes the comparison fair: the same role and the same questions for every option.

### 717 · Keep the choice yours

One consultancy guide describes digital marketing as focused on online channels and analytics as covering statistics, modelling and tools such as R, Python and SQL. That’s a description of curriculum—not proof of which job graduates get. [E003] So look beyond the degree label, open the module list, and read the outcome data carefully. Like a job switch, the useful question is where the option might take you—not how impressive its name sounds.

### 718 · Example numbers · Skill match: Programme A

// visual: On screen, labelled "Illustrative, not real outcomes": Skill match: Programme A vs Programme B (Illustrative, not real outcomes)
// visual: | Skill from 10 postings | Postings asking | Programme A | Programme B |
// visual: |---|---|---|---|
// visual: | SQL | 8 | Core module | Elective |
// visual: | Experiment design | 6 | Core module | Not taught |
// visual: | Attribution | 6 | Core module | Not taught |
// visual: | Python | 4 | Elective | Not taught |
// visual: | Paid media | 4 | Not taught | Core module |
// visual: | **Skill coverage** | | **4 of 5** | **2 of 5** |
// visual: Leaves out: Made-up programmes and counts. Leaves out module depth and quality, skills you already have, cost, time away from work, entry requirements, outcome data and visa routes.

### 719 · CTA · comment keyword

Comment **MATCH** to get the Goal-First Programme Match Sheet. Take the time to find the path that fits the work you want to do next.
// CTA pending: "Goal-First Programme Match Sheet" isn't listed as ready to send by comment DM in the channel profile. Comment-to-DM delivery and the resource must both exist before this goes out.

### 720 · More: Follow us

For more on this, follow us.


(Second run with the revised writer rules, commit eb950bb: bridges only when they add a reason, per-audience analogy examples, one [illustration] tag per scenario paragraph. Same hook and pattern. The Packaging, Where-this-came-from and cost sections below belong to the previous version; the new review ran on this script.)

## Packaging

### Titles

- Which Marketing Master's Moves Your Career Forward?  
  Your working headline · kept unchanged · 7 words
- How a master's might match your target role  
  How you might (playbook, HIMYM) · Opens on a role the viewer can name and makes the degree the open question. 'Might' keeps the outcome uncertain, as the script does. · 8 words
- The one where the job title picks the course  
  The one where (genuine opportunity, Frie · A real choice the viewer can make, stated as a useful subject rather than a conclusion. It names the decision in plain words. · 9 words
- The Goal-First Playbook for Your Master's Choice  
  Playbook (founder anchor: The Shortlist  · Names the method as a repeatable playbook, matching the founder's anchor format and the step-by-step structure of the episode. · 7 words

### Thumbnails

- JOB TITLE FIRST
- CHECK MODULES AGAINST JOBS
- YOUR ROLE, YOUR DEGREE

### Spoken hooks (packaging)

- Start with the job title you want, then choose the degree.
- Think of your target role as the customer you're stocking for.
- Module lists show what a course teaches. Outcome tables show where graduates went, and their limits.

### Finalize options (all)

- KEPT · How a master's might match your target role (How you might (playbook, HIMYM), 8 words)
- KEPT · The one where the job title picks the course (The one where (genuine opportunity, Frie, 9 words)
- KEPT · The Goal-First Playbook for Your Master's Choice (Playbook (founder anchor: The Shortlist , 7 words)
- not kept · How you might check modules against job postings (How you might (playbook, HIMYM), 8 words)
- not kept · How you might read a programme's outcome data (How you might (playbook, HIMYM), 8 words)
- not kept · Let's find master's paths that fit your role (Plain conversational line (founder ancho, 8 words)

### Caption

A clear way to test whether a master's abroad fits the marketing role you want next. Inside: how to match real job postings to course modules and read outcome data with its limits. Comment MATCH to get the Goal-First Programme Match Sheet.

## QC review (revised script) (claude-haiku-5.5)

8 of 20 REVISE. The page offers no "apply fixes" button (suggestions only).

| # | Check | Verdict | Line | Suggested fix |
|---|---|---|---|---|
| 1 | Hook first: a question about their aspiration, in their world, then the founder's curious- | PASS |  |  |
| 2 | The script opens on the hook you chose, word for word | PASS (code) | If you're a marketer with 2 to 5 years in, planning a master's abroad, which degree could actually move your career forward? |  |
| 3 | The hook is in their world (the sub-niche or who they are), and the script pays off the qu | PASS |  |  |
| 4 | Serves the target niche first: the hook, ICP, case and method are built for it. One light  | PASS |  |  |
| 5 | Audience questions are observed, or said as hypotheses | PASS |  |  |
| 6 | Recognition and agreement: what we usually do, why it's understandable, then "one more int | REVISE | Asking people who finished a programme what changed for them makes sense. And rankings can help you narrow your options. | Make the habit shared and honest: 'Most of us start with rankings, and it makes sense, they feel safe. There's one more interesting way of approaching this, and it starts with the reverse question.' Then keep the existing question about the next role. |
| 7 | Enough context for the next idea: each bridge explains the why, not filler | PASS |  |  |
| 8 | Nested curiosity: the reverse question is felt before the worked example answers it | PASS |  |  |
| 9 | Discovery: a concrete worked example with steps they can do now, ending on the pattern the | REVISE | Say you’re a performance marketer aiming for a marketing analytics lead role, comparing two programmes. | Keep the illustration label, then end the discovery on the pattern: add 'Notice what happened: the role decided which modules mattered, not the programme name.' Add the concrete steps the viewer can do now before the table appears. |
| 10 | Inclusive voice: "we / most of us", a curious friend beside them, never a lecture. No case | REVISE (code) |  | Say the recognition in the inclusive "we / most of us": what we usually do, and why that's understandable. |
| 11 | Every claim carries a kept evidence id, and the source proves what it is used for | PASS (code) |  |  |
| 12 | No number, result or promise without a source id; no invented benchmark | PASS (code) |  |  |
| 13 | The method is complete: they can do it without buying anything | REVISE | First, write your goal as a job title from a current posting. Then look at current postings for that role, note the skills and tools they ask for, and check which ones each programme’s module outline  | Add the counting step so the viewer can do it alone: 'Save 10 current postings, count how many mention each skill, then tick only the skills a module clearly teaches.' |
| 14 | Validation: the pattern is checked against the courses and official data, comparing what e | PASS |  |  |
| 15 | Limits are hedged with might / could; official data says who the figures cover (for exampl | PASS (code) |  |  |
| 16 | Solution: it puts everything together, then the possibility within their reach; no promise | REVISE (code) | The strongest choice isn’t automatically the biggest name; it’s the option that best fits the career you want, based on what you can actually check. | Add the possibility after the checklist: 'That's the interesting part: staying in India and growing toward the same role sits on the same checklist, and it might be the better fit.' Do not promise any admission, visa, scholarship or job. |
| 17 | CTA: "Comment KEYWORD to get the [named resource]" plus a warm close (never "a secret"); p | REVISE (code) | Comment **MATCH** to get the Goal-First Programme Match Sheet. Take the time to find the path that fits the work you want to do next. | Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist. |
| 18 | The audience is the protagonist; no credentials or years on screen | PASS |  |  |
| 19 | Voice: ACOS unchanged, PGS's knowledgeable friend (Friends + HIMYM), conversational discov | REVISE | Like a job switch, the useful question is where the option might take you—not how impressive its name sounds. | Add one light, warm friend line in plain American English, for example: 'Picking a degree by its name is like picking a gym by its sign. Ask what they will actually make you do.' |
| 20 | Optimism and length: they leave with a way forward; fully developed, and split into ~90s p | REVISE (code) | 645 words, about 215s | Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook. |

## Previous version

### Final script (verbatim, version 3)

#### 701 · Hook

**Narrator:** If you're a marketer with 2 to 5 years in, planning a master's abroad, which degree could actually move your career forward?

**Founder:** That's the question I'd want answered first too, so let's work through it together, one module at a time.

#### 702 · A useful first check

We tend to ask people who’ve finished a programme what changed for them. That’s a good instinct: their experience can show us things a course page can’t. And rankings can help us narrow the list. But neither tells us, on its own, whether a programme fits the role you want next.

So instead of starting with “Which university is best?”, ask: “What job do I want this degree to help me move toward?”

Think of it like choosing what to stock for a shop. The name on the box matters less than whether it’s right for the people who come through your door. Here, your target role is the customer you’re stocking for.

And before comparing programmes, remember that an MSc Marketing, an MSc Digital Marketing, an MSc Marketing Analytics and an MBA marketing track aren’t interchangeable labels. One consultancy describes digital marketing as more focused on online channels, and analytics as covering statistics, predictive modelling and tools such as R, Python and SQL. That describes curriculum emphasis, not the jobs graduates get. [E003]

#### 703 · Start with the role

Let’s say you work in performance marketing and want to move toward a marketing analytics lead role. That’s an illustration, not a forecast.

First, find a current posting for that role and write the job title at the top of your page. Then look at the skills and tools employers ask for. For this illustration, imagine you’ve reviewed 10 postings: SQL appears in 8, experiment design in 6, attribution in 6, Python in 4 and paid media in 4. [illustration]

Now put two programmes beside those requirements and open their module lists. In this illustration, Programme A teaches SQL, experiment design and attribution in core modules, and Python as an elective. Programme B offers SQL as an elective, doesn’t teach experiment design or attribution, and has paid media as a core module. [illustration]

On those five listed skills, the illustration shows coverage of 4 of 5 for A and 2 of 5 for B. [illustration] Those are made-up programme details and counts, not real outcomes or a forecast. They also leave out module depth and quality, skills you already have, cost, time away from work, entry requirements, outcome data and visa routes.

That’s the first useful discovery: compare what a programme teaches with what your target role asks for—not what the programme is called.

#### 704 · Check what’s supported

But a module list can’t tell you whether graduates actually reached the role you want. So how do you actually find out?

Read each programme’s published outcome table. Note its year, sample size and source, then check whether the roles listed look like your target. A university’s own table can show graduate job titles and companies, but it may not show what those people did before the course. For example, the UT Dallas MS Marketing table is sourced from LinkedIn and lists titles and companies; it doesn’t show before-and-after career change, and it isn’t an analytics programme. [E014]

And sometimes there isn’t course-level data to compare. Discover Uni, the UK’s official course-data site (it mostly covers undergraduate courses), says there wasn’t enough data to publish information for one Derby course. [E005] No table means a gap to record—not a result to guess.

Check entry requirements too. Wright State’s MS in Marketing Analytics and Insights lists two years of work experience, or comparable, as a requirement. That’s one programme’s official requirement, not a rule for every analytics course or proof of its outcomes. [E004]

Then ask graduates specific questions: What was your role before the course? What role did you take afterward? Which modules have you used at work? Their answers are useful stories to put beside the published data—not statistics about every graduate.

And keep the other parts of the decision in view. Outcome data can be partial and self-selected. Post-study work rules can change, so check the official government site for the destination on the day you decide.

A module list is a map of what a course says it teaches. It isn’t proof of where graduates end up, so check the outcome evidence separately.

#### 705 · Compare the real options

Now put the pieces together: your target job title, the skills in current postings, each programme’s modules, entry fit, published outcomes and their limits, and what graduates tell you.

Use the same checklist for every option—including staying in India and growing toward that role. That’s a real option to weigh, not a verdict about which path is better. The same question helps: what does this option stock for the role you want?

A programme earns a place on your list by how it fits your goal and what the evidence can actually support—not by its name alone. And when the evidence is missing, your checklist can show you exactly what you still need to find out.

#### 706 · Example numbers · Skill match: Programme A

// visual: On screen, labelled "Illustrative, not real outcomes": Skill match: Programme A vs Programme B (Illustrative, not real outcomes)
// visual: | Skill from 10 postings | Postings asking | Programme A | Programme B |
// visual: |---|---|---|---|
// visual: | SQL | 8 | Core module | Elective |
// visual: | Experiment design | 6 | Core module | Not taught |
// visual: | Attribution | 6 | Core module | Not taught |
// visual: | Python | 4 | Elective | Not taught |
// visual: | Paid media | 4 | Not taught | Core module |
// visual: | **Skill coverage** | | **4 of 5** | **2 of 5** |
// visual: Leaves out: Made-up programmes and counts. Leaves out module depth and quality, skills you already have, cost, time away from work, entry requirements, outcome data and visa routes.

#### 707 · CTA · comment keyword

Comment **MATCH** to get the Goal-First Programme Match Sheet. Take the time to make the choice your own, one clear check at a time.
// CTA pending: "Goal-First Programme Match Sheet" isn't listed as ready to send by comment DM in the channel profile. Comment-to-DM delivery and the resource must both exist before this goes out.

#### 708 · More: Follow us

For more on this, follow us.

### QC review (claude-haiku-5.5)

11 of 20 REVISE. The page offers no "apply fixes" button (suggestions only).

| # | Check | Verdict | Line | Suggested fix |
|---|---|---|---|---|
| 1 | Hook first: a question about their aspiration, in their world, then the founder's curious- | PASS |  |  |
| 2 | The script opens on the hook you chose, word for word | PASS (code) | If you're a marketer with 2 to 5 years in, planning a master's abroad, which degree could actually move your career forward? |  |
| 3 | The hook is in their world (the sub-niche or who they are), and the script pays off the qu | REVISE | A programme earns a place on your list by how it fits your goal and what the evidence can actually support—not by its name alone. | The hook asks which degree could move the career forward, but the script never answers it. Close Block 5 with a hedged answer in the method's terms, e.g. 'So the degree that could move you forward is the one whose modules match your target role's postings and whose outcome evidence holds up.' |
| 4 | Serves the target niche first: the hook, ICP, case and method are built for it. One light  | PASS |  |  |
| 5 | Audience questions are observed, or said as hypotheses | REVISE | We tend to ask people who’ve finished a programme what changed for them. | Label the habit as a hypothesis: 'I'd guess many of us ask people who've finished a program what changed for them.' |
| 6 | Recognition and agreement: what we usually do, why it's understandable, then "one more int | REVISE | So instead of starting with “Which university is best?”, ask: “What job do I want this degree to help me move toward?” | Add the 'one more interesting way' bridge and the reverse question: 'Here's one more interesting way to approach it: start with the job you want, then ask, what does this program teach that job actually asks for?' |
| 7 | Enough context for the next idea: each bridge explains the why, not filler | PASS |  |  |
| 8 | Nested curiosity: the reverse question is felt before the worked example answers it | PASS |  |  |
| 9 | Discovery: a concrete worked example with steps they can do now, ending on the pattern the | PASS |  |  |
| 10 | Inclusive voice: "we / most of us", a curious friend beside them, never a lecture. No case | REVISE (code) | Read each programme’s published outcome table. | Shift from instruction to a friend beside them: 'Let's read each program's published outcome table together, and note its year, sample size and source.' |
| 11 | Every claim carries a kept evidence id, and the source proves what it is used for | REVISE (code) | Outcome data can be partial and self-selected. | This claim has no evidence id and is stated as fact. Label it as our strategic conclusion from the Limits section: 'Our reading is that outcome data can be partial and self-selected.' |
| 12 | No number, result or promise without a source id; no invented benchmark | PASS (code) |  |  |
| 13 | The method is complete: they can do it without buying anything | REVISE | First, find a current posting for that role and write the job title at the top of your page. | Name where to look so the viewer can act without buying anything: 'First, search LinkedIn Jobs or Naukri for that title, save 10 postings, and write the title at the top of your sheet with today's date.' |
| 14 | Validation: the pattern is checked against the courses and official data, comparing what e | PASS |  |  |
| 15 | Limits are hedged with might / could; official data says who the figures cover (for exampl | REVISE (code) | Discover Uni, the UK’s official course-data site (it mostly covers undergraduate courses), says there wasn’t enough data to publish information for one Derby course. | Official data: where the script cites graduate outcomes data such as LEO, say who the figures cover (LEO's international earnings cover only graduates in sustained UK employment; Discover Uni is mainly undergraduate). |
| 16 | Solution: it puts everything together, then the possibility within their reach; no promise | REVISE (code) | And when the evidence is missing, your checklist can show you exactly what you still need to find out. | Add the possibility within reach, without promising admission, visas, scholarships or jobs: 'This might open a path you hadn't considered, one that fits your analytics goal and your budget.' |
| 17 | CTA: "Comment KEYWORD to get the [named resource]" plus a warm close (never "a secret"); p | REVISE (code) | Comment **MATCH** to get the Goal-First Programme Match Sheet. Take the time to make the choice your own, one clear check at a time. | Pending: the resource or comment-to-DM delivery isn't marked ready in the channel profile. Hold this CTA until both exist. |
| 18 | The audience is the protagonist; no credentials or years on screen | PASS |  |  |
| 19 | Voice: ACOS unchanged, PGS's knowledgeable friend (Friends + HIMYM), conversational discov | REVISE | And before comparing programmes, remember that an MSc Marketing, an MSc Digital Marketing, an MSc Marketing Analytics and an MBA marketing track aren’t interchangeable labels. | Use American spelling for plain American English: change 'programme' to 'program' here and in every other line (Blocks 2, 4 and 5). |
| 20 | Optimism and length: they leave with a way forward; fully developed, and split into ~90s p | REVISE (code) | 856 words, about 285s | Over 3 minutes: split it into parts of about 90 seconds, each with its own short hook. |

## Where this came from (the P9 panel on the Final tab, read from saved data, no model calls)

Pattern "Goal-First Programme Match", 8 steps. Hook set of 5 (PGS spine). Evidence register of 14 items. Step matches are "closest match by wording".

- **1 · Hook**: route "The question about their aspiration", picked as Hook 1; narrator question plus founder line, word for word, locked.
- **2 · A useful first check**: step 1 (know the four options); E003 karangupta.com (study-abroad consultancy blog, India, supports), active, kept; **analogy: "Think of it like choosing what to stock for a shop."**
- **3 · Start with the role**: step 3 (skills from 10 postings against module outlines); no evidence cited; **worked scenario, 3 sentences tagged [illustration]** (performance marketer, Programme A vs B).
- **4 · Check what's supported**: step 5 (read the outcome table and what it leaves out); E014 marketing.utdallas.edu (placement table, LinkedIn-sourced, limits), E005 discoveruni.gov.uk (UK government course data, limits), E004 business.wright.edu (US admissions page, limits), all active, kept; you edited it (two lines).
- **5 · Compare the real options**: step 8 (score every option, including staying in India); none; you edited it.
- **6 · Example numbers**: the approved illustration "Skill match: Programme A vs Programme B", on screen only.
- **7 · CTA**: comment keyword MATCH, resource pending (not in the channel's DM-ready list).
- **8 · Follow us**.

What the panel shows at a glance: the strongest independent evidence in the register (E009 meta-analysis, wage premium about 3%; E010 no consensus) shaped the pattern's limits and "who should reconsider" lines but is not cited in the spoken script; only E003, E004, E005, E014 reach it. The step-2 (write the goal as a job title) and step 6 (ask seniors) of the pattern are folded into blocks 3 and 4 and have no block of their own.

## Cost per stage (from `ai_usage`, PGS-101, whole episode)

| Stage | Calls | Model | USD |
|---|---|---|---|
| Brief and premise | 7 | haiku-5.5 | 0.0091 |
| Research (research v2 round 1 0.0589, round 2 0.0463) | 19 | haiku-5.5 | 0.1431 |
| Dossier | 1 | haiku-5.5 | 0.0099 |
| Pattern | 1 | opus-5.5 | 0.2731 |
| Hooks and structure | 2 | haiku-5.5 | 0.0108 |
| Writer | 1 | gpt-6-luna | 0.0026 |
| Review, packaging and checks (Packaging run twice, see notes) | 6 | haiku-5.5 | 0.0208 |
| **Whole episode** | | | **0.4693** |

No failed attempts and no retries except the second Packaging run. This is the real price of a clean PGS episode on the current models: about $0.47 (about $0.46 if Packaging works first time).
