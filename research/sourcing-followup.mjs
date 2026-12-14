import {getPlatformProxy} from 'wrangler'
import {native} from './providers.mjs'
import {discover} from './discovery.mjs'
import {canonical} from './reader.mjs'
import {readDocument} from './pdf-reader.mjs'
import {capture} from './sourcing.mjs'
import rows from './refinement-results.json' with {type:'json'}
import plans from './sourcing.json' with {type:'json'}
import library from './case-library.json' with {type:'json'}
import {mkdtempSync,writeFileSync} from 'node:fs'

export function nextQuery(d,report){
 const plan=plans[d.episode]
 if(d.episode!==report.episode||!plan)throw Error('Wrong case target')
 const known=plan.cases.filter(([name,url])=>report.cases.some(c=>c.name===name&&c.url===canonical(url)&&c.digest))
 if(!known.length||known.some(c=>plan.criteria.every(k=>c[2].includes(k))))return null
 const gaps=plan.criteria.filter(k=>known.every(c=>!c[2].includes(k)))
 return [d.objective,'Prioritize '+(gaps.length?gaps:plan.criteria).join(', ')+'.',
  'Find a different primary account. Exclude '+known.map(c=>c[0]).join(', ')+'.',
  'Seek null or negative outcomes too. Search original reports, dated interviews or PDFs. Return URLs only. No adjacent substitute.'].join(' ')
}
if(import.meta.main){
 if(process.argv[2]!=='--paid')throw Error('Use --paid')
 const dir=mkdtempSync('runs/followup-')
 console.log(dir)
 const proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
 try{
  for(const d of rows){
   const report=await capture(d)
   const input=nextQuery(d,report)
   if(!input)continue
   const r=await native(proxy.env.AI,'openai','gpt-6-luna',input,true)
   const skip=new Set([...library,...report.cases,...d.findings].map(c=>canonical(c.url)))
   const leads=await discover(d.episode,r.urls,skip,readDocument,true)
   writeFileSync(dir+'/'+d.episode+'.json',JSON.stringify({input,queries:r.queries,usage:r.usage,searches:r.searches,leads},null,2),{flag:'wx',mode:0o600})
   console.log(d.episode,r.searches,r.urls.length,leads.map(l=>[l.hostname,l.status]))
  }
 }finally{await proxy.dispose()}
}
