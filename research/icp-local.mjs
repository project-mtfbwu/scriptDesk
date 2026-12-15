import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import {hash} from './reader.mjs'
import pilots from './pilots.json' with {type:'json'}
import research from './problem-results.json' with {type:'json'}
import previous from './core-revision.json' with {type:'json'}
import reviews from './core-results.json' with {type:'json'}
const schema=readFileSync(new URL('../src/icp.ts',import.meta.url),'utf8').split('export const ICP_FIELDS:')[1].split('const FIELD_KEYS')[0]
export const fields=[...schema.matchAll(/\["(\w+)", "([^"]+)", "([^"]+)"\]/g)].map(([,key,label,group])=>({key,label,group}))
if(fields.length!==30)throw Error('Review ICP schema')
const read=f=>JSON.parse(readFileSync(f,'utf8'))
export function snapshot(dbPath,channelFile){
 const db=new DatabaseSync(dbPath,{readOnly:true})
 try{
  const sheets=db.prepare('SELECT id,channel,name,fields,questions,language,conflicts FROM icp_sheets WHERE id IN (1,2) AND channel=?').all('OAS')
  const local=db.prepare('SELECT key,title FROM episodes WHERE key IN (?,?,?)').all(...pilots.map(b=>b.episode))
  return {channels:read(channelFile),local,sheets:Object.fromEntries(sheets.map(r=>[r.id,{...r,...Object.fromEntries(['fields','questions','language','conflicts'].map(k=>[k,JSON.parse(r[k])]))}]))}
 }finally{db.close()}
}
const match={
 'OAS-109':{source:'Production and calendar title match. Local episode excluded.',segment:0,goal:'Keep showroom trust while earning better qualified enquiries between visits.',ask:'Before paying for traffic, which pre-order questions did the last WhatsApp enquiries repeat? Separate delivery tracking after purchase.',routes:{
 unknown:'Pair one salesperson’s answer with dispatch for the same sofa, floor and lift. Then ask a shopper for the charge and handover point before opening the cart.',
 conflict:'Resolve the mismatch between sales and dispatch before changing the page. Confirm the promise again in writing.',
 hidden:'Compare identical wording in two positions only after dispatch agrees. Track completed orders and margin after cancellations.',
 clear:'Skip the layout change. Ask whether service limits, stock or timing ruled out the order.'}},
 'OAS-801':{source:'Exact local walkthrough. No matching production episode.',segment:1,goal:'Protect the margin from existing traffic before paying for another shoot.',ask:'For the same listing, was the last return the wrong unit, wrong dimensions or a correct item that did not fit?',routes:{
 unknown:'Compare ordered variant, warehouse code, measured return and expected fit before buying photography. Uninspected returns remain unknown.',
 mismatch:'Trace the affected stock and label mapping first. Hold photography spend.',
 lowTraffic:'Use the existing photo and a mock with one dimension marked. Ask about a narrow and a wide opening. Report comprehension only.',
 eligible:'If the correct unit arrived and scale is unclear, compare one image on an eligible listing. Check contribution after returns and shoot costs.'}},
 'PGS-101':{source:'Production and PGS-SH-001 match by title. Computing is a pilot assumption. Local marketing episode excluded.',segment:0,goal:'Shortlist a reachable career path while keeping an affordable fallback.',ask:'Which role should the course unlock? Is funding essential, and has the applicant studied at this level before?',routes:{
 unknown:'Compare role requirements with course content first. Confirm funding need, study history and referee availability before relying on an award.',
 independent:'Compare two courses against the same career goal. Check prerequisites and referee readiness. Skip scholarship work.',
 first:'Check first-degree history, residence and award-specific requirements. Track course submission, references and additional forms separately.',
 second:'Exclude Felix for another master’s. Verify other awards independently. Keep an affordable alternative until support is confirmed.'}}
}
// Public-only templates. Never interpolate the profile or user input.
const publicRoutes={
 conflict:'Indian furniture delivery quotes. Which merchant policies distinguish stairs, lift access and handover? Look for conflicting promises and ways to check them.',
 hidden:'Furniture mobile delivery disclosure. Look for tests isolating identical delivery information in two positions, including null results and cancellations.',
 clear:'Furniture buying decisions when delivery is already understood. Seek direct buyer evidence of stock, timing or access limits before recommending a redesign.',
 mismatch:'Amazon India seller returns. How can a seller distinguish fulfilment label mismatch from inaccurate size information? Find official guidance and contrary examples.',
 lowTraffic:'How can low-traffic marketplace sellers test whether shoppers understand dimensions without drawing sales conclusions? Find usability studies and limitations.',
 eligible:'Amazon India supporting-image experiments for size comprehension. Check eligibility, measurable outcomes, returns and confounds.'
}
export function route(b,scenario={}){
 const a=audiencePlan(context(b),scenario), spec=match[b.episode]
 if(!spec||!pilots.some(p=>p.episode===b.episode&&context(p).revision===a.revision))throw Error('Unmatched brief')
 if(scenario.condition!==undefined&&b.channel==='PGS')throw Error('Wrong scenario')
 const key=b.channel==='PGS'?a.route:scenario.condition??'unknown'
 if(!Object.hasOwn(spec.routes,key))throw Error('Unknown branch')
 if(a.status==='needs_desire')return {key:'inactive',next:a.next,question:null,offer:null,pain:null}
 return {key,next:spec.routes[key],question:publicRoutes[key]??a.publicQuestion,offer:null,pain:a.pain}
}
export function profile(b,source){
 const card=context(b),a=audiencePlan(card),spec=match[b.episode],ch=source.channels[b.channel],saved=source.sheets[b.sheet]
 const direction=route(b)
 if(!ch||ch.northStar!==card.profile.northStar||!ch.icp?.[spec.segment]||!ch.message)throw Error('Channel mismatch')
 if(b.channel==='OAS'&&(!saved||saved.channel!==b.channel||String(saved.id)!==b.sheet||saved.name!==card.sheet.name||Object.keys(saved.fields).length!==Object.keys(card.sheet.fields).length||Object.entries(saved.fields).some(([k,v])=>v.value!==card.sheet.fields[k]?.value||v.status!==card.sheet.fields[k]?.status)))throw Error('Sheet drift')
 if(b.channel==='PGS'&&saved)throw Error('Unexpected PGS mapping')
 const local=source.local.find(x=>x.key===b.episode)
 const localMatch=local?.title===b.headline
 if(b.episode==='OAS-801'&&!localMatch)throw Error('Walkthrough mismatch')
 const slots=fields.map(({key,label,group})=>({key,label,group,...((saved??card.sheet).fields[key]??{value:null,status:b.channel==='PGS'&&key==='their_customers'?'not applicable':'unknown'})}))
 const paths=Object.fromEntries(Object.keys(spec.routes).map(key=>[key,route(b,b.channel==='PGS'?({unknown:{},first:{funding:'yes',priorMasters:'no'},second:{funding:'yes',priorMasters:'yes'},independent:{funding:'no'}})[key]:{condition:key}).next]))
 paths.inactive=route(b,{desire:'absent'}).next
 const facts=research.find(x=>x.episode===b.episode)
 const evidence=reviews.find(x=>x.episode===b.episode).revision.support
 const signals=previous[b.episode].claims.filter(c=>evidence.some(e=>e.id===c[0]&&e.status==='supported')).map(([id,kind,ref,claim,,limit])=>({id,kind,claim,limit,url:/^P\d+$/.test(ref)?facts.problem.evidence[+ref.slice(1)].url:ref.startsWith('E')?facts.passages.find(x=>x.id===ref).url:ref}))
 const out={episode:b.episode,title:b.headline,revision:card.revision,channel:b.channel,localMatch,source:spec.source,profile:ch,channelRules:card.profile,segment:ch.icp[spec.segment],slots,plan:a,signals,paths,goal:spec.goal,ask:spec.ask,direction,stage:b.stage,region:b.region,language:b.language,questions:saved?.questions??[],languageSamples:saved?.language??[],conflicts:saved?.conflicts??[],kpi:facts.metric,approved:false}
 return {...out,version:hash(JSON.stringify(out))}
}
export function material(p,full){
 const prior=previous[p.episode]
 const common={decision:research.find(x=>x.episode===p.episode).problem.decision,audience:prior.people,observations:p.signals.map(x=>[x.id,x.kind,x.claim,x.limit]),test:prior.method,stop:prior.stop}
 if(!full)return common
 const a=p.plan
 return {...common,channel:[p.profile.northStar,p.channelRules.logline,p.segment,p.profile.notIcp],market:[p.region,p.language,p.stage,a.pillar],roles:a.roles,
  profileFields:p.slots.filter(x=>x.value).map(x=>[x.key,x.value,x.status]),missing:p.slots.filter(x=>!x.value).map(x=>x.key),unknown:a.unknowns,
  journeyHypothesis:a.journey.map(x=>[x.stage,x.question]),barrier:a.pain,goal:p.goal,check:p.ask,branches:p.paths,alternative:a.alternative,metric:p.kpi.name,offer:null,
  limits:'These are audience segments. Public examples do not confirm a specific customer’s demand or budget. Founder labels indicate founder judgment.'}
}
export function judge(cards,binary){
 const jobs=cards.flatMap((p,i)=>(i%2?[true,false]:[false,true]).map(full=>({episode:p.episode,arm:full?'full':'basic',input:material(p,full)})))
 jobs.push({episode:'negative',arm:'basic',input:{audience:'Everyone',decision:'Buy our product because we say so.'}})
 jobs.push({episode:'positive',arm:'basic',input:`Documented example for calibration. The owner of a 4-person repair shop signs the order and pays from the business. In a dated interview the owner said, "I need to stop paying overtime on Friday, but cannot add a shift." Payroll shows overtime in 11 of 12 Fridays. Staff logs attribute 10 episodes to duplicate manual entry. The owner tried reminders without improvement. Compare the log with actual queue timestamps, then automate duplicate entry only if delays recur. If arrivals bunch before close, change bookings instead. Check overtime per Friday, refunds and missed jobs after four weeks. The budget is capped at $60 per month per signed decision record.`})
 const raw=execFileSync(binary,[],{input:jobs.map(j=>JSON.stringify(j.input)).join('\n')+'\n',encoding:'utf8',timeout:180000}).trim().split('\n').map(JSON.parse)
 if(raw.length!==jobs.length)throw Error('Incomplete review')
 return jobs.map(({episode,arm,input},i)=>({episode,arm,inputHash:hash(JSON.stringify(input)),...raw[i]}))
}
if(import.meta.main){
 const [db,channelFile,binary]=process.argv.slice(2)
 const source=snapshot(db,channelFile),cards=pilots.map(b=>profile(b,source))
 const dir=mkdtempSync('runs/icp-local-')
 console.log(dir)
 const save=(name,data)=>writeFileSync(dir+'/'+name+'.json',JSON.stringify(data,null,2),{flag:'wx',mode:0o600})
 save('cards',cards)
 if(binary){
  const result=judge(cards,binary)
  save('scores',result)
  console.log(result.map(x=>[x.episode,x.arm,x.score,x.error?.slice(0,80),x.raw?.slice(0,100)]))
 }
}
