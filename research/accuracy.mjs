import {readFileSync} from 'node:fs'
import {canonical,hash,normalize} from './reader.mjs'
import {verify} from './problem.mjs'
import facts from './accuracy-facts.json' with {type:'json'}
import urls from './accuracy-sources.json' with {type:'json'}
export const record=c=>hash(JSON.stringify([c.id,c.kind,c.url,c.claim,c.anchors,c.limit,c.lines]))
export function locate(c,page){
 const body=normalize(page)
 const {offsets,digest}=verify(body,c.anchors,c.url)
 if(offsets.some((x,i)=>i&&x<=offsets[i-1]))throw Error('Reordered evidence')
 return {digest,offsets}
}
export function inspect(c,receipt,page,now=new Date()){
 if(!receipt||receipt.record!==record(c))return 'changed evidence'
 if(c.kind==='conflict')return 'conflicting figures'
 const age=now.getTime()-Date.parse(receipt.checked)
 if(!Number.isFinite(age)||age<0||age>86400000*(c.id.startsWith('P')?7:30))return 'recheck date'
 if(receipt.mode==='reader'){
  if(!page)return 'missing capture'
  try{
   const {digest,offsets}=locate(c,page)
   if(receipt.digest!==digest||JSON.stringify(offsets)!==JSON.stringify(receipt.offsets))return 'changed page'
  }catch{return 'missing passage'}
  return 'located'
 }
 return receipt.mode==='web' && c.lines.length?'manual only':'missing check'
}
export function factsForReview(){
 const ids=new Set()
 return facts.map(c=>{
  if(ids.has(c.id)||!c.anchors.length||!c.anchors.every(x=>x.trim())||!c.limit||!c.lines.every(Number.isInteger))throw Error('Invalid evidence')
  ids.add(c.id)
  return {...c,url:canonical(urls[c.id])}
 })
}
// The dated web review is a frozen human-readable record. Never renew it from a failed fetch.
export function audit(dir,receipts,now=new Date()){
 const pages=JSON.parse(readFileSync(dir+'/pages.json'))
 return factsForReview().map(c=>{
  const receipt=receipts[c.id],p=pages[c.url]
  const body=p?.digest&&/^[0-9a-f]{64}$/.test(p.digest)?readFileSync(dir+'/'+p.digest+'.txt','utf8'):null
  const status=inspect(c,receipt,body,now)
  return {...c,status,receipt,approved:false}
 })
}
