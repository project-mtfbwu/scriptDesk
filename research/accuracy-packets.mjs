import {readFileSync,writeFileSync} from 'node:fs'
import {audit,record} from './accuracy.mjs'
import {hash} from './reader.mjs'
import receipts from './accuracy-receipts.json' with {type:'json'}
import web from './accuracy-web.json' with {type:'json'}
import decisions from './accuracy-decisions.json' with {type:'json'}
import revised from './accuracy-scoped.json' with {type:'json'}
export function packetEvidence(c,w){
 if(!w?.bothMatched||w.record!==record(c)||!['located','manual only'].includes(c.status)||w.offsets.length!==c.anchors.length||w.offsets.some(x=>!Number.isInteger(x)||x<0))throw Error('Unconfirmed '+c.id)
 const {id,url,kind,anchors,limit,claim,lines}=c
 return {id,url,kind,claim,anchors,limit,lines,lineOffsets:w.offsets,lineSHA256:w.digest,...(c.status==='located'?{pageSHA256:c.receipt.digest,pageOffsets:c.receipt.offsets}:{independentReader:c.receipt.readerError})}
}
export function packets(dir,prefix,now=new Date()){
 const claims=audit(dir,receipts,now)
 return Object.entries(revised).map(([k,{include,...brief}])=>{
  const evidence=include.map(id=>{
   const c=claims.find(c=>c.id===id)
   if(!c||!id.startsWith(k))throw Error('Missing claim')
   return packetEvidence(c,web[id])
  })
  return prefix+JSON.stringify({question:decisions[k].question,...brief,
   verification:'15 Dec 2026 public source audit. Opened each URL through web retrieval and fetched the cited line range again. Code matched every anchor on both reads, normalizing whitespace and apostrophes. Line offsets and SHA256 refer to normalized joined source lines. Same cache possible. When present, page offsets and SHA256 record a separate HTTPS fetch. HTTP errors are for this second client only. Hashes detect drift, not truth. No private data or outcome measures. Only in-scope evidence shown. Excluded conflicts, unrelated markets and anecdotes that cannot establish rules.',
   evidence})
 })
}
if(import.meta.main){
 const dir=process.argv[2]
 const prefix=readFileSync('accuracy-rubric.txt','utf8')
 const inputs=packets(dir,prefix)
 console.log(inputs.map(x=>[x.length,hash(x)]))
 writeFileSync(dir+'/scoped.json',JSON.stringify(inputs),{flag:'wx',mode:0o600})
}

import published from './accuracy-publisher.json' with {type:'json'}
export function publisherInputs(dir,prefix,now=new Date()){
 const claims=audit(dir,receipts,now)
 return Object.entries(published).map(([k,{include,checks,...decision}])=>{
  if(include.length!==checks.length)throw Error('Incomplete browser checks')
  const evidence=include.map((id,i)=>{
   const c=claims.find(c=>c.id===id)
   const {independentReader,...item}=packetEvidence(c,web[id])
   return {...item,renderedPageCheck:checks[i]}
  })
  return prefix+JSON.stringify({question:decisions[k].question,...decision,
   provenance:'15 December 2026. Direct rendered publisher pages opened in a separate interactive browser. Checked visible labels, expanded sections and read surrounding exceptions. Section notes are paraphrases. For numbered line records, two additional web viewer reads matched all excerpts in code. Lines, offsets and SHA256 refer to normalized joined lines in that viewer. Optional page hashes and offsets are from a separate plain HTTPS reader which could not load Oxford (403). The rendered Oxford pages did load. Repeated reads of one publisher are not independent studies. Checks are reproducible through URLs and named sections. No private records or experiment results. Proposed protocols are untested.',evidence})
 })
}

import field from './accuracy-field.json' with {type:'json'}
export function fieldInputs(dir,prefix,now=new Date()){
 const claims=audit(dir,receipts,now)
 return Object.entries(field).map(([key,details])=>{
  const ids=key==='F'?['F2']:['A2','A4']
  const evidence=ids.map(id=>packetEvidence(claims.find(c=>c.id===id),web[id]))
  return prefix+JSON.stringify({question:decisions[key].question,...details,
   verification:'The linked page text was read through the web viewer twice. Both reads matched the supplied anchors at the cited lines in code. Page offsets refer to a separate normalized HTTPS fetch. Section notes describe an additional interactive browser inspection. Limitations apply separately to each source. Hashes detect changes only. No personal data or purchase outcome records.',
   evidence,...(key==='A'?{extra:published.A.extra}:{})})
 })
}

// Retain the independent sources alongside the case rather than substituting the case.
export function combinedInputs(dir,prefix,now=new Date()){
 const publisher=publisherInputs(dir,prefix,now)
 return fieldInputs(dir,prefix,now).map((text,i)=>{
  const original=JSON.parse(publisher[i].slice(prefix.length))
  const local=JSON.parse(text.slice(prefix.length))
  const evidence=[...original.evidence,...local.evidence.filter(c=>!original.evidence.some(o=>c.id===o.id))]
  const comparison=i===0?
  'F2 is the measured page. F3 is an independent example of an endpoint condition, not an Icon policy. F5 is evidence of one person using a cart to find a different delivery option. Neither proves Icon shoppers missed a fee. The measured gap concerns document layout alone.':
  'A2 is a seller account of a possible mismatch, not evidence against a particular seller. A10 is the official packaging rule. A6 is a different site and product, showing that size ambiguity is possible without a dispatch error. A4 documents the option of a listing test only. Neither explanation is established for an unexamined order.'
  return prefix+JSON.stringify({question:original.question,comparison,case:local.case,observations:local.observations,method:local.method,
   decision:i===0?'Record actual quoted price and physical endpoint as two unknowns. On the measured page only, test whether presenting the condition beside the banner changes predictions. No tariff or change recommended for another business.':'No stock or photography decision is supported for an unspecified listing. For the reported incident the first open question is the product identity. A separate question is the expectation of the buyer. No procedural remedy is prescribed.',
   proposedTest:i===0?local.protocol:local.decision,verification:original.provenance,evidence,extra:original.extra})
 })
}
