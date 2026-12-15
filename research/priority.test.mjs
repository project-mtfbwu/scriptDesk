import {createHash} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {priorities,starterSheets,decisionQuestions,withDecisionQuestions,decisionRules} from '../src/icp-priorities.ts'
import {perspective} from './audience-why.mjs'
// The Worker uses extensionless TypeScript imports. Resolve only its local sources for Node.
const hooks=registerHooks({resolve(s,c,next){
 if(c.parentURL?.startsWith(new URL('../src/',import.meta.url).href)&&/^\.\/[\w-]+$/.test(s))return next(s+'.ts',c)
 return next(s,c)
}})
const {saveSheet,listSheets}=await import('../src/icp.ts')
hooks.deregister()
for(const channel of ['OAS','PGS']){
 test(channel+' priorities have distinct decisions and keep evidence provisional',()=>{
  const items=priorities(channel)
  assert.equal(items.length,10)
  for(const k of ['name','why','ask','action','measure','stop'])assert.equal(new Set(items.map(p=>p[k])).size,10)
  for(const p of items){
   const {account,...original}=p
   assert.equal(Object.values(original).filter(Boolean).length,p.pilot?17:16)
   assert.ok(p.ask.endsWith('?'))
   assert.ok(p.account.probe.endsWith('?'))
   assert.equal(new URL(p.account.url).protocol,'https:')
   assert.ok(p.account.quote.split(/\s+/).length<=25)
   assert.ok(p.account.limit && p.account.action && p.account.reason)
   if(p.pilot)assert.ok(perspective(p.pilot).sources.length)
  }
  assert.ok(decisionRules(channel).includes('hypotheses'))
 })
 test(channel+' starters, custom adds and updates through sheet storage',async()=>{
  const db=new DatabaseSync(':memory:')
  try {
   db.exec("CREATE TABLE channels(key TEXT PRIMARY KEY); INSERT INTO channels VALUES ('OAS'),('PGS')")
   for(const name of ['0013_icp_sheets','0014_icp_research'])db.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'))
   const env={DB:{prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}}}}}}
   for(const s of starterSheets(channel)){
    const row=await saveSheet(env,channel,s)
    assert.deepEqual(row.fields,s.fields)
    assert.equal(row.questions.length,7)
    assert.ok(Object.values(row.fields).every(f=>f.status==='hypothesis'))
    assert.equal(!!row.fields.their_customers,channel==='OAS')
   }
   const custom=await saveSheet(env,channel,{name:'Custom',questions:['Existing?']})
   assert.deepEqual(custom.questions,['Existing?',...decisionQuestions(channel)])
   assert.deepEqual(withDecisionQuestions(channel,custom.questions),custom.questions)
   const edited=await saveSheet(env,channel,{...custom,questions:['Keep this']})
   assert.deepEqual(edited.questions,['Keep this'])
   assert.equal((await listSheets(env,channel)).length,11)
  } finally {db.close()}
 })
}
test('three distinct pilots only and no Nilmek starters',()=>{
 assert.deepEqual(['OAS','PGS'].flatMap(ch=>priorities(ch).map(p=>p.pilot).filter(Boolean)).sort(),['OAS-109','OAS-801','PGS-101'])
 assert.deepEqual(starterSheets('Nilmek'),[])
 assert.equal(decisionRules('Nilmek'),'')
})

test('benchmarks match all three inputs and flagged comparisons have distinct sources',()=>{
 const data=name=>JSON.parse(readFileSync(new URL('./priority-'+name+'.json',import.meta.url)))
 const sources=new Set()
 const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
 const comparisons=data('comparisons'),first=data('first-accounts')
 for(const channel of ['OAS','PGS'])for(const [i,p] of priorities(channel).entries()){
  const id=channel+(i+1),{account,...base}=p
  sources.add(account.url)
  for(const [arm,input] of [['baseline',base],['updated',{...base,account:first[id]}],['retest',p]]){
   const row=data(arm).find(r=>r.id===id)
   assert.equal(row.hash,digest(input))
   assert.equal(row.score,Object.values(row.checks).filter(Boolean).length)
   if(arm==='retest' && row.score<5) sources.add(comparisons[id].url)
  }
 }
 assert.equal(sources.size,26)
})
