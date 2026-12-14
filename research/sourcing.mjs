import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {readiness} from './readiness.mjs'
import {canonical,hash,normalize} from './reader.mjs'
import {readDocument} from './pdf-reader.mjs'
import {prompt,parse,combine} from './release-audit.mjs'
import {decisionHash} from './writer-adapter.mjs'
import {native} from './providers.mjs'
import {getPlatformProxy} from 'wrangler'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import pilots from './pilots.json' with {type:'json'}
import plans from './sourcing.json' with {type:'json'}
import library from './case-library.json' with {type:'json'}
import rows from './refinement-results.json' with {type:'json'}
import searches from './loop-results.json' with {type:'json'}
import editorial from './editorial-qc.json' with {type:'json'}

export async function inspect(plan,entry,read=readDocument){
 const [name,raw,matched,anchors,limit,lesson]=entry
 const url=canonical(raw)
 if(!plan.criteria.length||!matched.every(x=>plan.criteria.includes(x))||!anchors.length||anchors.some(x=>!x.trim()))throw Error('Invalid source plan')
 const missing=plan.criteria.filter(x=>!matched.includes(x))
 const base={name,url,missing}
 try{
  const text=normalize(await read(url,AbortSignal.timeout(18000)))
  const offsets=anchors.map(a=>text.indexOf(normalize(a)))
  if(offsets.includes(-1))return {...base,status:'changed',absent:anchors.filter((_,i)=>offsets[i]<0)}
  return {...base,status:missing.length?'related':'needs independent review',matched,anchors,offsets,digest:hash(text),limit,lesson}
 }catch{return {...base,status:'unavailable'}}
}

export async function capture(d,read=readDocument){
 const card=context(pilots.find(p=>p.episode===d.episode))
 const audience=audiencePlan(card)
 if(audience.revision!==d.revision||audience.status!=='provisional')throw Error('Review audience')
 const plan=plans[d.episode]
 const seen=new Set()
 const cases=await Promise.all(plan.cases.map(entry=>{
  const known=library.find(x=>x.name===entry[0])
  const url=canonical(entry[1])
  if(seen.has(url)||known&&(known.episode!==d.episode||canonical(known.url)!==url))throw Error('Duplicate or mismatched source')
  seen.add(url)
  return inspect(plan,entry,read)
 }))
 const {metric,sourceNext,counter}=editorial.find(x=>x.episode===d.episode)
 return {episode:d.episode,decisionHash:decisionHash(d),checked:new Date().toISOString(),cases,
   role:plan.role,queries:plan.queries,metric,sourceNext,counter,approved:false}
}

export function question(d,row){
 if(d.episode!==row.episode||decisionHash(d)!==row.decisionHash)throw Error('Stale decision')
 const original=prompt(d,searches.find(s=>s.episode===d.episode))
 const i=original.lastIndexOf('\n')
 const packet=JSON.parse(original.slice(i+1))
 const related=row.cases.filter(c=>c.digest).map(({name,url,matched,missing,anchors,limit,lesson})=>({name,url,matched,missing,anchors,limit,lesson}))
 const supplement={calculation:d.episode==='OAS-109'?readiness({rate:2,lift:.5,daily:400,cost:0,margin:1,days:70}).split(' · ').slice(0,2).join(' · '):null,
  audienceHypothesis:row.role,additionalManualSearches:row.queries,related,
  costScope:'Original discovery only. Additional manual searches and reader follow-ups unmetered.',
  nextEvidence:row.sourceNext,stop:row.counter,measurementPlan:row.metric,
  scope:'No exact outcome asserted. Each related source is separate. Do not pool. Anchors are noncontiguous excerpts. Recommendations are hypotheses.',
  checks:d.episode==='PGS-101'?
   'Manual Oxford checks 14 Dec 2026, page list entries E003 “India” and “MSc Advanced Computer Science”, E002 “automatically be considered for a Clarendon scholarship”. Recheck all conditions for the individual. E001 intake 10 October 2027. E002 relevant December or January deadline. E003–6 Optiver eligible lists include India and MSc Advanced Computer Science. Example gap = max(0, due minus usable money). No actual deposit assumed.':
   'Binary example only. Per arm n = ceil((1.959964 sqrt(2p(1-p)) + 0.841621 sqrt(a(1-a)+b(1-b)))²/(b-a)²), a=.02 b=.025 p=(a+b)/2. Rounded z values approximate. Days = ceil(2n/400). Do not use a binary model for units per visitor.'}
 return original.slice(0,i+1)+JSON.stringify({...packet,supplement})
}
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2),{flag:'wx',mode:0o600})
if(import.meta.main){
 const [mode,path]=process.argv.slice(2)
 if(mode==='--live'){
  mkdirSync('runs',{recursive:true})
  const dir=mkdtempSync('runs/sourcing-')
  console.log(dir)
  const batch=await Promise.all(rows.map(d=>capture(d)))
  save(dir+'/sources.json',batch)
  console.log(batch.flatMap(x=>x.cases.map(c=>[c.name,c.status,c.absent])))
 }else if(mode==='--paid'){
  const batch=JSON.parse(readFileSync(path+'/sources.json'))
  const awaited=new Map((await Promise.all(rows.map(d=>capture(d)))).map(r=>[r.episode,r]))
  const tasks=rows.map(d=>{
   const row=batch.find(r=>r.episode===d.episode)
   if(row.cases.some(c=>!c.digest)||Date.now()-Date.parse(row.checked)>3600000)throw Error('Refresh public cases')
   const trusted=awaited.get(d.episode)
   if(JSON.stringify(trusted.cases)!==JSON.stringify(row.cases))throw Error('Source text or case review changed')
   const input=question(d,trusted)
   if(input.length>15000)throw Error('Review size')
   return {d,row:trusted,input}
  })
  const dir=mkdtempSync(path+'/audit-')
  console.log(dir)
  const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
  try{
   const jobs=[['anthropic','claude-haiku-5.5'],['openai','gpt-6-luna']].map(async([provider,model])=>{
    for(const {d,input} of tasks){
     const result=await native(proxy.env.AI,provider,model,input,false)
     save(dir+'/'+d.episode+'-'+provider+'.json',{provider,model,decisionHash:decisionHash(d),inputHash:hash(input),...result})
     console.log(d.episode,provider,parse(result.answer).total)
    }
   })
   for(const result of await Promise.allSettled(jobs))if(result.status==='rejected')throw result.reason
   const output=tasks.map(({d,row,input})=>{
    const reviews=['openai','anthropic'].map(p=>JSON.parse(readFileSync(dir+'/'+d.episode+'-'+p+'.json')))
    return {...row,...combine(d,reviews),inputHash:hash(input),usage:reviews.map(({provider,model,usage})=>[provider,model,usage.input_tokens,usage.output_tokens])}
   })
   save(dir+'/results.json',output)
  }finally{await proxy.dispose()}
 }else throw Error('Use --live or --paid runs/sourcing-…')
}
