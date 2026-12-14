// The reviewer never supplies tool instructions. Use a public target selected by the operator.
export function followup(report,episode) {
  if(report.status!=='needs_review') throw Error('Review incomplete')
  const rows=report.rows.filter(r=>r.ref[0]===episode)
  if(!rows.length||new Set(rows.map(r=>r.scope)).size!==1) throw Error('Choose one target')
  const parent=rows.map(r=>({ref:r.ref,hash:r.hash,decisions:r.items.map(a=>a.decision)}))
  const items=rows.flatMap(r=>r.items)
  if(items.some(i=>i.decision==='founder_review')) return {parent,question:null}
  const route=items.some(i=>i.review.fit==='related')?
    'Find a named controlled comparison isolating this one change. Exclude bundled redesigns. Look for null and adverse outcomes too.':
    'Find a primary source for this exact population and setting. Exclude adjacent programmes or markets.'
  return {parent,question:rows[0].scope+'. '+route+' If no match exists, report the gap.'}
}
