import {readFileSync,writeFileSync} from 'node:fs'
import {reconcile} from './problem.mjs'
import {paired} from './decision-only.mjs'
import {weights} from './release-audit.mjs'
import prior from './sourcing-results.json' with {type:'json'}
const read=f=>JSON.parse(readFileSync(f+'.json'))
export function compile(path,sub,bills){
 const used=new Set()
 const batch=read(path+'/packets')
 if(batch.length!==3||batch.some((b,i)=>b.episode!==prior[i].episode))throw Error('Invalid pilots')
 return batch.map((b,i)=>{
  const {episode,checked,checks,packet}=b
  const reviews={}
  for(const axis of ['original','decision','focused']){
   const rs=['openai','anthropic'].map(p=>read(path+'/'+(axis==='focused'?sub+'/':'')+episode+'-'+(axis==='focused'?'':axis+'-')+p))
   const result=axis==='focused'?paired(b,rs):reconcile(b,axis,rs)
   result.meters=result.usage.map(([p,m,inT,outT])=>{
    const matches=bills.filter(x=>x[1]===p+'/'+m&&x[2]===inT&&x[3]===outT&&x[5]===200&&Number.isFinite(x[4]))
    if(matches.length!==1||used.has(matches[0]))throw Error('Check meter for '+episode+' '+axis+' '+p)
    used.add(matches[0])
    return matches[0]
   })
   reviews[axis]=result
  }
  return {episode,checked,previous:prior[i].score,checks,additionalCheck:read(path+'/'+sub+'/checks')[i],
   problem:packet.customerProblem,metric:packet.supplement.measurementPlan,passages:packet.passages,reviews}
 })
}
export const mean=(data,axis)=>data.reduce((n,r)=>n+(axis==='previous'?r.previous:r.reviews[axis].score),0)/data.length
export function diagnostic(data,axis){
 return Object.entries(weights).map(([name,w],i)=>{
  const scores=data.flatMap(r=>r.reviews[axis].reviewers.map(v=>v.scores[i][0]))
  const score=scores.reduce((n,v)=>n+v,0)/scores.length
  return {name,score,gap:(5-score)*w/100}
 })
}
if(import.meta.main){
 const [dir,sub]=process.argv.slice(2)
 const data=compile(dir,sub,read(dir+'/meter'))
 writeFileSync('problem-results.json',JSON.stringify(data,null,2),{flag:'wx'})
}
