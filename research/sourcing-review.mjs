import rows from './sourcing-results.json' with {type:'json'}
import previous from './trial-pack.json' with {type:'json'}
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs'
import {canonical} from './reader.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url,name)=>'<a target="_blank" rel="noreferrer" href="'+esc(canonical(url))+'">'+esc(name)+' ↗</a>'
const current=JSON.parse(readFileSync(process.argv[2]))
const usd=rows.flatMap(r=>r.meter).reduce((n,b)=>n+b[4],0)
const mean=a=>(a.reduce((n,r)=>n+r.score,0)/a.length).toFixed(2)
const labels=['Furniture delivery','Amazon images','Oxford funding']
const after=['Separate delivery lookup, order placement and payment. The Pindo case changed shipping information during checkout. It cannot predict above-price performance. The binary example calculates 13,809 visitors per arm and 70 days.','US results cannot establish local profitability. Use actual contribution after returns. The Indian listing needs its own comparison.','Oxford lists the course and India under Optiver. Check individual eligibility separately. Keep the worked example. The personal story is optional.']
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Research Desk · Sourcing</title>
<style>*{box-sizing:border-box}body{background:#f4f5f0;color:#143733;max-width:950px;margin:auto;padding:24px;font:16px/1.5 system-ui}header,section{padding:24px;border-radius:20px;background:white;margin-bottom:16px}header{background:#113a34;color:white}h1,h2,p{margin:6px 0 12px}small,summary{font-weight:650}small{letter-spacing:.09em}nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}a{color:#146c60}nav a{background:#dcebe2;padding:8px 14px;border-radius:24px;text-decoration:none}article{border-top:1px solid #ddd;padding:14px 0}b{color:#a13929}strong{color:#baf1cd}summary{cursor:pointer;color:#236258}aside{background:#fff1db;padding:14px;border-radius:12px}details{margin:10px 0;overflow-wrap:anywhere}h2{font-size:23px}@media(max-width:520px){body,section,header{padding:14px}h1{font-size:25px}}</style>
<header><small>24P / RESEARCH DESK &nbsp; · &nbsp; 14 DEC 2026</small><h1>What can we actually claim?</h1>
<strong>${mean(previous)} → ${mean(rows)} / 5</strong> &nbsp; Target 4.50+ &nbsp; · &nbsp; ${rows.filter(r=>r.reviewers.every(v=>v.exact)).length}/3 exact matches by both reviewers
<p>Three pilots · two reviewers · nine dimensions · $${usd.toFixed(5)} Gateway cost</p>
Public evidence only. The follow-up searches and corrections below came after scoring. All three remain on hold.</header>
<nav>${rows.map((r,i)=>'<a href="#'+r.episode+'">'+labels[i]+'</a>').join('')}</nav>
${rows.map((r,i)=>{
 const fresh=current.find(c=>c.episode===r.episode)
 if(fresh.decisionHash!==r.decisionHash)throw Error('Stale audit')
 const leads=r.followup.links
 return `<section id="${r.episode}"><small>${r.episode} · ${leads.filter(l=>l.status==='lead').length} OF ${leads.length} LINKS WITH LEADS</small>
 <h2>${labels[i]} &nbsp; <b>${previous.find(p=>p.episode===r.episode).score.toFixed(2)} → ${(Math.round(r.score*1000)/1000).toFixed(3)}</b></h2>
 <p>${esc(r.metric.name)} · ${esc(r.metric.rule)}</p>
 ${fresh.cases.map(c=>`<article>${link(c.url,c.name)} · ${esc(c.status)}
 ${c.digest?`<p>${esc(c.limit)}</p><p><b>Missing</b> &nbsp; ${esc(c.missing.join(' · '))}</p><p>${esc(c.lesson)}</p>
 <details><summary>Checked phrases</summary>${c.anchors.map(esc).join(' · ')}</details>`:''}</article>`).join('')}
 <aside><small>AFTER REVIEW</small><p>${after[i]} ${!i?link('https://mrmansouri.ir/case-studies/delivery-description-case-study/','Pindo'):''}</p><b>Evidence still needed</b> &nbsp; ${esc(r.sourceNext)}</aside>
 <details><summary>Reviewer notes and original objections</summary>${r.reviewers.map((v,j)=>'<h3>'+r.usage[j][0]+' · '+v.total+'</h3>'+v.scores.map(([n,s])=>'<p>'+n+'/5 · '+esc(s)+'</p>').join('')).join('')}</details>
 <details><summary>Follow-up search record</summary>${r.followup.queries.map(esc).join(' / ')}${leads.map(l=>'<p>'+link(l.url,new URL(l.url).hostname)+' · '+esc(l.status)+'</p>').join('')}</details></section>`
}).join('')}`
const dir=mkdtempSync('runs/source-review-')
writeFileSync(dir+'/index.html',html,{flag:'wx'})
console.log(dir)
