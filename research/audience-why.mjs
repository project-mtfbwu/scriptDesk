import voices from './audience-voices.json' with {type:'json'}
import {canonical,hash} from './reader.mjs'
export function perspective(episode,records=voices){
 const row=records[episode]
 if(!row||!row.sources?.length||!row.routes?.length)throw Error('Missing audience')
 const ids=new Set(),urls=new Set()
 const sources=row.sources.map(([id,role,link,quote,claim,limit,extra=[]])=>{
  const url=canonical(link)
  if(![id,role,quote,claim,limit,...extra].every(v=>typeof v==='string'&&v.trim())||ids.has(id)||urls.has(url))throw Error('Missing or duplicate testimony')
  ids.add(id);urls.add(url)
  return {id,role,url,quote,extra,claim,limit,checked:'2026-12-15',status:'public self-report',mode:'manual page review'}
 })
 if(!ids.has(row.lead))throw Error('Unknown primary account')
 for(const ref of JSON.stringify(row).matchAll(/\[([FAP]\d+)\]/g))if(!ids.has(ref[1]))throw Error('Unknown reference')
 return {...row,sources,interpretation:'Motives beyond the excerpts, FOMO, entertainment and service fit are hypotheses. Separate people, never a single composite customer.',approved:false}
}
export function applyEvidence(card){
 const perspectiveRow=perspective(card.episode)
 const {version,...rest}=card
 if(hash(JSON.stringify(rest))!==version)throw Error('Stale ICP')
 const output={...rest,baseVersion:version,perspective:perspectiveRow}
 return {...output,version:hash(JSON.stringify(output))}
}
export function audienceSummary(id){
 const p=perspective(id)
 return {primary:p.lead,records:p.sources.map(s=>[s.id,s.role,s.quote,s.claim,s.limit]),scope:p.interpretation,choice:p.reality,proposedWhy:p.why,desiredFuture:p.desired,remainingGap:p.lag,check:p.ask,stop:p.disprove}
}
