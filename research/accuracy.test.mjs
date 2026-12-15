import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from './verify.mjs'
import {record,locate,inspect,factsForReview} from './accuracy.mjs'
import receipts from './accuracy-receipts.json' with {type:'json'}
import web from './accuracy-web.json' with {type:'json'}
import {packetEvidence} from './accuracy-packets.mjs'
const facts=factsForReview()
test('wrong number, currency, unit, cause, condition and polarity fail even when the critic agrees',()=>{
 const review={support:'direct',fit:'exact'}
 for(const [claim,quote] of [
  ['Free delivery','Free delivery only when the lift is available'],
  ['The fee is ₹300','The fee is $300 per floor'],
  ['The test ran for 30 days','The test ran for 30 hours'],
  ['All applicants qualify','Current applicants do not qualify for support'],
  ['Two references suffice','Two references may suffice if complete'],
  ['The design caused fewer returns','The design was associated with fewer returns'],
  ['The study reported 54%','The study reported 45% of buyers'],
  ['The study reported +8%','The study reported -8% of revenue']
 ]){
  const r=decide({claim,quote},review,{windows:[{start:0,text:quote}]})
  assert.equal(r.direct,false,claim)
  assert.notEqual(r.decision,'founder_review')
 }
})
test('all 31 entries bind to both checks and retain their source and limit',()=>{
 assert.equal(facts.length,31)
 assert.equal(new Set(facts.map(c=>c.url)).size,27)
 for(const c of facts){
  assert.equal(receipts[c.id].record,record(c))
  assert.equal(web[c.id].record,record(c))
  assert.equal(web[c.id].bothMatched,true)
  assert.equal(web[c.id].offsets.length,c.anchors.length)
  assert.equal(inspect({...c,limit:''},receipts[c.id],null),'changed evidence')
 }
})
test('missing, changed, expired and conflicting sources cannot enter decision evidence',()=>{
 const c=facts[1],body=c.anchors.join(' ... '),now=new Date()
 const r={mode:'reader',checked:now.toISOString(),record:record(c),...locate(c,body)}
 assert.equal(inspect(c,r,body,now),'located')
 assert.equal(inspect(c,r,body+' new',now),'changed page')
 assert.equal(inspect(c,r,null,now),'missing capture')
 assert.equal(inspect(c,r,body,new Date(+now+31*86400000)),'recheck date')
 assert.equal(inspect(facts[6],receipts.F7,null),'conflicting figures')
 assert.throws(()=>packetEvidence({...facts[6],status:'conflicting figures'},web.F7))
 assert.throws(()=>packetEvidence({...c,status:'located'},web.A1))
})
import results from './accuracy-final.json' with {type:'json'}
import locks from './accuracy-lock.json' with {type:'json'}
import field from './accuracy-field.json' with {type:'json'}
test('all benchmark decisions and reviewers included exactly once per tested round',()=>{
 assert.equal(results.length,13)
 assert.equal(new Set(results.map(r=>r.inputHash)).size,13)
 for(const r of results){
  assert.equal(locks[r.stage]['FAP'.indexOf(r.id)],r.inputHash)
  assert.deepEqual(r.reviews.map(v=>v.provider),['openai','anthropic'])
  assert.equal(r.mean,r.reviews.reduce((s,v)=>s+v.accuracy[0],0)/2)
 }
})
test('mobile positions refer to paragraph start in viewport units',()=>{
 assert.deepEqual(field.F.observations.map(r=>+(r.termsParagraphTop/r.viewportCSS[1]).toFixed(2)),[7.54,8.09])
})
