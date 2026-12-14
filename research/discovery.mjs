import {canonical,openPage,normalize,hash} from './reader.mjs'
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
import prior from './loop-results.json' with {type:'json'}
const cues={
 'OAS-109':[/furniture|sofa|mattress/i,/shipping|delivery/i,/mobile/i,/price|placement|threshold/i,/orders?|transactions?|conversion/i,/test|experiment/i],
 'OAS-801':[/amazon\.in|amazon india|flipkart/i,/secondary|gallery|supporting/i,/photo|image|infographic/i,/size|dimension|scale/i,/orders?|sales|units/i,/experiment|test/i],
 'PGS-101':[/india|delhi/i,/advanced computer science/i,/oxford/i,/scholarship|funding/i,/decided|chose|applying|i applied/i,/eligib|deadline|consideration/i]
}
const count=(s,id)=>cues[id].filter(re=>re.test(s)).length
export function rank(id,urls,exclude,explore=false){
 const unique=new Map()
 for(const u of urls){
  try{
   const url=canonical(u),{hostname,pathname,search}=new URL(url)
   if(search||exclude.has(url)||unique.has(url)||(!explore&&/\.pdf$/i.test(pathname))||/\/download$|https?:/i.test(pathname))continue
   const bonus=/case-stud|\/news\/|\/posts\/|portfolio|scholarship/.test(pathname)?2:0
   unique.set(url,{url,hostname,score:count(url.replaceAll('-',' '),id)*3+bonus})
  }catch{}
 }
 const hosts=new Map()
 let reserved=0
 return [...unique.values()].sort((a,b)=>b.score-a.score).filter(x=>{
  const n=hosts.get(x.hostname)||0
  hosts.set(x.hostname,n+1)
  return n<2&&(x.score>0||explore&&reserved++<2)
 }).slice(0,10)
}
export function windowFor(id,text){
 let best=null
 for(let offset=0;offset<text.length;offset+=180){
  const excerpt=text.slice(offset,offset+430)
  const score=count(excerpt,id)
  if(score>=2&&(!best||score>best.score))best={score,excerpt,offset}
 }
 return best
}
export async function discover(id,urls,exclude,read=openPage,explore=false){
 const rows=rank(id,urls,exclude,explore),seen=new Set()
 for(let i=0;i<rows.length;i+=3){
  await Promise.all(rows.slice(i,i+3).map(async row=>{
   try{
    const text=normalize(await read(row.url,AbortSignal.timeout(9000)))
    row.hash=hash(text)
    const window=windowFor(id,text)
    row.status=window?'lead':'weak'
    if(window)Object.assign(row,window)
   }catch(e){row.status='unreadable';row.error=e.name}
  }))
 }
 for(const r of rows.filter(r=>r.hash)){
  if(seen.has(r.hash))r.status='duplicate'
  seen.add(r.hash)
 }
 return rows
}
if(import.meta.main){
 const id=process.argv[2]
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Provide Phase 7 run UUID')
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/discovery-')
 console.log(dir)
 for(const [i,b] of prior.entries()){
  const r=JSON.parse(readFileSync('runs/'+id+'-'+i+'.json'))
  if(r.card.revision!==b.revision||r.at!==b.at||r.investigation.objective!==b.objective)throw Error('Wrong baseline')
  const start=Date.now(),urls=r.log.flatMap(q=>q.trace.urls)
  const rows=await discover(b.episode,urls,new Set(r.ledger.map(e=>canonical(e.url))))
  writeFileSync(dir+'/'+i+'.json',JSON.stringify({episode:b.episode,at:new Date().toISOString(),ms:Date.now()-start,leads:new Set(urls).size,rows}),{flag:'wx',mode:0o600})
  console.log(b.episode,rows.map(r=>[r.hostname,r.status,r.score]))
 }
}
