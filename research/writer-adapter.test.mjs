import test from 'node:test'
import assert from 'node:assert/strict'
import pilots from './pilots.json' with {type:'json'}
import baselines from './loop-results.json' with {type:'json'}
import {decisionHash,previewWriter} from './writer-adapter.mjs'

function fixture(channel='OAS',exact=true){
  const brief=pilots.find(p=>p.channel===channel)
  const baseline=baselines.find(p=>p.episode===brief.episode)
  const {episode,revision,objective}=baseline
  const source={id:'E1',url:'https://example.org/record',hash:'a'.repeat(64),offset:100,
    quote:'A synthetic passage about the tested change.',status:'passages_located',recheck:'stable',missingNumbers:[]}
  const captures={episode,revision,sources:[source]}
  const {id,url,hash,offset,quote}=source
  const finding={id,url,hash,offset,quote,kind:'reported experiment',
    claim:'The fictional store tested this change.',limit:'This says nothing about other stores.'}
  const decision={episode,revision,objective,findings:[finding],action:'Check one variable.',
    guardrail:'Keep its comparison fixed.',exact,approved:true,...(exact?{caseEvidenceId:id}:{})}
  const sign={episode,revision,decisionHash:decisionHash(decision)}
  const benchmark={...sign,full:true,score:4.5,criticalFailures:0}
  const caseReview={...sign,objective,evidenceId:id,reviewed:true,type:'controlled',scores:[3,3,3,3],
    name:'Fictional Furniture',intervention:'They changed the placement.',outcome:'They measured completed orders.',
    limitations:'One synthetic store.'}
  const editorial={...sign,approved:true,headline:brief.headline,claimReviews:{E1:'supported'},evidenceIds:{E1:'E007'},input:{
    chosenHook:'Which question did you check first?\nLet’s look at what happened.',
    founderLines:{yourVersion:'  Use my wording.  ',storyNotes:'Keep line one.\nKeep line two.',input:'',firsthand:'It’s mine.'},
    curiosityMap:[{section:'The check',answers:'What changed',opens:'Does it transfer?'}],
    lengthPlan:'one part',approvedPattern:'The founder’s approved method.',dossier:'Episode notes [E007]',
    story:null,bridgeLimit:40
  }}
  return {brief,baseline,decision,captures,benchmark,editorial,caseReview}
}

test('maps reviewed evidence and preserves the original headline, OAS spine and exact approved copy',()=>{
  const x=fixture(),r=previewWriter(x)
  assert.equal(r.status,'ready_for_preview')
  assert.equal(r.previewOnly,true)
  assert.equal(r.headline,x.brief.headline)
  assert.equal(r.spine,'oas')
  assert.deepEqual(r.beats,['recognize','gap','case','method','selftest','breaks','paths','next'])
  assert.equal(r.caseMode,'exact')
  assert.equal(r.caseEvidenceId,'E007')
  assert.deepEqual(r.blockers,[])
  assert.deepEqual(Object.keys(r.input),['chosenHook','curiosityMap','lengthPlan','approvedPattern',
    'evidence','dossier','founderLines','story','bridgeLimit'])
  for(const k of ['chosenHook','founderLines','approvedPattern'])assert.deepEqual(r.input[k],x.editorial.input[k])
  const [f]=x.decision.findings
  assert.deepEqual(r.input.evidence,[{id:'E007',type:f.kind,source:f.url,finding:f.claim,
    supports:f.quote,doesNotSupport:f.limit}])
  assert.equal(r.input.dossier,x.editorial.input.dossier+'\n\n## Approved decision check\n'+
    x.decision.action+'\n\n'+x.decision.guardrail)
})

test('keeps the PGS outline and writer beat keys; an exact case is optional',()=>{
  const x=fixture('PGS',false),r=previewWriter(x)
  assert.deepEqual(r.beats,['recognize','discovery','validation','solution'])
  assert.deepEqual(r.outline,['narrator hook','founder line','recognize','discovery','validation','solution','CTA and warm close'])
  assert.equal(r.caseMode,'not-required')
  assert.equal(r.spine,'pgs')
  assert.ok(r.input)
  assert.equal(r.input.chosenHook,x.editorial.input.chosenHook)
})

test('OAS requires an exact case or explicitly approved no-case alternative',()=>{
  const x=fixture('OAS',false)
  assert.ok(previewWriter(x).blockers.includes('exact_case_or_founder_alternative_missing'))
  x.editorial.caseAlternative={approved:true,mode:'without-case',reason:'Use the approved check without a case beat.'}
  assert.equal(previewWriter(x).caseMode,'without-case')
  assert.ok(previewWriter(x).input)
})

