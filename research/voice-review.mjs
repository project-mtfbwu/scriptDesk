import {readFileSync,writeFileSync} from 'node:fs'
import {decisionReview} from './voice-focus.mjs'
import {hash} from './reader.mjs'
const dir=process.argv[2]
const read=f=>JSON.parse(readFileSync(dir+'/'+f+'.json'))
const cards=read('cards'),scores=read('scores'),results=read('focus')
const e=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const box=(title,text)=>'<div><small>'+e(title)+'</small>'+e(text)+'</div>'
const link=s=>'<a rel="noreferrer" target="_blank" href="'+e(s.url)+'">'+e(s.id+' · '+s.role)+' ↗</a>'
const names=['Furniture','Amazon','Oxford']
const panels=cards.map((card,i)=>{
 const p=card.perspective,{person,probe:q,fields}=decisionReview(card,'unknown')
 const lead=p.sources.find(s=>s.id===p.lead)
 const score=arm=>[...scores,...results].find(r=>(r.id||r.episode)===card.episode&&r.arm===arm)
 if(score('focused').inputHash!==hash(JSON.stringify(person)))throw Error('Focus changed')
 return '<article '+(i?'hidden':'')+'><small>'+e(card.episode)+' &nbsp; / &nbsp; Decision in their terms · paraphrase</small><h1>'+e(person.decisionInOwnTermsParaphrased)+'</h1>'+
 '<aside>'+link(lead)+person.verbatim.map(t=>'<blockquote>“'+e(t)+'”</blockquote>').join('')+e(person.limits)+'</aside>'+
 (p.marketplace?'<aside class="ask"><small>Local checklist · audience context only</small><strong>Original '+score('control').score+'/5 &nbsp; → &nbsp; With seller evidence '+score('voices').score+'/5</strong>Short profile '+score('focused').score+'/5 · Without testimony '+score('unverified').score+'/5. The short version missed the direct evidence check.</aside>':'')+
 '<h2>Why this might matter</h2><section>'+box('01 · Immediate goal',q.want)+box('02 · What is at stake',q.stakes)+box('03 · Lasting stability',p.deeper)+'</section>'+
 '<aside class="ask"><small>Test the motive before recommending anything</small><strong>'+e(q.ask)+'</strong>'+e(q.fork)+'</aside>'+
 '<h2>What would change their decision?</h2><section>'+box('Where they are',person.publicAccount)+box('Potential gap',p.lag)+box('What to measure',q.measure)+box('Time pressure',q.deadline)+box('Attention experiment',q.show)+box('Possible next step',person.proposedNextStep)+'</section>'+
 (p.marketplace?'<h2>Where does the seller lose a profitable order?</h2><section>'+p.marketplace.map(([k,v])=>box(k,v)).join('')+'</section><p>'+p.guides.map(([k,u])=>'<a rel="noreferrer" target="_blank" href="'+e(u)+'">'+e(k)+' ↗</a>').join(' · ')+'</p>':'')+
 '<h2>When would a service help?</h2><p>Choose a condition only if confirmed. These scenarios include other people in the same market.</p><select aria-label="Confirmed condition"><option value="">Unknown — ask first</option>'+
 p.routes.map(([t],j)=>'<option value="'+j+'">'+e(t)+'</option>').join('')+'</select>'+
 p.routes.map(([,service,a,b])=>'<aside hidden class="route">'+box(service,a)+box('When to reconsider',b)+'</aside>').join('')+
 '<details><summary>Audience evidence · '+p.sources.length+' public accounts</summary><p>'+e(p.conflict)+'</p>'+p.sources.map(s=>'<aside>'+link(s)+'<blockquote>'+e(s.quote)+'</blockquote>'+e(s.claim)+'<p>'+e(s.limit)+'</p></aside>').join('')+'</details>'+
 '<details><summary>Wider market hypotheses · urgency, FOMO and distribution</summary>'+[p.urgency,p.risk,p.attention,p.distribute,p.disprove].map(t=>'<p>'+e(t)+'</p>').join('')+'</details>'+
 '<details><summary>'+fields.length+' ICP fields · saved status and proposed notes</summary>'+fields.map(f=>'<p><b>'+e(f.label)+'</b> · saved '+e(f.status)+'<br>'+e(f.basis)+' — '+e(f.note)+'</p>').join('')+'</details>'+
 '<details open><summary>On-device checklist · all comparisons</summary>'+
 ['control','voices','focused','unverified'].map((arm,j)=>{const r=score(arm);return '<p>'+['Original','Added accounts','Changed question','Changed question without testimony'][j]+' · '+r.score+'/5 · Missed '+(Object.keys(r.checks).filter(k=>!r.checks[k]).join(', ')||'nothing')+'</p>'}).join('')+
 '<p>One pass checking role, situation, goal, direct evidence and conditional action. Generic sales pitch scored '+scores.find(s=>s.episode==='negative').score+'/5. The interview questions and field notes were added after scoring. No independent research quality score.</p></details></article>'
}).join('')
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>24P · Customer decisions</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f7f6ef;color:#163b36;font:16px/1.5 system-ui;overflow-wrap:anywhere}header{background:#113d37;color:white;padding:21px 0}main,nav{width:min(94%,1060px);margin:auto}nav{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}button,select{padding:10px;border:1px solid #83aaa0;border-radius:7px;cursor:pointer;background:transparent;color:inherit;font:inherit;max-width:100%}button[aria-pressed=true]{background:#daefa7;color:#123d36}small{display:block;font:bold 12px/1.6 system-ui;letter-spacing:1px;text-transform:uppercase;color:#33675a;margin-bottom:6px}h1{font:clamp(30px,4.6vw,49px)/1.07 Georgia;margin:8px 0 21px;max-width:940px}h2{font:30px Georgia;margin-bottom:12px}aside,section>div{padding:18px;background:white;border-radius:12px}aside{margin:14px 0}blockquote,strong{font:21px/1.25 Georgia;margin:9px 0;display:block}a{color:#186855}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr));gap:12px}.ask{background:#dfedcf}details{border-top:1px solid #cad4ca;padding:16px 0;margin-top:16px}summary{cursor:pointer;font-weight:bold}main>p{color:#73501e;margin:20px 0}article{padding-bottom:60px}button{font-size:14px}.route div+div{margin-top:18px}</style>
<header><nav><b>24P &nbsp; / &nbsp; Research Desk &nbsp; · &nbsp; ICP review</b><div>${names.map((n,i)=>'<button aria-pressed="'+!i+'">'+n+'</button>').join(' ')}</div></nav></header>
<main><p>Public accounts · 15 Dec 2026 &nbsp; / &nbsp; Client status and habitual channels unknown. Motives and format preferences need confirmation.</p>${panels}</main>
<script>
const all=s=>document.querySelectorAll(s)
all('button').forEach((b,i)=>b.onclick=()=>{all('article').forEach((a,j)=>a.hidden=i!==j);all('button').forEach(t=>t.setAttribute('aria-pressed',t===b))})
if(location.hash==='#amazon')all('button')[1].click()
all('select').forEach(s=>s.onchange=()=>s.parentNode.querySelectorAll('.route').forEach((d,j)=>d.hidden=s.value!==String(j)))
</script></html>`
writeFileSync(dir+'/review.html',html,{flag:'wx',mode:0o600})
