import {readFileSync,writeFileSync} from 'node:fs'
import {blind,validate,dimensions} from './blind.mjs'
import previous from './case-results.json' with {type:'json'}
import baseline from './baseline.json' with {type:'json'}
const read=p=>JSON.parse(readFileSync('runs/'+p+'.json'))
const [id,judge,retry,expanded,billing]=process.argv.slice(2)
const logs=JSON.parse(readFileSync(billing))
const verification=read(expanded)
const rows=previous.map((prior,i)=>{
  const r=read(id+'-'+i),p=blind(r),episode=r.card.brief.episode
  if(prior.episode!==episode||prior.rounds[0].question!==p.question)throw Error('Mismatch')
  const assessment=read((i===2?retry:judge)+i)
  const a=validate(p,JSON.parse(assessment.answer))
  const original=baseline.rows.find(b=>b.episode===episode)
  const checks=verification.rows.filter(x=>x.ref[0]===i)
  const usage=[...r.log.map(x=>x.trace.usage),assessment.usage,...(i===2?[read(judge+i).usage]:[])]
  return {episode,revision:r.card.revision,at:r.at,ms:r.ms,original:original??null,
    prior:prior.sources.map(s=>s.status),...p,assessment:a,
    inspected:r.ledger.map(({id,status,url,hash})=>({id,status,url:url.split('?initialSessionID')[0],hash})),
    queries:r.log.map(q=>q.trace.queries),rejections:r.log.flatMap(q=>q.rejections),
    distinctLeads:new Set(r.log.flatMap(q=>q.trace.urls)).size,
    calls:usage.map(match),checks:checks.map(c=>({id:c.ref[1],changed:c.changed,items:c.items.map(x=>({
      claim:x.claim,offset:x.offset,support:x.review.support,decision:x.decision,reason:x.review.reason
    }))}))}
})
function match(u){
  const found=logs.filter(x=>x[2]===u.input_tokens&&x[3]===u.output_tokens)
  if(found.length!==1)throw Error('Missing or ambiguous cost')
  return found[0]
}
writeFileSync('repeat.json',JSON.stringify({dimensions,rows,shared:verification.calls.map(c=>match(c.usage)),verificationMs:verification.ms},null,2),{flag:'wx'})
