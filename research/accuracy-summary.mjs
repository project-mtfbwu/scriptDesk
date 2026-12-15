import {parse} from './release-audit.mjs'
import {hash} from './reader.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import previous from './core-results.json' with {type:'json'}
import {publisherInputs,packets,fieldInputs,combinedInputs} from './accuracy-packets.mjs'
import locks from './accuracy-lock.json' with {type:'json'}
import questions from './accuracy-decisions.json' with {type:'json'}
const dir=process.argv[2]
const read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json'))
const prefix=readFileSync('accuracy-rubric.txt','utf8')
const output=[]
for(const stage of ['public','scoped','publisher','field','combined']){
 const inputs=read(stage)
 if(inputs.length!==locks[stage].length||inputs.some((v,i)=>hash(v)!==locks[stage][i]))throw Error('Packet drift')
 if(stage!=='public'&&JSON.stringify(inputs)!==JSON.stringify(({scoped:packets,publisher:publisherInputs,field:fieldInputs,combined:combinedInputs}[stage])(dir,prefix,new Date('2026-12-15T12:15:00Z'))))throw Error('Evidence changed')
 for(const [i,input] of inputs.entries()){
  const id=Object.keys(questions)[i]
  if(!input.startsWith(prefix)||JSON.parse(input.slice(prefix.length)).question!==questions[id].question)throw Error('Rubric drift')
  const reviews=['openai','anthropic'].map((provider,j)=>{
   const r=read((stage==='public'?'':stage+'-')+provider+i)
   if(r.hash!==hash(input)||r.provider!==provider||r.model!==['gpt-6-luna','claude-haiku-5.5'][j])throw Error('Reviewer mismatch')
   const {input_tokens,output_tokens}=r.usage
   if(!Number.isInteger(input_tokens)||!Number.isInteger(output_tokens))throw Error('Missing usage')
   const {scores,critical,next}=parse(r.answer)
   return {provider,model:r.model,accuracy:scores[0],critical,next,input_tokens,output_tokens,usdEstimate:(input_tokens*0.1+output_tokens*0.5)/1e6}
  })
  output.push({id,stage,inputHash:hash(input),prior:previous[i].revision.reviewers.map(r=>r.scores[0][0]),reviews,mean:(reviews[0].accuracy[0]+reviews[1].accuracy[0])/2})
 }
}
writeFileSync(process.argv[3]||'accuracy-results.json',JSON.stringify(output,null,2)+'\n',{flag:'wx'})
console.log(output.map(r=>[r.id,r.stage,r.mean]),output.flatMap(r=>r.reviews).reduce((s,r)=>s+r.usdEstimate,0))
