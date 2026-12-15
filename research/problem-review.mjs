import data from './problem-results.json' with {type:'json'}
import {diagnostic,mean} from './problem-results.mjs'
import {canonical} from './reader.mjs'
import {mkdtempSync,writeFileSync} from 'node:fs'
const axes=['original','decision','focused']
const titles=['Original case test','Combined brief','Decision only']
const names=['Sofa delivery','Amazon sizes','Oxford funding']
const options=[
 [['Dispatch disagrees with page','Correct the quote rule before changing the layout. Check the same postcode with and without usable lift access.'],['Page correct, shoppers miss it','Test identical wording in two locations. Compare completed orders and cancellations.'],['Shoppers understand and decline','Ask what makes the service unacceptable before paying for a redesign.']],
 [['Label and item disagree','Trace the affected stock and confirm variant mapping with fulfilment support.'],['Correct item, buyer misreads size','Test a narrow and a wide opening in random order. Count false fits separately.'],['Item unavailable for inspection','Record the cause as unknown. A complaint alone cannot justify a shoot.']],
 [['One reference received','Check Self-Service and follow up before the course deadline. Arrange a replacement if a referee declines.'],['Two received, rest complete','The department may start assessment. Keep the third referee available and track the funding form separately.'],['Offer, funding unconfirmed','Keep the first payment gap open. Check award terms and usable funds before making commitments.']]
]
const score=x=>(Math.round(x*100+1e-9)/100).toFixed(2)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url,name)=>'<a target="_blank" rel="noreferrer" href="'+esc(canonical(url))+'">'+esc(name)+' ↗</a>'
const cost=data.flatMap(r=>axes.flatMap(x=>r.reviews[x].meters)).reduce((n,b)=>n+b[4],0)
const html=`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>Research Desk · Customer decisions</title>
<style>
*{box-sizing:border-box}body{max-width:1060px;margin:auto;padding:24px;background:#f3f4ef;color:#1d3532;font:16px/1.5 system-ui}header,main,section{background:white;padding:25px;border-radius:19px;margin-bottom:16px}header{background:#123d39;color:white}h1,h2,h3,p{margin:6px 0 13px}h1{font-size:clamp(26px,4vw,38px);letter-spacing:-1px}small{font-weight:700;letter-spacing:1px}header small{color:#a8edca}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.stats div{background:#24514d;border-radius:12px;padding:14px}.stats b{display:block;color:#ffe0aa;font-size:30px}.stats span{display:block;font-size:14px}button,select{font:inherit;border:1px solid #b1c9be;color:#16453d;background:white;border-radius:9px;padding:10px;max-width:100%;cursor:pointer}button[aria-pressed=true]{background:#155b51;color:white}nav{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}td,th{padding:9px 5px;text-align:right;border-bottom:1px solid #e0e6e0}td:first-child,th:first-child{text-align:left}tr.active,aside{background:#e4f3ec}aside{padding:14px;border-radius:12px;margin:14px 0}output{display:block;margin-top:10px;font-weight:600}summary,a{color:#106358;cursor:pointer;font-weight:600}details{padding:10px 0;border-top:1px solid #dae3dd;overflow-wrap:anywhere}blockquote{margin:6px 0 10px;border-left:3px solid #9fbeb2;padding-left:12px}.warn{color:#9a3f20}.mini{color:#50665e;font-size:14px}.bars{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.bars div{background:#f5f6f2;padding:9px;border-radius:7px}meter{width:100%;display:block}li{margin-bottom:8px}
@media(max-width:630px){body,header,main,section{padding:12px}.stats{gap:5px}.stats div{padding:8px}.stats b{font-size:21px}.stats span,th,td,button{font-size:12px}th,td{padding:6px 2px}.bars{grid-template-columns:1fr 1fr}button{padding:7px}select{font-size:14px}}
</style>
<header><small>24P &nbsp; / &nbsp; RESEARCH DESK &nbsp; · &nbsp; 15 DEC 2026</small>
<h1>What changes the customer’s decision?</h1>
<div class=stats>${titles.map((t,i)=>'<div><span>'+t+'</span><b>'+score(mean(data,axes[i]))+' / 5</b><span>'+['Previously 2.67','Case + decision','New baseline'][i]+'</span></div>').join('')}</div>
<p>Target 4.50+ &nbsp; · &nbsp; ${data.filter(r=>r.reviews.original.reviewers.every(v=>v.exact)).length} of ${data.length} exact cases &nbsp; · &nbsp; Release held</p></header>
<main><h2>Three pilots, three tests</h2><table><thead><tr><th>Research</th><th>Prior</th><th>Original</th><th>Combined</th><th>Decision</th></tr></thead><tbody>
${data.map((r,i)=>'<tr><td>'+names[i]+'</td><td>'+score(r.previous)+'</td>'+axes.map(x=>'<td>'+score(r.reviews[x].score)+'</td>').join('')+'</tr>').join('')}</tbody></table>
<p class=mini>Only the original test repeats the earlier question. Combined keeps the case material alongside the decision. Decision only removes that material and adds targeted checks. All use the same nine weights. Two models scored each brief once. No human score or measured customer outcome.</p>
<details><summary>Where the decision test lost points</summary><div class=bars>${diagnostic(data,'focused').sort((a,b)=>b.gap-a.gap).map(x=>'<div>'+x.name+' · '+score(x.score)+'<meter min=0 max=5 value='+x.score+'></meter>Gap to 5 · '+score(x.gap)+' weighted</div>').join('')}</div></details></main>
<nav>${names.map((n,i)=>'<button aria-pressed="'+(i===0)+'">'+n+'</button>').join('')}</nav>
${data.map((r,i)=>`<section ${i?'hidden':''}><small>${r.episode} &nbsp; / &nbsp; DECISION REVIEW</small>
<h2>${esc(r.problem.decision)}</h2><p>${esc(r.problem.discovery)}</p>
<aside><label>Try a scenario &nbsp; <select>${options[i].map(([k])=>'<option>'+esc(k)+'</option>').join('')}</select></label><output>${options[i][0][1]}</output></aside>
<h3>What to check</h3><ol>${r.problem.test.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
<p><b>KPI · ${esc(r.metric.name)}</b><br>${esc(r.metric.baseline)}<br>${esc(r.metric.guardrail)}</p>
<h3>Evidence and limitations</h3>
${r.problem.evidence.map(e=>'<details><summary>'+esc(e.label)+' · '+e.mode+'</summary><p>'+esc(e.finding)+'</p><blockquote>'+e.anchors.map(esc).join(' … ')+'</blockquote>'+link(e.url,'Read source')+'</details>').join('')}
<details><summary>Earlier evidence and source links</summary>${r.passages.map(p=>'<p>'+link(p.url,p.id)+' '+esc(p.claim)+' '+esc(p.limit)+'</p>').join('')}</details>
<h3>Reviewers’ notes</h3><p class=mini>These are model objections. Some challenge hypothetical examples or ask for private records. They are not independently established errors.</p>
${axes.map((x,j)=>'<details><summary>'+titles[j]+' · '+r.reviews[x].reviewers.map((v,k)=>['OpenAI','Anthropic'][k]+' '+score(v.total)).join(' / ')+'</summary>'+r.reviews[x].reviewers.map((v,k)=>'<h3>'+r.reviews[x].usage[k][1]+'</h3><p>'+esc(v.next)+'</p>'+v.critical.map(c=>'<p class=warn>'+esc(c)+'</p>').join('')+v.scores.map(([n,s],z)=>'<p><b>'+diagnostic(data,x)[z].name+' '+n+'</b> · '+esc(s)+'</p>').join('')).join('')+'</details>').join('')}
</section>`).join('')}
<p class=mini>18 Gateway reviews · $${cost.toFixed(5)} · excludes manual research and scripts. Public excerpts only. Reader checks verify text presence. Manual checks use the web viewer. Historical cases remain separate.</p>
<script>const choices=${JSON.stringify(options)},tabs=[...document.querySelectorAll('button')],panels=[...document.querySelectorAll('section')];tabs.forEach((b,i)=>{b.onclick=()=>tabs.forEach((t,j)=>{t.setAttribute('aria-pressed',i===j);panels[j].hidden=i!==j;document.querySelectorAll('tbody tr')[j].classList.toggle('active',i===j)});let s=panels[i].querySelector('select');s.onchange=()=>panels[i].querySelector('output').textContent=choices[i][s.selectedIndex][1]});tabs[0].click()</script></html>`
const dir=mkdtempSync('runs/problem-review-')
writeFileSync(dir+'/index.html',html,{flag:'wx'})
console.log(dir)
