import {task,verify} from './problem.mjs'
import {native} from './providers.mjs'
import {decisionHash} from './writer-adapter.mjs'
import {openPage,hash} from './reader.mjs'
import {parse,combine} from './release-audit.mjs'
import {getPlatformProxy} from 'wrangler'
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import rows from './refinement-results.json' with {type:'json'}
const more={
 'OAS-109':{index:0,terms:['send a photo of your lift','quote any extra first'],work:'For Icon, 3 × ₹300 = ₹900 for three charged floors. Always ask dispatch to confirm access, refitting and the final quote. Never transfer that amount to another store.'},
 'OAS-801':{index:1,terms:['size is listed correctly','FNSKU is incorrect'],work:'Use a measured sample including handles plus any required clearance. Hold height and depth fixed. Randomize one opening 1 cm wider than required and one 1 cm narrower. Ask the shopper which edge they used and tally both answers correct and false fits separately. No sales inference from this test.'},
 'PGS-101':{index:4,terms:['eligible course','additional application form'],work:'Use the course page for the October 2027 intake and the noon UK deadline on 6 January 2027. Clarendon says “automatically be considered” by the applicable December or January deadline. Optiver requires the relevant box, female applicant and ordinary residence conditions, an eligible course and further form. Exclude current Oxford students. Recheck personal eligibility before relying on any route.'}
}
export function focused(b){
 const {customerProblem,passages,supplement,discoveryCostUSD}=b.packet
 const rubric=task(b,'decision').split('\n').slice(0,2).join('\n')
  .replace(' Also report whether one case matches the separate case objective.','')
  .replace('exact means one documented case matching the separate case objective.','Set exact to false. This run evaluates decision support only. Identify the most important unresolved customer evidence.')
 const {index,terms,work}=more[b.episode]
 const evidence=structuredClone(customerProblem.evidence)
 evidence[index].anchors.push(...terms)
 const input={question:customerProblem.decision,decisionMaker:customerProblem.audience,
  finding:customerProblem.discovery,diagnosis:customerProblem.test,workedMethod:work,
  measurement:supplement.measurementPlan,contraryResult:supplement.stop,
  supportingPassages:passages.filter(f=>b.episode!=='OAS-109'||f.id!=='E004'),
  investigation:evidence,method:customerProblem.method,priorSearchSpendUSD:discoveryCostUSD,
  scope:'The traces record public web queries and within-page checks. Prior spend includes a failed exact case search. Additional manual time and web costs are unknown. No claim of sales lift, observed local frequency or individual funding eligibility.'}
 return rubric+'\n'+JSON.stringify(input)
}
export async function extraCheck(b){
 const {index,terms}=more[b.episode]
 const {mode,url}=b.packet.customerProblem.evidence[index]
 if(mode==='manual')return {mode,url,terms}
 return verify(await openPage(url,AbortSignal.timeout(15000)),terms,url)
}
export function paired(b,reviews){
 const inputHash=hash(focused(b))
 if(reviews.some(r=>r.inputHash!==inputHash))throw Error('Changed question')
 return {...combine(rows.find(d=>d.episode===b.episode),reviews),inputHash,usage:reviews.map(({provider,model,usage})=>[provider,model,usage.input_tokens,usage.output_tokens])}
}
if(import.meta.main){
 if(process.argv[2]!=='--paid')throw Error('Use --paid')
 const path=process.argv[3]
 const packets=JSON.parse(readFileSync(path+'/packets.json'))
 const dir=mkdtempSync(path+'/focused-')
 console.log(dir)
 const save=(name,obj)=>writeFileSync(dir+'/'+name+'.json',JSON.stringify(obj,null,2),{flag:'wx',mode:0o600})
 const {build}=await import('./problem.mjs')
 const trusted=await Promise.all(rows.map(d=>build(d)))
 for(const [i,b] of trusted.entries()){
  if(focused(b)!==focused(packets[i])||b.decisionHash!==decisionHash(rows[i]))throw Error('Changed sources')
 }
 save('checks',await Promise.all(trusted.map(extraCheck)))
 const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
 try{
  const jobs=[['openai','gpt-6-luna'],['anthropic','claude-haiku-5.5']].map(async([provider,model])=>{
   for(const b of trusted){
    const input=focused(b)
    const result=await native(proxy.env.AI,provider,model,input,false)
    save(b.episode+'-'+provider,{provider,model,inputHash:hash(input),decisionHash:b.decisionHash,...result})
    console.log(b.episode,provider,parse(result.answer).total)
   }
  })
  for(const r of await Promise.allSettled(jobs))if(r.status==='rejected')throw r.reason
  save('scores',trusted.map(b=>paired(b,['openai','anthropic'].map(p=>JSON.parse(readFileSync(dir+'/'+b.episode+'-'+p+'.json'))))))
 }finally{await proxy.dispose()}
}
