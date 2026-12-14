import {getPlatformProxy} from 'wrangler'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {verify} from './verify.mjs'
import {native} from './providers.mjs'
import benchmark from './benchmark.json' with {type:'json'}

const [permission,file,scope]=process.argv.slice(2)
if(permission!=='--paid-verify') throw Error('Requires --paid-verify')
const targets={
  'OAS-109':'Furniture shoppers, effect of moving delivery information alone before the price on mobile order completion',
  'PGS-101':'Oxford MSc Advanced Computer Science funding deadline for 2027 entry',
  'OAS-801':'Amazon India, measured sales effect of changing a single supporting image to show size'
}
const inputs=file?[JSON.parse(readFileSync(file,'utf8'))]:benchmark.runs
const sources=inputs.flatMap(r=>(r.ledger??r.evidence).filter(e=>e.status==='passages_located'&&(!process.env.ONLY_EVIDENCE||e.id===process.env.ONLY_EVIDENCE)).map(e=>({
  ...e,ref:[r.episode??r.card.brief.episode,r.provider??r.mode,e.id],scope:file?scope:targets[r.episode]
})))
if(file&&!scope) throw Error('Provide the public evidence target')
const models={split:['anthropic','claude-haiku-5.5'],critic:['openai','gpt-6-luna']}
mkdirSync('runs',{recursive:true,mode:0o700})
const path='runs/verification-'+randomUUID()
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try {
  const result=await verify(sources,async(stage,prompt)=>{
    const [provider,model]=models[stage]
    writeFileSync(path+'-'+stage+'.log',new Date().toISOString(),{flag:'wx',mode:0o600})
    return {...await native(proxy.env.AI,provider,model,prompt,false),model}
  })
  writeFileSync(path+'.json',JSON.stringify(result,null,2),{flag:'wx',mode:0o600})
  console.log(path,result.status,result.error,result.calls.map(c=>[c.model,c.usage?.input_tokens,c.usage?.output_tokens]))
  if(result.status!=='needs_review')process.exitCode=1
} finally {await proxy.dispose()}
