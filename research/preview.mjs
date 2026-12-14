import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {calibrate,reference} from './calibration.mjs'

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const row=(label,value)=>'<dt>'+label+'</dt><dd>'+escape(value)+'</dd>'
export async function preview(){
  const sample=(await reference()).original
  const reports=['OAS-109','OAS-801'].map(calibrate)
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>24P · OAS review</title>
<style>
body{font:17px/1.5 system-ui;color:#172d31;background:#faf8f3;max-width:740px;margin:auto;padding:4vw}
h1,h2{line-height:1.15}h2{font-family:Georgia,serif;font-size:1.85em}
label,summary{cursor:pointer;color:#146253;font-weight:600}
label{display:inline-block;padding:12px 18px;border-radius:30px}
input:checked+label{background:#164b43;color:white}
input:focus-visible+label{outline:3px solid #b36729}
input{position:absolute;opacity:0}
article{display:none}
#f:checked~#furniture,#a:checked~#amazon{display:block}
dt,small{color:#785431;font-weight:600}dd{margin:3px 0 16px}
details{border-top:1px solid #ccc;padding:14px 0}a{color:#146253}
</style><main><small>24P / RESEARCH DESK · LOCAL REVIEW</small><h1>OAS editorial calibration</h1>
<input type="radio" name="pilot" id="f" checked><label for="f">Furniture</label>
<input type="radio" name="pilot" id="a"><label for="a">Amazon India</label>
${reports.map((r,i)=>`<article id="${i?'amazon':'furniture'}"><h2>${escape(r.headline)}</h2>
<small>${r.id} · Proposed tutorial · Writer off</small>
<dl>${row('Audience hypothesis',r.niche)+row('Narrator',r.hook.original.narrator)+row('Founder',r.hook.original.founder)+row('Connection',r.bridge)+row('Try it',r.action)+row('Decision',r.rule)+row('Next action',r.cta)}</dl>
<details><summary>Original brief and proposed boundaries</summary><dl>${row('Original solution',r.scope)+row('Keep separate',r.adjacent.topic)+row('Measurement',r.test)+row('Optional help',r.optionalExecution)}</dl></details>
<details><summary>Evidence and open questions</summary><p>${escape(r.proofLimit)}</p>
${r.background.map(c=>'<p><a href="'+encodeURI(c.url)+'">'+escape(c.name)+'</a> · '+escape(c.limit)+'</p>').join('')}
<ul>${r.holds.map(s=>'<li>'+escape(s)+'</li>').join('')}</ul></details>
${i?'<details><summary>Original paper rehearsal</summary><dl>'+row('Narrator',sample.narrator)+row('Founder',sample.founder)+'</dl></details>':''}
</article>`).join('')}</main></html>`
}
if(import.meta.main){
  await mkdir('runs',{recursive:true,mode:0o700})
  const path=join(await mkdtemp(join(process.cwd(),'runs/oas-')),'review.html')
  await writeFile(path,await preview(),{flag:'wx'})
  console.log(path)
}
