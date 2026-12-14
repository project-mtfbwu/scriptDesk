import sources from './audience-sources.json' with {type:'json'}
import journeys from './journeys.json' with {type:'json'}
import pilots from './pilots.json' with {type:'json'}
import {hash} from './reader.mjs'

// Only the curated public question can leave the local desk. Never interpolate notes or sheet values.
export function audiencePlan(card,scenario={}) {
  const {brief:b,sheet,profile}=card
  const seed=pilots.find(p=>p.episode===b.episode)
  const plan=journeys[b.episode]
  if(!seed||!plan||plan.channel!==b.channel||plan.sheet!==b.sheet||b.customSheet||
    ['headline','region','stage','decisionMaker','solution','objective','pillar'].some(k=>seed[k]!==b[k]))
    throw Error('needs_journey_review')
  const {funding='unknown',priorMasters='unknown',desire='provisional'}=scenario
  const accepted=['yes','no','unknown']
  if(!accepted.includes(funding)||!accepted.includes(priorMasters)||!['provisional','confirmed','absent'].includes(desire))
    throw Error('invalid_scenario')
  const pgs=b.channel==='PGS'
  if(!pgs&&(funding!=='unknown'||priorMasters!=='unknown')) throw Error('wrong_channel')
  const route=!pgs?'unknown':funding==='no'?'independent':priorMasters==='yes'?'second':
    priorMasters==='no'&&funding==='yes'?'first':'unknown'
  const active=desire!=='absent'
  const refs=!active?[]:(sources[b.episode]??[]).filter(s=>route!=='independent'||s.id==='course')
    .map(s=>({...s,kind:s.id==='voice'?'observed_once':'official_rule',refreshBeforeUse:s.id!=='voice'}))
  const {publicQuestions,stages,...hypotheses}=plan
  const output={
    sources:refs,revision:card.revision,episode:b.episode,scenario:{funding,priorMasters,desire},route,
    status:active?'provisional':'needs_desire',approved:false,
    audience:sheet.fields.sub_niche,roles:{decider:b.decisionMaker,beneficiary:b.beneficiary,
      payer:pgs?null:b.payer,influencer:plan.influencer,customer:plan.customer},
    pillar:profile.pillars[b.pillar],existence:sheet.fields.current_existence,
    stability:sheet.fields.current_stability,dependency:sheet.fields.stability_dependency??null,
    known:sheet.fields.existing_knowledge,desired:active?sheet.fields.human_desires:null,
    future:active?sheet.fields.higher_stability:null,
    hypotheses:active?hypotheses:null,
    journey:active?stages.filter((s,i)=>!(route==='independent'&&i===1)).map(([stage,action,question])=>
      ({stage,action,question,status:'hypothesis',observedLanguage:null,evidence:[]})):[],
    pain:active?{desire:sheet.fields.human_desires.value,stage:b.stage,status:'hypothesis',
      barrier:b.barrier,connected:b.subBarriers}:null,
    next:route==='second'?'Exclude Felix for another master’s. Check a different funding route before relying on it.':
      route==='first'?'Check remaining Felix conditions. Do not assume eligibility or an award.':
      route==='independent'?'Compare course fit and confirm referees before committing.':
      pgs?'Confirm whether funding is essential and whether the applicant previously studied at this level.':plan.action,
    alternative:b.alternative,offer:null,optionalService:active?card.commercialFit:null,
    unknowns:{timeBudget:null,moneyBudget:null,attemptResults:null,desireIntensity:null,commercialReadiness:null},
    publicQuestion:active?publicQuestions[route]:null
  }
  if(!active) output.next='Confirm an active goal before proposing a problem or service.'
  if(active&&route==='independent'){
    output.future={value:'A shortlist aligned with the target role and application timeline',status:'hypothesis'}
    output.pain=null
    output.hypotheses={valid:plan.valid,signal:'What skill or role should the applicant test against the curriculum?'}
    output.alternative='Compare another course against the same role.'
    output.optionalService=null
    output.journey.at(-1).action='Compare the course with another route.'
    output.journey.at(-1).question='Is the course worth the time commitment?'
  }
  if(!active) output.alternative=null
  if(active&&pgs&&route!=='independent'){
    output.journey[1].contextRefs=['felix','clarendon','voice']
    output.journey[1].check='Distinguish an invitation to explore funding, consideration for an award and written confirmation of funding.'
    output.journey[1].question=route==='second'?'Which other award considers a second master’s?':
      route==='first'?'Which residency, study history and financial need checks remain?':
      'Is funding essential, and has the applicant studied at this level before?'
  }
  return {...output,version:hash(JSON.stringify(output))}
}
