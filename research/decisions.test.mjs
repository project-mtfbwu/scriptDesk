import test from 'node:test'
import assert from 'node:assert/strict'
import {reports,render} from './decision-preview.mjs'
import {collect} from './decisions.mjs'
import {recheck} from './decision-captures.mjs'
import {atoms,publicPacket,parse,validate} from './decision-grade.mjs'
import rows from './decision-results.json' with {type:'json'}
import reviews from './decision-review.json' with {type:'json'}
import pilots from './pilots.json' with {type:'json'}
test('fresh searches cannot inherit manual review when a page is missing',async()=>{
 const p=pilots.find(b=>b.channel==='PGS')
 const r=await collect(p,async()=>{throw Error('blocked')})
 assert.equal(r.findings.length,0)
 assert.equal(r.missing.length,3)
 assert.equal((await recheck(rows[0],async()=> 'changed')).captures.sources.length,0)
})
test('context changes block live evidence even with the same excerpt',async()=>{
 const r=await collect(pilots[0],async()=>rows[0].findings[0].quote)
 assert.equal(r.missing[0].reason,'context missing')
})
test('only scoped public fields enter the independent reviews',()=>{
 assert.equal(atoms(rows).length,9)
 assert.equal(parse('~~~json {"ok":true} ~~~').ok,true)
 rows.forEach((r,i)=>{
   assert.equal(publicPacket(r).revision,undefined)
   assert.equal(validate(r,reviews.reviews[i]).exact,false)
   assert.throws(()=>validate(r,{...reviews.reviews[i],checks:[]}))
 })
})
test('all three real reports stop before writing',()=>{
 assert.deepEqual(reports.map(w=>w.evidence.filter(e=>e.verified).length),[3,3,1])
 assert.ok(reports.every(w=>!w.input&&w.blockers.includes('full_benchmark_missing')))
 assert.equal(reports[2].caseMode,'not-required')
 assert.match(render(),/CTA and warm close/)
})
