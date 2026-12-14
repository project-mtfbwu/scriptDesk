import test from 'node:test'
import assert from 'node:assert/strict'
import {discover,rank,windowFor} from './discovery.mjs'
import {check,grade,evidence} from './paired.mjs'
import {mean,render} from './discovery-review.mjs'
import a from './paired-results.json' with {type:'json'}
import b from './paired-repeat.json' with {type:'json'}
test('bounded, distinct, no replay, query tokens or PDF',()=>{
 const urls=Array.from({length:25},(_,i)=>'https://blog'+i+'.example.org/furniture')
 const r=rank('OAS-109',[...urls,urls[2],urls[4]+'?token=abc',urls[1]+'.pdf','file:///furniture'],new Set([urls[0]]))
 assert.equal(r.length,10)
 assert.equal(new Set(r.map(x=>x.url)).size,10)
 assert.ok(r.every(x=>urls.slice(1).includes(x.url)))
})
test('duplicate captures and weak pages excluded',async()=>{
 const r=await discover('OAS-801',['https://example.org/image','https://example.org/image2'],new Set(),async()=> 'secondary image size')
 assert.deepEqual(r.map(x=>x.status),['lead','duplicate'])
 assert.equal(windowFor('PGS-101','Oxford'),null)
})
test('exclude social posts and private fields',()=>{
 const r=evidence({episode:'x',private:'hidden',sources:[]},{episode:'x',rows:[{status:'lead',hostname:'www.linkedin.com'}]})
 assert.deepEqual(r,[[],[]])
})
test('invalid quotes, invented IDs and missing grades fail',()=>{
 const x={gap:'missing',action:'test',guardrail:'check',facts:[{source:0,quote:'one two three four five',claim:'abc'}]}
 assert.throws(()=>check([],x))
 assert.throws(()=>check([{text:'one two three four'}],x))
 assert.throws(()=>grade({support:3}))
})
test('two orders, metered calls, no exact-case approval',()=>{
 const calls=[a,b].flatMap(rs=>rs.flatMap(r=>r.arms.flatMap(x=>x.bills)))
 assert.equal(new Set(calls.map(x=>x[0])).size,24)
 assert.equal(calls.reduce((n,x)=>n+x[4],0).toFixed(7),'0.0059459')
 for(const [i,r] of a.entries()){
  assert.deepEqual(r.order,[...b[i].order].reverse())
  assert.deepEqual(r.pages,b[i].pages)
  assert.ok([r,b[i]].every(row=>!row.approved&&row.arms.every(x=>!x.review.exact)))
 }
 assert.equal(mean([a,b],2,1,'discovery'),0)
 assert.match(render([a,b]),/Amazon India/)
})
