import {combine} from './release-audit.mjs'
import {decisionHash} from './writer-adapter.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import decisions from './refinement-results.json' with {type:'json'}
export function assemble(trials,get,bills){
 const used=new Set()
 return decisions.map(d=>{
  const t=trials.find(x=>x.episode===d.episode)
  if(!t||t.decisionHash!==decisionHash(d)||t.status!=='held'||t.input!==null)throw Error('Wrong held trial')
  const reviews=['anthropic','openai'].map(provider=>get(d.episode,provider))
  const meters=reviews.map(r=>{
   const matches=bills.filter(b=>b[1].startsWith(r.provider+'/')&&b[2]===r.usage.input_tokens&&b[3]===r.usage.output_tokens)
   if(matches.length!==1||used.has(matches[0][0]))throw Error('Ambiguous cost')
   used.add(matches[0][0])
   return matches[0]
  })
  return {...combine(d,reviews),meters,headline:t.headline,outline:t.outline,
    readerMatches:t.evidence.filter(e=>e.verified).map(e=>e.id),
    manual:d.findings.filter(f=>f.provenance==='manual').map(f=>f.id),
    status:t.status,blockersAtTrial:t.blockers,writerInput:t.input}
 })
}
if(import.meta.main){
 const [trial,dir,meter]=process.argv.slice(2)
 const read=p=>JSON.parse(readFileSync(p))
 const rows=assemble(read(trial),(id,provider)=>read(dir+'/'+id+'-'+provider+'.json'),read(meter))
 writeFileSync(dir+'/trial-pack.json',JSON.stringify(rows,null,2),{flag:'wx'})
}
