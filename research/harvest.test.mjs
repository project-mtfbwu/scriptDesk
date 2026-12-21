import assert from 'node:assert/strict'
import test from 'node:test'
import { candidate, documents, requestPath, unique } from './harvest.mjs'

const scope = {
  id:'OAS6', name:'Apparel seller', source:'shop', query:'apparel fit returns',
  domain:/apparel/i, topic:/return/i
}
const post = {
  url:'https://community.shopify.com/t/fixture/1/1', threadId:1, postId:1,
  title:'Apparel fit returns', postedAt:'2026-01-01T00:00:00Z',
  body:'<p>I am losing money on returns when an apparel size is too small.</p>'
}

test('captures a traceable candidate without promoting it to reviewed', () => {
  const row = candidate(post,scope)
  assert.equal(row.status,'candidate')
  assert.equal(row.url,post.url)
  assert.deepEqual(row.fitSignals,{domain:'Apparel',topic:'return',geographicSignal:null})
  assert.equal(row.excerpt,'I am losing money on returns when an apparel size is too small.')
})

test('filters generic commentary and respects overseas-study scope', () => {
  assert.equal(candidate({...post,body:'Stores often struggle with returns.'},scope),null)
  const local = {title:'Domestic college housing',body:'My daughter is worried about living away from home.',url:'https://example.org/3'}
  const plan = {...scope,id:'PGS9',domain:/my daughter/i,topic:/housing/i}
  assert.equal(candidate(local,plan),null)
  assert.equal(candidate({...local,body:local.body+' She will study abroad.'},plan).status,'candidate')
})

test('keeps forum post permalinks and deduplicates separate hits from one thread', () => {
  const [doc] = documents('shop',{topics:[{id:42,title:post.title,slug:'fit'}],posts:[
    {id:4,topic_id:42,post_number:2,created_at:post.postedAt,blurb:post.body},
    {id:5,topic_id:999,post_number:1,created_at:post.postedAt,blurb:post.body}
  ]})
  assert.equal(doc.url,'https://community.shopify.com/t/fit/42/2')
  const row = candidate(doc,scope)
  assert.equal(unique([row,{...row,postId:'5'},{...row,threadId:'70'}]).length,1)
})

test('uses the source-specific search page indexing', () => {
  assert.equal(requestPath('hn','acquisition costs',1)[1].page,0)
  assert.equal(requestPath('acad','graduate admissions',1)[1].page,1)
})

test('accepts a Discourse empty search without inventing results', () => {
  assert.deepEqual(documents('shop',{grouped_search_result:{post_ids:[]}}),[])
})
