import test from 'node:test'
import assert from 'node:assert/strict'
import {assemble,brief} from './pain-bank.mjs'
import {readFileSync} from 'node:fs'
const row={'Pain Point ID':'OAS-PP-051',Headline:'Original','Headline Variations':'A\nB','Evidence Status':'Hypothesis'}
test('preserves originals and separates headline variations and master entries',()=>{
 const {cards,profiles}=assemble([row,{...row,'Pain Point ID':'PGS-MASTER-P01'}])
 assert.equal(cards.length,2)
 assert.equal(cards[0].title,row.Headline)
 assert.equal(cards[1].master,true)
 assert.equal(profiles.length,20)
 assert.ok(cards[0].sample.includes('₹375'))
 assert.ok(!cards[1].sample)
})
test('no forced matches, no cross-channel borrowing',()=>{
 const {cards,profiles}=assemble([row])
 const matches=profiles.filter(p=>p.ids.length)
 assert.equal(matches.length,1)
 assert.match(brief(cards[0],matches[0]),/Hypothesis/)
 assert.throws(()=>brief(cards[0],profiles.find(p=>p.ch==='PGS')))
 assert.throws(()=>assemble([row,row]))
 assert.throws(()=>assemble([{...row,'Pain Point ID':null}]))
})
test('viewer script compiles and data stays client side',()=>{
 const html=readFileSync('pain-view.html','utf8').replace('/*BRIEF*/',()=>brief.toString())
 new Function(html.split('<script>')[1].split('</script>')[0])
 assert.doesNotMatch(html,/fetch\(|innerHTML|XMLHttpRequest|sendBeacon/)
 assert.match(html,/default-src 'none'/)
})
