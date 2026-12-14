// Use the actual Worker sanitizer in Node without importing a Worker entrypoint or binding.
import {build} from 'esbuild'
import {decideMethod} from './decision.mjs'
import {mkdir,mkdtemp,writeFile,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {context} from './desk.mjs'
import {audiencePlan} from './audience.mjs'
import {caseDesk} from './cases.mjs'
import {hash} from './reader.mjs'
import pilots from './pilots.json' with {type:'json'}
import trials from './case-results.json' with {type:'json'}
import methods from './methods.json' with {type:'json'}

async function existingBuilder(){
  const dir=await mkdtemp(join(tmpdir(),'research-pattern-'))
  try{
    const result=await build({stdin:{contents:"export {cleanPattern} from './pattern'; export {cleanHooks} from './hooks'",
        resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),loader:'ts'},
      platform:'node',bundle:true,format:'cjs',loader:{'.md':'text'},write:false})
    const path=join(dir,'pattern.cjs')
    await writeFile(path,result.outputFiles[0].contents,{flag:'wx'})
    return (await import(pathToFileURL(path))).default
  }finally{await rm(dir,{recursive:true,force:true})}
}
export const {cleanPattern,cleanHooks}=await existingBuilder()

export function propose(id,scenario={},m=methods[id]){
  const brief=pilots.find(p=>p.episode===id)
  if(!brief||!m)throw Error('Unknown pilot')
  const card=context(brief),audience=audiencePlan(card,scenario)
  const desk=caseDesk({card,audience,ledger:trials.find(r=>r.episode===id).sources})
  const steps=m.steps.map(([what,why,how,example,measure,fails_when])=>({
    what,why,how,example:{text:example,source:'illustration'},measure,fails_when,from:'ours',evidence:[]
  }))
  const raw={pattern_name:m.name,knowledge_gap:m.gap,summary:desk.problem,mechanism:{text:m.mechanism,evidence:[]},
    steps,validation:{self_test:desk.check,decision_rule:m.rule},limitations:[m.limit],
    commercial:{diy:steps.map(s=>s.how).join(' '),resource:{title:m.name+' worksheet',readiness:'to make'}},
    worksheet:{title:m.name,columns:m.columns},pro_checklist:m.professional,
    higher_stability:audience.future.value,open_questions:[audience.hypotheses.signal]}
  // Unapproved leads only inform questions. Never mint a kept E-id or a confirmed offer.
  const pattern=cleanPattern(raw,{allowed:new Set(),caseRows:new Map(),hunterNone:'No approved exact case.',
    kpiRule:'Hold for review against your own baseline.',offers:[],founderText:'',founderGiven:false,
    model:'local proposal',estimate:0})
  if(pattern.flags.length||pattern.steps.length!==steps.length||steps.length<3||
     pattern.steps.some(s=>![s.what,s.why,s.how,s.example.text,s.measure,s.fails_when].every(Boolean))||
     !pattern.worksheet.columns.length||!pattern.validation.self_test||!pattern.commercial.diy)
    throw Error('Incomplete method or blocked claim: '+pattern.flags.join(' '))
  const background=desk.list.filter(c=>c.scores[0]>0).map(c=>({
    name:c.name,url:c.url,limit:c.limitations,origin:c.origin,status:c.status,group:c.group
  }))
  return {id,headline:brief.headline,revision:hash(JSON.stringify([audience.version,m,background,desk.options])),
    classification:'Proposed synthesis',approved:false,concept:m.concept,known:audience.known.value,
    pattern,background,alternatives:desk.options,caseStatus:desk.caseStatus}
}

export function renderMethod(r){
  const p=r.pattern
  return ['# '+r.id+' · '+p.pattern_name,'**'+r.classification+' · Founder review pending**',
    'Original headline — '+r.headline,'Working assumption — '+r.known,'Missing connection — '+p.knowledge_gap,
    p.mechanism.text,'## Try it yourself',...p.steps.flatMap((s,i)=>[
      '### '+(i+1)+'. '+s.what,s.why+' '+s.how,'Illustration — '+s.example.text,
      'Measure — '+s.measure,'Stop if — '+s.fails_when]),
    '## Decision',p.validation.decision_rule,p.limitations[0],'## Worksheet',
    '| '+p.worksheet.columns.join(' | ')+' |\n|'+p.worksheet.columns.map(()=>'---').join('|')+'|\n|'+p.worksheet.columns.map(()=>' ').join('|')+'|',
    '## Questions for a professional',...p.pro_checklist,'## Alternatives to consider',
    ...r.alternatives.map(o=>o.when+' — '+o.action+' '+o.tradeoff),
    '## Background only',p.cases_none,...r.background.map(c=>'['+c.name+']('+c.url+') — '+c.limit),
    '## Still to verify',...p.open_questions].join('\n\n')+'\n'
}
export function applyObservation(proposal,observation){
  if(proposal.approved!==false||proposal.pattern.status!=='proposed') throw Error('Expected a research proposal')
  return {revision:proposal.revision,id:proposal.id,decision:decideMethod(proposal.id,observation),approved:false}
}

if(import.meta.main){
  const [id,file]=process.argv.slice(2)
  if(id&&!file) throw Error('Supply a JSON observation file with the episode ID')
  await mkdir('runs',{recursive:true,mode:0o700})
  const dir=await mkdtemp(join(process.cwd(),'runs/methods-'))
  if(id&&!pilots.some(b=>b.episode===id)) throw Error('Unknown pilot')
  for(const b of pilots.filter(b=>!id||b.episode===id)){
    const r=propose(b.episode)
    if(file){
      const decision=applyObservation(r,JSON.parse(await readFile(file,'utf8')))
      await writeFile(join(dir,r.id+'-decision.json'),JSON.stringify(decision,null,2),{flag:'wx'})
      console.log(decision)
    }
    await writeFile(join(dir,r.id+'.md'),renderMethod(r),{flag:'wx'})
    await writeFile(join(dir,r.id+'.json'),JSON.stringify(r,null,2),{flag:'wx'})
    console.log(dir,r.id,r.pattern.steps.length,r.pattern.flags)
  }
}
