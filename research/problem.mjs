import {capture,question} from './sourcing.mjs'
import {canonical,hash,normalize,openPage} from './reader.mjs'
import {decisionHash} from './writer-adapter.mjs'
import {parse,combine} from './release-audit.mjs'
import rows from './refinement-results.json' with {type:'json'}
import plans from './problem-plans.json' with {type:'json'}
import prior from './sourcing-results.json' with {type:'json'}
import {native} from './providers.mjs'
import {getPlatformProxy} from 'wrangler'
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'

export async function build(d,read=openPage){
 const old=prior.find(x=>x.episode===d.episode)
 if(!old||old.decisionHash!==decisionHash(d))throw Error('Review changed topic')
 const base=await capture(d)
 if(base.cases.some(c=>!c.digest))throw Error('Recheck related cases '+d.episode)
 const {paths,...problem}=plans[d.episode]
 const pages=new Map()
 async function check(url,anchors){
  if(!pages.has(url))pages.set(url,read(url,AbortSignal.timeout(15000)).then(normalize))
  const text=await pages.get(url)
  return verify(text,anchors,url)
 }
 const checks=[]
 for(const f of d.findings)if(f.provenance==='reader')checks.push({id:f.id,...await check(f.url,[f.quote])})
 const evidence=[]
 for(const [branch,trace,label,ref,anchors,finding,mode='reader'] of paths){
  const url=canonical(d.findings.find(f=>f.id===ref)?.url??ref)
  if(mode==='reader')checks.push({id:label,...await check(url,anchors)})
  else if(mode!=='manual')throw Error('Unknown provenance')
  evidence.push({branch,trace,label,url,anchors,finding,mode})
 }
 const original=question(d,base)
 const i=original.lastIndexOf('\n')
 const packet=JSON.parse(original.slice(i+1))
 const history=old.followup
 packet.searches.push({tactic:'Previous exclusion search',queries:history.queries,links:history.links.length,leads:history.links.filter(x=>x.status==='lead').length,exactConfirmed:0})
 packet.discoveryCostUSD+=old.meter.at(-1)[4]
 packet.supplement.costScope='Initial search plus metered exclusion search. searchMs initial only. Additional web searches, page checks and manual investigation unmetered. Efficiency is partial.'
 packet.customerProblem={...problem,evidence,method:'Manual searches and within-source follow-ups, 15 December 2026. Reader matches locate text only. Manual sources checked in web viewer. Tests and examples are proposals, no private records supplied.'}
 return {episode:d.episode,decisionHash:base.decisionHash,checked:new Date().toISOString(),instructions:original.slice(0,i+1),packet,checks}
}
export function verify(text,anchors,url){
 const offsets=anchors.map(a=>text.indexOf(normalize(a)))
 if(!anchors.length||anchors.some(a=>!a.trim())||offsets.includes(-1))throw Error('Review passage '+url+' '+anchors.filter((_,i)=>offsets[i]<0))
 return {url,offsets,digest:hash(text)}
}
export function task(bundle,axis){
 const {packet,instructions}=bundle
 if(axis==='original')return instructions+JSON.stringify(packet)
 if(axis!=='decision')throw Error('Unknown evaluation')
 const rubric=instructions.replace('The primary case objective remains distinct from practical guidance. A missing matching case is a gap, not a false claim unless the answer asserts it.', 'Evaluate the primary customer decision. Assess whether the proposed actions follow from the evidence and distinguish competing explanations. Also report whether one case matches the separate case objective.').replace('matching the primary question','matching the separate case objective')
 return rubric+JSON.stringify({...packet,primaryQuestion:packet.customerProblem.decision,separateCaseObjective:packet.primaryQuestion})
}
const save=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2),{flag:'wx',mode:0o600})
const reviewers=[['openai','gpt-6-luna'],['anthropic','claude-haiku-5.5']]
export function reconcile(b,axis,reviews){
 const d=rows.find(r=>r.episode===b.episode)
 const inputHash=hash(task(b,axis))
 if(!d||decisionHash(d)!==b.decisionHash||reviews.length!==2||reviews.some((r,i)=>r.inputHash!==inputHash||r.model!==reviewers[i][1]||r.provider!==reviewers[i][0]))throw Error('Mismatched review')
 return {...combine(d,reviews),inputHash,usage:reviews.map(({provider,model,usage})=>[provider,model,usage.input_tokens,usage.output_tokens])}
}
if(import.meta.main){
 const mode=process.argv[2]
 if(!['--live','--paid'].includes(mode))throw Error('Choose --live or --paid')
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/problem-')
 console.log(dir)
 const bundles=await Promise.all(rows.map(d=>build(d)))
 save(dir+'/packets.json',bundles)
 console.log(bundles.map(b=>[b.episode,b.checks.length,task(b,'decision').length]))
 if(mode==='--paid'){
  const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
  try{
   const jobs=['original','decision'].flatMap(axis=>reviewers.map(async([provider,model])=>{
    for(const b of bundles){
     const input=task(b,axis)
     if(input.length>18500)throw Error('Review input size')
     const result=await native(proxy.env.AI,provider,model,input,false)
     save(dir+'/'+b.episode+'-'+axis+'-'+provider+'.json',{provider,model,inputHash:hash(input),decisionHash:b.decisionHash,...result})
     console.log(axis,b.episode,provider,parse(result.answer).total)
    }
   }))
   for(const j of await Promise.allSettled(jobs))if(j.status==='rejected')throw j.reason
   save(dir+'/scores.json',bundles.map(b=>Object.fromEntries(['original','decision'].map(axis=>[axis,reconcile(b,axis,reviewers.map(([p])=>JSON.parse(readFileSync(dir+'/'+b.episode+'-'+axis+'-'+p+'.json'))))]))))
  }finally{await proxy.dispose()}
 }
}
