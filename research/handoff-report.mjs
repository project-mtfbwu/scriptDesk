import {cards,dimensions,average,cost,illustration,approval} from './handoff-check.mjs'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {canonical} from './reader.mjs'
import {join} from 'node:path'
const e=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
import transfer from './transfer-results.json' with {type:'json'}
const utility=transfer.pilots.flatMap(x=>x.grades.map(g=>g.after.score))
const names=['Furniture','Amazon India','Oxford']
const labels={accuracy:'Accuracy and verification',discovery:'Discovery depth',sources:'Source fit',audience:'Audience evidence¹',recursion:'Follow-up investigation',originality:'Original insight',counterevidence:'Counterevidence',action:'Practical action',efficiency:'Search efficiency'}
const current={OAS:'A matched case or an explicitly approved alternate format is still required.',PGS:'No mandatory case beat. Six manually checked passages await supported capture.'}
const line=(key,value)=>'<p><strong>'+key+'</strong> · '+e(value)+'</p>'
function tab(c,i){
 const a=c.audit
 return `<article ${i?'hidden':''}>
 <small>${c.episode} · ${a.score.toFixed(2)}/5 · ${a.readerMatches.length} automated and ${a.manual.length} manual passage checks</small>
 <h2>${e(c.decision)}</h2><p>${e(c.gap)}</p>
 <section><strong>Next source to seek</strong><p>${e(c.sourceNext)}</p></section>
 <details><summary>Evidence and B-roll · ${c.blocks.length} cues</summary><p>Suggested illustrations only. Keep these instructions outside the spoken script.</p>
 ${c.blocks.map(([beat,id,type,cue])=>{
 const f=c.findings.find(x=>x.id===id)
 return `<h3>${e(beat)} · ${e(type)}</h3><p>${e(cue)}</p><a href="${e(canonical(f.url))}">${e(id)} · ${e(new URL(f.url).hostname)}</a> · ${e(f.provenance)}<blockquote>${e(f.quote)}</blockquote><p>${e(f.limit)}</p>`
 }).join('')}</details>
 <details><summary>KPI · ${e(c.metric.name)}</summary>
 ${Object.entries(c.metric).slice(1).map(([k,v])=>line(k[0].toUpperCase()+k.slice(1),v)).join('')}
 ${i===1?'<a href="https://sell.amazon.in/brand-registry">India experiment options</a> · <a href="https://sell.amazon.com/tools/manage-your-experiments">US definitions only</a>':''}
 ${line('When to stop',c.counter)}${line('Commercial fit',c.commercial)}</details>
 <details><summary>Writer handoff · Held</summary>
 ${line('Original headline',a.headline)}${line('Structure',a.outline.join(' → '))}
 <p>${current[c.episode.split('-')[0]]}</p>
 <p>The previous QC checkpoint is approved. The writer needs a passing benchmark, supported claims and a reviewed editorial packet for this revision. No writer input was sent.</p></details>
 <details><summary>Reviewer notes and source limitations</summary>
 ${a.reviewers.map((r,j)=>'<h3>'+e(a.meters[j][1])+' · '+r.total.toFixed(2)+'/5</h3>'+line('Next check',r.next)+r.critical.map(t=>line('Flag for review',t)).join('')).join('')}
 <p>Flags are model judgments. They include assumptions already labeled as examples. They are not a count of confirmed errors.</p>
 ${i<2?line('Illustration recalculated',illustration)+'<a href="https://online.stat.psu.edu/stat509/Lesson08">Two-proportion planning method</a>':line('Illustration recalculated','£4,000 due less £2,500 usable leaves £1,500. These are hypothetical amounts.')}
 </details></article>`
}
export function render(){
return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>24P · Release review</title><style>
*{box-sizing:border-box}body{max-width:850px;padding:4vw;margin:auto;background:#faf8f3;color:#163b38;font:16px/1.5 system-ui;overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;line-height:1.15;margin:12px 0}h2{font-size:1.46rem}h3{font-size:1rem;text-transform:capitalize}small{color:#834820}
header{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:10px;margin:16px 0}
section,header div{padding:15px;border-radius:12px;background:#dfebe4;margin:10px 0}header div{margin:0}header strong{display:block;font-size:1.6rem}
p{margin:8px 0}summary,a{color:#155450;font-weight:600;cursor:pointer}
details{padding:13px 0;border-top:1px solid #c1d2ca}select{padding:12px;border-radius:8px;border:1px solid #81938f;background:white;width:100%;font-size:16px;color:inherit;margin:10px 0 15px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:6px 3px;border-bottom:1px solid #cad9d3}td:first-child,th:first-child{text-align:left}
blockquote{padding-left:12px;border-left:3px solid #ac6531;margin:12px 0}
</style><main><small>24P / RESEARCH DESK · 14 DEC 2026</small><h1>What’s holding back the research?</h1>
<header><div>Practical usefulness<strong>${(utility.reduce((n,x)=>n+x,0)/utility.length).toFixed(2)} / 5</strong>Edited pilots</div><div>Nine-part review<strong>${average.toFixed(2)} / 5</strong>Public evidence only</div><div>Writer release<strong>On hold</strong>0 of 3 pilots</div></header>
<p>Find a measured case for the precise change. Keep practical advice and proof of results separate.</p>
<details><summary>Where the gap to 5 comes from</summary>
<table><tr><th>Dimension</th><th>Weight</th><th>Score</th><th>Gap¹</th></tr>${dimensions.map(d=>'<tr><td>'+labels[d.key]+'</td><td>'+d.weight+'%</td><td>'+d.score.toFixed(2)+'</td><td>'+d.gap.toFixed(2)+'</td></tr>').join('')}</table>
<p>¹ Gap is the weighted shortfall from 5. Audience scores reflect only public details. Private profiles stayed local. This diagnostic cannot authorize release.</p></details>
<label for="episode">Review an episode</label><select id="episode">${names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select>
${cards.map(tab).join('')}<small>Six audit calls · $${cost.toFixed(6)} · No production changes</small></main>
<script>document.querySelector('select').onchange=e=>document.querySelectorAll('article').forEach((a,i)=>a.hidden=i!==Number(e.target.value))</script></html>`
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const dir=mkdtempSync('runs/release-qc-')
 writeFileSync(join(dir,'review.html'),render(),{flag:'wx'})
 writeFileSync(join(dir,'review.json'),JSON.stringify({approval,cards,dimensions,average,cost},null,2),{flag:'wx'})
 console.log(dir)
}
