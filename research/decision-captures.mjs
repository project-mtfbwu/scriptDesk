import {hash,normalize,openPage} from './reader.mjs'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import rows from './decision-results.json' with {type:'json'}
export async function recheck(r,read=openPage){
 const sources=[]
 for(const f of r.findings){
  if(f.provenance!=='reader')continue
  const text=await read(f.url,AbortSignal.timeout(12000)).then(normalize).catch(()=>null)
  if(!text||hash(text)!==f.hash||text.indexOf(f.quote)!==f.offset)continue
  const nums=s=>s.match(/\d+(?:\.\d+)?%?/g)??[]
  const missingNumbers=nums(f.claim).filter(n=>!nums(f.quote).includes(n))
  sources.push({id:f.id,url:f.url,quote:f.quote,hash:f.hash,offset:f.offset,status:'passages_located',recheck:'stable',missingNumbers})
 }
 return {episode:r.episode,captures:{episode:r.episode,revision:r.revision,sources}}
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/recheck-')
 const captures=await Promise.all(rows.map(r=>recheck(r)))
 writeFileSync(dir+'/captures.json',JSON.stringify(captures,null,2),{flag:'wx'})
 console.log(dir,captures.map(x=>x.captures.sources.length))
}
