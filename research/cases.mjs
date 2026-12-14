import {canonical,hash,normalize,openPage} from './reader.mjs'
import {assessCase} from './desk.mjs'
import targets from './case-targets.json' with {type:'json'}
import library from './case-library.json' with {type:'json'}

// These are passage locators, never automatic outcome or causality judgments.
export function resultSignals(text) {
  const patterns={
    sample:/\b[\d,]+\s+(?:sessions|participants|visitors|users|respondents)\b/gi,
    duration:/\b\d+[- ](?:days?|weeks?|months?)\b/gi,
    projection:/\b(?:modelled|modeled|projected|annualized|extrapolated)\b/gi,
    observed:/\b(?:transactions|revenue per visitor|order completion)\b/gi,
    limitations:/\b(?:not significant|did not reach|not published|no significant)\b/gi
  }
  return Object.fromEntries(Object.entries(patterns).map(([k,re])=>[k,Array.from(text.matchAll(re),m=>({offset:m.index,value:m[0]})).slice(0,8)]))
}

export async function checkResults(ledger,read=openPage){
  const checks=[]
  for(const e of ledger.filter(e=>e.status==='passages_located').slice(0,6)){
    const check={id:e.id,url:canonical(e.url)}
    checks.push(check)
    try {
      const text=normalize(await read(check.url,AbortSignal.timeout(12000)))
      if(!e.hash||hash(text)!==e.hash){check.status='changed';continue}
      check.status='same_capture'
      check.signals=resultSignals(text)
      check.flags=[]
      if(check.signals.sample.length&&/no sample|does not give sample|sample size.{0,20}(?:missing|unknown|not)/i.test(e.limit))
        check.flags.push('Sample counts found. Review the source before calling the sample undisclosed.')
      if(check.signals.projection.length) check.flags.push('Separate projections from observed results.')
      if(e.unsupportedNumbers?.length) check.flags.push('Numbers outside the original excerpt need separate review.')
    }catch{check.status='unavailable'}
  }
  return checks
}

// Before founder consideration require an independently reviewed, source-bound match.
export function classify(c,ledger,review){
  const source=ledger.find(e=>e.id===c.evidenceId&&e.hash&&canonical(e.url)===canonical(c.url))
  if(!source||source.status!=='passages_located') return 'lead_only'
  if(c.scores[0]===0) return 'wrong_intervention'
  if(c.type==='account') return 'personal_account'
  const status=assessCase(c,ledger)
  if(status!=='candidate_for_founder') return status
  if(!c.scope||!c.checkedHash||c.checkedHash!==source.hash) return 'requires_verification'
  const row=review?.rows?.find(r=>r.ref[0]===c.episode&&r.ref[2]===source.id&&r.hash===source.hash&&
    canonical(r.url)===canonical(source.url)&&r.original===source.claim&&r.scope===c.scope)
  if(review?.status!=='needs_review'||!row?.items.length||row.changed||!row.items.every(i=>i.decision==='founder_review'&&i.direct))
    return 'requires_verification'
  return 'candidate_for_founder'
}

export function caseDesk(report,entries=library,review=null) {
  const b=report.card.brief, target=targets[b.episode]
  if(!target||report.audience?.status!=='provisional'||report.audience.revision!==report.card.revision)
    throw Error('Missing audience or target')
  if(b.episode==='PGS-101'&&report.audience.route==='independent')
    throw Error('Funding cases do not fit a course-only decision')
  const list=[],groups=new Set(),urls=new Set()
  for(const c of entries.filter(c=>c.episode===b.episode)){
    const key=canonical(c.url)
    if(!c.group||groups.has(c.group)||urls.has(key)) continue
    groups.add(c.group);urls.add(key)
    const e=report.ledger.find(e=>canonical(e.url)===key)
    const status=e?classify({...c,evidenceId:e.id},report.ledger,review):'assisted_only'
    list.push({...c,status,evidenceId:e?.id??null,origin:'analyst review'})
  }
  const leads=report.ledger.filter(e=>!urls.has(canonical(e.url))).map(e=>({id:e.id,url:e.url,status:e.status}))
  const options=target.branches.map(([when,action,tradeoff],index)=>({when,action,tradeoff,
    examples:list.filter(c=>c.branch===index).map(c=>c.group),status:'proposed'}))
  return {episode:b.episode,problem:target.problem,check:target.check,list,leads,options,
    caseStatus:list.some(c=>c.status==='candidate_for_founder')?'needs_founder':'case_missing',approved:false}
}

export function caseText(desk){
  return ['CASE REVIEW · '+desk.caseStatus,desk.problem,desk.check,
    ...(desk.checks??[]).flatMap(c=>[c.id+' · '+c.status,...(c.flags??[])]),
    ...desk.list.flatMap(c=>['',c.name+' · '+c.status,c.url,c.intervention,c.outcome,c.limitations,c.lesson]),
    '', 'ALTERNATIVES · proposals only',...desk.options.map(o=>[o.when,o.action,o.tradeoff].join(' — '))].join('\n')
}
