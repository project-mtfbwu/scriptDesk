import {readFileSync} from 'node:fs'
import {assessCase,context} from './desk.mjs'
import {canonical,hash} from './reader.mjs'

const templates={
  OAS:['recognize','gap','case','method','selftest','breaks','paths','next'],
  PGS:['recognize','discovery','validation','solution']
}
const pgsOutline=['narrator hook','founder line','recognize','discovery','validation','solution','CTA and warm close']
const contextOnlyKinds=new Set(['behavior','capability','counterexample','exception','guidance','implementation','policy','rule'])
const lineKeys=['yourVersion','storyNotes','input','firsthand']
const present=v=>typeof v==='string'&&v.trim().length>0
const digest=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)
const stableDecision=v=>Array.isArray(v)?v.map(stableDecision):
  v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stableDecision(v[k])])):v
export const decisionHash=decision=>hash(JSON.stringify(stableDecision(decision)))

function verified(f,sources){
  if(!f||!/^E\d{1,4}$/.test(f.id)||!digest(f.hash)||!Number.isSafeInteger(f.offset)||f.offset<0||
    ![f.url,f.quote,f.kind,f.claim,f.limit].every(present)||f.provenance==='manual')return false
  try{canonical(f.url)}catch{return false}
  return sources.some(s=>s&&s.status==='passages_located'&&s.recheck==='stable'&&
    Array.isArray(s.missingNumbers)&&!s.missingNumbers.length&&
    ['id','url','hash','offset','quote'].every(k=>s[k]===f[k]))
}

// This is the serialized page input in stabilityDraft(), before it is interpolated into either prompt.
function completeInput(input,channel){
  if(!input||![input.chosenHook,input.approvedPattern,input.dossier].every(present)||
    !lineKeys.every(k=>typeof input.founderLines?.[k]==='string')||
    !Number.isInteger(input.bridgeLimit)||input.bridgeLimit<0||input.bridgeLimit>120||
    !Array.isArray(input.curiosityMap)||!input.curiosityMap.every(row=>
      present(row?.section)&&typeof row.answers==='string'&&typeof row.opens==='string')||
    (input.story!==null&&(!present(input.story?.cb)||typeof input.story.belief!=='string')))return false
  if(channel==='PGS'){
    const lines=input.chosenHook.split(/\r?\n/)
    if(lines.length!==2||!lines.every(present)||!lines[0].includes('?'))return false
  }
  if(input.lengthPlan==='one part')return true
  return Array.isArray(input.lengthPlan)&&input.lengthPlan.length>1&&
    input.lengthPlan.every((p,i)=>p?.part===i+1&&Number.isFinite(p.seconds)&&p.seconds>0&&
      Array.isArray(p.sections)&&p.sections.length>0&&p.sections.every(present))
}

