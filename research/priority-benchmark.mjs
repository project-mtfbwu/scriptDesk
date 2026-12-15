import {priorities} from '../src/icp-priorities.ts'
import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [arm,checker]=process.argv.slice(2)
if(!['baseline','updated','retest'].includes(arm)) throw Error('Choose baseline or updated')
const rows=['OAS','PGS'].flatMap(ch=>priorities(ch).map((p,i)=>[ch+(i+1),p]))
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const first=JSON.parse(readFileSync('priority-first-accounts.json'))
const jobs=rows.map(([id,p])=>{
 const {account,...base}=p
 if(arm!=='baseline'&&!account)throw Error(id)
 const input=arm==='baseline'?base:arm==='updated'?{...base,account:first[id]}:p
 return {id,input,baseHash:sha(base),hash:sha(input)}
})
if(arm!=='baseline'){
 const before=JSON.parse(readFileSync('priority-baseline.json'))
 if(jobs.some((j,i)=>j.baseHash!==before[i].hash))throw Error('Different baseline')
}
const scores=execFileSync(checker,[],{input:jobs.map(j=>JSON.stringify(j.input)).join('\n')+'\n',encoding:'utf8',timeout:600000}).trim().split('\n').map(JSON.parse)
if(scores.length!==20||scores.some(r=>!Number.isInteger(r.score)||Object.keys(r.checks).length!==5))throw Error('Incomplete benchmark')
const results=jobs.map(({input,...j},i)=>({...j,...scores[i]}))
writeFileSync('priority-'+arm+'.json',JSON.stringify(results,null,2)+'\n',{flag:'wx'})
console.log(arm,results.map(r=>r.score),results.reduce((n,r)=>n+r.score,0)/20)
