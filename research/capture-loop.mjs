import {readFileSync,writeFileSync} from 'node:fs'
import {normalize,openPage,hash} from './reader.mjs'
import {dossier} from './dossier.mjs'
const [id,billing]=process.argv.slice(2)
if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Supply a run UUID and meter file')
const meter=JSON.parse(readFileSync(billing))
const used=new Set()
const result=[]
for(let i=0;i<3;i++){
  const file='runs/'+id+'-'+i+'.json'
  const r=JSON.parse(readFileSync(file))
  if(!r.investigation||r.id!==id||r.approved!==false||r.log.some(q=>q.error))throw Error('Incomplete run')
  const calls=r.log.map(q=>{
    const u=q.trace.usage
    const matches=meter.filter(x=>x[2]===u.input_tokens&&x[3]===u.output_tokens)
    if(matches.length!==1||used.has(matches[0][0]))throw Error('Ambiguous cost')
    used.add(matches[0][0])
    return {meter:matches[0],tactic:q.plan.tactic,missing:q.plan.gaps,question:q.question,
      rejections:q.rejections,queries:q.trace.queries,proposal:q.provisional?.test}
  })
  const sources=await Promise.all(r.ledger.map(async e=>{
    const s={id:e.id,round:e.round,url:e.url.split('?initialSessionID')[0],status:e.status,hash:e.hash,
      claim:e.claim,limit:e.limit,missingNumbers:e.unsupportedNumbers}
    if(e.status!=='passages_located')return s
    const text=await openPage(e.url,AbortSignal.timeout(12000)).then(normalize).catch(()=>null)
    if(!text)return {...s,recheck:'unavailable'}
    const q=normalize(e.quotes[0].text),offset=text.indexOf(q)
    if(offset<0)return {...s,recheck:'missing'}
    // Keep the metric label with the excerpt. A changed page never confirms the earlier capture.
    return {...s,recheck:hash(text)===e.hash?'stable':'changed',offset,quote:q,
      before:text.slice(Math.max(0,offset-85),offset),after:text.slice(offset+q.length,offset+q.length+65)}
  }))
  result.push({episode:r.card.brief.episode,revision:r.card.revision,at:r.at,ms:r.ms,
    objective:r.investigation.objective,gaps:r.investigation.gaps,decision:r.investigation.decision,
    stop:r.stop,calls,sources,approved:false})
  writeFileSync(file+'.loop.txt',dossier(r),{flag:'wx',mode:0o600})
}
writeFileSync('runs/'+id+'-summary.json',JSON.stringify(result,null,2),{flag:'wx',mode:0o600})