export function previewWriter({brief,decision,baseline,benchmark,editorial,caseReview,captures=null}){
  const {episode,channel,headline}=brief
  if(!Object.hasOwn(templates,channel))throw Error('Writer preview is only available for OAS and PGS')
  const {revision}=context(brief)
  const sameRecord=r=>r?.episode===episode&&r.revision===revision
  const blockers=[]
  if(!sameRecord(baseline)||!sameRecord(decision)||(captures&&!sameRecord(captures)))blockers.push('research_revision_mismatch')
  if(!present(decision?.objective)||decision.objective!==baseline?.objective||
    !present(decision.action)||!present(decision.guardrail))blockers.push('incomplete_decision')
  const fingerprint=decision?decisionHash(decision):null
  const sameDecision=r=>sameRecord(r)&&r.decisionHash===fingerprint
  if(!benchmark)blockers.push('full_benchmark_missing')
  else if(!sameDecision(benchmark))blockers.push('benchmark_revision_mismatch')
  else if(benchmark.full!==true||!Number.isFinite(benchmark.score)||benchmark.score<0||benchmark.score>5)blockers.push('full_benchmark_missing')
  else if(benchmark.score<4.5)blockers.push('benchmark_below_4_5')
  if(benchmark&&benchmark.criticalFailures!==0)blockers.push('critical_claim_audit_missing_or_failed')
  if(decision?.missing?.length)blockers.push('source_checks_unresolved')
  if(decision?.approved!==true)blockers.push('decision_approval_missing')
  if(!editorial||editorial.approved!==true)blockers.push('founder_approval_missing')
  else if(!sameDecision(editorial)||editorial.headline!==headline)blockers.push('founder_approval_revision_mismatch')
  else if(!completeInput(editorial.input,channel))blockers.push('incomplete_writer_input')

  const sources=[baseline,captures].filter(sameRecord)
    .flatMap(r=>Array.isArray(r.sources)?r.sources:[])
  const findings=Array.isArray(decision?.findings)?decision.findings:[]
  const evidence=findings.map(f=>({id:f?.id??null,url:f?.url??null,claim:f?.claim??null,
    limit:f?.limit??null,verified:verified(f,sources)}))
  const evidenceReady=evidence.length>0&&evidence.every(f=>f.verified)&&
    new Set(evidence.map(f=>f.id)).size===evidence.length
  if(!evidenceReady)blockers.push('verified_evidence_missing')

  if(evidenceReady&&editorial?.approved===true&&
    !evidence.every(f=>editorial.claimReviews?.[f.id]==='supported'))blockers.push('claim_support_pending')
  const exactFinding=findings.find(f=>f?.id===decision?.caseEvidenceId)
  const exact=decision?.exact===true&&exactFinding&&!contextOnlyKinds.has(String(exactFinding.kind).toLowerCase())&&
    sameDecision(caseReview)&&caseReview.objective===baseline?.objective&&caseReview.evidenceId===exactFinding.id&&
    caseReview.reviewed===true&&Array.isArray(caseReview.scores)&&caseReview.scores.length===4&&
    caseReview.scores.every(n=>n===3)&&
    assessCase(caseReview,evidence.filter(f=>f.verified).map(({id})=>({id,status:'passages_located'})))==='candidate_for_founder'
  const alternative=decision?.exact===false&&sameDecision(editorial)&&editorial.approved===true&&
    editorial.caseAlternative?.approved===true&&editorial.caseAlternative.mode==='without-case'&&
    present(editorial.caseAlternative.reason)
  if(channel==='OAS'&&!exact&&!alternative)blockers.push('exact_case_or_founder_alternative_missing')

  const evidenceIds=findings.map(f=>editorial?.evidenceIds?.[f?.id])
  const idSet=new Set(evidenceIds)
  if(evidenceReady&&editorial?.approved===true&&(!evidenceIds.every(id=>/^E\d{3,4}$/.test(id))||
    idSet.size!==evidenceIds.length))blockers.push('writer_evidence_ids_missing')

  let input=null
  if(!blockers.length){
    const approved=editorial.input
    const dossier=approved.dossier+'\n\n## Approved decision check\n'+decision.action+'\n\n'+decision.guardrail
    const cited=[dossier,approved.approvedPattern].flatMap(s=>[...s.matchAll(/\[([A-Z]{1,2}\d+)\]/g)].map(m=>m[1]))
    if(cited.some(id=>!idSet.has(id)))blockers.push('unapproved_evidence_citation')
    else input={
      chosenHook:approved.chosenHook,
      curiosityMap:approved.curiosityMap.map(({section,answers,opens})=>({section,answers,opens})),
      lengthPlan:approved.lengthPlan==='one part'?'one part':
        approved.lengthPlan.map(({part,seconds,sections})=>({part,seconds,sections:[...sections]})),
      approvedPattern:approved.approvedPattern,
      evidence:findings.map((f,i)=>({id:evidenceIds[i],type:f.kind,source:f.url,finding:f.claim,
        supports:f.quote,doesNotSupport:f.limit})),
      dossier,
      founderLines:Object.fromEntries(lineKeys.map(k=>[k,approved.founderLines[k]])),
      story:approved.story?{cb:approved.story.cb,belief:approved.story.belief}:null,
      bridgeLimit:approved.bridgeLimit
    }
  }
  return {episode,channel,headline,revision,status:input?'ready_for_preview':'held',previewOnly:true,
    spine:channel.toLowerCase(),beats:[...templates[channel]],...(channel==='PGS'?{outline:[...pgsOutline]}:{}),
    objective:decision?.objective??baseline?.objective??null,action:decision?.action??null,guardrail:decision?.guardrail??null,
    evidence,caseMode:exact?'exact':channel==='PGS'?'not-required':alternative?'without-case':'missing',
    caseEvidenceId:input&&exact?editorial.evidenceIds[exactFinding.id]:null,blockers,input}
}

const load=path=>JSON.parse(readFileSync(path,'utf8'))
function one(rows,episode){
  const matches=rows.filter(r=>r?.episode===episode)
  if(matches.length>1)throw Error('Duplicate writer review row for '+episode)
  return matches[0]
}
if(import.meta.main){
  const [decisionPath,reviewPath]=process.argv.slice(2)
  const decisions=load(decisionPath??new URL('./decision-results.json',import.meta.url))
  const reviews=reviewPath?load(reviewPath):[]
  const pilots=load(new URL('./pilots.json',import.meta.url))
  const baselines=load(new URL('./loop-results.json',import.meta.url))
  if(!Array.isArray(decisions)||!Array.isArray(reviews))throw Error('Writer preview expects arrays of records')
  const rows=pilots.map(brief=>previewWriter({...one(reviews,brief.episode),brief,
    baseline:one(baselines,brief.episode),decision:one(decisions,brief.episode)}))
  console.log(JSON.stringify(rows,null,2))
}
