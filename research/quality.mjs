import base from './decision-results.json' with {type:'json'}
import {hash,normalize,openPage} from './reader.mjs'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import pilots from './pilots.json' with {type:'json'}
const course='https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science'
const clarendon='https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/clarendon/applicants'
const plans={
 'OAS-109':{
 insight:'A cart addition can be a delivery enquiry. Fewer cart additions can coexist with better buying decisions.',
 action:'Before redesigning, give mobile shoppers the same sofa, postcode and floor. Change only lift access. Ask for the delivered total and where the sofa stops before adding it to the cart. Compare both with dispatch. If the quote is wrong, fix the rule. If the quote is right but hidden, test the identical answer above price against its current position.',
 guardrail:'Record correct pairs per attempt and why shoppers opened the cart. If both answers are already clear, skip the redesign. Randomize eligible mobile sessions and compare completed orders per session and contribution after delivery and cancellations. A fall in cart additions alone can mean fewer lookups. Keep the control if margin falls or results are inconclusive.',
 sources:[
 [1,'She added the item to her cart to check if pick-up was available','A participant used the cart to check pickup availability.','One CB2 usability observation. No prevalence or sales estimate.','A participant at CB2'],
 [0,'In the case of an elevator, the customer has to ensure prior necessary approvals','IKEA India requires the customer to arrange lift approvals.','Confirm your own carrier’s rules.'],
 [0,'In case of no elevator, our transport provider can deliver the articles till the 4th floor only','IKEA India limits upstairs delivery without an elevator.','Security or reception handover is another possible outcome.'],
 [2,'Confidence 96% on desktop; mobile not significant','The agency reported an inconclusive mobile result.','Multiple FAQs changed together. This cannot isolate placement.']
 ]},
 'OAS-801':{
 insight:'A shopper can say “yes” to every fit question and appear correct if every example fits. Include a near miss.',
 action:'Before paying for a shoot, verify maximum outside width, including handles. Example with no extra clearance needed and other dimensions fixed: show a 31 cm box against 30 cm and 32 cm openings in random order. Ask for both fit decisions and the edge used. Wrong edge? Label it. Correct edge but poor scale judgment? Try a familiar object beside the product.',
 guardrail:'Use separate uncoached shoppers for original and mock images. Count both-correct pairs and false fits separately. Reject a mock that increases false fits. If both are already clear, skip the shoot. For eligible listings isolate one secondary image, hold price and inventory steady and check units per visitor, returns and net contribution after production cost. No reliable gain, keep the original.',
 sources:[
 [0,'This participant at Burke Decor was unable to determine the height of the lamp from the pictures','A Burke Decor participant could not establish lamp height from pictures.','One usability observation outside Amazon.'],
 [1,'Use secondary images to showcase angles, close-ups, lifestyle shots, and size charts.','Amazon India suggests size charts in secondary images.','Guidance only.'],
 [2,'Run A/B tests on your product titles, descriptions, main or secondary images','Amazon India lists secondary images for A/B testing.','Confirm eligibility in the seller account. No guaranteed lift.']
 ]},
 'PGS-101':{
 insight:'One course submission can leave two scholarships in different states. An empty inbox has no single meaning.',
 action:'For Oxford MSc Advanced Computer Science starting October 2027, check the course page for the 6 January 2027 noon UK deadline. Save the complete application receipt. Compare two routes. For timely Clarendon consideration, no separate form is required. For Optiver, check eligibility first, verify the funding box on the submitted form and track the requested follow-up separately.',
 guardrail:'If the box is unclear or an expected request is absent, ask Oxford to confirm the next step before the relevant deadline. Save each submission receipt. Do not mark an invitation as funding. Record unresolved steps per award and compare confirmed funds available by the first payment with the amount due. If short, keep a fallback before paying a nonrefundable deposit.',
 sources:[
 [course,'12:00 midday UK time on Wednesday 6 January 2027','The course lists a noon UK deadline on 6 January 2027.','Recheck intake and course before relying on the date.'],
 [clarendon,'there are no separate scholarship application forms for Clarendon','Clarendon requires no separate scholarship application form.','Apply by the relevant funding deadline. Consideration is not an award.'],
 [1,'tick the relevant box on the graduate application form','The Optiver route requires ticking the relevant box.','Check current eligibility, including course, residence and applicant criteria.'],
 [1,'we will ask you to complete an additional scholarship application form','Oxford requests an additional Optiver form from candidates meeting its criteria.','A request does not confirm an award.']
 ]}
}
export async function build(r,read=openPage,manual=false){
 const p=plans[r.episode],card=context(pilots.find(b=>b.episode===r.episode))
 if(card.revision!==r.revision||!audiencePlan(card).publicQuestion)throw Error('Stale audience')
 const cache=new Map(),findings=[],missing=[]
 for(const [i,[ref,quote,claim,limit,cue]] of p.sources.entries()){
  const url=typeof ref==='string'?ref:r.findings[ref].url
  if(!cache.has(url))cache.set(url,await read(url,AbortSignal.timeout(10000)).then(normalize).catch(()=>null))
  const t=cache.get(url),offset=t?.indexOf(quote)??-1
  if(offset<0&&!(manual&&!t&&r.episode==='PGS-101')||cue&&!t?.slice(Math.max(0,offset-220),offset).includes(cue)){
    missing.push(url);continue
  }
  findings.push({id:'E00'+(i+1),url,quote,claim,limit,kind:'context',hash:hash(t??quote),offset:t?offset:null,provenance:t?'reader':'manual'})
 }
 return {...r,findings,missing,insight:p.insight,action:p.action,guardrail:p.guardrail,exact:false,approved:false}
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/quality-')
 const rows=await Promise.all(base.map(r=>build(r)))
 writeFileSync(dir+'/results.json',JSON.stringify(rows,null,2),{flag:'wx'})
 console.log(dir,rows.map(r=>[r.episode,r.findings.length,r.missing.length]))
}
