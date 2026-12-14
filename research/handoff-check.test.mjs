import test from 'node:test'
import assert from 'node:assert/strict'
import {approval,validate,cards,dimensions,average,cost} from './handoff-check.mjs'
import {render} from './handoff-report.mjs'
import {packet,parse,combine} from './release-audit.mjs'
import decisions from './refinement-results.json' with {type:'json'}
import searches from './loop-results.json' with {type:'json'}
import qc from './editorial-qc.json' with {type:'json'}
import pack from './trial-pack.json' with {type:'json'}
test('checked decision hashes and QC approval do not release drafts',()=>{
 assert.equal(approval.approved,true)
 assert.equal(approval.writerRelease,false)
 assert.ok(cards.every(x=>x.proposalOnly&&x.audit.writerInput===null&&!x.audit.approved))
 assert.throws(()=>validate(qc[0],{...decisions[0],action:'new'},pack[0]))
})
test('all nine weights and both reviewers are required',()=>{
 assert.equal(dimensions.reduce((n,x)=>n+x.weight,0),100)
 assert.ok(Math.abs(5-dimensions.reduce((n,x)=>n+x.gap,0)-average)<1e-8)
 assert.throws(()=>parse(JSON.stringify({...pack[0].reviewers[0],scores:[]})))
 assert.throws(()=>combine(decisions[0],[{provider:'one'},{provider:'one'}]))
 assert.equal(cost.toFixed(9),'0.003703425')
 assert.deepEqual(pack.map(x=>x.readerMatches.length),[5,3,0])
})
test('no private inputs sent with public research',()=>{
 const s=JSON.stringify(packet({...decisions[0],sheet:'SECRET',profile:'SECRET'},{...searches[0],audience:'SECRET'}))
 assert.ok(!s.includes('SECRET'))
 assert.throws(()=>packet(decisions[0],searches[1]))
})
test('cues must map to actual evidence and approved beats and each KPI needs its rule',()=>{
 for(const [k,v] of [[0,'smoke'],[1,'E999']]){
  const x=structuredClone(qc[0]);x.blocks[0][k]=v
  assert.throws(()=>validate(x,decisions[0],pack[0]))
 }
 const x=structuredClone(qc[0]);delete x.metric.rule
 assert.throws(()=>validate(x,decisions[0],pack[0]))
 assert.match(render(),/2.39 \/ 5/)
})
