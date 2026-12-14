import pack from './trial-pack.json' with {type:'json'}
import qc from './editorial-qc.json' with {type:'json'}
import rows from './refinement-results.json' with {type:'json'}
import {decisionHash} from './writer-adapter.mjs'
import {weights} from './release-audit.mjs'
import {readiness} from './readiness.mjs'
export const approval={scope:'Current pilot QC checkpoint',branch:'codex/quality-transfer',commit:'0eaae4b',approved:true,writerRelease:false,deployment:false}
export function validate(q,d,a){
 if(!a||!d||q.episode!==d.episode||d.episode!==a.episode||a.decisionHash!==decisionHash(d))throw Error('Changed pilot')
 if(a.status!=='held'||a.writerInput!==null||a.approved||a.full)throw Error('Unsafe handoff')
 if(!q.blocks.length||!q.blocks.every(([beat,id,type,cue])=>a.outline.includes(beat)&&d.findings.some(f=>f.id===id)&&type&&cue))throw Error('Unmapped block')
 for(const key of ['name','numerator','denominator','source','baseline','diagnostic','guardrail','rule'])if(!q.metric[key]?.trim())throw Error('Missing metric '+key)
 return {...q,audit:a,findings:d.findings,proposalOnly:true}
}
export const cards=qc.map(q=>validate(q,rows.find(d=>d.episode===q.episode),pack.find(a=>a.episode===q.episode)))
export const dimensions=Object.entries(weights).map(([key,weight],i)=>{
 const grades=pack.flatMap(a=>a.reviewers.map(r=>r.scores[i][0]))
 const score=grades.reduce((a,b)=>a+b,0)/grades.length
 return {key,score,weight,gap:(5-score)*weight/100}
}).sort((a,b)=>b.gap-a.gap)
export const average=pack.reduce((n,r)=>n+r.score,0)/pack.length
export const cost=pack.flatMap(r=>r.meters).reduce((n,x)=>n+x[4],0)
export const illustration=readiness({rate:2,lift:0.5,daily:400,cost:3000,margin:500,days:30})
if(import.meta.main)console.log(average,cost,dimensions,illustration)
