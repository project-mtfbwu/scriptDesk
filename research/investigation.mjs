import targets from './case-targets.json' with {type:'json'}
// These are public search constraints. Never interpolate private cards or generated follow-ups.
const routes={
 'OAS-109':{
  tests:[['furniture retailer',/furniture|sofa|mattress/],['delivery placement above price',/above (?:the )?price|before (?:the )?price/],['delivery information',/shipping|delivery/],['mobile',/mobile|smartphone/],['order completion',/completed orders|order completion|purchases|transactions/]],
  pivot:'Look for mobile furniture checkout experiments in retailer UX reports using shipping fee visibility or landed cost. Exclude lead-time changes.',
  challenge:'Check for null mobile results and simultaneous page changes. Distinguish inability to calculate upstairs charges from inability to locate a correct charge.',
  decision:'Hold the sofa and postcode fixed. Compare the shopper’s totals for two floors with actual quotes. Resolve unknown costs before testing placement. Track completed orders and cancellations.'
 },
 'OAS-801':{
  tests:[['Amazon India',/amazon\.in\b|amazon india/],['secondary image',/secondary image|supporting image|gallery image|second image/],['dimensions',/dimensions|size|scale/],['sales outcome',/sales|units sold|units per visitor/]],
  pivot:'Search marketplace seller experiments using dimension graphics, scale infographics or gallery slots. Exclude main image and title experiments.',
  challenge:'Seek null results, simultaneous listing changes or eligibility restrictions on Amazon.in. Distinguish product fit from what is included.',
  decision:'Ask a shopper to check fit on a specific shelf. If unclear, compare one size graphic with the original on an eligible listing. Check units per visitor and returns. Otherwise measure comprehension only.'
 },
 'PGS-101':{
  tests:[['Indian applicant',/\bindia(?:n)?\b/],['Oxford',/oxford/],['Advanced Computer Science',/advanced computer science/],['official scholarship guidance',/scholarship page|funding page|scholarship search|funding search/],['decision to apply',/decided to apply|chose to apply|decided against applying/]],
  pivot:'Search public first-person student diaries and department interviews about funding research before applying. Exclude award announcements.',
  challenge:'Seek contradictory evidence such as automatic consideration, separate deadlines or eligibility restrictions on official Oxford pages. Keep these rules distinct from applicant stories.',
  decision:'Check the current course and scholarship pages separately. Record deadlines, eligibility, separate forms and confirmed funds before the first payment. Keep a fallback if funding remains uncertain.'
 }
}
export function plan(id,ledger,log){
 const r=routes[id]
 if(!r||!Object.hasOwn(routes,id))throw Error('No public route')
 const objective=targets[id].question.split('. ')[0]+'.'
 const seen=new Set(),usable=[]
 for(const e of ledger){
   if(e.status!=='passages_located'||e.unsupportedNumbers?.length||!e.hash||seen.has(e.hash))continue
   seen.add(e.hash)
   const q=e.quotes.filter(x=>x.offset>=0).map(x=>x.text).join(' ').toLowerCase()
   usable.push({id:e.id,round:e.round,missing:r.tests.filter(([,re])=>!re.test(q)).map(([name])=>name)})
 }
 // Require co-occurrence within ONE source. Signals are never proof of a case.
 usable.sort((a,b)=>a.missing.length-b.missing.length)
 const gaps=usable[0]?.missing??r.tests.map(([name])=>name)
 const hosts=[...new Set(ledger.map(e=>new URL(e.url).hostname))].slice(0,8)
 const stalled=log.length>0&&!usable.some(e=>e.round===log.length)
 const tactic=!log.length?'primary':log.length===1&&gaps.length?(stalled?'switch sources':'fill gaps'):'challenge'
 const stop=log.at(-1)?.plan?.tactic==='challenge'&&!gaps.length?'candidate_needs_review':log.length>=3?'round_limit':null
 const focus=tactic==='primary'?'Seek a primary account with a named subject.':tactic==='challenge'?r.challenge:r.pivot
 const question=[objective,focus,'Missing in the best single excerpt: '+(gaps.join(', ')||'independent confirmation')+'.',
   hosts.length?'Use different sources. Avoid '+hosts.join(', ')+'.':'',
   'Report contrary or adjacent evidence only as background. Prefer an empty list over unrelated evidence. Quote enough words to support each claim.'].join(' ')
 return {objective,gaps,tactic,stalled,question,stop,closest:usable[0]?.id??null,decision:r.decision}
}
