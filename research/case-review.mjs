import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {caseDesk,caseText,checkResults} from './cases.mjs'

const files=process.argv.slice(2)
if(!files.length||files.length>3) throw Error('Select one to three case reports')
mkdirSync('runs',{recursive:true,mode:0o700})
for(const file of files){
  const r=JSON.parse(readFileSync(file,'utf8'))
  if(!r.hunting) throw Error('Expected CASE_HUNT report')
  const desk=caseDesk(r)
  desk.checks=await checkResults(r.ledger)
  const path='runs/cases-'+randomUUID()
  for(const [ext,data] of [['.json',JSON.stringify(desk,null,2)],['.txt',caseText(desk)]]){
    writeFileSync(path+ext,data,{mode:0o600,flag:'wx'})
  }
  console.log(path,desk.episode,desk.list.map(c=>c.status),desk.checks.map(c=>[c.status,c.flags]))
}
