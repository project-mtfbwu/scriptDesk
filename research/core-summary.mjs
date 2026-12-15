import {readFileSync,writeFileSync} from 'node:fs'
import {consensus} from './core-support.mjs'
import {models,grade} from './core.mjs'
import data from './problem-results.json' with {type:'json'}
import decisions from './refinement-results.json' with {type:'json'}
import {hash} from './reader.mjs'
const read=p=>JSON.parse(readFileSync(p+'.json'))
export function summarize(dirs,bills){
 const used=new Set()
 const meter=r=>{
  const items=bills.filter(x=>x[1]===r.provider+'/'+r.model&&x[2]===r.usage.input_tokens&&x[3]===r.usage.output_tokens&&x[5]===200&&Number.isFinite(x[4]))
  if(items.length!==1||used.has(items[0]))throw Error('Ambiguous meter '+r.model+' '+r.usage.input_tokens+' '+r.usage.output_tokens)
  used.add(items[0])
  return items[0]
 }
 return data.map((d,i)=>{
  const episode=d.episode,meters=[]
  const row={episode,previous:d.reviews.focused.score,meters}
  for(const [j,dir] of dirs.entries()){
   const p=read(dir+'/packets')[i]
   if(hash(p.control)!==d.reviews.focused.inputHash||p.control.slice(0,p.control.lastIndexOf('\n'))!==p.candidate.slice(0,p.candidate.lastIndexOf('\n')))throw Error('Changed rubric')
   const review=arm=>models.map(([provider])=>{
    const r=read(dir+'/'+episode+'-'+arm+'-'+provider)
    meters.push(meter(r))
    return r
   })
   if(!j)row.control=grade(decisions[i],p,'control',review('control'))
   const {claims,receipts}=p.evidence
   const support=consensus(claims,review('support'))
   row[j?'revision':'first']={...grade(decisions[i],p,'candidate',review('candidate')),support,receipts}
  }
  return row
 })
}
if(import.meta.main){
 const [a,b]=process.argv.slice(2)
 const output=summarize([a,b],read(b+'/meter'))
 writeFileSync('core-results.json',JSON.stringify(output,null,2),{flag:'wx'})
}
