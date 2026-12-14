import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import rows from './quality-results.json' with {type:'json'}
import before from './decision-results.json' with {type:'json'}
import grades from './quality-grades.json' with {type:'json'}
import {readiness} from './readiness.mjs'
import {canonical} from './reader.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fields=[
 ['rate','Baseline purchase rate (%)',2],['lift','Minimum gain (percentage points)',0.5],['daily','Eligible visitors per day',400],
 ['days','Available test days',30],['cost','One-time cost (₹)',3000],['margin','Contribution per retained order (₹)',500]]
const funding=[['due','First payment (£)',4000],['cash','Own funds ready (£)',2500],['confirmed','Confirmed award (£)',5000],['early','Usable by deadline (£)',0]]
export function render(){
return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>24P · Research QC</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:850px;padding:4vw;background:#fbf9f3;color:#163a36;font:16px/1.48 system-ui;overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;line-height:1.15}h1{margin:8px 0 16px}h2{font-size:1.46rem;margin:16px 0}small,b{color:#80441b}
input[type=radio]{opacity:0;position:absolute}input[type=radio]+label{display:inline-block;padding:11px 15px;border-radius:30px;cursor:pointer}
input:checked+label{color:white;background:#145650}input:focus-visible+label{outline:3px solid #b25f1a}
article{display:none}#t0:checked~#a0,#t1:checked~#a1,#t2:checked~#a2{display:block}
p{margin:10px 0}details{border-top:1px solid #c8d2ce;padding:14px 0}
summary,a{color:#145650;font-weight:600;cursor:pointer}section{padding:14px;background:#e0eee7;border-radius:10px;margin:16px 0}
form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:12px;margin:12px 0}
form label{font-size:14px;display:flex;flex-direction:column;justify-content:space-between}
input[type=number]{width:100%;padding:9px;background:white;border:1px solid #869990;color:inherit;border-radius:5px;font-size:16px}
blockquote{margin:10px 0;padding-left:12px;border-left:3px solid #b36325}
</style><main><small>24P / RESEARCH DESK · PRACTICAL USEFULNESS</small><h1>Would this change your decision?</h1>
${['Furniture','Amazon India','Oxford'].map((name,i)=>`<input type="radio" name="topic" id="t${i}" ${i===1?'checked':''}><label for="t${i}">${name}</label>`).join('')}
${rows.map((r,i)=>{
 const g=grades.filter(x=>x.episode===r.episode),pgs=i===2
 const score=k=>(g.reduce((n,x)=>n+x[k].score,0)/g.length).toFixed(2)
 return `<article id="a${i}"><h2>${esc(r.insight)}</h2>
 <small>${r.episode} · Usefulness ${score('before')} → ${score('after')} / 5 · No exact case</small>
 <p>${esc(r.action)}</p><p><b>When to stop</b> · ${esc(r.guardrail)}</p>
 <section><strong>${pgs?'Can you cover the first payment?':'Can you test a sales effect?'}</strong> · Example inputs
 <form>${(pgs?funding:fields).map(([key,label,value])=>`<label>${label}<input type="number" step="any" min="0" name="${key}" value="${value}"></label>`).join('')}</form>
 <output aria-live="polite"></output></section>
 <details><summary>Assumptions and limits</summary><p>${pgs?'Enter only confirmed funds usable for this payment. Exclude incompatible awards and money already counted as a waiver. No eligibility or affordability conclusion.':'Rough planning estimate for equal groups of independent visitors and a binary purchase outcome. Two-sided 5% significance and 80% power, fixed horizon. Use platform eligibility and stopping rules on Amazon. No allowance for repeat visits, seasonality or return lag. Break-even assumes constant contribution after variable costs. <a href="https://online.stat.psu.edu/stat509/Lesson08">Sample size method</a>.'}</p></details>
 <details><summary>Sources and missing evidence</summary><p><b>Still unproven</b> · ${esc(r.objective)}</p>
 ${r.findings.map(f=>`<p><a href="${esc(canonical(f.url))}">${esc(new URL(f.url).hostname)}</a> · ${f.provenance==='manual'?'Manual check':'Reader match'}</p><blockquote>${esc(f.quote)}</blockquote><p>${esc(f.limit)}</p>`).join('')}</details>
 <details><summary>Previous test and reviewer feedback</summary><p>${esc(before[i].action)}</p><p>${esc(before[i].guardrail)}</p>
 ${g.map(x=>`<p><strong>${esc(x.model)} · ${x.reverse?'reversed':'original order'} · ${x.before.score} → ${x.after.score}</strong></p><p>${esc(x.after.weakness)}</p>`).join('')}</details>
 <small>Proposal only · Calculators added after grading · Writer held</small></article>`
}).join('')}</main>
<script>${readiness.toString()}
for(const form of document.forms){
 function update(){const box=form.nextElementSibling;try{box.textContent=readiness(Object.fromEntries(Array.from(form.elements,e=>[e.name,e.valueAsNumber])))}catch(e){box.textContent=e.message}}
 form.addEventListener('input',update);update()
}</script></html>`
}
if(import.meta.main){
 mkdirSync('runs',{recursive:true})
 const path=mkdtempSync('runs/usefulness-')+'/review.html'
 writeFileSync(path,render(),{flag:'wx'})
 console.log(path)
}
