import {perspective} from './audience-why.mjs'
const specific={
 'OAS-109':{who:'A member of a profitable family furniture business in Saharanpur who already tried social media and online selling. The family owns the business. Investment authority is unknown.',question:'Should I keep putting time into the family business after my online attempt went nowhere?',statement:'Now I’m at a point where I don’t know whether to double down on this business or look for something completely different.',decision:'First ask whether they want to stay. If yes, choose one product and trace where prospects dropped out. If few suitable enquiries came in, test reach. If a quote broke down, examine the handover. If they want to exit, stop the marketing proposal.',boundary:'The author is weighing a personal career and family decision. No expressed request for a web redesign.'},
 'OAS-801':{who:'The person sourcing creative work for an Indian pet brand with three live products and variants. The commissioning team is looking for samples. Buyers need to choose the right variant.',question:'How can I choose someone quickly without committing the whole listing budget to the wrong work?',statement:'Fast turnaround. We have a live listing waiting',decision:'Use the stated scope and sample requirements to shortlist by relevant work. If a sample already explains the hardest variant, reuse it as the brief. If not, try one paid example before ordering the set. If the actual item is wrong, correct stock first.',boundary:'The stated ₹8,000–15,000 covers combined listing imagery and A+ content. No evidence of an actual hire or a specific sizing complaint.'},
 'PGS-101':{who:'An Indian applicant holding Oxford Advanced Computer Science and ETH quantum engineering offers, deciding their own next step toward industry work. No payer identified.',question:'Which offer will help me do quantum computing work in industry?',statement:'So leaving the financial factor aside, any advice on how should I make my decision?',decision:'Map one industry task to an accessible module and project for each offer. Ask the department what a student could actually build. If only one course offers access, investigate that path first. If both do, compare the extra year with industry experience. Reopen affordability only if the cost premise changes.',boundary:'This person is past application. They cannot substantiate pre-application funding anxiety or a desire to buy counselling.'}
}
export function focus(id){
 const p=perspective(id),s=p.sources.find(x=>x.id===p.lead)
 return {id,source:s.url,attribution:s.role,publicAccount:specific[id].who,verbatim:[s.quote,specific[id].statement,...s.extra].filter((x,i,a)=>a.indexOf(x)===i),decisionInOwnTermsParaphrased:specific[id].question,possibleReason:p.why,proposedNextStep:specific[id].decision,limits:specific[id].boundary}
}

// Interpretations for local review only. Never treat a public lead as the saved ICP.
const probes={
 'OAS-109':{
  want:'Find out whether staying in the family business is worth the next year of work.',
  stakes:'Another vague push online could cost time they could spend building a different career. A small win only matters if it gives them a reason to stay.',
  ask:'If orders doubled but your day stayed exactly the same, would you still want to leave? What would have to change?',
  fork:'If they would leave anyway, explore ownership, role and time first. If profitable orders would change the decision, trace one recent enquiry before buying traffic.',
  show:'Play “stay or walk away?” Reveal a real order’s hours, delivery cost and take-home margin one at a time. Ask when their answer changes.',
  measure:'Record which result would justify another month before running the test. Compare profit per hour and willingness to continue afterward.',
  trust:'What would you need to see before trying online again?', deadline:'No exit deadline reported.'
 },
 'OAS-801':{
  want:'Choose a designer who can finish the waiting listings quickly within the combined budget.',
  stakes:'Choosing quickly saves time only if the first delivery is usable. Redoing a whole set could consume both the deadline and the budget.',
  ask:'Would you take a finished set on Friday or one approved product today? What happens if either slips?',
  fork:'If speed dominates, ask for delivery slots and handoff requirements. If rework dominates, agree one acceptance example before commissioning all variants.',
  show:'Play creative director. Two portfolios, one brief. Reveal what each price includes, the first delivery date and revision terms before the final vote.',
  measure:'Compare elapsed time, revisions and combined cost to first usable set. Ask what delay actually cost before inferring lost revenue.',
  trust:'Samples requested. Which detail in a sample would rule a designer out?',deadline:'Fast turnaround requested. Exact deadline unknown.'
 },
 'PGS-101':{
  want:'Choose the offer that will get me closer to doing quantum computing work in industry.',
  stakes:'The extra study time could buy access to a project they cannot do alone. It could also delay their first year of industry experience.',
  ask:'If the university names disappeared, which project would you want to explain at your first interview? Can you actually get onto it?',
  fork:'If a project decides it, verify eligibility and supervision with each department. If both options work, compare time to practical experience.',
  show:'Choose between two anonymous graduate portfolios. Reveal the projects, time invested and access constraints before the university names.',
  measure:'For each offer document one accessible project, the skill demonstrated and an unresolved prerequisite. Ask whether the choice changes.',
  trust:'Would a supervisor’s confirmation or a graduate’s example change your decision?',deadline:'Offer stage in 2021. Acceptance deadline unknown.'
 }
}
export function decisionReview(card,key){
 if(key==='inactive')return null
 const p=card.perspective,lead=p.sources.find(s=>s.id===p.lead),person=focus(card.episode),q=probes[card.episode]
 if(lead.url!==person.source)throw Error('Different lead')
 const notes={
  icp:lead.role,niche:person.publicAccount,sub_niche:lead.claim,maturity:lead.claim,current_existence:lead.claim,
  current_stability:p.reality,stability_dependency:q.stakes,desired_stability:p.desired,objective:q.want,
  decides:person.publicAccount,influences:'Whose objection could reverse your choice?',trust:q.trust,
  threats:q.stakes,pain_points:p.lag,human_desires:p.deeper,stability_fomo:q.stakes,opportunity_fomo:q.ask,
  existing_knowledge:'What did you check before asking for help?',existing_beliefs:'What did you expect would work, and why?',
  existing_patterns:lead.claim,failed_patterns:card.episode==='OAS-109'?lead.quote:'Which attempt failed, if any?',
  knowledge_gaps:q.ask,missing_patterns:q.fork,execution_barriers:p.lag,achievement:q.measure,
  recognition:'Whose recognition, if anyone’s, would matter?',higher_stability:p.deeper,distribution:lead.role,
  audience_language:lead.quote,their_customers:card.episode==='PGS-101'?'Not applicable to this personal decision.':'Which end buyer’s choice changes your result?'
 }
 const fields=card.slots.map(({key,label,status})=>{
  const note=notes[key]
  if(!note)throw Error('Unmapped field '+key)
  const basis=['audience_language','distribution','existing_patterns','sub_niche','current_existence'].includes(key)||note===lead.quote?'Public account '+lead.id:note.endsWith('?')?'Ask':note.startsWith('Not applicable')?'N/A':'Interpretation'
  return {label,status,note,basis}
 })
 return {person,probe:q,fields}
}
