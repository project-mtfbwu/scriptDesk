import {test} from 'node:test'
import assert from 'node:assert/strict'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import pilots from './pilots.json' with {type:'json'}
import {dossier} from './dossier.mjs'
const pgs=context(pilots[2])
test('same headline, different decision, version and public question',()=>{
  const before=JSON.stringify(pgs)
  const first=audiencePlan(pgs,{funding:'yes',priorMasters:'no'})
  const second=audiencePlan(pgs,{funding:'yes',priorMasters:'yes'})
  assert.equal(first.route,'first')
  assert.equal(second.route,'second')
  assert.notEqual(first.version,second.version)
  assert.match(second.publicQuestion,/Clarendon/)
  assert.notEqual(first.journey[1].question,second.journey[1].question)
  assert.equal(JSON.stringify(pgs),before)
})
test('an unconfirmed payer and motives remain unknown',()=>{
  const x=audiencePlan(pgs)
  assert.equal(x.route,'unknown')
  assert.equal(x.roles.payer,null)
  assert.equal(x.unknowns.moneyBudget,null)
  assert.equal(x.offer,null)
  assert.ok(x.journey.every(s=>s.observedLanguage===null&&!s.evidence.length))
  assert.equal(x.sources.filter(s=>s.kind==='observed_once').length,1)
  assert.equal(x.sources.filter(s=>s.kind==='official_rule'&&s.refreshBeforeUse).length,3)
  assert.equal(x.pain.status,'hypothesis')
})
test('no funding need removes the funding pain and pitch',()=>{
  const x=audiencePlan(pgs,{funding:'no'})
  assert.equal(x.pain,null)
  assert.equal(x.optionalService,null)
  assert.doesNotMatch(x.publicQuestion,/scholarship|Felix/)
  assert.deepEqual(x.sources.map(s=>s.id),['course'])
})
test('no active desire means no pitch, journey or search',()=>{
  for(const b of pilots){
    const x=audiencePlan(context(b),{desire:'absent'})
    for(const k of ['offer','optionalService','pain','publicQuestion','desired']) assert.equal(x[k],null)
    assert.equal(x.journey.length,0)
  }
})
test('buyer and seller are separate, student scenarios cannot leak into OAS',()=>{
  const oas=context(pilots[0])
  assert.notEqual(audiencePlan(oas).roles.customer,audiencePlan(oas).roles.decider)
  assert.throws(()=>audiencePlan(oas,{funding:'yes'}))
  assert.throws(()=>audiencePlan(context({...pilots[0],headline:'Another topic'})))
  assert.throws(()=>audiencePlan(pgs,{funding:'probably'}))
})
test('notes stay local and unknown roles do not inherit private statements',()=>{
  const card=context({...pilots[2],notes:'Private note'})
  assert.doesNotMatch(audiencePlan(card).publicQuestion,/Private note/)
})
test('guided dossier uses selected route and does not restore a removed pain',()=>{
  const r={card:pgs,audience:audiencePlan(pgs,{funding:'no'}),log:[],ledger:[],status:'needs_review',caseStatus:'case_missing'}
  const text=dossier(r)
  assert.doesNotMatch(text,/Purple Premium|funding path is closing|possibly family/)
  assert.match(text,/Compare course fit/)
})
