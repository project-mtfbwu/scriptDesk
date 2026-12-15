import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync} from 'node:fs'
import {focus} from './voice-focus.mjs'
import {hash} from './reader.mjs'
const [dir,checker]=process.argv.slice(2)
const items=JSON.parse(readFileSync(dir+'/cards.json')).map(c=>focus(c.episode))
const jobs=items.flatMap(x=>[x,{...x,verbatim:[],publicAccount:'Unverified scenario. No actual customer account.',attribution:'Hypothesis only',source:null}])
const scores=execFileSync(checker,[],{input:jobs.map(x=>JSON.stringify(x)).join('\n')+'\n',encoding:'utf8',timeout:180000}).trim().split('\n').map(JSON.parse)
if(scores.length!==jobs.length)throw Error('Incomplete results')
const report=jobs.map((x,i)=>({id:x.id,arm:i%2?'unverified':'focused',inputHash:hash(JSON.stringify(x)),...scores[i]}))
writeFileSync(dir+'/focus.json',JSON.stringify(report,null,2),{mode:0o600,flag:'wx'})
console.log(report.map(r=>[r.id,r.arm,r.score,r.checks?.evidence]))
