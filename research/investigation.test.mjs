import assert from 'node:assert/strict'
import test from 'node:test'
import {investigate} from './desk.mjs'
import {plan} from './investigation.mjs'
import pilots from './pilots.json' with {type:'json'}
const id='OAS-801'
const seed='Amazon India secondary image size experiment reports sales'
function source(text,hash='first',round=1){
 return {id:hash,round,url:'https://example.org/'+hash,status:'passages_located',hash,quotes:[{offset:0,text}]}
}
test('separate observations cannot combine into a single matched case',()=>{
 const result=plan(id,[source('Amazon India secondary image'),source('size sales','second')],[{}])
 assert.deepEqual(result.gaps,['dimensions','sales outcome'])
 assert.equal(result.tactic,'fill gaps')
})
test('duplicate pages, missing quotes and unsupported numbers cannot close gaps',()=>{
 for(const e of [{...source(seed),unsupportedNumbers:['50%']},{...source(seed),status:'needs_evidence'},source(seed,'old',2)]){
   const result=plan(id,[source('main image','old'),e],[{},{}])
   assert.equal(result.stalled,true)
   assert.ok(result.gaps.length)
 }
})
async function exercise(quote){
 const calls=[]
 const result=await investigate(pilots[1],'SECRET',async input=>{
   calls.push(input)
   const url='https://example.org/test'
   return {searches:1,urls:[url],answer:JSON.stringify({findings:[{url,quote,claim:'claim',limit:'limit'}],next:'SECRET switch to a new subject'})}
 },async()=>quote,undefined,true)
 return {calls,result}
}
test('three-round cap, immutable question and duplicate suppression',async()=>{
 const {calls,result}=await exercise('a main image unrelated to the question')
 assert.equal(calls.length,3)
 assert.ok(calls.every(s=>s.includes(result.investigation.objective)&&!s.includes('SECRET')))
 assert.match(calls[1],/Avoid example.org/)
 assert.equal(result.ledger.length,1)
 assert.equal(result.log[2].plan.tactic,'challenge')
 assert.equal(result.stop,'round_limit')
})
test('even lexical coverage requires a challenge and human review',async()=>{
 const {result,calls}=await exercise(seed)
 assert.equal(calls.length,2)
 assert.equal(result.stop,'candidate_needs_review')
 assert.equal(result.approved,false)
 assert.equal(result.caseStatus,'case_missing')
})
test('empty evidence switches tactics without removing required criteria',()=>{
 for(const b of pilots){
  const p=plan(b.episode,[],[{}])
  assert.equal(p.tactic,'switch sources')
  assert.deepEqual(p.gaps,plan(b.episode,[],[]).gaps)
 }
})
import rows from './loop-results.json' with {type:'json'}
import {review} from './loop-review.mjs'
test('frozen pilot keeps manual checks separate from the automated evidence',()=>{
 assert.equal(rows.flatMap(r=>r.sources).filter(s=>s.recheck==='stable').length,3)
 assert.ok(rows.every(r=>r.calls.length===3&&r.stop==='round_limit'&&!r.approved))
 assert.ok(rows[2].sources.every(s=>s.status==='inaccessible'))
 assert.match(review(rows,true),/Separate manual check/)
 assert.doesNotMatch(review(rows),/Separate manual check/)
 assert.equal(rows.flatMap(r=>r.calls).reduce((s,c)=>s+c.meter[4],0).toFixed(9),'0.103316505')
})
