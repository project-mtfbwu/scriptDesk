import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs'
import {native} from './providers.mjs'
import {getPlatformProxy} from 'wrangler'
import {extract} from './recovery.mjs'
import {readDocument} from './pdf-reader.mjs'
import {normalize,hash} from './reader.mjs'
import {synthesisPrompt} from './transfer.mjs'
const [mode,origin,dir]=process.argv.slice(2)
if(mode!=='--paid')throw Error('explicit --paid required')
const dest=mkdtempSync('runs/fresh-')
console.log(dest)
const read=p=>JSON.parse(readFileSync(p))
const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try{
for(const i of [0,1,2]){
 const pair=read(origin+'/'+i+'-pair.json')
 const file=dest+'/'+i
 if(!pair.after){
  const findings=[]
  const raw=read(origin+'/'+i+'-raw.json')
  const leads=new Set(raw.log.flatMap(q=>q.trace.urls.map(u=>u.split('#')[0])))
  for(const row of read(dir+'/'+i+'.json').found){
   if(!leads.has(row.url))continue
   const t=await readDocument(row.url,AbortSignal.timeout(15000)).then(normalize).catch(()=>null)
   if(!t||hash(t)!==row.hash)continue
   const s=extract(i,t)
   if(s)findings.push({url:row.url,quote:s.quote,offset:s.offset,hash:row.hash,claim:'Background excerpt only',limit:'May be dated, category-specific or from a different market. No policy or outcome inferred.'})
  }
  if(findings.length){
   const question=pair.before.question
   writeFileSync(file+'.attempt',new Date().toISOString(),{flag:'wx'})
   const response=await native(proxy.env.AI,'openai','gpt-6-luna',synthesisPrompt(question,findings.map(({quote,url,limit})=>({quote,url,limit}))),false)
   writeFileSync(file+'.json',JSON.stringify(response),{flag:'wx'})
   const {action,guardrail}=JSON.parse(response.answer.slice(response.answer.indexOf('{'),response.answer.lastIndexOf('}')+1))
   pair.after={question,action,guardrail,findings}
   pair.recovered=true
  }
 }
 writeFileSync(file+'-pair.json',JSON.stringify(pair,null,2),{flag:'wx'})
 console.log(i,pair.after?.findings.length)
}
}finally{await proxy.dispose()}
