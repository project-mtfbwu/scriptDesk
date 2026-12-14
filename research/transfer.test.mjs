import assert from 'node:assert/strict'
import test from 'node:test'
import {extract,recovery} from './recovery.mjs'
import {score,inspectWriter,render} from './transfer-qc.mjs'
import {fresh,synthesisPrompt} from './transfer.mjs'
import {revise} from './revision-pass.mjs'
import report from './transfer-results.json' with {type:'json'}
import original from './quality-results.json' with {type:'json'}
import next from './refinement-results.json' with {type:'json'}
test('pilot question and case gates stay fixed',()=>{
 next.forEach((r,i)=>{
  assert.equal(r.objective,original[i].objective)
  assert.equal(r.question,original[i].question)
  assert.ok(!r.approved&&!r.exact)
 })
 assert.ok(inspectWriter().every(w=>w.blockers.includes('full_benchmark_missing')))
})
test('complete balanced grading and metering',()=>{
 assert.equal(report.meter.length,new Set(report.meter.map(x=>x[0])).size)
 assert.equal(score(report.pilots),55/12)
 assert.equal(score(report.topics),52/12)
 assert.equal(score([{grades:report.pilots[0].grades.slice(1)}]),null)
})
test('fresh inputs use the same channels but preserve no old answers',()=>{
 for(const [i,r] of report.topics.entries()){
  const b=fresh(i)
  assert.equal(b.objective,r.after.question)
  assert.ok(!b.rounds)
  assert.ok(!r.approved)
  assert.ok(r.after.findings.length)
  assert.ok(!revise({...r.after,profile:'PRIVATE'}).includes('PRIVATE'))
  assert.ok(!synthesisPrompt(b.objective,[]).includes(b.solution))
 }
})
test('ignore PDF contents tables and reject unrelated domains for Oxford',async()=>{
 assert.equal(extract(1,'Table of contents: title item package quantity'),null)
 const r=await recovery(2,{log:[{trace:{urls:['https://other.com/oxford','https://www.maths.ox.ac.uk/faq']}}]},async url=>{
  assert.match(url,/maths/)
  return 'Two references received before the deadline'
 })
 assert.equal(r.checked.length,1)
 assert.equal(r.found[0].offset,0)
})
test('untrusted answers render as text',()=>{
 const copy=structuredClone(report)
 copy.topics[0].after.action='<script>alert(1)</script>'
 assert.match(render(copy),/&lt;script&gt;alert/)
})
import audit from './transfer-revision.json' with {type:'json'}
import {holdReason,selectDraft} from './transfer-gate.mjs'
test('reviewer preference cannot authorize invented reference fees',()=>{
 const first=report.topics[2].after,second=audit.rerun[2].answer
 assert.equal(score(audit.rerun),50/12)
 assert.equal(holdReason(first),null)
 assert.match(holdReason(second),/Unsupported/)
 assert.equal(selectDraft(first,second).answer,first)
 assert.equal(selectDraft(null,second).answer,null)
 assert.ok(!render(report).includes('expedited-submission'))
})
