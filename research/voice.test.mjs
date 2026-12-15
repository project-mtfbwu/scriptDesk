import test from 'node:test'
import assert from 'node:assert/strict'
import {perspective,applyEvidence} from './audience-why.mjs'
import {decisionReview} from './voice-focus.mjs'
import voices from './audience-voices.json' with {type:'json'}
import {hash} from './reader.mjs'
for(const episode of Object.keys(voices))test(episode+' isolates a single lead and preserves the original',()=>{
 const base={episode,slots:[{key:'audience_language',status:'unknown'}]}
 const original={...base,version:hash(JSON.stringify(base))}
 const card=applyEvidence(original),p=card.perspective
 assert.equal(original.perspective,undefined)
 assert.equal(card.baseVersion,original.version)
 assert.equal(decisionReview(card,'inactive'),null)
 const {person,fields,probe}=decisionReview(card,'unknown')
 const lead=p.sources.find(s=>s.id===p.lead)
 assert.equal(person.source,lead.url)
 assert.equal(fields[0].note,lead.quote)
 assert.equal(fields[0].status,'unknown')
 assert.ok(probe.ask.includes('?'))
 assert.equal(p.routes.length,episode==='OAS-801'?5:4)
 if(episode==='OAS-801'){
  assert.equal(lead.id,'A4')
  assert.match(person.verbatim.join(' '),/dependent on ads/)
  assert.doesNotMatch(person.verbatim.join(' '),/designer|review/i)
  assert.equal(decisionReview(card,'unknown').marketplace.length,6)
  assert.ok(p.routes.every(r=>r.length===4&&r.every(Boolean)))
 }
 assert.throws(()=>applyEvidence({...original,slots:[]}),/Stale/)
})
test('reject duplicate accounts and unattributed references',()=>{
 const row=voices['OAS-109']
 assert.throws(()=>perspective('x',{x:{...row,sources:row.sources.concat(row.sources)}}),/duplicate/)
 assert.throws(()=>perspective('x',{x:{...row,why:'[A99]'}}),/reference/)
})
