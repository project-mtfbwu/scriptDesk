import {hash,normalize,openPage,canonical} from './reader.mjs'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import pilots from './pilots.json' with {type:'json'}
import prior from './loop-results.json' with {type:'json'}
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'

// Analyst-selected public leads. Each proposition is tied to one source and one excerpt.
const plans={
 'OAS-109':{
 question:'Can a buyer tell both where the sofa will be handed over and what it will cost?',
 action:'Use the same sofa and postcode for two addresses. Give one a working lift and the other a fifth-floor walk-up. Ask each shopper where the sofa will stop and what they will pay. Compare both answers with dispatch.',
 guardrail:'Count a correct price with the wrong handover point as a failed quote. Fix the promise before testing placement. Track completed orders and cancellations separately.',
 sources:[
 ['implementation','https://www.ikea.com/in/en/customer-service/terms-conditions/ikea-india-delivery-service-terms-and-conditions-pubc7928a40/','till the 4th floor only or will deliver the same at the building security/reception','IKEA India describes a fourth-floor limit or handover at security or reception when there is no elevator.','One retailer’s terms. This is not the showroom’s policy or evidence of conversion.','In case of no elevator'],
 ['behavior','https://baymard.com/research-articles/furniture-and-home-decor-ux-research','factor in delivery costs and logistical challenges','Furniture shoppers in the usability study considered both cost and logistics.','A usability observation cannot quantify lost orders.'],
 ['counterexample','https://convertica.org/ecommerce-case-study-12-7-increase-in-revenue/','Confidence 96% on desktop; mobile not significant','The agency reports an inconclusive mobile result.','The test changed multiple FAQs together. The desktop figure measures confidence, not revenue growth.']
 ]},
 'OAS-801':{
 question:'Does a buyer understand real-world scale, or can they already tell whether the item fits?',
 action:'Give shoppers a shelf width and ask whether the product fits. Then ask them to point to the dimension they used. If they misread the width, label that edge. If they read it correctly but misjudge scale, try a familiar object for comparison.',
 guardrail:'Compare correct fit decisions first. For eligible listings test just one secondary image and track units per visitor and returns. Comprehension alone cannot prove a lift.',
 sources:[
 ['behavior','https://baymard.com/research-articles/current-state-ecommerce-product-page-ux','users try to ascertain the size of a product from the product page images','Some shoppers use product images to infer size.','General usability research, not an Amazon India experiment.'],
 ['guidance','https://www.aboutamazon.in/news/small-business/how-to-start-selling-on-amazon','Use secondary images to showcase angles, close-ups, lifestyle shots, and size charts.','Amazon India suggests size charts in secondary images.','Guidance does not establish a sales effect.'],
 ['capability','https://sell.amazon.in/brand-registry','Run A/B tests on your product titles, descriptions, main or secondary images','Amazon India lists secondary images as an experiment option.','Check current account and listing eligibility. No seller outcome is implied.']
 ]},
 'PGS-101':{
 question:'Which funding step is still open after submitting the course application?',
 action:'For each award, record the course deadline, funding checkbox, invitation, extra form and submission receipt. Mark inapplicable steps separately. Check the relevant rules before treating the award application as complete.',
 guardrail:'An invitation is not an award. Count only confirmed funds toward the first payment. Never infer eligibility from nationality or the course name alone.',
 sources:[
 ['rule','https://www.some.ox.ac.uk/centres-research/the-oicsd/scholarships/','There is no separate application process for most of these scholarships.','Somerville describes most OICSD scholarships as having no separate application process.','Specific to this group of scholarships. Check course and award fit separately.'],
 ['exception','https://www.ox.ac.uk/admissions/graduate/fees-and-funding/fees-funding-and-scholarship-search/optiver-foundation-scholarships','tick the relevant box on the graduate application form','Oxford’s Optiver funding route requires a checkbox on the graduate application.','Check the relevant intake, course deadline, residence and applicant criteria.','',true],
 ['exception','https://www.ox.ac.uk/admissions/graduate/fees-and-funding/fees-funding-and-scholarship-search/optiver-foundation-scholarships','we will ask you to complete an additional scholarship application form','Applicants meeting the advertised Optiver criteria are asked for an additional form.','This is a rule, not a record of how an applicant decided.','',true]
 ]}
}
export async function collect(b,read=openPage,manual=false){
 const card=context(b),audience=audiencePlan(card),base=prior.find(r=>r.episode===b.episode)
 if(!base||base.revision!==card.revision||!audience.publicQuestion)throw Error('Recheck audience or revision')
 const p=plans[b.episode],findings=[],missing=[],cache=new Map()
 for(const [i,[kind,raw,quote,claim,limit,contextCue,assisted]] of p.sources.entries()){
  const url=canonical(raw),id='E'+String(i+1).padStart(3,'0')
  if(!cache.has(url))cache.set(url,await read(url,AbortSignal.timeout(12000)).then(normalize).catch(()=>null))
  const text=cache.get(url)
  const offset=text?.indexOf(quote)??-1
  if(offset<0&&!(assisted&&manual&&!text)){missing.push({id,url,reason:text?'changed':'unavailable'});continue}
  if(contextCue&&!text.slice(Math.max(0,offset-140),offset).includes(contextCue)){missing.push({id,url,reason:'context missing'});continue}
  findings.push({id,url,kind,quote,claim,limit,hash:hash(text??quote),offset:text?offset:null,provenance:text?'reader':'manual',
    context:contextCue||null})
 }
 return {episode:b.episode,revision:card.revision,objective:base.objective,question:p.question,
  findings,missing,action:p.action,guardrail:p.guardrail,exact:false,approved:false}
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const path=mkdtempSync('runs/decision-')+'/results.json'
 const out=await Promise.all(pilots.map(b=>collect(b)))
 writeFileSync(path,JSON.stringify(out,null,2),{flag:'wx'})
 console.log(path,out.map(r=>[r.episode,r.findings.length,r.missing.length]))
}
