import test from 'node:test'
import assert from 'node:assert/strict'
import {verify,task,reconcile} from './problem.mjs'
import {focused} from './decision-only.mjs'
import {mean,diagnostic} from './problem-results.mjs'
import {parse,prompt} from './release-audit.mjs'
import rows from './refinement-results.json' with {type:'json'}
import searches from './loop-results.json' with {type:'json'}
import data from './problem-results.json' with {type:'json'}
test('changed and missing passages stop the review',()=>{
 for(const terms of [[],[''],['one','missing']])assert.throws(()=>verify('one two',terms,'source'))
 assert.deepEqual(verify('one two',['two'],'source').offsets,[4])
})
test('separate objectives, no private note or exact decision-only promotion',()=>{
 const original=prompt(rows[0],searches[0])
 const b={episode:rows[0].episode,instructions:original.slice(0,original.lastIndexOf('\n')+1),packet:{
 primaryQuestion:'exact case target',private:'do not include',passages:[],customerProblem:{decision:'what next?',evidence:[{anchors:[]}]},supplement:{}}}
 assert.ok(task(b,'original').includes('exact case target'))
 assert.ok(task(b,'decision').includes('separateCaseObjective'))
 assert.doesNotMatch(focused(b),/exact case target|do not include/)
 assert.match(focused(b),/Set exact to false/)
 assert.throws(()=>task(b,'other'))
 assert.throws(()=>reconcile(b,'original',[]))
})
test('recompute archived grades from nine scores and reconcile all 18 calls',()=>{
 const receipts=new Set()
 for(const axis of ['original','decision','focused']){
  for(const r of data){
   const x=r.reviews[axis]
   assert.equal(x.approved,false)
   assert.equal(x.full,false)
   assert.equal(x.reviewers.length,2)
   const totals=x.reviewers.map(v=>parse(JSON.stringify(v)).total)
   assert.ok(Math.abs((totals[0]+totals[1])/2-x.score)<1e-8)
   for(const [i,[time,model,input,output,cost,status]] of x.meters.entries()){
    const [p,m,a,b]=x.usage[i]
    assert.deepEqual([model,input,output,status],[p+'/'+m,a,b,200])
    assert.ok(cost>0)
    receipts.add(time+model+input+output)
   }
  }
  assert.ok(Math.abs(5-diagnostic(data,axis).reduce((n,d)=>n+d.gap,0)-mean(data,axis))<1e-8)
 }
 assert.equal(receipts.size,18)
})
