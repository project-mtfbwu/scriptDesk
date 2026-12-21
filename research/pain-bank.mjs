import { samples } from "./pain-samples.mjs"
import { priorities } from '../src/icp-priorities.ts'
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'

// Explicit editorial leads only. Never assign a general sector's evidence to a narrower ICP.
const leads = {
  'Amazon brand owner dependent on ads': [32,89,90,73],
  'Family furniture showroom owner': [76,73,31],
  'D2C founder with rising acquisition costs': [51,52,53,54,55,56,58,77],
  'Manufacturer seeking qualified distributors': [91,92,93,94],
  'Established local service firm': [15,48,97],
  'Apparel brand losing margin to returns': [73,85,88],
  'Interior studio booking low-fit consultations': [3,97],
  'Packaged food founder expanding beyond retail': [35,14,47,81],
  'B2B software founder with stalled demos': [96,98,95],
  'Multi-location retailer protecting local demand': [31,33,47,15],
  'Master’s applicant choosing between offers': [52,50,29],
  'Parent funding a first overseas degree': [18,12,51],
  'Graduate dependent on a scholarship': [52,53,54,55,56,60],
  'School leaver choosing a subject abroad': [13,11,14,15],
  'Working professional considering a career switch': [10,2,35,79],
  'Applicant deciding between countries': [21,5,33],
  'Applicant with uneven grades or backlogs': [22,23,24],
  'Student choosing research or industry': [69,80,72],
  'Parent concerned about independent living': [],
  'Applicant deciding whether to defer': [60,57,50]
}

export function assemble(rows) {
  const seen = new Set()
  const cards = rows.map(r=>{
    const id = r['Pain Point ID']
    if (!/^(OAS|PGS)-(PP-\d+|MASTER-P\d+)$/.test(id) || !r.Headline || seen.has(id))
      throw Error('Missing headline, unknown or duplicate ID '+id)
    seen.add(id)
    const ch = id.slice(0,3)
    const analysis = r['Pain Point Analysis'] || ''
    return {id,ch,title:r.Headline,master:id.includes('-MASTER-'),
      who:r['ICP / Niche'] || analysis.match(/^Who: (.+)/m)?.[1] || r['Who Am I Talking To?'] || '',
      desire:r['Active Desire'],analysis,context:r['Who Am I Talking To?'],
      method:r.Concept || r['Episode Concept'] || r['Desired Future & Educational Solution'],
      offer:r.Bundle || r['Offer / CTA Direction'],measure:r.KPI || r['KPI / Success Measure'],
      status:r['Evidence Status'],sources:r.Sources,variants:r['Headline Variations'],
      linked:r['OAS 300 Episode Bank']?.map(x=>x.name).join('\n') || r['Existing Episode Reference'] || r['Mapped Episode ID'],
      record:r.id,sample:samples[id]}
  }).sort((a,b)=>a.id.localeCompare(b.id))
  const profiles = ['OAS','PGS'].flatMap(ch=>priorities(ch).map(p=>({
    ...p,ch,ids:(leads[p.name] || []).map(n=>ch+'-PP-'+String(n).padStart(3,'0')).filter(id=>seen.has(id))
  })))
  return {cards,profiles}
}

export function brief(c,p) {
  if (p && (!p.ids.includes(c.id)||p.ch!==c.ch)) throw Error('Unmapped audience')
  return [c.id+' · Research brief for review', c.title, 'Original audience — '+c.who,
    c.analysis, 'Source classification — '+(c.status||'Unclassified'), c.sources,
    p && ['Possible application only — '+p.name,p.want,p.why,p.stable,p.trigger,p.gap,
      p.account.role,p.account.quote,p.account.url,p.account.limit,p.account.probe,p.action,p.stop].join('\n'),
    'Teaching idea — '+(c.method||'Needs research'), 'Measure — '+(c.measure||'Unspecified'),
    'Offer to check — '+(c.offer||'Unmapped'),
    'Find an independent buyer account and a contrary outcome. Check the original source before using a claim. Keep reconstructed thoughts out of quotes. Confirm the offer before any CTA.',
    c.ch==='PGS'?'Narrator hook → founder → recognition → discovery → validation → solution → CTA':
      'Hook → connection → before → proof → test → payoff → close'
  ].filter(Boolean).join('\n\n')
}

if (import.meta.main) {
  const folder = process.argv[2]
  const rows = readdirSync(folder).filter(f=>/^(PGS|OAS)-\d+\.json$/.test(f))
    .flatMap(f=>JSON.parse(readFileSync(join(folder,f),'utf8')))
  if(!rows.length) throw Error('No Airtable snapshots')
  const data=assemble(rows)
  mkdirSync('runs',{recursive:true,mode:0o700})
  const out=mkdtempSync('runs/find-')
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  const page=readFileSync('pain-view.html','utf8').replace('/*BRIEF*/',()=>brief.toString())
  for (const [file,body] of Object.entries({'review.html':page.replace('/*DATA*/null',()=>json),
      'bank.json':json,'empty.html':page}))
    writeFileSync(join(out,file),body,{mode:0o600,flag:'wx'})
  console.log(out)
  for(const ch of ['OAS','PGS']){
    const list=data.cards.filter(c=>c.ch===ch)
    console.log(ch,list.length,'master',list.filter(c=>c.master).length,'variations',list.reduce((n,c)=>n+(c.variants?.match(/^\d+[.)]/gm)?.length||0),0),
      'mapped leads',new Set(data.profiles.filter(p=>p.ch===ch).flatMap(p=>p.ids)).size)
  }
}