test('an exact case requires a separate same-objective and same-source review of measured outcomes',()=>{
  for(const change of [
    x=>{x.caseReview=null},
    x=>{x.caseReview.objective='Something adjacent.'},
    x=>{x.caseReview.evidenceId='E4'},
    x=>{x.caseReview.type='implementation'},
    x=>{x.caseReview.scores[0]=2},
    x=>{
      x.decision.findings[0].kind='policy'
      for(const record of [x.caseReview,x.editorial,x.benchmark])record.decisionHash=decisionHash(x.decision)
    }
  ]){
    const x=fixture()
    change(x)
    const r=previewWriter(x)
    assert.ok(r.blockers.includes('exact_case_or_founder_alternative_missing'))
    assert.equal(r.input,null)
  }
})

test('blocks missing, partial, below-threshold, or stale benchmarks',()=>{
  for(const [values,blocker] of [
    [null,'full_benchmark_missing'],[{full:false},'full_benchmark_missing'],
    [{score:4.49},'benchmark_below_4_5'],[{revision:'other'},'benchmark_revision_mismatch']
  ]){
    const x=fixture()
    x.benchmark=values?{...x.benchmark,...values}:null
    const r=previewWriter(x)
    assert.ok(r.blockers.includes(blocker))
    assert.equal(r.input,null)
  }
})

test('blocks missing approvals, changed decision text or headline, and mismatched capture revisions',()=>{
  for(const [change,blocker] of [
    [x=>{x.decision.approved=false},'decision_approval_missing'],
    [x=>{x.editorial.approved=false},'founder_approval_missing'],
    [x=>{x.editorial.headline+=' Changed.'},'founder_approval_revision_mismatch'],
    [x=>{x.decision.action+=' Changed.'},'founder_approval_revision_mismatch'],
    [x=>{x.decision.revision='other'},'research_revision_mismatch'],
    [x=>{x.captures.revision='other'},'research_revision_mismatch']
  ]){
    const x=fixture()
    change(x)
    const r=previewWriter(x)
    assert.ok(r.blockers.includes(blocker))
    assert.equal(r.input,null)
  }
})

test('blocks absent evidence, unverified/changed evidence and unresolved citations',()=>{
  for(const [change,blocker] of [
    [x=>{x.captures.sources=[]},'verified_evidence_missing'],
    [x=>{x.captures.sources[0].recheck='changed'},'verified_evidence_missing'],
    [x=>{x.captures.sources[0].missingNumbers=['10%']},'verified_evidence_missing'],
    [x=>{x.decision.findings[0].quote='Changed quote.'},'verified_evidence_missing'],
    [x=>{x.decision.findings[0].provenance='manual'},'verified_evidence_missing'],
    [x=>{x.decision.findings[0].offset=null},'verified_evidence_missing'],
    [x=>{x.decision.findings=[]},'verified_evidence_missing'],
    [x=>{x.decision.caseEvidenceId='E99'},'exact_case_or_founder_alternative_missing'],
    [x=>{x.editorial.evidenceIds={}},'writer_evidence_ids_missing'],
    [x=>{x.editorial.input.dossier='Unapproved finding [E008]'},'unapproved_evidence_citation']
  ]){
    const x=fixture()
    change(x)
    const r=previewWriter(x)
    assert.ok(r.blockers.includes(blocker))
    assert.equal(r.input,null)
  }
})

test('rejects Nilmek and reports all current pilots held with no approved decision input',()=>{
  assert.throws(()=>previewWriter({brief:{episode:'N-001',channel:'Nilmek'}}),/only available for OAS and PGS/)
  for(const brief of pilots){
    const baseline=baselines.find(r=>r.episode===brief.episode)
    const preview=previewWriter({brief,baseline})
    assert.equal(preview.headline,brief.headline)
    assert.equal(preview.status,'held')
    assert.equal(preview.input,null)
    assert.ok(preview.blockers.includes('full_benchmark_missing'))
    assert.ok(preview.blockers.includes('founder_approval_missing'))
  }
})

test('stable text cannot substitute for claim review or a critical-failure audit',()=>{
 for(const mutate of [x=>delete x.editorial.claimReviews,x=>x.benchmark.criticalFailures=1,x=>delete x.benchmark.criticalFailures]){
  const x=fixture()
  mutate(x)
  assert.equal(previewWriter(x).input,null)
 }
})
