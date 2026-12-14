import {readFileSync,writeFileSync,mkdtempSync,mkdirSync} from 'node:fs'
import {canonical} from './reader.mjs'
import {join} from 'node:path'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dimensions=['support','relevance','discovery','action']
export function mean(runs,i,k,d){
 const a=runs.map(r=>r[i].arms[k].review)
 const fields=d?[d]:dimensions
 return a.reduce((s,row)=>s+fields.reduce((v,key)=>v+row[key],0),0)/a.length/fields.length
}
function result(a){
 return `<p><strong>Evidence gap</strong> · ${esc(a.gap)}</p><p><strong>Proposed test</strong> · ${esc(a.action)}</p>
 <p><strong>Check</strong> · ${esc(a.guardrail)}</p>
 ${a.facts.map(f=>`<p><a href="${esc(canonical(f.url))}">${esc(new URL(f.url).hostname)}</a> · ${esc(f.claim)}</p><blockquote>${esc(f.quote)}</blockquote>`).join('')||'<p>No facts selected.</p>'}
 <p><strong>Reviewer</strong> · ${esc(a.review.reason)}</p>`
}
export function render(runs){
 const names=['Furniture','Amazon India','Oxford']
 const notes=['Delivery details matter to shoppers. None of these excerpts isolates the effect of putting delivery information above the price.','Amazon India suggests size charts in secondary images. A seller would still need to test whether one chart changes sales or returns.','Scholarship rules cannot tell us why a particular applicant decided to apply. The additional sources leave that question open.']
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>24P · Paired research review</title>
 <style>
 *{box-sizing:border-box}body{margin:auto;max-width:820px;background:#faf8f3;color:#163936;font:16px/1.48 system-ui;padding:4vw;overflow-wrap:anywhere}
 h1,h2{font-family:Georgia,serif;line-height:1.14}h1{font-size:2.1rem;margin:10px 0}h2{font-size:1.35rem}
 small{color:#824b22}p{margin:10px 0}input{position:absolute;opacity:0}
 label{padding:11px 14px;display:inline-block;cursor:pointer;border-radius:25px}
 input:focus-visible+label{outline:3px solid #996219}input:checked+label{background:#195855;color:white}
 article{display:none}#t0:checked~#a0,#t1:checked~#a1,#t2:checked~#a2{display:block}
 table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:16px 0}
 th,td{text-align:right;padding:8px 3px;border-bottom:1px solid #d9d9ce;width:33%}
 th:first-child,td:first-child{text-align:left}td:first-child{text-transform:capitalize}
 tr:last-child{font-weight:650;background:#e1eee7}
 details{padding:12px 0;border-top:1px solid #d9d9ce}summary,a{cursor:pointer;color:#135d56;font-weight:600}
 blockquote{margin:12px 0;border-left:3px solid #c48242;padding-left:12px}
 </style><main><small>24P / RESEARCH DESK · PHASE 8</small><h1>Did more reading help?</h1>
 <p>Same search results · ${runs.length} paired trials · Scores out of 5</p>
 ${names.map((s,i)=>`<input type="radio" name="topic" id="t${i}" ${i===1?'checked':''}><label for="t${i}">${s}</label>`).join('')}
 ${runs[0].map((r,i)=>`<article id="a${i}"><h2>${esc(r.episode)} · ${names[i]}</h2><p>${notes[i]}</p>
 <small>${r.pages.length} extra checks · ${r.arms[1].inputs-r.arms[0].inputs} added excerpts · No approved case</small>
 <table><tr><th>Measure</th><th>Original</th><th>Expanded</th></tr>
 ${[...dimensions,null].map(d=>'<tr><td>'+(d||'Mean')+'</td>'+[0,1].map(k=>'<td>'+mean(runs,i,k,d).toFixed(2)+'</td>').join('')+'</tr>').join('')}</table>
 <p>Diagnostic model grades only. The full research benchmark remains open.</p>
 ${runs.map((run,n)=>run[i].arms.map((a,k)=>`<details><summary>Trial ${n+1} · ${k?'Expanded':'Original'} · ${a.facts.length} findings</summary><p>${esc(r.objective)}</p>${result(a)}</details>`).join('')).join('')}
 </article>`).join('')}</main></html>`
}
if(import.meta.main){
 const runs=['paired-results.json','paired-repeat.json'].map(f=>JSON.parse(readFileSync(f)))
 mkdirSync('runs',{recursive:true})
 const path=join(mkdtempSync('runs/paired-'),'review.html')
 writeFileSync(path,render(runs),{flag:'wx'})
 console.log(path)
}
