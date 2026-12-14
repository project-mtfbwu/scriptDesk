import {readWriterContract,assertWriterPreview} from './contract-check.mjs'
import {previewWriter} from './writer-adapter.mjs'
import pilots from './pilots.json' with {type:'json'}
import baseline from './loop-results.json' with {type:'json'}
import previous from './quality-results.json' with {type:'json'}
import current from './refinement-results.json' with {type:'json'}
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import audit from './transfer-revision.json' with {type:'json'}
import {holdReason} from './transfer-gate.mjs'
import {canonical} from './reader.mjs'
import {join} from 'node:path'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function inspectWriter(){
 const contract=readWriterContract()
 return current.map((decision,i)=>{
  const w=previewWriter({brief:pilots[i],baseline:baseline[i],decision})
  assertWriterPreview(w,contract)
  if(w.status!=='held'||w.input!==null)throw Error('Unexpected release')
  return {episode:w.episode,headline:w.headline,structure:w.outline??w.beats,blockers:w.blockers}
 })
}
export function score(rows,key='after'){
 if(!rows.length||rows.some(r=>r.grades.length!==4||new Set(r.grades.map(g=>g.model+'-'+g.reverse)).size!==4))return null
 const scores=rows.flatMap(r=>r.grades.map(g=>g[key].score))
 if(scores.some(s=>!Number.isInteger(s)||s<0||s>5))return null
 return scores.reduce((s,n)=>s+n,0)/scores.length
}
const points=(rows,key)=>score(rows,key)?.toFixed(2)??'Incomplete'
export function render(data){
 const writer=inspectWriter()
 const labels=['Furniture','Amazon India','Oxford','Sofa access','Pack quantity','References']
 const results=[...data.pilots,...data.topics]
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>24P · Research transfer check</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:4vw;max-width:870px;background:#faf8f3;color:#153936;font:16px/1.48 system-ui;overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;line-height:1.14;margin:12px 0}h2{font-size:1.45rem}small,b{color:#80471d}
header{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:12px;margin:20px 0}
section{background:#e2eee7;padding:16px;border-radius:12px}section strong{font-size:1.8rem;display:block}
p{margin:10px 0}select{padding:11px;width:100%;font-size:16px;background:white;color:inherit;border:1px solid #8faaa5;border-radius:7px}
details{padding:13px 0;border-top:1px solid #c2d2c9}summary,a{font-weight:600;color:#15564f;cursor:pointer}
blockquote{margin:7px 0;border-left:3px solid #b67438;padding-left:10px}
</style><main><small>24P / RESEARCH DESK · LOCAL QC</small><h1>Does the improvement carry over?</h1>
<header>${[data.pilots,data.topics].map((a,i)=>`<section>${i?'Fresh topics · AI answers':'Original pilots · edited answers'}<strong>${points(a,'before')} → ${points(a,'after')}</strong>${i?'First suggestion vs synthesis':'Previous vs revised plan'}</section>`).join('')}</header>
<p>Usefulness out of 5 · Two models, both orders · Full research score pending</p>
<label for="choice">Compare a decision</label>
<select id="choice">${labels.map((label,i)=>`<option value="${i}">${i<3?'Pilot':'Fresh'} · ${label} · ${points([results[i]],'after')}/5</option>`).join('')}</select>
${results.map((r,i)=>{
 const isPilot=i<3,a=isPilot?current[i]:r.after,b=isPilot?previous[i]:r.before
 return `<article ${i?'hidden':''}><h2>${esc(a?.question??b.question)}</h2>
 <small>${isPilot?'Proposed method · Writer held':r.recovered?'Recovery required · Source applicability needs review':'First reader pass · Source applicability needs review'}</small>
 <p>${esc(a?.action??'No eligible source.')}</p><p><b>Guardrail</b> · ${esc(a?.guardrail??'Hold')}</p>
 ${isPilot?'':'<details><summary>Automated revision · Audit only</summary><p>'+esc(holdReason(audit.rerun[i-3].answer)??'No improvement in the overall trial. Revision not adopted.')+'</p><p>Raw usefulness '+points([audit.rerun[i-3]],'after')+'/5 before evidence checks.</p></details>'}
 <details><summary>Previous answer and scores</summary><p>${esc(b.action)} ${esc(b.guardrail)}</p>
 ${r.grades.map(g=>`<p><strong>${g.model} · ${g.reverse?'reversed':'original order'} · ${g.before.score} → ${g.after.score}</strong></p><p>${esc(g.after.weakness)}</p>`).join('')}</details>
 <details><summary>Evidence · ${a?.findings.length??0} excerpts</summary>
 ${(a?.findings??[]).map(f=>`<p><a href="${esc(canonical(f.url))}">${esc(new URL(f.url).hostname)}</a> · ${esc(f.provenance??'reader')}</p><blockquote>${esc(f.quote)}</blockquote><p>${esc(f.limit)}</p>`).join('')}</details>
 ${isPilot?`<details><summary>Writer handoff · Held</summary><p>${esc(writer[i].headline)}</p><p>${esc(writer[i].structure.join(' → '))}</p><p>${esc(writer[i].blockers.map(k=>k.replaceAll('_',' ')).join(' · '))}</p></details>`:''}</article>`
}).join('')}
</main><script>document.querySelector('select').onchange=e=>document.querySelectorAll('article').forEach((a,i)=>a.hidden=i!==Number(e.target.value))</script></html>`
}
if(import.meta.main){
 const report=JSON.parse(readFileSync('transfer-results.json'))
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/transfer-')
 writeFileSync(join(dir,'handoff.json'),JSON.stringify(inspectWriter(),null,2),{flag:'wx'})
 writeFileSync(join(dir,'review.html'),render(report),{flag:'wx'})
 console.log(dir,score(report.pilots),score(report.topics))
}
