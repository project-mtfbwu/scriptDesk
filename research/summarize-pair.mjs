import {readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {check,grade,evidence} from './paired.mjs'
import prior from './loop-results.json' with {type:'json'}
const [path,file]=process.argv.slice(2)
const read=name=>JSON.parse(readFileSync(name))
const bills=read(file),used=new Set()
function response(name){
 const r=read(path+name+'.json'),u=r.usage
 const found=bills.filter(x=>u.input_tokens===x[2]&&u.output_tokens===x[3])
 if(found.length!==1||used.has(found[0][0]))throw Error('Meter mismatch '+name)
 used.add(found[0][0])
 return {ms:r.ms,bill:found[0],value:JSON.parse(r.answer.slice(r.answer.indexOf('{'),r.answer.lastIndexOf('}')+1))}
}
const results=prior.map((b,i)=>{
 const more=read(dirname(path)+'/'+i+'.json'),packets=evidence(b,more)
 const order=read(path+i+'.order')
 const arms=packets.map((packet,k)=>{
  const j=order.indexOf(k),s=response(i+'s'+j),g=response(i+'g'+j)
  const answer=check(packet,s.value),review=grade(g.value)
  if(!answer.facts.length&&(review.support||review.relevance||review.discovery||review.exact))throw Error('Graded nonexistent evidence')
  const facts=answer.facts.map(f=>({url:packet[f.source].url,claim:f.claim,quote:f.quote}))
  return {inputs:packet.length,ms:s.ms+g.ms,bills:[s.bill,g.bill],...answer,facts,review}
 })
 return {episode:b.episode,objective:b.objective,leads:more.leads,at:more.at,ms:more.ms,
  pages:more.rows.map(({hostname,status,hash,offset})=>({hostname,status,hash,offset})),order,arms,approved:false}
})
writeFileSync(path+'-results.json',JSON.stringify(results,null,2),{flag:'wx'})
