import targets from './case-targets.json' with {type:'json'}
import {audiencePlan} from './audience.mjs'
import {followup} from './followup.mjs'
import {dossier} from './dossier.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {investigate,replay,context} from './desk.mjs'
import {native} from './providers.mjs'
import pilots from './pilots.json' with {type:'json'}

const [mode,file]=process.argv.slice(2)
const adaptive=process.env.INVESTIGATE==='1'
const hunting=adaptive||process.env.CASE_HUNT==='1'
const fullICP=process.env.FULL_ICP==='1'
if(fullICP&&(hunting||file||process.env.REVIEW_FILE||mode==="--recheck"))throw Error('Choose an unmodified audience pilot for full ICP')
const guided=fullICP||hunting||mode==='--audience'||process.env.AUDIENCE_GUIDED==='1'
if(guided&&(file||process.env.REVIEW_FILE)) throw Error('Select a built-in pilot without a review override')
const scenario={funding:process.env.NEEDS_FUNDING,priorMasters:process.env.PRIOR_MASTERS,desire:process.env.ACTIVE_DESIRE}
const providers={'--paid-claude':['anthropic','claude-haiku-5.5'],'--paid-openai':['openai','gpt-6-luna']}
const paid=Object.hasOwn(providers,mode)
if(!paid&&mode!=='--recheck'&&mode!=='--audience') throw Error('Choose --recheck, --paid-claude or --paid-openai')
const briefs=file?[JSON.parse(readFileSync(file,'utf8'))]:pilots
const questions=[
  'Which named furniture retailer measured adding delivery information on a product page? Check mobile versus desktop.',
  'Which Amazon India sellers measured changing a single supporting image to explain product size? Check experiment eligibility.',
  'How can a UK masters applicant miss funding while a course is open? Find Oxford official deadlines and a firsthand student example.'
]
if(file && paid && !briefs[0].publicQuestion) throw Error('Provide publicQuestion separately')
const selected=briefs.filter(b=>!process.env.ONLY_EPISODE||b.episode===process.env.ONLY_EPISODE)
if(!selected.length) throw Error('Unknown episode')
if(hunting&&(!paid||selected.some(b=>b.channel==='PGS'&&scenario.funding==='no')))
  throw Error('Choose a paid case route matching the funding need')
const cards=new Map()
if(fullICP){
  const {snapshot,profile,route}=await import('./icp-local.mjs')
  const source=snapshot(process.env.ICP_DB,process.env.ICP_CHANNELS)
  for(const b of selected){
    const card=profile(b,source)
    const decision=route(b,{...scenario,condition:process.env.ICP_CONDITION})
    let local=card
    if(mode==='--audience' && decision.key!=='inactive'){
      const {applyEvidence}=await import('./audience-why.mjs')
      local=applyEvidence(card)
    }
    cards.set(b,{...local,activeDecision:decision})
  }
}
const plans=new Map(selected.map(b=>[b,guided?audiencePlan(context(b),scenario):null]))
if(!guided) selected.forEach(context)
if(fullICP&&mode!=='--audience'&&selected.some(b=>!plans.get(b).publicQuestion))throw Error('needs_desire')
if(paid&&guided&&selected.some(b=>!plans.get(b).publicQuestion)) throw Error('needs_desire')
mkdirSync('runs',{recursive:true,mode:0o700})
const id=randomUUID()
const prior=process.env.REVIEW_FILE
if(prior&&(!paid||file||!process.env.ONLY_EPISODE)) throw Error('Select one built-in pilot for follow-up')
const retry=prior?followup(JSON.parse(readFileSync(prior,'utf8')),process.env.ONLY_EPISODE):null
if(retry&&!retry.question) throw Error('Already awaiting founder review')
let proxy, reserved=0
try {
  if(paid) {
    const {getPlatformProxy}=await import('wrangler')
    proxy=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
  }
  for(const [i,b] of briefs.entries()) {
    if(process.env.ONLY_EPISODE && b.episode!==process.env.ONLY_EPISODE) continue
    let audience=plans.get(b)
    const localCard=cards.get(b)
    if(localCard){
      const {version,...base}=audience
      audience={...base,route:localCard.activeDecision.key,next:localCard.activeDecision.next,publicQuestion:localCard.activeDecision.question,contextVersion:localCard.version}
      if(localCard.perspective){
        const {decisionReview}=await import('./voice-focus.mjs')
        audience.customerReview=decisionReview(localCard,localCard.activeDecision.key)
        const {priorities}=await import('../src/icp-priorities.ts')
        const starter=priorities(b.channel).find(p=>p.pilot===b.episode)
        if(starter) audience.customerReview.decisionHypothesis=starter
        if(audience.route==='unknown'){
          audience.conditionalNext=audience.next
          audience.next=starter?.account.probe??audience.customerReview.probe.ask
        }
      }
      audience.version=createHash('sha256').update(JSON.stringify(audience)).digest('hex')
      writeFileSync('runs/icp-'+id+'-'+i+'.json',JSON.stringify(localCard,null,2),{flag:'wx',mode:0o600})
      console.log('Local decision',b.episode,localCard.activeDecision.key)
    }
    if(mode==='--audience'){
      const path='runs/audience-'+id+'-'+i+'.json'
      writeFileSync(path,JSON.stringify(audience,null,2),{flag:'wx',mode:0o600})
      console.log(path,b.episode,audience.route,audience.next)
      continue
    }
    const start=Date.now()
    const search=async(input,signal)=>{
      if(signal.aborted||reserved>=(adaptive?9:6)) throw Error('budget_exhausted')
      reserved++
      writeFileSync('runs/'+id+'-attempt-'+reserved+'.json',JSON.stringify({mode,start:Date.now()}),{flag:'wx'})
      return native(proxy.env.AI,...providers[mode],input)
    }
    const question=hunting?targets[b.episode].question:audience?.publicQuestion??retry?.question??(file?b.publicQuestion:questions[i])
    const result=paid?await investigate(b,question,search,undefined,AbortSignal.timeout(adaptive?180000:120000),adaptive):await replay(b)
    const path='runs/'+id+'-'+i+'.json'
    const report={id,mode,audience,hunting,parentReview:retry?.parent,at:new Date().toISOString(),ms:Date.now()-start,...result}
    writeFileSync(path,JSON.stringify(report,null,2),{flag:'wx',mode:0o600})
    writeFileSync(path+'.txt',dossier(report),{flag:'wx',mode:0o600})
    console.log(path,b.episode,report.ms,result.stop,result.ledger.map(e=>e.status),
      result.log.map(e=>[e.trace?.searches,e.trace?.usage?.input_tokens,e.trace?.usage?.output_tokens,e.error]))
    if (result.log.some(e=>e.error||paid&&!e.trace?.usage)) break
  }
} finally {await proxy?.dispose()}
