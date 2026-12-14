import test from 'node:test'
import assert from 'node:assert/strict'
import data from './repeat.json' with {type:'json'}
import {score,report} from './benchmark-review.mjs'
import {blind,validate} from './blind.mjs'
test('same questions, full review and no invented sources',()=>{
  for(const r of data.rows){
    assert.equal(validate(r,r.assessment).approved,false)
    assert.equal(r.assessment.exact,false)
    const bad=structuredClone(r.assessment)
    bad.facts[0].id='E999'
    assert.throws(()=>validate(r,bad))
    assert.equal(r.rounds[0].question,r.question)
  }
})
test('provider and private context do not enter the grader',()=>{
  const r=data.rows[0]
  const packet=blind({card:{brief:{episode:r.episode,secret:'PRIVATE'}},audience:{name:'PRIVATE'},hunting:true,
    log:r.rounds.map(x=>({...x,trace:'PRIVATE',provisional:x})),ledger:[]})
  assert.ok(!JSON.stringify(packet).includes('PRIVATE'))
})
test('partial weights and observed expenditure',()=>{
  assert.throws(()=>score([5]))
  assert.equal(score(Array(7).fill(5)),5)
  const calls=data.rows.flatMap(r=>r.calls).concat(data.shared)
  assert.equal(new Set(calls.map(x=>x[0])).size,12)
  assert.equal(calls.reduce((s,x)=>s+x[4],0).toFixed(8),'0.07410777')
  assert.deepEqual(data.rows.map(r=>score(r.assessment.scores).toFixed(2)),['1.94','2.24','1.88'])
})
test('report retains blocked claims, missing baseline and changed page',()=>{
  assert.equal(data.rows[1].original,null)
  assert.equal(data.rows.flatMap(r=>r.sources).length,5)
  const html=report()
  for(const t of ['page changed','quote_missing','number_missing','No historical run'])assert.ok(html.includes(t))
})
