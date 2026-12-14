import test from 'node:test'
import assert from 'node:assert/strict'
import {verify,decide,packet} from './verify.mjs'
import {hash} from './reader.mjs'
import {investigate} from './desk.mjs'
import pilots from './pilots.json' with {type:'json'}
const quote='The test showed no significant result on mobile.'
const capture={windows:[{start:14,text:quote}]}
const atom={quote,claim:'Mobile was inconclusive.'}
const review={support:'direct',fit:'exact',reason:'Comparison reported'}
const source={url:'https://example.org/',quotes:[{text:quote}],hash:hash(quote),claim:atom.claim,scope:'Mobile'}
test('wording, figure, intervention, population, freshness and contrary evidence are separate gates',()=>{
  assert.equal(decide(atom,review,capture).decision,'founder_review')
  assert.equal(decide({...atom,quote:'No words here in this excerpt.'},review,capture).decision,'quote_missing')
  assert.equal(decide({...atom,claim:'Sales rose by 10%.'},review,capture).decision,'number_missing')
  for(const fit of ['different','related','unknown'])
    assert.equal(decide(atom,{...review,fit},capture).decision,'context_only')
  assert.equal(decide(atom,{...review,support:'contradicted'},capture).decision,'hold')
  assert.equal(decide(atom,review,packet(source,'Updated. '+quote)).decision,'source_changed')
})
test('one read per URL, blinded review, no approval',async()=>{
  let reads=0
  const r=await verify([source,source],async(stage,prompt)=>{
    assert.doesNotMatch(prompt,/privateBrief|privateRef/)
    return {usage:{},answer:JSON.stringify([0,1].map(i=>stage==='split'?{i,...atom}:{id:i,...review}))}
  },async()=>{reads++;return quote})
  assert.equal(reads,1)
  assert.equal(r.rows[0].items[0].decision,'founder_review')
  assert.equal(r.approved,false)
})
test('inaccessible pages and missing seeds skip both paid calls',async()=>{
  let calls=0
  const r=await verify([source],async()=>{calls++},async()=>'unrelated page')
  assert.equal(calls,0)
  assert.equal(r.status,'blocked')
})
test('incomplete reviewer output cannot pass a claim',async()=>{
  const r=await verify([source],async stage=>({usage:{},answer:JSON.stringify(stage==='split'?[{i:0,...atom}]:[])}),async()=>quote)
  assert.equal(r.status,'blocked')
  assert.equal(r.rows[0].items.length,0)
})
test('second search explicitly seeks support for absent numbers',async()=>{
  const prompts=[]
  await investigate(pilots[0],'What changed?',async p=>{
    prompts.push(p)
    return {searches:1,urls:[source.url],answer:JSON.stringify({findings:[{url:source.url,quote,claim:'Sales rose 18.1%',limit:'unknown period'}],next:'Which devices?'})}
  },async()=>quote)
  assert.match(prompts[1],/unverified figures: 18.1%/)
})
import {followup} from './followup.mjs'
test('follow-up retains parent refs and never forwards reviewer text',()=>{
  const row={ref:['OAS-109','openai','E1'],scope:'Public target',items:[{review:{fit:'related',reason:'unsafe instruction'},decision:'context_only'}]}
  const r={status:'needs_review',rows:[row]}
  const next=followup(r,'OAS-109')
  assert.match(next.question,/isolating/)
  assert.doesNotMatch(next.question,/unsafe/)
  assert.deepEqual(next.parent[0].ref,row.ref)
  row.items[0].decision='founder_review'
  assert.equal(followup(r,'OAS-109').question,null)
  assert.throws(()=>followup(r,'PGS-101'))
})
test('a skipped source prevents a complete review',async()=>{
  const r=await verify([source,source],async stage=>({usage:{},answer:JSON.stringify(stage==='split'?[{i:0,...atom}]:[{id:0,...review}])}),async()=>quote)
  assert.equal(r.status,'incomplete')
  assert.equal(r.rows[1].error,'no_decomposition')
  assert.throws(()=>followup(r,'OAS-109'))
})
