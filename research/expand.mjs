// Reopen the original, retrieve complementary passages around missing details.
// This is retrieval only. Only identical captures qualify for a paired comparison.
import {hash,openPage,normalize} from './reader.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'

export function passages(text,claim,quote) {
  const words=t=>new Set(normalize(t).toLowerCase().match(/\d+(?:\.\d+)?%?|[a-z]{4,}/g)??[])
  const needed=words(claim)
  const selected=[quote]
  const candidates=text.split(/(?<=[.!?])\s+/).flatMap(s=>s.match(/.{1,220}(?:\s|$)/g)??[])
  for(let i=0;i<4;i++){
    for(const word of words(selected.at(-1))) needed.delete(word)
    let best='',score=0
    for(const s of candidates){
      if(s.includes(quote)||selected.includes(s)) continue
      const hits=[...words(s)].filter(w=>needed.has(w))
      const value=hits.reduce((n,w)=>n+(/\d/.test(w)?4:1),0)
      if(value>score){score=value;best=s}
    }
    if(!best) break
    selected.push(best)
  }
  return selected.map(textPart=>({text:textPart.trim(),offset:text.indexOf(textPart.trim())}))
}

export async function expand(report,read=openPage) {
  const ledger=[]
  for(const e of report.ledger.filter(e=>e.status==='passages_located')) {
    const text=normalize(await read(e.url,AbortSignal.timeout(15000)))
    if(hash(text)!==e.hash) throw Error('source changed, new review required for '+e.id)
    ledger.push({...e,quotes:passages(text,e.claim,e.quotes[0].text),review:'required',allowedWording:null})
  }
  return {id:report.id,card:{brief:{episode:report.card.brief.episode}},ledger}
}
if(import.meta.main){
  for(const file of process.argv.slice(2)){
    const result=await expand(JSON.parse(readFileSync(file,'utf8')))
    const path='runs/expanded-'+randomUUID()+'.json'
    writeFileSync(path,JSON.stringify(result,null,2),{flag:'wx',mode:0o600})
    console.log(path,result.ledger.map(e=>e.quotes.map(q=>q.offset)))
  }
}
