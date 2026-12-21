import {createHash,randomInt,randomUUID} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {native} from './providers.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const runs=join(root,'runs')
const topics=['F','A','P']
const arms=['baseline','candidate']
const reviewers=[['openai','gpt-6-luna'],['anthropic','claude-haiku-5.5']]
const metrics=['accuracy and verification','discovery depth','source credibility and intervention fit','audience and desire','recursive investigation','original useful insight','counterevidence','actionable solution','cost efficiency']
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const write=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600})
const hash=value=>createHash('sha256').update(value).digest('hex')
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)

export function expectedPrompts(rubric,baseline,evidence){
 if(!record(evidence)||Object.keys(evidence).length!==topics.length||topics.some(topic=>!record(evidence[topic])||!Object.keys(evidence[topic]).length))throw Error('Expected public evidence objects for F, A and P')
 return topics.flatMap((topic,i)=>{
  const original=baseline[i]
  if(!original?.startsWith(rubric))throw Error('Rubric drift')
  const data=JSON.parse(original.slice(rubric.length))
  if(!record(data)||Object.hasOwn(data,'customerEvidence'))throw Error('Unexpected baseline packet')
  return [
   {topic,arm:'baseline',prompt:original},
   {topic,arm:'candidate',prompt:rubric+JSON.stringify({...data,customerEvidence:evidence[topic]})},
  ]
 })
}

function publicPrompts(){
 const previous=join(runs,'accuracy-J5mmrr')
 const combinedPath=join(previous,'combined.json')
 const publisherPath=join(previous,'publisher.json')
 const lock=read(join(root,'accuracy-lock.json'))
 const baseline=existsSync(combinedPath)&&existsSync(publisherPath)
  ? [...read(combinedPath).slice(0,2),read(publisherPath)[2]]
  : read(join(root,'customer-baselines.json'))
 const hashes=[lock.combined[0],lock.combined[1],lock.publisher[2]]
 if(!Array.isArray(baseline)||baseline.length!==hashes.length||baseline.some((prompt,i)=>typeof prompt!=='string'||hash(prompt)!==hashes[i]))throw Error('Previously approved public baseline changed')
 return expectedPrompts(readFileSync(join(root,'accuracy-rubric.txt'),'utf8'),baseline,read(join(root,'customer-evidence.json')))
}

function shuffle(items){
 const result=[...items]
 for(let i=result.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[result[i],result[j]]=[result[j],result[i]]
 }
 return result
}

function freeze(prompts){
 mkdirSync(runs,{recursive:true})
 const path=mkdtempSync(join(runs,'customer-bench-'))
 const entries=shuffle(prompts).map(({topic,arm,prompt})=>{
  const id=randomUUID()
  writeFileSync(join(path,id+'.txt'),prompt,{flag:'wx',mode:0o600})
  return {id,topic,arm,sha256:hash(prompt)}
 })
 const order=Object.fromEntries(reviewers.map(([provider])=>[provider,shuffle(entries.map(({id})=>id))]))
 write(join(path,'manifest.json'),{version:1,entries,order})
 return path
}

const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)

export function verifyFrozen(path,expected){
 const {version,entries,order}=read(join(path,'manifest.json'))
 if(version!==1||!Array.isArray(entries)||entries.length!==expected.length||!record(order))throw Error('Invalid frozen manifest')
 const remaining=new Map(expected.map(entry=>[entry.topic+'/'+entry.arm,entry.prompt]))
 const byId=new Map()
 for(const {id,topic,arm,sha256} of entries){
  if(!validId(id)||byId.has(id))throw Error('Invalid frozen prompt ID')
  const key=topic+'/'+arm
  const prompt=readFileSync(join(path,id+'.txt'),'utf8')
  if(!remaining.has(key)||prompt!==remaining.get(key)||hash(prompt)!==sha256)throw Error('Frozen public prompt mismatch')
  remaining.delete(key)
  byId.set(id,{id,topic,arm,sha256,prompt})
 }
 for(const [provider] of reviewers){
  const ids=order[provider]
  if(!Array.isArray(ids)||ids.length!==entries.length||new Set(ids).size!==entries.length||ids.some(id=>!byId.has(id)))throw Error('Invalid reviewer order')
 }
 return {byId,order}
}

