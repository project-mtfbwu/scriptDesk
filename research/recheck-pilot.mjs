import {readFileSync,writeFileSync} from 'node:fs'
import {getPlatformProxy} from 'wrangler'
import {randomUUID} from 'node:crypto'
import {blind} from './blind.mjs'
import {verify} from './verify.mjs'
import {native} from './providers.mjs'
const [mode,id]=process.argv.slice(2)
if(mode!=='--paid-verify'||!/^[0-9a-f-]{36}$/.test(id))throw Error('Use --paid-verify UUID')
const sources=[0,1,2].flatMap(i=>{
  const r=JSON.parse(readFileSync('runs/'+id+'-'+i+'.json'))
  const p=blind(r)
  return r.ledger.filter(e=>e.status==='passages_located').map(e=>({...e,ref:[i,e.id],scope:p.question.split('. ')[0]}))
})
const path='runs/expanded-'+randomUUID()
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try{
  const result=await verify(sources,async(stage,prompt)=>{
    const [provider,model]=stage==='split'?['anthropic','claude-haiku-5.5']:['openai','gpt-6-luna']
    writeFileSync(path+stage+'.attempt',new Date().toISOString(),{flag:'wx'})
    return {...await native(proxy.env.AI,provider,model,prompt,false),model}
  })
  writeFileSync(path+'.json',JSON.stringify(result),{flag:'wx',mode:0o600})
  console.log(path,result.status,result.calls.map(c=>[c.usage.input_tokens,c.usage.output_tokens]))
}finally{await proxy.dispose()}
