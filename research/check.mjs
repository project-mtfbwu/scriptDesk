import {canonical, hash, normalize, openPage} from './reader.mjs'

export async function inspect(item, signal, read=openPage) {
  const url=canonical(item.url)
  const accessed=new Date().toISOString()
  try {
    const page=normalize(await read(url,signal))
    const quotes=(item.quotes??[]).map(text=>({text,offset:page.indexOf(normalize(text))}))
    const located=quotes.length>0 && quotes.every(q=>normalize(q.text).length>=6 && q.offset>=0)
    // An exact match for one phrase cannot verify the rest of a compound claim.
    const numbers=t=>normalize(t).match(/\d+(?:[.,]\d+)*%?/g)??[]
    const present=new Set(numbers(quotes.filter(q=>q.offset>=0).map(q=>q.text).join(' ')))
    const unsupportedNumbers=numbers(String(item.claim)).filter(n=>!present.has(n))
    return {url,accessed,unsupportedNumbers,review:'required',allowedWording:null,hash:hash(page),quotes,status:located?'passages_located':'needs_evidence',
      claim:located?item.claim:null,limit:item.limit,kind:item.kind,
      relatedCase:located?item.relatedCase:undefined}
  } catch(e) {
    return {url,accessed,status:'inaccessible',reason:e.message}
  }
}
