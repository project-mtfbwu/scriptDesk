// Plain text export, safe to read without executing links or rendering provider HTML.
export function dossier(run) {
  const {card,log,ledger,audience}=run
  const {brief:b,sheet,profile}=card
  const field=k=>sheet.fields[k]?.value??'Unknown'
  const output=[
    b.headline,run.status+' · '+run.caseStatus+' · no publication approval',
    '', 'DECISION', audience?.publicQuestion??b.objective, profile.northStar, profile.logline,
    '', 'PROVISIONAL AUDIENCE',field('sub_niche'), b.region+' · '+b.language,
    'Decision maker — '+b.decisionMaker,'Payer — '+((audience?audience.roles.payer:b.payer)??'Unknown'),'Beneficiary — '+b.beneficiary,
    'Existing strengths — '+field('current_stability'),'Already knows — '+field('existing_knowledge'),
    'Desire — '+field('human_desires'),'Next stability — '+(audience?.future?.value??field('higher_stability')),
    'Possible journey — '+(audience?audience.journey.map(s=>s.stage):b.journey??[]).join(' → '),
    'Barrier to check — '+((audience?audience.pain?.barrier:b.barrier)??'Unknown'),...((audience?audience.pain?.connected:b.subBarriers)??[]),
    ...(audience?['','DECISION JOURNEY · hypotheses',audience.pillar,
      ...audience.journey.map(s=>s.stage+' — '+s.question+' '+s.action+' '+(s.check??'')),
      'Next check — '+audience.next,
      ...audience.sources.map(s=>'Reference only · refresh before use — '+s.scope+' · '+s.url)]:[]),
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
  if(run.investigation){
    const p=run.investigation
    output.push('', 'INVESTIGATION · '+run.stop,p.objective,
      'Search cues missing from the closest passage — '+(p.gaps.join(', ')||'None. Confirm the actual scope manually.'),
      'Proposed local check — '+p.decision,
      ...run.log.map(q=>'Round '+q.round+' · '+q.plan.tactic+' · '+q.rejections.join(', ')))
  }
  if(audience) output.push('', 'PROVISIONAL DECISION',audience.next,
    audience.hypotheses?.action,audience.hypotheses?.metric,audience.alternative,
    'No offer selected. Confirm intent and constraints first.')
  else output.push('', 'PROPOSED EXPERIMENT · founder review pending',b.solution,b.test,
    'Alternative — '+b.alternative,'Optional fit, verify availability — '+(card.commercialFit??'None'),
    'Open checks — confirm actual desire, audience wording, prior attempts, budget and decision authority before offering anything.')
  return output.join('\n').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,'')+'\n'
}
