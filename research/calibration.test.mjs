import test from 'node:test'
import assert from 'node:assert/strict'
import {calibrate,inspectHook,reference} from './calibration.mjs'
import {preview} from './preview.mjs'
import pilots from './pilots.json' with {type:'json'}
test('OAS research stays separate from writer and other channels',()=>{
  for(const b of pilots){
    if(b.channel!=='OAS'){assert.throws(()=>calibrate(b.episode));continue}
    const r=calibrate(b.episode)
    assert.equal(r.headline,b.headline)
    assert.equal(r.scope,b.solution)
    assert.equal(r.writerEnabled,false)
    assert.equal(r.caseStatus,'case_missing')
    assert.deepEqual(r.hook.issues,[])
    assert.ok(r.background.some(c=>r.proofLimit.includes(c.name)))
  }
  assert.throws(()=>calibrate('Nilmek'))
})
test('floor charges stay distinct from dates, size from package contents',()=>{
  assert.match(calibrate('OAS-109').action,/third-floor/)
  assert.match(calibrate('OAS-109').adjacent.priorGap,/finish/)
  assert.match(calibrate('OAS-801').action,/dimensions/)
})
test('screen both speakers without editing founder words',()=>{
  const narrator='Do you sell on Amazon?',founder='This will increase sales by 30%.'
  const r=inspectHook('Amazon',{narrator,founder})
  assert.equal(r.workerPickable,true)
  assert.deepEqual(r.issues,['Unsupported founder claim'])
  assert.equal(r.original.founder,founder)
  assert.ok(inspectHook('Amazon',{narrator:founder,founder:narrator}).issues.includes('Worker blocked opening'))
  assert.ok(inspectHook('Amazon',{narrator,founder:'First line.\nSecond line.'}).issues.includes('Extra line'))
})
test('replay actual Amazon rehearsal and show both proposals',async()=>{
  const h=await reference(),html=await preview()
  assert.match(h.original.founder,/Let's go!/)
  assert.ok(html.includes(h.original.founder))
  for(const id of ['OAS-109','OAS-801']) assert.ok(html.includes(calibrate(id).headline))
})
