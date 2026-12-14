import previous from './quality-results.json' with {type:'json'}
import {hash,normalize,openPage} from './reader.mjs'
import {writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
const fixed='Illustration for a binary purchase outcome: at 2% baseline, detecting 2.5% with 80% power and two-sided 5% significance needs about 13,809 independent visitors per arm. At 400 eligible visitors daily allow 70 days. Recalculate for your baseline and minimum worthwhile gain.'
export const changes=[
 ['Ask mobile shoppers for both the delivered total and handover point before opening the cart. Keep sofa, floor and postcode fixed and vary lift access. Compare both answers with dispatch. Wrong promise? Fix the quoting rule. Correct but hidden? Randomize the identical answer above price versus current position by visitor. Already clear? Skip the redesign.',
 fixed+' If inventory or season cannot stay comparable that long, use uncoached prototypes and count both answers correct per attempt, without claiming sales. At the fixed endpoint keep the control unless the 95% interval for completed-order rate difference is above zero and incremental contribution after cancellations, delivery and build costs is positive. Fewer cart lookups alone are not lost sales.'],
 ['Measure maximum width including handles plus required clearance. Test one opening 1 cm below that requirement and one 1 cm above, random order, other dimensions fixed. Ask uncoached shoppers to decide both fits and point to the edge used. Wrong edge? Label it. Correct reading but poor scale judgment? Add a familiar reference object. Test the mock with fresh shoppers before buying photography.',
 'Count both-correct pairs and false fits per attempt. Skip the shoot if the original is clear or false fits increase. For eligible listings, isolate one secondary image, freeze price and stock, use the platform’s full prespecified run and wait for returns. Keep the control if inconclusive, returns rise or incremental contribution fails to cover production. Example: ₹3,000 ÷ ₹500 net contribution requires six extra retained orders just to break even. '+fixed+' If platform metrics or traffic differ use its own planning rules; without an eligible test report comprehension only.'],
 ['For a new Oxford MSc Advanced Computer Science application starting October 2027, save the complete submission receipt by noon UK time, 6 January 2027. Timely Clarendon consideration requires no extra form. Check Optiver separately: the course and India are listed, but check female applicant and ordinary residence criteria and exclude current Oxford students. Verify the funding box on your saved form and look for the additional application request.',
 'Before the deadline, ask Oxford in writing if the box or next step is unclear. If a requested form is missing, check spam and contact the funding office immediately. Close that task only with submission proof or written confirmation no action applies. If ineligible remove that route. Never count consideration as cash. Example: £4,000 due less £2,500 usable now leaves £1,500 even with a later award. Any positive gap means seek a deferral or keep a fallback before risking a nonrefundable deposit.']
]
export async function refine(read=openPage){
 const rows=structuredClone(previous)
 for(const [i,r] of rows.entries())[r.action,r.guardrail]=changes[i]
 const s=rows[0].findings[0],text=normalize(await read(s.url,AbortSignal.timeout(15000)))
 const quote='ultimately had to add the table to her cart and progress through checkout to see the available fulfillment options'
 const offset=text.indexOf(quote)
 if(offset<0)throw Error('Check the furniture source')
 rows[0].findings.push({...s,id:'E005',quote,offset,hash:hash(text),claim:'A furniture shopper had to progress through checkout to find fulfillment options.',limit:'An observed lookup does not establish a sales effect.'})
 const opt=rows[2].findings[2]
 const added=[
 ['Students currently at Oxford are not eligible to apply.','Current Oxford students are excluded from Optiver.'],
 ['female students who are ordinarily resident in an eligible country','Check both applicant and residence conditions for Optiver.']]
 for(const [quote,claim] of added)rows[2].findings.push({...opt,id:'E00'+(rows[2].findings.length+1),quote,claim,hash:hash(quote)})
 return rows
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/refined-')
 writeFileSync(dir+'/pilot.json',JSON.stringify(await refine(),null,2),{flag:'wx'})
 console.log(dir)
}
