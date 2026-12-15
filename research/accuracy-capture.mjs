import {openPage,hash,canonical,normalize} from './reader.mjs'
import {mkdtempSync,writeFileSync} from 'node:fs'
import sources from './accuracy-sources.json' with {type:'json'}
export async function capture(urls,read=openPage){
 const dir=mkdtempSync('runs/accuracy-')
 console.log(dir)
 const pages={}
 const pending=[...new Set(Object.values(urls).map(canonical))]
 await Promise.all(Array.from({length:4},async()=>{
  while(pending.length){
   const url=pending.shift(),time=new Date().toISOString()
   try{
    const body=normalize(await read(url,AbortSignal.timeout(18000)))
    const digest=hash(body)
    writeFileSync(dir+'/'+digest+'.txt',body,{mode:0o600,flag:'wx'})
    pages[url]={time,digest}
   }catch(e){pages[url]={time,error:e.message}}
  }
 }))
 writeFileSync(dir+'/pages.json',JSON.stringify(pages,null,2),{mode:0o600,flag:'wx'})
 console.log(Object.values(pages).filter(p=>p.digest).length,'of',Object.keys(pages).length)
}
if(import.meta.main)await capture(sources)
