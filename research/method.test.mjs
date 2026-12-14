import test from 'node:test'
import assert from 'node:assert/strict'
import {decideMethod} from './decision.mjs'
import {propose,renderMethod,applyObservation} from './method-builder.mjs'
import methods from './methods.json' with {type:'json'}
const p='PGS-101',a='OAS-801',f='OAS-109'
const amounts={cost:20000,due:4000,own:2500,award:17500,available:0}
test('all three reports pass the Worker cleaner and remain provisional',()=>{
  for(const id of [p,a,f]){
    const r=propose(id)
    assert.equal(r.revision,propose(id).revision)
    assert.equal(r.approved,false)
    assert.equal(r.pattern.status,'proposed')
    assert.equal(r.pattern.steps.length,3)
    assert.equal(r.pattern.cases.length,0)
    assert.equal(r.pattern.commercial.course_or_service,'')
    assert.ok(r.pattern.steps.every(s=>s.from==='ours'&&!s.evidence.length&&s.example.source==='illustration'))
    assert.ok(r.background.length)
    assert.match(renderMethod(r),/Worksheet/)
  }
})
test('a claim removed by the existing Worker guard fails the proposal',()=>{
  const m=structuredClone(methods[f])
  m.steps[0][0]='This will increase sales by 25%.'
  assert.throws(()=>propose(f,{},m),/blocked claim/)
})
test('no funding need or missing desire blocks the wrong method',()=>{
  assert.throws(()=>propose(p,{funding:'no'}))
  assert.throws(()=>propose(a,{desire:'absent'}))
})
test('a funded year can still leave a payment gap',()=>{
  const r=propose(p),d=applyObservation(r,amounts)
  assert.equal(d.revision,r.revision)
  assert.equal(d.decision.total,0)
  assert.equal(d.decision.early,1500)
  assert.equal(decideMethod(p,{...amounts,available:1500}).early,0)
})
test('overlapping shortfalls remain separate and missing values cannot become zero',()=>{
  const d=decideMethod(p,{...amounts,award:10000})
  assert.equal(d.total,7500)
  assert.equal(d.early,1500)
  assert.match(d.action,/Do not add/)
  for(const patch of [{cost:null},{own:-1},{available:18000},{due:20001},{award:''}])
    assert.throws(()=>decideMethod(p,{...amounts,...patch}))
})
test('accuracy precedes placement',()=>{
  assert.match(decideMethod(f,{accuracy:'wrong',visible:'no'}),/Correct/)
  assert.match(decideMethod(f,{accuracy:'correct',visible:'no'}),/placement/)
  assert.match(decideMethod(f,{accuracy:'correct',visible:'yes'}),/Keep/)
})
test('lack of traffic never implies an effect',()=>{
  assert.match(decideMethod(a,{problem:'size',eligible:'no'}),/Do not infer sales/)
  assert.match(decideMethod(a,{problem:'none',eligible:'yes'}),/Keep/)
  assert.throws(()=>decideMethod(a,{problem:'size'}))
})
