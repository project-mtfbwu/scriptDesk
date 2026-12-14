import {readDocument} from './pdf-reader.mjs'
import {canonical,hash,normalize} from './reader.mjs'
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs'
const cues=[[/stair/i,/turn|landing/i,/door/i,/sofa|furniture/i,/box|carton|packag/i,/height|width|depth/i],
 [/quantit/i,/pack/i,/title/i,/product/i,/items?|unit/i],
 [/references?|referees?/i,/third|three/i,/two|minimum/i,/deadline/i,/submit|receiv/i]]
export function extract(i,text){
 let best=null
 for(let start=0;start<text.length;start+=120){
  const clip=text.slice(start,start+420)
  if(/table of contents|section VI:|section III:/i.test(clip))continue
  const score=cues[i].filter(re=>re.test(clip)).length
  if(score<3||score<=(best?.score??0))continue
  best={score,quote:clip,offset:start}
 }
 return best
}
export async function recovery(i,r,read=readDocument){
 const urls=new Set()
 for(const x of r.log.flatMap(q=>q.trace.urls)){
  try{
   const u=new URL(canonical(x))
   if(u.search||/reddit|youtube|linkedin/.test(u.hostname)||/https?:/.test(u.pathname))continue
   if(i===2&&!u.hostname.endsWith('.ox.ac.uk'))continue
   if(i===1&&!/(^|\.)(amazon\.in|amazon\.com|ssl-images-amazon\.com|media-amazon\.com)$/.test(u.hostname))continue
   urls.add(u.href)
  }catch{}
 }
 const rank=url=>cues[i].filter(re=>re.test(url)).length+(url.endsWith('.pdf')?1:0)
 const candidates=[...urls].sort((a,b)=>rank(b)-rank(a)).slice(0,10)
 const checked=[],found=[]
 for(let j=0;j<candidates.length;j+=3){
  const results=await Promise.all(candidates.slice(j,j+3).map(async url=>{
   try{
    const text=normalize(await read(url,AbortSignal.timeout(14000)))
    const s=extract(i,text)
    return {url,hash:hash(text),status:s?'passage':'weak',...s}
   }catch(e){return {url,status:'unavailable'}}
  }))
  for(const v of results){
   checked.push({url:v.url,status:v.status})
   if(v.quote&&!found.some(f=>f.hash===v.hash))found.push(v)
  }
 }
 return {checked,found:found.sort((a,b)=>b.score-a.score).slice(0,3)}
}
if(import.meta.main){
 const path=process.argv[2],dir=mkdtempSync('runs/recover-')
 console.log(dir)
 for(let i=0;i<3;i++){
  const r=JSON.parse(readFileSync(path+'/'+i+'-raw.json'))
  const result=await recovery(i,r)
  writeFileSync(dir+'/'+i+'.json',JSON.stringify(result),{flag:'wx'})
  console.log(i,result.found.map(x=>x.url))
 }
}
