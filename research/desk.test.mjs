import test from 'node:test'
import assert from 'node:assert/strict'
import {investigate,context,replay} from './desk.mjs'
import {canonical,publicIP,readable} from './reader.mjs'
import {parseClaude,parseOpenAI} from './providers.mjs'
import pilots from './pilots.json' with {type:'json'}
const b=pilots[0], url=b.rounds[0].url
const quote='this is a short passage for testing'
const fake=async()=>({searches:1,urls:[url],answer:JSON.stringify({findings:[
  {url,quote,claim:'provisional',limit:'test'},
  {url:'https://other.org/',quote,claim:'invented',limit:'test'}],next:'which device?'})})
test('missing desire and cross-channel sheets block spend',async()=>{
  const sheet=structuredClone(context(b).sheet)
  sheet.fields.human_desires.value=''
  for(const brief of [{...b,customSheet:sheet},{...b,sheet:'masters'},{...b,channel:'Nilmek'}])
    await assert.rejects(investigate(brief,'question',fake),/needs_icp/)
})
test('private addresses and non-web destinations blocked',()=>{
  for(const u of ['file:///etc/passwd','https://127.1','https://[::1]','https://a:b@test.org/','https://test.org:9000/'])
    assert.throws(()=>canonical(u))
  for(const ip of ['127.0.0.1','169.254.169.254','10.0.0.1','192.168.1.1','100.64.2.1']) assert.throws(()=>publicIP(ip))
  assert.equal(canonical('https://test.org/?utm_source=a#part'),'https://test.org/')
  assert.equal(readable('<script>malicious</script> text'),'text')
})
test('follow-up linked, unconsulted URL rejected, duplicate ignored, no automatic approval',async()=>{
  const r=await investigate(b,'question',async input=>{
    assert.ok(!input.includes(b.headline))
    return fake()
  },async()=>quote)
  assert.deepEqual(r.log[1].parent.evidence,['E1'])
  assert.equal(r.ledger.length,1)
  assert.equal(r.approved,false)
  assert.equal(r.caseStatus,'case_missing')
})
test('snippet, missing quote and failed fetch cannot support claim',async()=>{
  for(const read of [async()=>'',async()=>{throw Error('403')}]){
    const r=await investigate(b,'question',fake,read)
    assert.ok(!r.ledger[0].claim)
    assert.deepEqual(r.log[1].parent.evidence,[])
  }
  const r=await replay(b,async()=>{throw Error('403')})
  assert.ok(r.log[1].blocked)
})
test('cancellation and ambiguous failures stop new calls',async()=>{
  const r=await investigate(b,'x',fake,null,AbortSignal.abort())
  assert.equal(r.log.length,0)
  const f=await investigate(b,'x',async()=>{throw Error('timeout')})
  assert.equal(f.log.length,1)
  assert.equal(f.status,'needs_review')
})
test('native tool formats keep citations separate from search usage',()=>{
  const a=parseOpenAI({output:[{content:[{annotations:[{url}]}]},{type:'web_search_call',action:{sources:[{url}]}}]})
  assert.deepEqual(a.urls,[url])
  assert.equal(a.searches,1)
  assert.equal(parseClaude({content:[]}).searches,null)
})
test('finding a phrase does not clear an unrelated outcome',async()=>{
  const {inspect}=await import('./check.mjs')
  const r=await inspect({url,quotes:[quote],claim:'revenue rose 19%'},null,async()=>quote)
  assert.deepEqual(r.unsupportedNumbers,['19%'])
  assert.equal(r.allowedWording,null)
})
test('additional passages have real offsets and a changed capture blocks comparison',async()=>{
  const {passages,expand}=await import('./expand.mjs')
  const text='A heading. The desktop change improved orders 14%. Mobile was inconclusive.'
  const selected=passages(text,'desktop improved 14% while mobile was inconclusive','A heading.')
  assert.equal(selected.length,3)
  assert.ok(selected.every(q=>text.slice(q.offset,q.offset+q.text.length)===q.text))
  await assert.rejects(expand({ledger:[{url,status:'passages_located',hash:'changed'}]},async()=>text),/source changed/)
})
test('paired pilot cost, provider coverage and evidence counts reconcile',async()=>{
  const {default:data}=await import('./benchmark.json',{with:{type:'json'}})
  assert.equal(data.runs.length,6)
  for(const b of pilots){
    const runs=data.runs.filter(r=>r.episode===b.episode)
    assert.deepEqual(new Set(runs.map(r=>r.provider)),new Set(['openai','claude']))
    assert.ok(runs.every(r=>r.inputHash===context(b).revision))
  }
  assert.equal(data.runs.reduce((n,r)=>n+r.usd,0).toFixed(6),'0.135106')
  assert.equal(data.runs.flatMap(r=>r.evidence).filter(e=>e.status==='passages_located').length,4)
})
test('a named business, policy or wrong intervention cannot clear the outcome gate',async()=>{
  const {assessCase}=await import('./desk.mjs')
  const c={name:'Example',type:'implementation',evidenceId:'E1',reviewed:true,
    scores:[3,3,3,3],intervention:'delivery FAQ',outcome:'sales',limitations:'one site'}
  const ledger=[{id:'E1',status:'passages_located'}]
  assert.equal(assessCase(c,ledger),'implementation_only')
  assert.equal(assessCase({...c,type:'measured',scores:[1,3,3,3]},ledger),'related_only')
  assert.equal(assessCase({...c,type:'controlled'},[]),'unverified')
  assert.equal(assessCase({...c,type:'controlled'},ledger),'candidate_for_founder')
})
test('Gateway charges include probes and both reviewer calls',async()=>{
  const {default:g}=await import('./gateway.json',{with:{type:'json'}})
  assert.equal(g.rows.reduce((s,row)=>s+row[4],0).toFixed(6),'0.184197')
  assert.equal(g.rows.filter(r=>r[5]===400).length,2)
})