export function parseReview(answer){
 const {scores,critical,exact,next}=JSON.parse(answer.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'))
 const nonempty=value=>typeof value==='string'&&Boolean(value.trim())
 if(!Array.isArray(scores)||scores.length!==metrics.length||scores.some(pair=>!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||pair[0]<0||pair[0]>5||!nonempty(pair[1]))||
    !Array.isArray(critical)||critical.some(flag=>!nonempty(flag))||exact!==false||!nonempty(next))throw Error('Invalid reviewer response')
 return {scores,critical,exact,next}
}

function result(raw,entry,provider,model){
 if(raw.sha256!==entry.sha256||raw.provider!==provider||raw.model!==model)throw Error('Reviewer or input hash mismatch')
 const {input_tokens,output_tokens}=raw.usage
 if([input_tokens,output_tokens].some(value=>!Number.isInteger(value)||value<0))throw Error('Missing reviewer token usage')
 const {topic,arm,id,sha256}=entry
 const usdEstimate=(input_tokens*0.10+output_tokens*0.50)/1e6
 return {id,topic,arm,sha256,provider,model,input_tokens,output_tokens,usdEstimate,...parseReview(raw.answer)}
}

const mean=values=>values.reduce((sum,value)=>sum+value,0)/values.length
function compare(results){
 const byArm=Object.fromEntries(arms.map(arm=>{
  const reviews=results.filter(review=>review.arm===arm)
  const means=Object.fromEntries(metrics.map((metric,i)=>[metric,mean(reviews.map(r=>r.scores[i][0]))]))
  return [arm,{mean:mean(Object.values(means)),means,usdEstimate:reviews.reduce((sum,r)=>sum+r.usdEstimate,0)}]
 }))
 const {candidate,baseline}=byArm
 return {...byArm,delta:candidate.mean-baseline.mean,metricDeltas:Object.fromEntries(metrics.map(metric=>[metric,candidate.means[metric]-baseline.means[metric]]))}
}

function summarize(results){
 return {
  comparison:compare(results),
  topics:Object.fromEntries(topics.map(topic=>[topic,compare(results.filter(review=>review.topic===topic))])),
  usdEstimate:results.reduce((sum,review)=>sum+review.usdEstimate,0),
  reviews:results,
 }
}

export function auditRun(path){
 const {version,entries}=read(join(path,'manifest.json'))
 const expectedPairs=new Set(topics.flatMap(topic=>arms.map(arm=>topic+'/'+arm)))
 const ids=new Set()
 if(version!==1||!Array.isArray(entries)||entries.length!==expectedPairs.size)throw Error('Invalid audit manifest')
 for(const {id,topic,arm,sha256} of entries){
  if(!validId(id)||ids.has(id)||!expectedPairs.delete(topic+'/'+arm)||!/^[a-f0-9]{64}$/.test(sha256))throw Error('Invalid audit manifest entry')
  ids.add(id)
 }
 const results=reviewers.flatMap(([provider,model])=>entries.map(entry=>{
  const raw=read(join(path,provider+'-'+entry.id+'.json'))
  return result(raw,entry,provider,model)
 }))
 return {run:basename(path),...summarize(results)}
}

async function paid(path,expected){
 const {byId,order}=verifyFrozen(path,expected)
 const summary=join(path,'summary.json')
 if(existsSync(summary)){
  console.log(summary)
  return
 }
 const {getPlatformProxy}=await import('wrangler')
 const proxy=await getPlatformProxy({configPath:join(root,'proxy.json'),persist:false,envFiles:[]})
 const results=[]
 const errors=[]
 try{
  for(const [provider,model] of reviewers){
   for(const id of order[provider]){
    const entry=byId.get(id)
    const output=join(path,provider+'-'+id+'.json')
    try{
     if(!existsSync(output)){
      const {answer,usage}=await native(proxy.env.AI,provider,model,entry.prompt,false)
      write(output,{provider,model,sha256:entry.sha256,answer,usage})
     }
     const review=result(read(output),entry,provider,model)
     results.push(review)
     console.log(provider,id,review.input_tokens,review.output_tokens)
    }catch(error){
     errors.push(new Error(provider+' '+id+': '+error.message))
    }
   }
  }
 }finally{
  await proxy.dispose()
 }
 if(errors.length)throw new AggregateError(errors,'Paired benchmark incomplete; raw results retained')
 write(summary,summarize(results))
 console.log(summary)
}

async function main(args){
 if(!args.length){
  console.log(freeze(publicPrompts()))
  return
 }
 if(args.length!==2||args[0]!=='--paid-public')throw Error('Usage: customer-bench.mjs [--paid-public PATH]')
 const path=resolve(args[1])
 if(dirname(path)!==runs||!basename(path).startsWith('customer-bench-'))throw Error('Select a frozen customer benchmark under runs/')
 await paid(path,publicPrompts())
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main(process.argv.slice(2))
