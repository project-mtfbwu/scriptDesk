import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger,branches,followups} from './core.mjs'
import {check,consensus} from './core-support.mjs'
import rows from './core-results.json' with {type:'json'}
import {parse} from './release-audit.mjs'
test('every claim has an investigation and cannot borrow a missing source',()=>{
 const claims=[{id:'A'}]
 for(const trace of [[],[['question','query','B']]])assert.throws(()=>branches(trace,claims))
 assert.throws(()=>branches([['why','search','A']],claims.concat(claims)))
})
test('manual evidence does not receive a machine receipt, duplicate pages read once',async()=>{
 let n=0
 const plan={claims:['A','B','C'].map(id=>[id,'voice','https://example.org/','claim',['proof'],'limit',id==='C'?'manual':'reader']),trace:[['why','query','A B C']]}
 const result=await ledger({},plan,async()=>{n++;return 'proof'})
 assert.equal(n,1)
 assert.equal(result.receipts.length,2)
 await assert.rejects(ledger({},plan,async()=>'changed'))
})
test('follow-ups narrow with depth and exclude repeats or resolved questions',()=>{
 const input=['a','b','A','c','d','e'].map(question=>({question,resolved:question==='b'}))
 assert.deepEqual(followups(input),['a','c'])
 assert.deepEqual(followups(input,2),['a'])
 assert.throws(()=>followups(input,4))
})
test('reject malformed, incomplete and changed reviews',()=>{
 const claims=[{id:'A'}]
 assert.throws(()=>check(claims,'[]'))
 assert.throws(()=>check(claims,'[["B","supported","yes"]]'))
 assert.throws(()=>consensus(claims,[]))
 assert.equal(check(claims,'[["A","partial","limited"]]</final>')[0][1],'partial')
})
test('all 30 calls accounted for and no release authority',()=>{
 const seen=new Set()
 for(const r of rows){
 for(const a of ['control','first','revision']){
 const x=r[a]
 assert.equal(x.approved,false)
 assert.ok(Math.abs(x.score-x.reviewers.reduce((n,v)=>n+parse(JSON.stringify(v)).total/2,0))<1e-6)
 for(const c of x.support??[])assert.equal(c.status==='supported',c.votes.every(v=>v[0]==='supported'))
 }
 for(const m of r.meters)seen.add(JSON.stringify(m))
 }
 assert.equal(seen.size,30)
})
