import {priorities,decisionQuestions} from '../src/icp-priorities.ts'
import {perspective} from './audience-why.mjs'
import channels from './channels.json' with {type:'json'}
import {writeFileSync,mkdtempSync} from 'node:fs'
const e=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const block=(title,s)=>'<div><small>'+e(title)+'</small>'+e(s)+'</div>'
function card(p,i,ch){
 const lead=p.pilot?perspective(p.pilot).sources.find(s=>s.id===perspective(p.pilot).lead):null
 return '<article hidden id="'+ch+(i+1)+'"><small>'+ch+' &nbsp; / &nbsp; '+(i+1)+' of 10 &nbsp; · &nbsp; '+(lead?p.pilot+' · public example':'Proposed ICP · needs evidence')+'</small><h1>'+e(p.name)+'</h1>'+
 (lead?'<aside><a target="_blank" rel="noreferrer" href="'+e(lead.url)+'">'+e(lead.role)+' ↗</a><blockquote>“'+e(lead.quote)+'”</blockquote>'+e(lead.limit)+'</aside>':'')+
 '<section>'+block('Today',p.now)+block('What they want',p.want)+block('Why that matters',p.why)+block('Lasting stability',p.stable)+'</section>'+
 '<div class="probe"><small>Ask before recommending</small><strong>'+e(p.ask)+'</strong></div>'+
 '<h2>Who else shapes the choice?</h2><section>'+block(ch==='OAS'?'End buyer':'Student, parent or payer',p.other)+block('Operating constraints',p.system)+block('Potential urgency',p.trigger)+block('What they could miss',p.missed)+'</section>'+
 '<h2>What would help?</h2><section>'+block('Unresolved gap',p.gap)+block('First experiment',p.action)+block('When to change course',p.stop)+block('Success measure',p.measure)+block('Where to investigate',p.venue)+block('Format to test',p.hook)+'</section>'+
 '<details><summary>Questions for every new '+ch+' profile</summary><ol>'+decisionQuestions(ch).map(q=>'<li>'+e(q)+'</li>').join('')+'</ol></details></article>'
}
const groups=['OAS','PGS']
const dir=mkdtempSync('runs/priority-')
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>24P · Audience decisions</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f4ee;color:#143b33;font:15px/1.45 system-ui}header{background:#123d34;color:white;padding:17px 3%;display:flex;align-items:center;gap:10px;flex-wrap:wrap}header b{margin-right:auto}button{font:inherit;background:transparent;cursor:pointer;text-align:left;border:0;color:inherit;padding:10px;border-radius:7px}header button{border:1px solid #8db4a8;padding:7px 20px}button[aria-pressed=true]{background:#d9f3ac;color:#143b33}main{margin:20px auto;width:min(95%,1320px);display:grid;grid-template-columns:290px 1fr;gap:28px}nav button{display:flex;gap:10px;width:100%;margin-bottom:3px}nav span{color:#52736b;font-variant-numeric:tabular-nums}nav p{font-size:13px}small{font:bold 11px/1.45 system-ui;letter-spacing:1.3px;text-transform:uppercase;display:block;color:#376d5d;margin-bottom:6px}h1,h2,strong,blockquote{font:32px/1.1 Georgia;margin:9px 0 16px}h2{font-size:23px;margin-top:22px}section{display:grid;grid-template-columns:1fr 1fr;gap:10px}section div,aside,.probe{padding:15px;background:white;border-radius:11px}aside{background:#e7eee8;margin-bottom:12px;font-size:13px}a{color:#165d4d}blockquote,strong{font-size:21px;margin:6px 0;display:block}.probe{background:#123d34;color:white;margin-top:12px}.probe small{color:#daf3ae}details{padding:15px 0}summary{cursor:pointer}li{margin:8px auto}select{display:none}footer{font-size:13px;color:#705220;margin-bottom:14px}nav button:hover{outline:1px solid #629987}@media(max-width:760px){main{display:block}nav button{display:none}select{display:block;max-width:100%;padding:10px;font:inherit;margin-bottom:15px}section{grid-template-columns:1fr}h1{font-size:29px}header button{padding:5px 10px}}
</style><header><b>24P &nbsp; / &nbsp; ICP library</b><button data-id="OAS1">OAS · 10</button><button data-id="PGS1">PGS · 10</button></header>
<main><div>${groups.map(ch=>'<nav hidden id="'+ch+'"><small>Research priority</small><p>'+e(channels[ch].northStar)+'</p><select aria-label="Profile">'+priorities(ch).map((p,i)=>'<option value="'+ch+(i+1)+'">'+(i+1)+' · '+e(p.name)+'</option>').join('')+'</select>'+priorities(ch).map((p,i)=>'<button data-id="'+ch+(i+1)+'"><span>'+String(i+1).padStart(2,'0')+'</span>'+e(p.name)+'</button>').join('')+'</nav>').join('')}<p>Ranked by channel fit, decision urgency and ease of testing. Demand and revenue are unmeasured.</p></div>
<div><footer>QC draft · 3 public examples and 17 proposals. Motives, timing and attention formats are hypotheses.</footer>${groups.map(ch=>priorities(ch).map((p,i)=>card(p,i,ch)).join('')).join('')}</div></main>
<script>
const all=s=>document.querySelectorAll(s)
function show(){
 const id=/^(OAS|PGS)(10|[1-9])$/.test(location.hash.slice(1))?location.hash.slice(1):'OAS1'
 const ch=id.slice(0,3)
 all('article').forEach(a=>a.hidden=a.id!==id)
 all('nav').forEach(n=>n.hidden=n.id!==ch)
 all('button').forEach(b=>b.setAttribute('aria-pressed',b.closest('header')?b.dataset.id.startsWith(ch):b.dataset.id===id))
 document.querySelector('#'+ch+' select').value=id
}
function choose(id){history.replaceState(null,'','#'+id);show();window.scrollTo(0,0)}
all('button').forEach(b=>b.onclick=()=>choose(b.dataset.id))
all('select').forEach(s=>s.onchange=()=>choose(s.value))
window.onhashchange=show
show()
</script></html>`
writeFileSync(dir+'/index.html',page,{mode:0o600,flag:'wx'})
console.log(dir)
