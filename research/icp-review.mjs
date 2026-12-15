import {readFileSync,writeFileSync} from 'node:fs'
import {hash} from './reader.mjs'
import {material} from './icp-local.mjs'
const dir=process.argv[2]
const read=f=>JSON.parse(readFileSync(dir+'/'+f+'.json'))
const cards=read('cards'),results=read('scores')
const esc=x=>String(x??'Unknown').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const items=['role','current','goal','evidence','change']
const labels=['Decision maker','Current reality','Desired outcome','Direct evidence of desire','Decision changes']
const score=(episode,arm)=>results.find(s=>s.episode===episode&&s.arm===arm)
const pos=score('positive','basic'),neg=score('negative','basic')
if(!pos?.checks||!neg?.checks)throw Error('Needs item check results')
for(const c of cards){
 const {version,...content}=c
 if(hash(JSON.stringify(content))!==version)throw Error('Card changed')
 for(const arm of ['basic','full']){
  const x=score(c.episode,arm)
  if(!x?.checks||items.some(k=>typeof x.checks[k]!=='boolean')||x.inputHash!==hash(JSON.stringify(material(c,arm==='full'))))throw Error('Check changed')
 }
}
const names=['Showroom','Amazon','Oxford']
const scenarios={unknown:'Starting point',conflict:'Sales and dispatch disagree',hidden:'Correct but hard to find',clear:'Buyers already understand',mismatch:'Wrong unit or label',lowTraffic:'Insufficient traffic',eligible:'Eligible listing with fit confusion',independent:'Funding unnecessary',first:'Funding needed · first master’s',second:'Funding needed · second master’s',inactive:'No active desire'}
const proof=['A dated owner account naming the enquiry they want to improve and one anonymized enquiry paired with its dispatch quote.','An owner’s stated reason for considering another shoot and a redacted return tying the ordered variant to the received item.','A dated applicant explanation of the target role, funding dependency and prior study. Keep the payer unknown until confirmed.']
const h=`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline'"><title>Audience review · Research Desk</title>
<style>*{box-sizing:border-box}body{margin:auto;max-width:990px;padding:20px;background:#f4f4ef;color:#183b35;font:16px/1.45 system-ui}header,section,article{padding:24px;background:white;border-radius:18px;margin-bottom:14px}header{background:#113c36;color:white}h1,h2,h3,p{margin:6px 0 12px}h1{font-size:clamp(24px,4vw,35px);letter-spacing:-1px}small{font-size:12px;letter-spacing:1px;font-weight:700}header small{color:#b4e9d1}nav{display:flex;gap:6px;margin:12px 0;flex-wrap:wrap}button,select{font:inherit;padding:9px 12px;background:white;border:1px solid #a5bfb5;border-radius:10px;cursor:pointer;color:#16473c;max-width:100%}button[aria-pressed=true]{background:#156456;color:white}aside{background:#e2f3eb;border-radius:12px;padding:16px;margin:12px 0}output{display:block;font-weight:600;margin-top:10px}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:7px;border-bottom:1px solid #e0e8e1}td:not(:first-child),th:not(:first-child){text-align:center}em{font-style:normal;color:#ad4324}details{border-top:1px solid #dfe6e1;padding:11px 0;overflow-wrap:anywhere}summary{font-weight:650;cursor:pointer}footer,.note{font-size:14px;color:#52625c}.gap{background:#fff1d8}li{margin-bottom:8px}@media(max-width:560px){body,section,article,header{padding:12px}th,td{padding:6px 2px;font-size:12px}select,button{padding:7px;font-size:14px}}</style>
<header><small>24P / LOCAL ICP REVIEW · 15 DEC 2026</small><h1>Who makes the decision?</h1><p>Three pilots · 30 fields each · Private, on this device</p>4.5 target unverified. The local judge failed calibration.</header>
<section><h2>What the local check found</h2><table><tr><th>Audience check</th>${names.map(n=>'<th>'+n+'</th>').join('')}</tr>
${items.map((key,i)=>'<tr><td>'+labels[i]+'</td>'+cards.map(c=>'<td>'+ (score(c.episode,'full').checks[key]?(score(c.episode,'basic').checks[key]?'Yes':'Added'):'<em>Missing</em>')+'</td>').join('')+'</tr>').join('')}</table>
<p class=note>Added means the check changed from no to yes after loading the profile. These are model judgments about the brief, not customer validation.</p>
<details><summary>Why there is no reliable grade</summary>Independent local sessions rated the strong example 2/5 on the overall rubric. The separate checklist recognized ${pos.score}/5 in the strong example but also credited ${neg.score}/5 to a generic pitch. These results cannot certify improvement or replace the earlier public benchmark.</details></section>
<nav>${names.map((n,i)=>'<button aria-pressed="'+(i===0)+'">'+n+'</button>').join('')}</nav>
${cards.map((c,i)=>`<article ${i?'hidden':''}><small>${esc(c.episode)} · ${c.slots.filter(s=>s.value).length}/30 SHEET FIELDS POPULATED</small>
<h2>${esc(c.goal)}</h2><p>${esc(c.plan.audience.value)}</p><p><b>Ask first</b> · ${esc(c.ask)}</p>
<aside><label>Change the situation &nbsp; <select>${Object.entries(c.paths).map(([key,v])=>'<option value="'+esc(v)+'">'+esc(scenarios[key])+'</option>').join('')}</select></label><output>${esc(c.paths.unknown)}</output></aside>
<aside class=gap><b>Evidence still needed</b><p>${esc(proof[i])}</p></aside>
<details><summary>Decision roles and channel</summary><p>${esc(c.title)}</p><p>${esc(c.source)}</p><p>${esc(c.profile.northStar)} · ${esc(c.channelRules.logline)}</p><p>${esc(c.segment)}</p>${Object.entries(c.plan.roles).map(([k,v])=>'<p><b>'+esc(k)+'</b> · '+esc(v)+'</p>').join('')}<p>${esc(c.stage)} · ${esc(c.region)} · ${esc(c.language)}</p></details>
<details><summary>Journey, barriers and outcome</summary><ol>${c.plan.journey.map(j=>'<li>'+esc(j.stage)+' · '+esc(j.question)+'</li>').join('')}</ol>Working hypothesis · ${esc(c.plan.pain.barrier)}<p>${esc(c.plan.pain.connected.join(' · '))}</p><p>${esc(c.kpi.name)} · ${esc(c.kpi.rule)}</p>Commercial readiness unknown. No offer selected.</details>
<details><summary>All 30 fields with provenance</summary>${c.slots.map(s=>'<p><b>'+esc(s.label)+'</b> · '+esc(s.status)+'<br>'+esc(s.value)+'</p>').join('')}</details>
<details><summary>Public observations and limits</summary>${c.signals.map(s=>'<p><b>'+esc(s.id)+'</b> · '+esc(s.claim)+' '+esc(s.limit)+'</p>').join('')}</details></article>`).join('')}
<footer>Local research proposal · No updates to live episodes, scripts or Airtable. All scenarios are illustrative.</footer>
<script>const cards=[...document.querySelectorAll('article')],tabs=[...document.querySelectorAll('button')];tabs.forEach((b,i)=>{b.onclick=()=>tabs.forEach((x,j)=>{x.setAttribute('aria-pressed',i===j);cards[j].hidden=i!==j});const s=cards[i].querySelector('select');s.onchange=()=>cards[i].querySelector('output').textContent=s.value})</script></html>`
writeFileSync(dir+'/review.html',h,{flag:'wx',mode:0o600})
