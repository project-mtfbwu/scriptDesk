import {propose,cleanHooks} from './method-builder.mjs'
import pilots from './pilots.json' with {type:'json'}
import sheets from './sheets.json' with {type:'json'}
import journeys from './journeys.json' with {type:'json'}
import {readFile} from 'node:fs/promises'

// Editorial judgments for frozen pilots. New episodes require a separate review.
const routes={
  'OAS-109':{
    focus:'delivery cost by floor', adjacent:'delivery date by finish',
    narrator:'Can your showroom website quote an upstairs delivery?',
    founder:'Try the same sofa on two floors.',
    bridge:'In the showroom you can ask about the lift. Where does that conversation happen online?',
    action:'Keep the sofa and postcode fixed. Ask a shopper for the ground-floor and third-floor totals. Compare both with the delivery team’s quote.',
    rule:'If the charge depends on access, collect the details and quote before checkout. If the total is correct but hard to find, test placement alone.',
    cta:'Record both totals and the first unanswered question.',
    proof:'Factory to Home changed several answers together. Its mobile result was inconclusive.'
  },
  'OAS-801':{
    focus:'product dimensions', adjacent:'package contents',
    narrator:'Selling on Amazon and planning another shoot?',
    founder:'First, check what your photos already tell buyers.',
    bridge:'At a counter you could measure the product. Can a shopper tell whether it fits their shelf from the listing alone?',
    action:'Choose a recurring size question. Give a shopper the shelf dimensions and the listing. Check their answer against the specification.',
    rule:'If size is clear, keep the photos. Otherwise test one supporting image if eligible. With mock listings, measure understanding only.',
    cta:'Write down the answer before booking the shoot.',
    proof:'Onkata Hardware tested product and packaging imagery in the main image. That cannot establish the effect of a size diagram.'
  }
}
export function inspectHook(subniche,hook){
  const run=h=>cleanHooks({hooks:[h]},{allowed:new Set(),cases:new Set(),subniche,model:'offline QC'})
  const raw=run(hook).hooks[0]
  // Worker screens the narrator for result claims. Replay the founder separately.
  const issues=[]
  if(!raw.pickable)issues.push('Worker blocked opening')
  if(raw.checks.subniche[0]!=='PASS')issues.push('Audience missing')
  if(raw.checks.coherence[1].includes('fragment'))issues.push('Fragment')
  if(hook.founder?.trim()&&!run({line:hook.founder}).hooks[0].pickable)issues.push('Unsupported founder claim')
  if([hook.narrator,hook.founder,hook.line].filter(Boolean).some(t=>/[\r\n]/.test(t)))issues.push('Extra line')
  if(raw.founder!==(hook.founder??'')||raw.narrator!==(hook.narrator??'')||raw.line!==(hook.line??''))issues.push('Text changed during cleaning')
  return {original:hook,workerPickable:raw.pickable,issues}
}
export function calibrate(id){
  const b=pilots.find(p=>p.episode===id&&p.channel==='OAS')
  if(!b||!Object.hasOwn(routes,id))throw Error('Only reviewed OAS pilots')
  const m=propose(id),j=journeys[id],r=routes[id]
  const niche=sheets[b.sheet].fields.sub_niche.value
  const hook=inspectHook(niche,{route:'pattern',narrator:r.narrator,founder:r.founder})
  return {id,headline:b.headline,niche,scope:b.solution,focus:r.focus,hook,
    recognition:j.valid,bridge:r.bridge,proofLimit:r.proof,action:r.action,rule:r.rule,
    test:b.test,cta:r.cta,optionalExecution:j.serviceWhen,
    adjacent:{topic:r.adjacent,priorMethod:m.pattern.pattern_name,priorGap:m.pattern.knowledge_gap},
    background:m.background,caseStatus:m.caseStatus,writerEnabled:false,
    holds:['No approved exact case for long format','Founder review pending for tutorial, audience and hook','Independent research benchmark pending',...hook.issues]}
}
export async function reference(){
  const text=await readFile(new URL('../docs/samples/amazon-image-formula-walkthrough.md',import.meta.url),'utf8')
  const [,narrator,founder]=text.match(/^\*\*Narrator:\*\* (.+)\r?\n\*\*Founder:\*\* (.+)$/m)??[]
  if(!founder)throw Error('Check the Amazon rehearsal source')
  return inspectHook(sheets['1'].fields.sub_niche.value,{narrator,founder})
}
if(import.meta.main){
  const id=process.argv[2]
  const reports=(id?[id]:Object.keys(routes)).map(calibrate)
  if(process.argv[3]){
    if(reports.length!==1)throw Error('Specify an episode')
    const sample=JSON.parse(await readFile(process.argv[3],'utf8'))
    if(![sample.narrator,sample.founder].every(t=>typeof t==='string'&&t.trim()))throw Error('Supply narrator and founder')
    reports[0].comparison=inspectHook(reports[0].niche,{narrator:sample.narrator,founder:sample.founder})
  }
  console.log(JSON.stringify({amazonPaperRehearsal:await reference(),reports},null,2))
}
