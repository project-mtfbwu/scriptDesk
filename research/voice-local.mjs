import {execFileSync} from 'node:child_process'
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import {applyEvidence,audienceSummary} from './audience-why.mjs'
import {material} from './icp-local.mjs'
import {hash} from './reader.mjs'
const [base,checker]=process.argv.slice(2)
const read=name=>JSON.parse(readFileSync(base+'/'+name+'.json'))
const prior=read('scores'),cards=read('cards').map(applyEvidence)
const jobs=cards.flatMap((c,i)=>{
 const control=material(c,true)
 if(hash(JSON.stringify(control))!==prior.find(r=>r.arm==='full'&&r.episode===c.episode).inputHash)throw Error('Control changed')
 const customer=audienceSummary(c.episode)
 return (i===1?['voices','control']:['control','voices']).map(arm=>({episode:c.episode,arm,input:arm==='control'?control:{customer,...control}}))
})
jobs.push({episode:'negative',arm:'fixture',input:{audience:'Everyone',decision:'Buy our product because we say so.'}})
const dir=mkdtempSync('runs/voice-local-')
console.log(dir)
const save=(f,x)=>writeFileSync(dir+'/'+f+'.json',JSON.stringify(x,null,2),{flag:'wx',mode:0o600})
save('cards',cards)
const out=execFileSync(checker,[],{input:jobs.map(j=>JSON.stringify(j.input)).join('\n')+'\n',encoding:'utf8',timeout:180000}).trim().split('\n').map(JSON.parse)
if(out.length!==jobs.length)throw Error('Incomplete output')
const scores=jobs.map(({episode,arm,input},i)=>({episode,arm,inputHash:hash(JSON.stringify(input)),...out[i]}))
save('scores',scores)
console.log(scores.map(r=>[r.episode,r.arm,r.score,r.checks?.evidence,r.error?.slice(0,80)]))
