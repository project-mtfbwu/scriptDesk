import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {auditRun} from './customer-bench.mjs'

const [output,...paths]=process.argv.slice(2)
if(!output||!paths.length)throw Error('Usage: node customer-bench-audit.mjs OUTPUT.json RUN_DIR [RUN_DIR ...]')
const runs=paths.map(path=>auditRun(resolve(path)))
if(new Set(runs.map(run=>run.run)).size!==runs.length)throw Error('Expected distinct run directories')
writeFileSync(output,JSON.stringify({version:1,runs},null,2)+'\n',{flag:'wx',mode:0o600})
console.log(output)
