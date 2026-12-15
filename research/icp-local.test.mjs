import test from 'node:test'
import assert from 'node:assert/strict'
import {fields,profile,route,material} from './icp-local.mjs'
import pilots from './pilots.json' with {type:'json'}
import channels from './channels.json' with {type:'json'}
import sheets from './sheets.json' with {type:'json'}
const source=()=>({channels:Object.fromEntries(['OAS','PGS'].map(k=>[k,{northStar:channels[k].northStar,icp:['PRIVATE_OWNER','PRIVATE_SELLER'],message:'Private message'}])),sheets:Object.fromEntries([1,2].map(i=>[i,{id:i,...structuredClone(sheets[i])}])),local:pilots.map(b=>({key:b.episode,title:b.episode==='OAS-801'?b.headline:'Other topic'}))})
test('preserve every ICP slot and keep absent fields unknown',()=>{
 assert.equal(new Set(fields.map(x=>x.key)).size,30)
 const cards=pilots.map(b=>profile(b,source()))
 assert.deepEqual(cards.map(c=>c.slots.filter(x=>x.value).length),[13,20,7])
 assert.deepEqual(cards.map(c=>c.localMatch),[false,true,false])
 assert.equal(cards[2].plan.roles.payer,null)
 for(const c of cards){
  assert.equal(c.approved,false)
  assert.equal(c.direction.offer,null)
  assert.ok(!JSON.stringify(material(c,false)).includes(c.segment))
  assert.ok(material(c,true).profileFields.length)
 }
})
test('reject stale sheet, channel, episode or incoming persona',()=>{
 for(const change of [s=>s.channels.OAS.northStar='wrong',s=>s.sheets[1].fields.icp.status='verified',s=>s.local[1].title='wrong']){
  const s=source()
  change(s)
  assert.throws(()=>profile(pilots[1],s))
 }
 assert.throws(()=>route({...pilots[0],payer:'Changed'}))
 assert.throws(()=>route(pilots[1],{condition:'hidden'}))
})
test('desire absent suppresses research, pain and offers',()=>{
 for(const b of pilots){
 const r=route(b,{desire:'absent'})
 assert.deepEqual([r.pain,r.question,r.offer],[null,null,null])
 }
})
test('different constraints change the decision before research',()=>{
 const [f,a,p]=pilots
 assert.match(route(f,{condition:'conflict'}).next,/dispatch/)
 assert.match(route(f,{condition:'clear'}).next,/Skip/)
 assert.match(route(a,{condition:'mismatch'}).next,/stock/)
 assert.match(route(a,{condition:'lowTraffic'}).next,/comprehension only/)
 assert.equal(route(p,{funding:'no'}).pain,null)
 assert.match(route(p,{funding:'yes',priorMasters:'yes'}).next,/Exclude Felix/)
 assert.match(route(p,{funding:'yes',priorMasters:'no'}).next,/residence/)
})
test('private roles and questions stay out of routed public queries',()=>{
 for(const b of pilots){
  const card=profile(b,source())
  const queries=Object.keys(card.paths).filter(k=>!['inactive','unknown'].includes(k)&&b.channel==='OAS').map(condition=>route(b,{condition}).question)
  assert.equal(new Set(queries).size,queries.length)
  for(const q of queries)assert.ok(q&&!q.includes(card.segment)&&!q.includes(card.title))
 }
})
