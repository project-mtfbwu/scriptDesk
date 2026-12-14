import {test} from 'node:test'
import assert from 'node:assert/strict'
import {caseDesk,checkResults,classify} from './cases.mjs'
import library from './case-library.json' with {type:'json'}
import results from './case-results.json' with {type:'json'}
import {hash} from './reader.mjs'
import pilots from './pilots.json' with {type:'json'}
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'

function report(i,scenario){
  const card=context(pilots[i])
  return {card,audience:audiencePlan(card,scenario),ledger:results.find(x=>x.episode===pilots[i].episode).sources}
}
test('deduplicate case groups and preserve the difference between evidence and a suggested test',()=>{
  const d=caseDesk(report(0),[...library,{...library[0],url:'https://example.org/repost'}])
  assert.equal(d.list.length,2)
  assert.ok(d.list.every(c=>c.status==='related_only'))
  assert.equal(d.caseStatus,'case_missing')
  assert.deepEqual(d.options[0].examples,['best-heating-variant'])
  assert.equal(d.approved,false)
})
test('a relevant person in the wrong intervention cannot prove a decision',()=>{
  const d=caseDesk(report(2))
  assert.equal(d.list.find(c=>c.name==='Ipshita Chatterjee').status,'wrong_intervention')
  assert.throws(()=>caseDesk(report(2,{funding:'no'})))
  assert.equal(caseDesk(report(1)).list[0].status,'assisted_only')
})
test('high scores alone cannot bypass an independent review',()=>{
  const c={...library[0],scores:[3,3,3,3],scope:'mobile',checkedHash:'abc',evidenceId:'id'}
  const source={id:'id',hash:'abc',url:c.url,status:'passages_located',claim:'example'}
  assert.equal(classify(c,[source]),'requires_verification')
  const review={status:'needs_review',rows:[{ref:[c.episode,'provider','id'],hash:'abc',url:c.url,scope:c.scope,original:source.claim,items:[{decision:'founder_review',direct:true}]}]}
  assert.equal(classify(c,[source],review),'candidate_for_founder')
  review.rows[0].changed=true
  assert.equal(classify(c,[source],review),'requires_verification')
})
test('flag missing sample errors and projections only on unchanged pages',async()=>{
  const text='14,217 sessions over 8 days. Modelled revenue.'
  const row={url:library[0].url,hash:hash(text),status:'passages_located',limit:'no sample size'}
  const [result]=await checkResults([row],async()=>text)
  assert.equal(result.flags.length,2)
  assert.equal((await checkResults([row],async()=>text+' changed'))[0].status,'changed')
})
test('live case pilot reconciles',()=>{
  const sources=results.flatMap(r=>r.sources)
  assert.equal(sources.length,10)
  assert.equal(sources.filter(s=>s.status==='passages_located').length,7)
  assert.equal(results.flatMap(r=>r.rounds).reduce((sum,q)=>sum+q.usd,0).toFixed(6),'0.070091')
})
