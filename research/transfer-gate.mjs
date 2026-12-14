// Evidence safety veto only. Passing never approves a draft.
export function holdReason(answer){
 if(!answer?.findings?.length)return 'Missing source passages.'
 const text=answer.action+' '+answer.guardrail
 if(/referenc|referee/i.test(answer.question)&&
   /expedit|fast[- ]?track|priority (?:fee|service)|pay(?:ing)? (?:a |the )?referee|referee.{0,60}(?:fee|cost|payment)/i.test(text))
  return 'Unsupported paid reference service. Confirm submission status and deadlines directly with the course office.'
 return null
}
export function selectDraft(first,revised){
 const reason=holdReason(revised)
 const answer=reason?(holdReason(first)?null:first):revised
 return {answer,reason,approved:false}
}
