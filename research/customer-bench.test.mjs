import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {auditRun,expectedPrompts,parseReview,verifyFrozen} from './customer-bench.mjs'

const prefix='Rubric\n'
const topics=['F','A','P']
const baseline=topics.map(topic=>prefix+JSON.stringify({question:topic}))
const evidence=Object.fromEntries(topics.map(topic=>[topic,{source:topic,public:true}]))

test('preserves paired baseline text and only adds customer evidence',()=>{
 const prompts=expectedPrompts(prefix,baseline,evidence)
 assert.equal(prompts.length,6)
 for(const [i,topic] of topics.entries()){
  assert.equal(prompts[i*2].prompt,baseline[i])
  assert.deepEqual(JSON.parse(prompts[i*2+1].prompt.slice(prefix.length)),{question:topic,customerEvidence:evidence[topic]})
 }
 assert.throws(()=>expectedPrompts(prefix,baseline,{...evidence,P:{}}),/public evidence/)
})

test('checks all hashes and rejects unrelated text even when its hash is recorded',()=>{
 const dir=mkdtempSync(join(tmpdir(),'customer-bench-test-'))
 try{
  const expected=expectedPrompts(prefix,baseline,evidence)
  const digest=text=>createHash('sha256').update(text).digest('hex')
  const entries=expected.map(({topic,arm,prompt})=>{
   const id=randomUUID()
   writeFileSync(join(dir,id+'.txt'),prompt)
   return {id,topic,arm,sha256:digest(prompt)}
  })
  const ids=entries.map(entry=>entry.id)
  const manifest={version:1,entries,order:{openai:ids,anthropic:[...ids].reverse()}}
  const save=()=>writeFileSync(join(dir,'manifest.json'),JSON.stringify(manifest))
  save()
  assert.equal(verifyFrozen(dir,expected).byId.size,6)
  entries[0].sha256=digest('different text')
  save()
  assert.throws(()=>verifyFrozen(dir,expected),/prompt mismatch/)
  writeFileSync(join(dir,ids[0]+'.txt'),'different text')
  assert.throws(()=>verifyFrozen(dir,expected),/prompt mismatch/)
 }finally{
  rmSync(dir,{recursive:true,force:true})
 }
})

test('requires nine bounded integer scores, reasons, and the rubric response fields',()=>{
 const review={scores:Array.from({length:9},()=>[3,'Limited evidence']),critical:['Unproven conclusion'],exact:false,next:'Ask the buyer'}
 assert.deepEqual(parseReview(JSON.stringify(review)),review)
 for(const invalid of [{scores:review.scores.slice(1)},{scores:review.scores.with(0,[6,'reason'])},{scores:review.scores.with(0,[3,' '])},{critical:[42]},{exact:true},{next:''}]){
  assert.throws(()=>parseReview(JSON.stringify({...review,...invalid})),/Invalid reviewer response/)
 }
})


test('reconstructs complete results solely from the manifest and reviewed scores',()=>{
 const dir=mkdtempSync(join(tmpdir(),'customer-bench-audit-test-'))
 try{
  const entries=expectedPrompts(prefix,baseline,evidence).map(({topic,arm})=>({id:randomUUID(),topic,arm,sha256:'a'.repeat(64)}))
  writeFileSync(join(dir,'manifest.json'),JSON.stringify({version:1,entries}))
  for(const {id,sha256} of entries){
   const answer=JSON.stringify({scores:Array.from({length:9},()=>[3,'Limited evidence']),critical:[],exact:false,next:'Ask the buyer'})
   for(const [provider,model] of [['anthropic','claude-haiku-5.5'],['openai','gpt-6-luna']]){
    writeFileSync(join(dir,provider+'-'+id+'.json'),JSON.stringify({provider,model,sha256,answer,usage:{input_tokens:1000,output_tokens:1000},ignored:'Unexported provider data'}))
   }
  }
  const result=auditRun(dir)
  assert.equal(result.reviews.length,12)
  assert.equal(result.comparison.baseline.mean,3)
  assert.equal(result.topics.P.delta,0)
  assert.equal(result.reviews[0].sha256,'a'.repeat(64))
  assert.equal(JSON.stringify(result).includes('Unexported provider data'),false)
  assert.deepEqual(result.reviews[0].scores[0],[3,'Limited evidence'])
 }finally{
  rmSync(dir,{recursive:true,force:true})
 }
})
