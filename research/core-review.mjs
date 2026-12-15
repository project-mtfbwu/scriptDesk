import {mkdtempSync,writeFileSync} from 'node:fs'
import rows from './core-results.json' with {type:'json'}
import plans from './core-revision.json' with {type:'json'}
import prior from './problem-results.json' with {type:'json'}
import {canonical} from './reader.mjs'
const fmt=x=>(Math.round(x*100+1e-8)/100).toFixed(2)
const names=['Furniture','Amazon','Oxford']
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const mean=a=>a.reduce((n,x)=>n+x,0)/a.length
const axis=['Accuracy and verification','Discovery depth','Source quality','Audience understanding','Recursion','Originality','Counterevidence','Action','Efficiency']
const arms=['control','first','revision']
const scores=(arm,j)=>mean(rows.flatMap(r=>r[arm].reviewers.map(v=>v.scores[j][0])))
const totals=arms.map(k=>fmt(mean(rows.map(r=>r[k].score))))
const support=k=>rows.flatMap(r=>r[k].support)
const count=k=>support(k).filter(x=>x.status==='supported').length+' / '+support(k).length
const cost=rows.flatMap(r=>r.meters).reduce((n,m)=>n+m[4],0)
const h=`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Core evidence · Research Desk</title>
<style>*{box-sizing:border-box}body{max-width:970px;margin:auto;padding:22px;background:#f4f3ed;color:#183833;font:16px/1.48 system-ui}header,section,article{padding:24px;background:white;margin-bottom:14px;border-radius:16px}header{background:#113d37;color:#fff}h1,h2,p{margin:6px 0 10px}h1{font-size:clamp(24px,4vw,38px);letter-spacing:-1px}small{font-size:12px;font-weight:700;letter-spacing:1px}header small{color:#9be2c2}aside{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}aside span{padding:12px;background:#23524b;border-radius:12px}aside b{display:block;font-size:26px;color:#fbe3a4}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:7px;text-align:right;border-bottom:1px solid #e0e5df}th:first-child,td:first-child{text-align:left}em{font-style:normal;color:#ab4429}button{font:inherit;border-radius:9px;padding:9px 14px;color:#145648;background:white;border:1px solid #9ebdb3;cursor:pointer}button[aria-pressed=true]{background:#145648;color:white}nav{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}details{padding:10px 0;border-top:1px solid #dde5df}summary,a{font-weight:600;color:#136357;cursor:pointer}blockquote{margin:8px 0;padding:10px;background:#edf4ef}footer{font-size:14px}li{margin-bottom:8px}@media(max-width:550px){body,section,header,article{padding:11px}th,td{font-size:12px;padding:6px 2px}aside span,button{font-size:13px;padding:7px}aside b{font-size:20px}aside{gap:5px}}</style>
<header><small>24P / RESEARCH DESK · 15 DEC 2026</small><h1>Keep the current research workflow</h1>
<aside><span>Control<b>${totals[0]} / 5</b></span><span>First pass<b>${totals[1]} / 5</b></span><span>Revision<b>${totals[2]} / 5</b></span></aside>
<p>Target 4.50+ · Three pilots · Two reviewers · Decision-only benchmark</p></header>
<section><h2>Five core scores</h2><table><tr><th>Dimension</th><th>Control</th><th>First</th><th>Revised</th></tr>
${[3,0,1,2,5].map(j=>'<tr><td>'+axis[j]+'</td>'+arms.map(k=>'<td>'+fmt(scores(k,j))+'</td>').join('')+'</tr>').join('')}</table>
<p>Prior mean 3.09. The unchanged briefs scored ${totals[0]} on repeat. Three topics cannot establish a stable ranking.</p>
<details><summary>All pilots and nine dimensions</summary><table><tr><th>Topic</th><th>Control</th><th>First</th><th>Revised</th></tr>${rows.map((r,i)=>'<tr><td>'+names[i]+'</td>'+arms.map(k=>'<td>'+fmt(r[k].score)+'</td>').join('')+'</tr>').join('')}</table>${axis.map((s,j)=>'<p>'+s+' · '+arms.map(a=>fmt(scores(a,j))).join(' → ')+'</p>').join('')}</details></section>
<section><h2>Do the excerpts support the claims?</h2><p><b>${count('first')} → ${count('revision')}</b> agreed by both models. Wording and claim count changed. This measures excerpt support only. A hold flags a claim for review and does not establish it is false.</p>
<nav>${names.map((n,i)=>'<button aria-pressed="'+(i===0)+'">'+n+'</button>').join('')}</nav>
${rows.map((r,i)=>{const plan=plans[r.episode];return `<div class="panel" ${i?'hidden':''}><small>${r.episode} · RESEARCH PROPOSAL</small><h2>${esc(plan.discovery)}</h2><p>${esc(plan.prior)}</p>
<details><summary>Decision test and stopping rule</summary><ol>${plan.method.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol><p>${esc(plan.worked)}</p><b>${esc(plan.stop)}</b></details>
<h3>Source checks</h3>${r.revision.support.slice().sort((a,b)=>a.status.localeCompare(b.status)).map(v=>{
 const [,kind,ref,claim,anchors,limit]=plan.claims.find(c=>c[0]===v.id)
 const url=canonical(/^P[0-9]+$/.test(ref)?prior[i].problem.evidence[+ref.slice(1)].url:ref.startsWith('E')?prior[i].passages.find(x=>x.id===ref).url:ref)
 return '<details><summary>'+(v.status==='hold'?'<em>Hold</em>':'Both agree')+' · '+v.id+' · '+esc(claim)+'</summary><blockquote>'+anchors.map(esc).join(' … ')+'</blockquote><a href="'+esc(url)+'" target="_blank" rel="noreferrer">'+esc(new URL(url).hostname)+' ↗</a> · '+v.mode+' · '+kind+'<p>'+esc(limit)+'</p>'+v.votes.map(([status,why],k)=>'<p>'+['OpenAI','Anthropic'][k]+' · '+status+' · '+esc(why)+'</p>').join('')+'</details>'
}).join('')}
<h3>Reviewer feedback</h3>${r.revision.reviewers.map((v,j)=>'<details><summary>'+r.revision.usage[j][0]+' · '+fmt(v.total)+'</summary><p>'+esc(v.next)+'</p>'+v.scores.map(([score,s],k)=>'<p><b>'+axis[k]+' '+score+'</b> · '+esc(s)+'</p>').join('')+'</details>').join('')}</div>`}).join('')}</section>
<footer>30 metered calls · $${cost.toFixed(5)} excluding manual research and writing. Public evidence only. No live workflow changes.</footer>
<script>const tabs=[...document.querySelectorAll('button')],panels=[...document.querySelectorAll('.panel')];tabs.forEach((b,i)=>b.onclick=()=>tabs.forEach((x,j)=>{panels[j].hidden=i!==j;x.setAttribute('aria-pressed',i===j)}))</script></html>`
const dir=mkdtempSync('runs/core-review-')
writeFileSync(dir+'/index.html',h,{flag:'wx'})
console.log(dir)
