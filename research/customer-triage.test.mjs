import assert from 'node:assert/strict'
import {test} from 'node:test'
import {triage} from './customer-triage.mjs'

function candidate(icpId,title,excerpt,id=1,extra={}){
 return {icpId,icp:'Profile '+icpId,title,excerpt,source:'hn',status:'candidate',
  threadId:String(id),url:'https://news.ycombinator.com/item?id='+id,...extra}
}

test('requires an Amazon seller’s own PPC decision and discards promotions',()=>{
 const title='Amazon PPC budget'
 const good=candidate('OAS1',title,'I sell on Amazon and need advice on cutting my PPC ad spend.')
 const irrelevant=candidate('OAS1',title,'I need advice choosing furniture for my business.',2)
 const buyer=candidate('OAS1',title,'I need to stop seeing Amazon ads in my browser.',3)
 const promotion=candidate('OAS1','Show HN: Amazon PPC optimizer','We built a tool for Amazon PPC sellers.',4)
 const {counts,leads}=triage([good,irrelevant,buyer,promotion])
 assert.equal(counts.leads,1)
 assert.equal(counts.noServiceFit,1)
 assert.equal(counts.noCustomerVoice,1)
 assert.equal(counts.promotional,1)
 assert.deepEqual(Object.keys(leads[0]),['name','pain','url','note','icpId'])
 assert.equal(leads[0].pain,title)
 assert.equal(JSON.stringify(leads).includes(good.excerpt),false)
})

test('checks founder pipeline, excludes doctoral choices and needs two named destination options',()=>{
 const demo='SaaS demos ghosting'
 const masters='Which of two master’s offers should I take?'
 const countries='Choosing an international university in the UK or Canada'
 const out=triage([
  candidate('OAS9',demo,'Our startup runs SaaS demos but buyers ghost us. How should we change the next step?',1),
  candidate('OAS9',demo,'I work on demo videos for our clients and need advice on slow rendering.',2),
  candidate('PGS1',masters,'I received both master’s admissions offers and cannot decide which to choose.',3),
  candidate('PGS1',masters,'I received a PhD offer and cannot decide between two doctoral programmes.',4),
  candidate('PGS6',countries,'I am choosing between a Canadian university offer and one in the UK.',5),
  candidate('PGS6','Which international university in Canada?', 'I need to choose a university in Canada.',6),
  candidate('PGS10','Should I defer my university intake?','I need to defer my admission because my visa is delayed.',7),
  candidate('PGS10','Should I defer my university intake?','I am considering deferring my offer to the next intake.',8),
 ])
 assert.deepEqual(out.leads.map(lead=>lead.icpId),['OAS9','PGS1','PGS6','PGS10'])
})

test('deduplicates threads and copied excerpts across sources and profiles',()=>{
 const first=candidate('PGS1','Which of two master’s offers should I take?','I received master’s offers in Canada and the UK and need to choose a university.')
 const sameThread=candidate('PGS6','Choosing an international university in Canada or the UK','I need to choose between an international university in Canada and one in the UK.')
 const copied=candidate('PGS6',sameThread.title,first.excerpt.toUpperCase(),100,{
  source:'acad',url:'https://academia.stackexchange.com/questions/100/sample',
 })
 const {counts,leads}=triage([first,sameThread,copied])
 assert.equal(counts.duplicate,2)
 assert.equal(leads.length,1)
})
