import {getPlatformProxy} from 'wrangler'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {native} from './providers.mjs'
import locks from './accuracy-lock.json' with {type:'json'}
const stage=(process.argv[3]||'--public').slice(2)
if(!Object.hasOwn(locks,stage))throw Error('Unknown stage')
const hashes=locks[stage]
if(process.argv[2]!=='--paid-public')throw Error('Explicit public pilot only')
const root='runs/accuracy-J5mmrr/'
const inputs=JSON.parse(readFileSync(root+stage+'.json'))
if(inputs.length!==hashes.length||inputs.some((s,i)=>createHash('sha256').update(s).digest('hex')!==hashes[i]))throw Error('Only approved public packets')
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try{
 for(const [provider,model] of [['openai','gpt-6-luna'],['anthropic','claude-haiku-5.5']]){
  for(const [i,input] of inputs.entries()){
   const path=root+(stage==='public'?'':stage+'-')+provider+i+'.json'
   if(existsSync(path))continue
   const r=await native(proxy.env.AI,provider,model,input,false)
   writeFileSync(path,JSON.stringify({provider,model,hash:hashes[i],answer:r.answer,usage:r.usage}),{flag:'wx',mode:0o600})
   console.log(provider,i,r.usage?.input_tokens,r.usage?.output_tokens)
  }
 }
}finally{await proxy.dispose()}
