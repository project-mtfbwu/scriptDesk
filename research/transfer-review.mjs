import {getPlatformProxy} from 'wrangler'
import {native} from './providers.mjs'
import {evaluate} from './quality-review.mjs'
import original from './quality-results.json' with {type:'json'}
import improved from './refinement-results.json' with {type:'json'}
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
if(process.argv[2]!=='--paid')throw Error('Use --paid')
mkdirSync('runs',{recursive:true})
const fresh=process.argv[3]
if(fresh&&!/^runs\/fresh-[a-zA-Z0-9]+$/.test(fresh))throw Error('Invalid directory')
const pairs=fresh?[0,1,2].map(i=>JSON.parse(readFileSync(fresh+'/'+i+'-pair.json'))):null
const before=pairs?.map(x=>x.before)??original,after=pairs?.map(x=>x.after)??improved
const dir=mkdtempSync('runs/paired-quality-')
console.log(dir)
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try{
 const jobs=[['anthropic','claude-haiku-5.5'],['openai','gpt-6-luna']].flatMap(([provider,model])=>[false,true].map(async reverse=>{
 for(const [i,r] of before.entries()){
  if(!after[i])continue
  const path=dir+'/'+provider+'-'+i+'-'+Number(reverse)
  const grade=await evaluate(r,after[i],async prompt=>{
    writeFileSync(path+'.attempt',new Date().toISOString(),{flag:'wx'})
    const response=await native(proxy.env.AI,provider,model,prompt,false)
    writeFileSync(path+'.json',JSON.stringify(response),{flag:'wx',mode:0o600})
    return response.answer
  },reverse)
  console.log(provider,reverse,r.episode??i,grade.before.score,grade.after.score)
  writeFileSync(path+'.grade',JSON.stringify(grade),{flag:'wx'})
 }
 }))
 const results=await Promise.allSettled(jobs)
 for(const result of results)if(result.status==='rejected')throw result.reason
}finally{await proxy.dispose()}
