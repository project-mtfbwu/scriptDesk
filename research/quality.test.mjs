import test from 'node:test'
import assert from 'node:assert/strict'
import {readiness} from './readiness.mjs'
import {build} from './quality.mjs'
import before from './decision-results.json' with {type:'json'}
import after from './quality-results.json' with {type:'json'}
import grades from './quality-grades.json' with {type:'json'}
import {previewWriter} from './writer-adapter.mjs'
import pilots from './pilots.json' with {type:'json'}
import baseline from './loop-results.json' with {type:'json'}
test('no silent manual or stale evidence reuse',async()=>{
 for(const r of before){
  const p=await build(r,async()=>{throw Error('blocked')})
  assert.equal(p.findings.length,0)
  assert.ok(p.missing.length)
 }
 await assert.rejects(build({...before[0],revision:'old'}),/Stale/)
})
test('preserves original targets, no invented approvals',()=>{
 for(const [i,r] of after.entries()){
  assert.equal(r.objective,before[i].objective)
  assert.equal(r.question,before[i].question)
  assert.equal(r.exact,false)
  assert.equal(previewWriter({brief:pilots[i],decision:r,baseline:baseline[i]}).input,null)
  assert.ok(r.findings.every(f=>f.provenance==='manual'?f.offset===null:f.offset>=0))
 }
})
test('complete metered comparisons from two providers in both orders',()=>{
 assert.equal(new Set(grades.map(g=>g.meter[0])).size,12)
 for(const r of after)assert.equal(new Set(grades.filter(g=>g.episode===r.episode).map(g=>g.model+g.reverse)).size,4)
 assert.equal(grades.reduce((n,x)=>n+x.before.score,0),30)
 assert.equal(grades.reduce((n,x)=>n+x.after.score,0),50)
})
test('independent visitor requirement, break-even and invalid inputs',()=>{
 const x={daily:400,rate:2,lift:0.5,cost:3000,margin:500,days:30}
 assert.match(readiness(x),/13,809 visitors per arm · 70 days · 6 extra/)
 assert.match(readiness({...x,daily:2000}),/feasible/)
 for(const patch of [{rate:0},{lift:99},{daily:NaN},{margin:0}])assert.throws(()=>readiness({...x,...patch}))
})
test('later award cannot cover earlier payment',()=>{
 const x={due:4000,cash:2500,confirmed:5000,early:0}
 assert.match(readiness(x),/1,500/)
 assert.match(readiness({...x,early:1500}),/covered/)
 assert.throws(()=>readiness({...x,early:6000}))
})
