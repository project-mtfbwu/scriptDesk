import {mkdtempSync,writeFileSync} from 'node:fs'
import field from './accuracy-field.json' with {type:'json'}
import rows from './accuracy-final.json' with {type:'json'}
import pub from './accuracy-publisher.json' with {type:'json'}
import web from './accuracy-web.json' with {type:'json'}
import receipts from './accuracy-receipts.json' with {type:'json'}
import {factsForReview} from './accuracy.mjs'
const e=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const topics={F:'Furniture',A:'Amazon',P:'Oxford'}
const ids=Object.keys(topics),all=factsForReview()
const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const scores=id=>{const xs=rows.filter(r=>r.id===id);return [avg(xs[0].prior),...xs.map(r=>r.mean),...(id==='P'?[xs.at(-1).mean,xs.at(-1).mean]:[])]}
const stages=['Prior revision','First check','Narrowed','Publisher','Case focus','Combined']
const means=stages.map((_,i)=>avg(ids.map(id=>scores(id)[i])))
const spend=rows.flatMap(r=>r.reviews).reduce((s,r)=>s+r.usdEstimate,0)
const link=(url,title)=>'<a rel="noreferrer" target="_blank" href="'+e(url)+'">'+e(title)+' ↗</a>'
function panel(id,i){
 const p=pub[id],caseData=field[id],reviews=rows.filter(r=>r.id===id).reverse()
 const grade=reviews[0].reviews.map(r=>'<div><small>'+e(r.provider)+' · '+r.accuracy[0]+'/5</small>'+e(r.accuracy[1])+'</div>').join('')
 const flags=reviews[0].reviews.flatMap(r=>r.critical)
 const facts=all.filter(c=>c.id[0]===id).map(c=>{
  const j=p.include.indexOf(c.id)
  return '<section><small>'+c.id+' · '+((j>=0||c.id==='A2')?'Browser checked':c.kind==='conflict'?'Conflicting figures · held':'Background only')+' · '+link(c.url,new URL(c.url).hostname)+'</small><b>'+e(c.claim)+'</b><blockquote>'+c.anchors.map(q=>'“'+e(q)+'”').join(' … ')+'</blockquote>'+e(c.limit)+(j>=0?'<p>'+e(p.checks[j])+'</p>':'')+'<details><summary>Source record</summary>Web lines '+c.lines.join(', ')+' · Two text matches · '+e(receipts[c.id].mode==='reader'?'Local page matched':receipts[c.id].readerError)+'<br>Normalized lines SHA256 <code>'+web[c.id].digest+'</code></details></section>'
 }).join('')
 return '<article '+(i?'hidden':'')+'><h2>'+topics[id]+' · '+scores(id)[5].toFixed(2)+'/5</h2><aside>'+e(id==='F'?'Test the placement of the stair condition on the measured page. No buyer misunderstanding has been demonstrated.':id==='A'?'Check product identity and buyer expectations separately. No listing-specific diagnosis or stock change is supported.':p.answer)+'</aside>'+
 (caseData?'<section><small>Case review · '+link(all.find(c=>c.id===(id==='F'?'F2':'A2')).url,'See source')+'</small>'+e(caseData.case)+(id==='F'?'<h3>Where the stair charge appears</h3>'+caseData.observations.map(t=>'<p>'+t.viewportCSS.join(' × ')+' · Banner at 0 px · Details at '+t.termsParagraphTop+' px</p>').join('')+'<details><summary>Measurement method</summary>'+e(caseData.method)+'</details>':'')+'</section>':'')+'<div class="pair">'+grade+'</div><section class="flag"><small>Reviewer flags · check before use</small>'+e(flags.join(' ')||'No consequential claims flagged in this round. Local outcomes remain unknown.')+'</section><h3>Decision checks</h3><ol>'+(caseData?(caseData.protocol||[...(caseData.linkedChecks||[]),caseData.decision]):p.protocol).map(t=>'<li>'+e(t)+'</li>').join('')+'</ol><details><summary>Sources, excerpts and limitations</summary>'+(p.extra?'<section>'+link(p.extra.url,'A10 · '+p.extra.publisher)+'<blockquote>'+e(p.extra.anchor)+'</blockquote>'+e(p.extra.check)+'</section>':'')+facts+'</details><details><summary>All review rounds</summary>'+reviews.map(r=>'<h3>'+stages[['public','scoped','publisher','field','combined'].indexOf(r.stage)+1]+'</h3>'+r.reviews.map(v=>'<p>'+e(v.model)+' · '+v.accuracy[0]+'/5 · '+e(v.accuracy[1])+' '+e(v.critical.join(' '))+'</p>').join('')).join('')+'</details></article>'
}
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>24P · Accuracy and verification</title><style>
body{font:16px/1.5 system-ui;color:#153d37;background:#f7f5ee;margin:0;overflow-wrap:anywhere}header{background:#113d37;color:white;padding:20px 0}main,nav{margin:auto;width:min(94%,1010px)}nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}h1,h2{font:clamp(26px,4vw,38px) Georgia;margin:20px 0 10px}small{display:block;color:#356354;font-weight:bold;letter-spacing:.7px;text-transform:uppercase;margin-bottom:5px}section,aside,.pair>div,.scores>div{padding:16px;border-radius:12px;background:white;margin:10px 0}aside{background:#dfeed2;font-size:17px}.flag{background:#ffedcf}.scores,.pair{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.scores{grid-template-columns:repeat(6,1fr)}strong{font:34px Georgia}button{background:none;border:1px solid #72988f;border-radius:7px;cursor:pointer;color:inherit;font:inherit;padding:7px 12px;margin-right:4px}button[aria-pressed=true]{background:#d9f1ad;color:#123b36}li,details{margin:12px 0}summary{cursor:pointer;font-weight:bold}a{color:#14624d}blockquote{margin:8px 0;font:19px Georgia}article{padding-bottom:40px}p{margin:10px 0}@media(max-width:850px){.pair{display:block}.scores{grid-template-columns:1fr 1fr}button{font-size:14px}}
</style><header><nav><b>24P &nbsp; / &nbsp; Research Desk · QC</b><div>${ids.map((id,i)=>'<button aria-pressed="'+!i+'">'+topics[id]+'</button>').join('')}</div></nav></header><main>
<h1>Accuracy and verification</h1><div class="scores">${means.map((m,i)=>'<div><small>'+stages[i]+'</small><strong>'+m.toFixed(2)+'</strong> / 5</div>').join('')}</div>
<p>Target 4.50 · Three pilot decisions · Two external reviewers · 15 Dec 2026 · Oxford carried forward</p>
<details><summary>How to read these scores · $ ${spend.toFixed(4)} estimated</summary>Mean of OpenAI and Anthropic accuracy scores, one call each per tested decision per round. The same reviewers saw three evolving sets of excerpts on familiar topics. No browsing by reviewers. The prior revision is historical. Scores measure the supplied decision briefs, not customer outcomes. 31 entries across 27 pages were checked twice through the web viewer. The publisher review used 16 of these plus one newly checked Amazon rule. The last two columns update furniture and Amazon only. Oxford is carried forward. Case focus emphasises the observed examples. Combined restores the supporting sources. 26 calls estimated from usage and local rates, excluding research time and infrastructure.</details>
${ids.map(panel).join('')}</main><script>
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{document.querySelectorAll('article').forEach((a,j)=>a.hidden=i!==j);document.querySelectorAll('button').forEach(t=>t.setAttribute('aria-pressed',t===b))})
</script></html>`
const dir=mkdtempSync('runs/accuracy-review-')
writeFileSync(dir+'/index.html',html,{flag:'wx',mode:0o600})
console.log(dir,means)
