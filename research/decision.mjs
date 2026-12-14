// The preview uses these same rules. Inputs describe observations or hypothetical amounts.
export function decideMethod(id,x){
  const allowed=(v,values)=>{if(!values.includes(v)) throw Error('Invalid observation')}
  if(id==='OAS-109'){
    allowed(x.accuracy,['wrong','unknown','correct'])
    allowed(x.visible,['yes','no','unknown'])
    if(x.accuracy==='wrong')return 'Correct the estimate before changing its position.'
    if(x.accuracy==='unknown')return 'Confirm the delivery terms with dispatch first.'
    if(x.visible==='unknown')return 'Ask a shopper to find the date without help.'
    return x.visible==='no'?'Test placement alone. Watch cancellations.':'Keep the layout. Investigate another barrier.'
  }
  if(id==='OAS-801'){
    allowed(x.problem,['contents','size','none'])
    allowed(x.eligible,['yes','no','unknown'])
    if(x.problem==='none')return 'Keep the photos. Look for a recurring buyer question.'
    if(x.eligible==='unknown')return 'Check listing eligibility before commissioning a shoot.'
    const topic=x.problem==='contents'?'what is included':'the size'
    return x.eligible==='yes'?'Change one image to show '+topic+'. Check units per visitor and returns.':
      'Compare mock listings for understanding of '+topic+'. Do not infer sales.'
  }
  if(id!=='PGS-101')throw Error('Unknown method')
  const {cost,due,own,award,available}=x
  if(![cost,due,own,award,available].every(v=>Number.isSafeInteger(v)&&v>=0)||!cost||due>cost||available>award)
    throw Error('Check the costs, payment and award amounts.')
  const total=Math.max(0,cost-own-award)
  const early=Math.max(0,due-own-available)
  return {total,early,action:total&&early?'Check both gaps separately. Do not add them together.':
    total?'Keep a fallback until the full cost is covered.':
    early?'Confirm an earlier payment or a later due date in writing.':
    'Both checks balance. Review every later due date and condition.'}
}
