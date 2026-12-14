import {readFileSync,writeFileSync} from 'node:fs'
import original from './quality-results.json' with {type:'json'}
const read=p=>JSON.parse(readFileSync(p))
const [pilot,fresh,recovery,restored,trial,billing,revised,regraded]=process.argv.slice(2)
const ticks=read(billing),meter=[],used=new Set()
function bill(file){
 const {usage}=read(file)
 const matches=ticks.filter(x=>x[2]===usage.input_tokens&&x[3]===usage.output_tokens)
 if(matches.length!==1||used.has(matches[0][0]))throw Error('Ambiguous metering '+file)
 used.add(matches[0][0])
 meter.push(matches[0])
}
function grades(dir,i){
 const values=[]
 for(const model of ['anthropic','openai'])for(const reverse of [0,1]){
  const path=dir+'/'+model+'-'+i+'-'+reverse
  bill(path+'.json')
  values.push({model,reverse,...read(path+'.grade')})
 }
 return values
}
if(revised&&regraded){
 const rerun=original.map((_,i)=>{
  const entry=read(revised+'/'+i+'-pair.json')
  bill(revised+'/'+i+'.json')
  return {answer:entry.after,grades:entry.after?grades(regraded,i):[]}
 })
 writeFileSync(regraded+'/revision.json',JSON.stringify({rerun,meter},null,2),{flag:'wx'})
 process.exit(0)
}
const pilots=original.map((r,i)=>({episode:r.episode,grades:grades(pilot,i)}))
const topics=[0,1,2].map(i=>{
 const pair=read(restored+'/'+i+'-pair.json'),raw=read(fresh+'/'+i+'-raw.json')
 const extra=read(recovery+'/'+i+'.json')
 for(let j=1;j<=raw.log.length;j++)bill(fresh+'/'+i+'-'+j+'.json')
 if(pair.after)bill(pair.recovered?restored+'/'+i+'.json':fresh+'/'+i+'-'+(raw.log.length+1)+'.json')
 return {...pair,grades:pair.after?grades(trial,i):[],additionalChecks:extra.checked.length,
  initialMatches:raw.ledger.filter(e=>e.status==='passages_located'&&!e.unsupportedNumbers.length).length}
})
writeFileSync(trial+'/report.json',JSON.stringify({pilots,topics,meter},null,2),{flag:'wx'})
