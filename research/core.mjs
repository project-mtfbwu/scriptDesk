import revised from './core-revision.json' with {type:'json'}
import plans from './core-plans.json' with {type:'json'}
import prior from './problem-results.json' with {type:'json'}
import rows from './refinement-results.json' with {type:'json'}
import {focused} from './decision-only.mjs'
import {build,verify} from './problem.mjs'
import {canonical,openPage,hash,normalize} from './reader.mjs'
import {parse,combine} from './release-audit.mjs'
import {decisionHash} from './writer-adapter.mjs'
import {native} from './providers.mjs'
import {getPlatformProxy} from 'wrangler'
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
export function branches(trace,claims){
 const ids=new Set(claims.map(c=>c.id)),covered=new Set()
 if(ids.size!==claims.length||!ids.size)throw Error('Duplicate or missing claim')
 const paths=trace.map(([question,search,refs])=>{
  const links=refs.split(' ').map(id=>{
   if(!ids.has(id))throw Error('Unbound source')
   covered.add(id)
   return id
  })
  return {question,search,links}
 })
 if(covered.size!==ids.size)throw Error('Untraced claim')
 return paths
}
export function followups(open,depth=1){
 if(!Number.isInteger(depth)||depth<0||depth>3)throw Error('Depth limit')
 const seen=new Set()
 return open.filter(x=>{
  const key=normalize(x.question).toLowerCase()
  if(seen.has(key)||!key||x.resolved)return false
  seen.add(key)
  return true
 }).slice(0,Math.ceil(4/2**depth)).map(x=>x.question)
}
export async function ledger(row,plan,read=openPage){
 const pages=new Map(),claims=[],receipts=[]
 for(const [id,kind,ref,claim,anchors,limit,mode='reader'] of plan.claims){
  const url=canonical(/^P\d+$/.test(ref)?row.problem.evidence[+ref.slice(1)].url:ref.startsWith('E')?row.passages.find(f=>f.id===ref).url:ref)
  if(!claim||!limit||!anchors.length||anchors.some(x=>!x.trim())||!['reader','manual'].includes(mode))throw Error('Missing evidence')
  if(mode==='reader'){
   if(!pages.has(url))pages.set(url,normalize(await read(url,AbortSignal.timeout(15000))))
   receipts.push({id,...verify(pages.get(url),anchors,url)})
  }
  claims.push({id,kind,url,claim,anchors,limit,mode})
 }
 const trace=branches(plan.trace,claims)
 const missing=claims.filter(c=>c.mode==='manual').map(c=>({question:'Check original passage at '+c.url}))
 return {claims,trace,receipts,next:followups(missing),checked:new Date().toISOString()}
}
export async function prepare(d,revision=false){
 const row=prior.find(r=>r.episode===d.episode)
 const b=await build(d) // loads the local audience and channel before the reader
 const control=focused(b)
 if(hash(control)!==row.reviews.focused.inputHash)throw Error('Control drift')
 const plan=(revision?revised:plans)[d.episode]
 const evidence=await ledger(row,plan)
 const {people,prior:trigger,discovery,method,worked,stop}=plan
 const prompt=control.slice(0,control.lastIndexOf('\n')+1)
 const brief={question:row.problem.decision,audienceHypothesis:people,trigger,discovery,
  claims:evidence.claims,investigation:evidence.trace,proposedTest:method,illustration:worked,stop,
  scope:'Public excerpts only, editorial search summaries and page checks. Manual means checked separately in web viewer on 15 Dec 2026. Reader verifies text only. No customer-level outcomes or private records. Prior search spend excludes additional manual research and evaluation.',
  priorSearchSpendUSD:b.packet.discoveryCostUSD}
 const candidate=prompt+JSON.stringify(brief)
 if(candidate.length>16000)throw Error('Brief exceeds budget')
 return {episode:d.episode,evidence,control,candidate}
}
export const models=[['openai','gpt-6-luna'],['anthropic','claude-haiku-5.5']]
export function grade(d,p,arm,results){
 if(p.episode!==d.episode||!['candidate','control'].includes(arm)||results.length!==2||
 results.some((r,i)=>r.inputHash!==hash(p[arm])||r.provider!==models[i][0]||r.model!==models[i][1]))throw Error('Review mismatch')
 return {...combine(d,results),inputHash:hash(p[arm]),usage:results.map(r=>[r.provider+'/'+r.model,r.usage.input_tokens,r.usage.output_tokens])}
}
if(import.meta.main){
 const mode=process.argv[2]
 if(!['--paid','--live'].includes(mode))throw Error('Choose --live or --paid')
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/core-')
 const save=(file,obj)=>writeFileSync(dir+'/'+file+'.json',JSON.stringify(obj,null,2),{mode:0o600,flag:'wx'})
 console.log(dir)
 const revision=process.argv[3]==='--revision'
 const batch=await Promise.all(rows.map(d=>prepare(d,revision)))
 save('packets',batch)
 console.log(batch.map(p=>[p.episode,p.candidate.length,p.evidence.receipts.length]))
 if(mode==='--paid'){
  const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
  try{
   const jobs=models.flatMap(([provider,model],i)=>[0,1].map(async j=>{
    for(const [k,p] of batch.entries()){
     const arm=(i+j+k)%2?'candidate':'control'
     if(revision&&arm==='control')continue
     const input=p[arm]
     const r=await native(proxy.env.AI,provider,model,input,false)
     save(p.episode+'-'+arm+'-'+provider,{provider,model,inputHash:hash(input),decisionHash:decisionHash(rows[k]),...r})
     console.log(p.episode,arm,provider,parse(r.answer).total)
    }
   }))
   for(const job of await Promise.allSettled(jobs))if(job.status==='rejected')throw job.reason
   save('results',batch.map((p,k)=>({episode:p.episode,evidence:p.evidence,...Object.fromEntries((revision?['candidate']:['candidate','control']).map(arm=>[arm,grade(rows[k],p,arm,models.map(([provider])=>JSON.parse(readFileSync(dir+'/'+p.episode+'-'+arm+'-'+provider+'.json'))))]))})))
  }finally{await proxy.dispose()}
 }
}
