import {getPlatformProxy} from 'wrangler'
import {native} from './providers.mjs'
import {evaluate} from './quality-review.mjs'
import before from './decision-results.json' with {type:'json'}
import after from './quality-results.json' with {type:'json'}
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
if(process.argv[2]!=='--paid')throw Error('Use --paid')
mkdirSync('runs',{recursive:true})
const dir=mkdtempSync('runs/quality-run-')
console.log(dir)
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try{
 for(const [provider,model] of [['anthropic','claude-haiku-5.5'],['openai','gpt-6-luna']]){
 for(const reverse of [false,true])for(const [i,r] of before.entries()){
  const path=dir+'/'+provider+'-'+i+'-'+Number(reverse)
  const grade=await evaluate(r,after[i],async prompt=>{
    writeFileSync(path+'.attempt',new Date().toISOString(),{flag:'wx'})
    const response=await native(proxy.env.AI,provider,model,prompt,false)
    writeFileSync(path+'.json',JSON.stringify(response),{flag:'wx',mode:0o600})
    return response.answer
  },reverse)
  console.log(provider,reverse,r.episode,grade.before.score,grade.after.score)
  writeFileSync(path+'.grade',JSON.stringify(grade),{flag:'wx'})
 }
 }
}finally{await proxy.dispose()}
