import test from 'node:test'
import assert from 'node:assert/strict'
import {inspect,capture,question} from './sourcing.mjs'
import {nextQuery} from './sourcing-followup.mjs'
import {rank} from './discovery.mjs'
import rows from './refinement-results.json' with {type:'json'}
import plans from './sourcing.json' with {type:'json'}
const plan=plans['OAS-109'],entry=plan.cases[1]
test('unreadable and altered text cannot support a lesson',async()=>{
 const changed=await inspect(plan,entry,async()=>entry[3].slice(1).join(' '))
 assert.equal(changed.status,'changed')
 assert.equal(changed.lesson,undefined)
 const failed=await capture(rows[0],async()=>{throw Error()})
 assert.equal(nextQuery(rows[0],failed),null)
 assert.ok(!question(rows[0],failed).includes(entry[5]))
})
test('same-source coverage never pools separate cases or passes to writer',async()=>{
 for(const d of rows){
  const p=plans[d.episode]
  const r=await capture(d,async url=>p.cases.find(x=>x[1]===url)[3].join(' '))
  assert.ok(r.cases.every(c=>c.missing.length&&c.status==='related'))
  assert.equal(r.approved,false)
  r.private='secretField'
  assert.ok(!question(d,r).includes('secretField'))
  assert.ok(nextQuery(d,r).includes(p.cases[0][0]))
  assert.throws(()=>question(d,{...r,decisionHash:'bad'}))
 }
 const full=await inspect(plan,[entry[0],entry[1],plan.criteria,entry[3]],async()=>entry[3].join(' '))
 assert.equal(full.status,'needs independent review')
})
test('exploration permits bounded opaque links and PDFs while preserving exclusions',()=>{
 const urls=['https://a.example.org/x.pdf','https://b.example.org/1','https://c.example.org/2','https://d.example.org/image?token=1','https://e.example.org/image']
 const skip=new Set([urls[4]])
 assert.equal(rank('OAS-801',urls,skip).length,0)
 assert.deepEqual(rank('OAS-801',urls,skip,true).map(x=>x.url),urls.slice(0,2))
})
