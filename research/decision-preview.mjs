import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {previewWriter} from './writer-adapter.mjs'
import pilots from './pilots.json' with {type:'json'}
import prior from './loop-results.json' with {type:'json'}
import rows from './decision-results.json' with {type:'json'}
import checks from './decision-rechecks.json' with {type:'json'}
import review from './decision-review.json' with {type:'json'}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const names=['Furniture','Amazon India','Oxford']
export const reports=rows.map(decision=>{
 const find=a=>a.find(x=>x.episode===decision.episode)
 return previewWriter({brief:find(pilots),baseline:find(prior),decision,captures:find(checks).captures})
})
export function render(){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>24P · Decision review</title><style>
*{box-sizing:border-box}body{margin:auto;padding:4vw;max-width:830px;background:#faf8f3;color:#193d39;font:16px/1.5 system-ui;overflow-wrap:anywhere}
small,b{color:#864824}h1,h2{font-family:Georgia,serif;line-height:1.18}h1{margin:10px 0}h2{font-size:1.48rem}
input{position:absolute;opacity:0}label{padding:12px 15px;border-radius:30px;display:inline-block;cursor:pointer}input:checked+label{color:white;background:#145650}input:focus-visible+label{outline:3px solid #924e24}
article{display:none}#t0:checked~#a0,#t1:checked~#a1,#t2:checked~#a2{display:block}
p{margin:9px 0}summary,a{color:#145650;cursor:pointer;font-weight:600}details{border-top:1px solid #c4d2ce;padding:14px 0}
section{padding:15px;background:#e4eee9;margin:16px 0;border-radius:10px}blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #ac6436}
</style><main><small>24P / RESEARCH DESK · OFFLINE QC</small><h1>What would you do differently?</h1>
${names.map((n,i)=>`<input name="topic" type="radio" id="t${i}" ${i===0?'checked':''}><label for="t${i}">${n}</label>`).join('')}
${rows.map((r,i)=>{
 const w=reports[i],g=review.reviews[i]
 return `<article id="a${i}"><h2>${esc(r.question)}</h2><small>${r.episode} · Writer ${w.status} · ${w.evidence.filter(x=>x.verified).length} of 3 excerpts rechecked automatically</small>
 <section><strong>Proposed test</strong><p>${esc(r.action)}</p><b>Decision rule</b><p>${esc(r.guardrail)}</p></section>
 <p><strong>Original research target</strong> · ${esc(r.objective)}</p>
 <p><b>Exact case missing</b> · Independent model rated usefulness ${g.usefulness}/5.</p>
 <details><summary>Evidence and limitations</summary>${r.findings.map(f=>`<p><a href="${esc(f.url)}">${esc(new URL(f.url).hostname)}</a> · ${f.provenance==='manual'?'Manual check':'Reader'} · ${review.checks.find(x=>x.id===i+'-'+f.id).verdict} support</p><p>${esc(f.claim)}</p><blockquote>${esc(f.quote)}</blockquote><p>${esc(f.limit)}</p>`).join('')}</details>
 <details><summary>Reviewer’s assessment</summary><p>${esc(g.gap)}</p><p>Case fit ${g.caseFit}/5 · Decision fit ${g.decisionFit}/5 · Full score pending</p></details>
 <details><summary>Writer handoff · ${w.blockers.length} holds</summary><p>${esc(w.headline)}</p><p>Coverage · ${(w.outline??w.beats).join(' → ')}</p><ul>${w.blockers.map(x=>'<li>'+esc(x.replaceAll('_',' '))+'</li>').join('')}</ul><p>Writer input · ${w.input?'Preview only':'Withheld'}</p></details></article>`
}).join('')}</main></html>`
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const path=mkdtempSync('runs/decisions-')+'/review.html'
 writeFileSync(path,render(),{flag:'wx'})
 console.log(path)
}
