import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {canonical} from './reader.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const topics=['Furniture','Amazon India','Oxford']
const label={'primary':'Find a case','switch sources':'Switch sources','fill gaps':'Fill gaps','challenge':'Challenge the claim'}
function excerpt(s){
 const msg=s.status!=='passages_located'?'No verified excerpt':s.recheck!=='stable'?'Recheck · '+s.recheck:
   s.missingNumbers.length?'Hold · figures outside quote':'Background only'
 return `<section><a href="${esc(canonical(s.url))}">${s.id} · ${esc(new URL(s.url).hostname)}</a>
 <p><b>${esc(msg)}</b></p>
 ${s.quote?`<blockquote>…${esc(s.before)}<mark>${esc(s.quote)}</mark>${esc(s.after)}…</blockquote>`:''}
 ${s.limit?'<p>'+esc(s.limit)+'</p>':''}</section>`
}
const notes={
 'OAS-109':'The reported 96% describes desktop confidence. The mobile result was inconclusive. Several FAQ answers changed together.',
 'OAS-801':'The page describes several listing changes. The matched text cannot attribute a sales effect to one size image.',
 'PGS-101':'Both pages failed in the automated reader. No applicant decision was verified.'
}
export function review(rows,frozen=false){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>24P · Investigation review</title>
<style>
*{box-sizing:border-box}body{font:16px/1.5 system-ui;background:#faf8f3;color:#183636;margin:auto;max-width:840px;padding:4vw;overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;line-height:1.12}h1{font-size:2.1em}h2{font-size:1.5em}
label{display:inline-block;cursor:pointer;padding:11px 14px;border-radius:30px}
input{position:absolute;opacity:0}input:focus-visible+label{outline:3px solid #895010}
input:checked+label{color:white;background:#145650}article{display:none}
#t0:checked~#a0,#t1:checked~#a1,#t2:checked~#a2{display:block}
header{display:flex;flex-wrap:wrap;gap:12px;margin:18px 0}header div{flex:1 1 150px;padding:12px;background:#e1ece5;border-radius:8px}
small,b{color:#84491f}a,summary{color:#145650;font-weight:600;cursor:pointer}
details{border-top:1px solid #ccc;padding:14px 0}section{margin-top:16px}
blockquote{margin:10px 0;padding-left:14px;border-left:3px solid #cb9155}mark{background:#ffebad}p{margin:10px 0}
</style><main><small>24P / RESEARCH DESK · PHASE 7</small><h1>Did the evidence answer the question?</h1>
${topics.map((t,i)=>`<input type="radio" id="t${i}" name="pilot" ${i?'':'checked'}><label for="t${i}">${t}</label>`).join('')}
${rows.map((r,i)=>`<article id="a${i}"><h2>${esc(r.objective)}</h2>
<small>${esc(r.episode)} · ${(r.ms/1000).toFixed(1)}s · $${r.calls.reduce((v,c)=>v+c.meter[4],0).toFixed(4)} · ${esc(r.stop.replaceAll('_',' '))}</small>
<header>${r.calls.map((c,j)=>{
 const ss=r.sources.filter(s=>s.round===j+1)
 return '<div><strong>0'+(j+1)+' · '+label[c.tactic]+'</strong><br>'+ss.filter(s=>s.status==='passages_located').length+' excerpts / '+ss.length+' checked</div>'
}).join('')}</header>
${frozen?'<p><strong>QC finding</strong> · '+notes[r.episode]+'</p>':''}
${frozen&&r.episode==='PGS-101'?'<p><b>Separate manual check · 14 Dec 2026</b> · <a href="https://www.ox.ac.uk/admissions/graduate/fees-and-funding/funding/scholarships">Most Oxford scholarships</a> use the timely course application. <a href="https://www.ox.ac.uk/admissions/graduate/application-guide/starting-your-application/when-to-apply">Some require another form</a>. Verify each award separately.</p>':''}
<p><b>Still missing from one excerpt</b> · ${esc(r.gaps.join(', ')||'Manual confirmation of the case')}</p>
<p><strong>Proposed next action</strong> · ${esc(r.decision)}</p>
${r.calls.map((c,j)=>`<details><summary>Round ${j+1} · ${label[c.tactic]}</summary>
<p>${esc(c.question)}</p><p><b>Queries</b> · ${esc(c.queries.flat().filter(Boolean).join(' / ')||'Not returned')}</p>
${c.rejections.length?'<p>Rejected · '+esc(c.rejections.join(', '))+'</p>':''}
${r.sources.filter(s=>s.round===j+1).map(excerpt).join('')||'<p>No new page checked.</p>'}
<p><b>AI suggestion for review</b> · ${esc(c.proposal)}</p></details>`).join('')}
</article>`).join('')}<p><small>Provisional research · No case approved · Writer off</small></p></main></html>`
}
if(import.meta.main){
 const rows=JSON.parse(readFileSync(process.argv[2]||'loop-results.json'))
 mkdirSync('runs',{recursive:true})
 const path=join(mkdtempSync(join(process.cwd(),'runs/loop-')),'review.html')
 writeFileSync(path,review(rows,!process.argv[2]),{flag:'wx'})
 console.log(path)
}
