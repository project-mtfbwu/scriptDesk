import data from './repeat.json' with {type:'json'}
import {writeFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
const weights=[20,20,15,10,10,5,5]
export function score(a){
  if(a.length!==weights.length||a.some(x=>!Number.isInteger(x)||x<0||x>5))throw Error('Missing grade')
  return a.reduce((s,x,i)=>s+x*weights[i],0)/85
}
const money=logs=>logs.reduce((s,x)=>s+x[4],0)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const labels=['Furniture','Amazon India','Oxford']
const takeaways=[
  ['Keep delivery cost and delivery date separate.','Ask a shopper to calculate the same sofa’s delivered price on two floors. Check both answers with dispatch before testing placement.','The study changed color selection and delivery messaging together. It cannot isolate placement.'],
  ['The image slot matters.','Ask a shopper whether the item fits a specific shelf. If size is unclear, test one supporting image on an eligible listing. Track units per visitor and returns.','Results for a main image cannot predict what a secondary size diagram will do.'],
  ['Admission and funding can lead to different decisions.','For one course, record what is due, when it is due and which funding is confirmed by then. Keep a fallback if a gap remains.','Receiving two scholarships does not show how an applicant chose between them or used course pages.']
]
export function report(){
const costs=[...data.shared,...data.rows.flatMap(r=>r.calls)]
return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>24P · Research QC</title>
<style>body{background:#f8f7f2;color:#182e30;font:16px/1.5 system-ui;margin:auto;padding:4vw;max-width:790px;overflow-wrap:anywhere}h1,h2{line-height:1.15;font-family:Georgia,serif}small,strong{color:#805029}label{display:inline-block;cursor:pointer;border-radius:24px;padding:12px 15px}input{opacity:0;position:absolute}input:focus-visible+label{outline:3px solid #946726}input:checked+label{color:white;background:#14554e}article{display:none}#t0:checked~#a0,#t1:checked~#a1,#t2:checked~#a2{display:block}details{padding:15px 0;border-top:1px solid #bbb}summary,a{color:#14554e;font-weight:600;cursor:pointer}td{vertical-align:top;padding:4px}blockquote{margin:10px 0;padding-left:12px;border-left:3px solid #caab7b}</style>
<main><small>24P / RESEARCH DESK · 14 DEC 2026</small><h1>What did the search prove?</h1>
<p>Three repeat searches · No exact cases · $${money(costs).toFixed(5)} including review</p>
${labels.map((x,i)=>`<input type="radio" name="topic" id="t${i}" ${i?'':'checked'}><label for="t${i}">${x}</label>`).join('')}
${data.rows.map((r,i)=>`<article id="a${i}"><h2>${takeaways[i][0]}</h2>
<strong>${r.episode} · ${r.sources.length}/${r.inspected.length} excerpts located · ${(r.ms/1000).toFixed(1)}s search · $${money(r.calls).toFixed(5)} before shared verification</strong>
<p>${takeaways[i][2]}</p><p><strong>Proposed next action</strong> · ${takeaways[i][1]}</p>
<details><summary>Original pipeline and repeat search</summary><p>${r.original?'Original case stage · 4 queries, 0 candidates. Different queries and scope.':'No historical run for this sample.'}</p>
<p>First pilot · ${r.prior.filter(x=>x==='passages_located').length}/${r.prior.length} excerpts located. Repeat · ${r.distinctLeads} distinct URL leads, ${r.inspected.length} checked.</p>
${r.rounds.map((q,n)=>'<h3>Round '+(n+1)+'</h3><p>'+esc(q.question)+'</p><p>'+esc(q.counter)+'</p><p>AI proposal · '+esc(q.test)+'</p>').join('')}</details>
<details><summary>Read original excerpts and limitations</summary>${r.inspected.map(s=>{
const e=r.sources.find(x=>x.id===s.id)
return '<p><a href="'+esc(s.url)+'">'+esc(s.id+' · '+new URL(s.url).hostname)+'</a> · '+esc(s.status)+'</p>'+(e?'<blockquote>'+esc(e.quote)+'</blockquote><p>'+esc(e.limit)+'</p>':'')
}).join('')}</details>
<details><summary>Blind model review · ${score(r.assessment.scores).toFixed(2)}/5 partial</summary>
<p>85% of rubric weight. Private audience fit and efficiency excluded. This reviewer can make mistakes.</p>
<table>${data.dimensions.map((d,j)=>'<tr><td>'+esc(d)+'</td><td>'+weights[j]+'%</td><td>'+r.assessment.scores[j]+'/5</td></tr>').join('')}</table>
<p>${esc(r.assessment.rationale)}</p><p>${esc(r.assessment.gap)}</p></details>
<details><summary>Expanded checks · unapproved</summary>${r.checks.map(c=>'<h3>'+c.id+(c.changed?' · page changed':'')+'</h3>'+c.items.map(x=>'<p><strong>'+esc(x.decision)+'</strong> · '+esc(x.claim)+'</p><p>'+esc(x.reason)+'</p>').join('')).join('')}</details>
</article>`).join('')}<p><small>Research only · Founder review pending · Writer off</small></p></main></html>`
}
if(import.meta.main){
  mkdirSync('runs',{recursive:true})
  const path=join(mkdtempSync(join(process.cwd(),'runs/qc-')),'benchmark.html')
  writeFileSync(path,report(),{flag:'wx'})
  console.log(path)
}
