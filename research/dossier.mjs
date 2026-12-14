// Plain text export, safe to read without executing links or rendering provider HTML.
export function dossier(run) {
  const {card,log,ledger}=run
  const {brief:b,sheet,profile}=card
  const field=k=>sheet.fields[k]?.value??'Unknown'
  const output=[
    b.headline,run.status+' · '+run.caseStatus+' · no publication approval',
    '', 'DECISION', b.objective, profile.northStar, profile.logline,
    '', 'PROVISIONAL AUDIENCE',field('sub_niche'), b.region+' · '+b.language,
    'Decision maker — '+b.decisionMaker,'Payer — '+(b.payer??'Unknown'),'Beneficiary — '+b.beneficiary,
    'Existing strengths — '+field('current_stability'),'Already knows — '+field('existing_knowledge'),
    'Desire — '+field('human_desires'),'Next stability — '+field('higher_stability'),
    'Possible journey — '+(b.journey??[]).join(' → '),
    'Barrier to check — '+(b.barrier??'Unknown'),...(b.subBarriers??[]),
    '', 'RESEARCH LOG'
  ]
  for(const q of log) {
    output.push(q.question??q.importedQuery??q.blocked,q.error??q.reason??q.gap??'')
    if(q.provisional) output.push('Counterpoint to verify — '+q.provisional.counter,
      'Suggested test — '+q.provisional.test,'Passages — '+(q.provisional.evidence.join(', ')||'none'))
  }
  output.push('', 'CLAIM REVIEW · passage matches require human scope checks')
  for(const e of ledger) {
    output.push(e.id+' · '+e.status+' · '+e.url,e.claim??e.reason??'Claim withheld',
      ...(e.quotes??[]).filter(q=>q.offset>=0).map(q=>'At character '+q.offset+' — '+q.text),
      e.limit??'')
    if(e.unsupportedNumbers?.length) output.push('Figures outside excerpt — '+e.unsupportedNumbers.join(', '))
  }
  output.push('', 'PROPOSED EXPERIMENT · founder review pending',b.solution,b.test,
    'Alternative — '+b.alternative,'Optional fit, verify availability — '+(card.commercialFit??'None'),
    'Open checks — confirm actual desire, audience wording, prior attempts, budget and decision authority before offering anything.')
  return output.join('\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,'')+'\n'
}
