import { mkdirSync, mkdtempSync, writeFileSync, appendFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { priorities } from '../src/icp-priorities.ts'
import { plans } from './harvest-plans.mjs'

const sources = {
  shop: 'https://community.shopify.com',
  college: 'https://talk.collegeconfidential.com',
  hn: 'https://hn.algolia.com',
  acad: 'https://api.stackexchange.com'
}
const firstPerson = /\b(?:I(?:'m|'ve|'d| am| have| need| want| had| was| run| own| sell| applied| got| received)|my|our|we(?:'re|'ve| are| have| run| sell| sell| own))\b/i
const friction = /\b(?:struggl\w*|worried|concern\w*|confus\w*|can't|cannot|couldn't|don't know|not sure|problem\w*|issue\w*|hard|difficult|delay\w*|wait\w*|lost|losing|stuck|afford|fail\w*|unsure|no sales|low|high|too expensive|expensive|reject\w*|help|advice|need|should I|how (?:can|do|did))\b/i
const entities = { amp:'&', apos:"'", quot:'"', lt:'<', gt:'>', nbsp:' ', rsquo:"'", lsquo:"'", ndash:'–', mdash:'—' }
const clean = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole,key) => {
  if (!key.startsWith('#')) return entities[key] ?? whole
  const n = key.startsWith('#x') ? parseInt(key.slice(2),16) : Number(key.slice(1))
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole
}).replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()
const date = seconds => new Date(seconds * 1000).toISOString()

export function requestPath(source, query, page) {
  switch (source) {
    case 'shop':
    case 'college':
      return ['/search.json', {q:query, page}]
    case 'hn':
      return ['/api/v1/search', {query, tags:'story', hitsPerPage:50, page:page-1}]
    case 'acad':
      return ['/2.3/search/advanced', {q:query, site:'academia', filter:'withbody', pagesize:50, page}]
  }
}

export function documents(source, response) {
  if (source === 'hn') return response.hits.map(h => ({threadId:h.objectID, postId:h.objectID, title:h.title, body:h.story_text, postedAt:h.created_at, url:'https://news.ycombinator.com/item?id='+h.objectID}))
  if (source === 'acad') return response.items.map(p => ({threadId:p.question_id, postId:p.question_id, title:p.title, body:p.body, postedAt:date(p.creation_date), url:p.link}))
  if (!response.grouped_search_result && !Array.isArray(response.posts)) throw Error('Unrecognized Discourse search response')
  const topics = new Map((response.topics ?? []).map(t => [t.id,t]))
  return (response.posts ?? []).flatMap(p => {
    const topic = topics.get(p.topic_id)
    return topic ? [{threadId:p.topic_id, postId:p.id, title:topic.title, body:p.blurb, postedAt:p.created_at, url:sources[source]+'/t/'+topic.slug+'/'+p.topic_id+'/'+p.post_number}] : []
  })
}

export function candidate(doc, job) {
  const title = clean(doc.title)
  const body = clean(doc.body)
  const text = title+' '+body
  const domain = text.match(job.domain)?.[0]
  const topic = text.match(job.topic)?.[0]
  const sentences = body.match(/[^.!?]+(?:[.!?]+|$)/g) ?? []
  const account = sentences.find(s => firstPerson.test(s) && friction.test(s)) || (firstPerson.test(title) && friction.test(title) ? title : '')
  if (!doc.url || !domain || !topic || !account || account.trim().length < 24) return null
  if (['PGS2','PGS4','PGS6','PGS9'].includes(job.id) &&
      !/\b(?:international|abroad|overseas|foreign university|visa|studying in (?:the )?(?:us|uk|canada|australia|germany))\b/i.test(text)) return null
  const geographicSignal = text.match(/\b(?:India|Indian|India-based|based in India)\b/i)?.[0] ?? null
  return {icpId:job.id, icp:job.name, source:job.source, query:job.query, retrievedAt:new Date().toISOString(),
    url:doc.url, threadId:String(doc.threadId), postId:String(doc.postId), postedAt:doc.postedAt,
    title, excerpt:account.trim().slice(0,180), fitSignals:{domain, topic, geographicSignal},
    status:'candidate', reviewNeeded:['firsthand account and role','offer relevance','same pain described across sources','geographic fit']}
}

export function unique(rows) {
  const ids = new Set()
  const fingerprints = new Set()
  return rows.filter(row => {
    const id = [row.source,row.threadId].join(':')
    const fingerprint = row.excerpt.toLowerCase().replace(/\W+/g,' ').trim()
    if (ids.has(id) || fingerprints.has(fingerprint)) return false
    ids.add(id)
    fingerprints.add(fingerprint)
    return true
  })
}

async function main() {
  const profiles = ['OAS','PGS'].flatMap(channel => priorities(channel).map(({name},i) => ({name,id:channel+(i+1)})))
  if (profiles.length !== plans.length) throw Error('Each priority needs a search plan')
  const pages = Number(process.argv[2] ?? 1)
  if (!Number.isInteger(pages) || pages < 1 || pages > 10) throw Error('Use a page count between 1 and 10')
  mkdirSync('runs',{recursive:true,mode:0o700})
  const output = mkdtempSync('runs/harvest-')
  console.log(output)
  const selectedSources = (process.argv[3] ?? Object.keys(sources).join(',')).split(',')
  if (selectedSources.some(source => !Object.hasOwn(sources,source))) throw Error('Unknown source')
  const allJobs = plans.flatMap(([sites,queries,domain,topic],i) => sites.split(',').flatMap(source =>
    queries.split(';').flatMap((query,queryIndex) => Array.from({length:pages},(_,j) => ({
      ...profiles[i], source, query, queryIndex, page:j+1, domain:new RegExp(domain,'i'), topic:new RegExp(topic,'i')
    }))))).sort((a,b) => a.page-b.page || a.queryIndex-b.queryIndex)
  const rows = new Map(profiles.map(p => [p.id,[]]))
  const logs = []
  const file = name => join(output,name)
  const stalled = new Set()
  function saveCandidates(profileId) {
    const path = file(profileId+'.json')
    const candidates = unique(rows.get(profileId)).slice(0,200)
    writeFileSync(path+'.tmp',JSON.stringify(candidates,null,2)+'\n',{mode:0o600})
    renameSync(path+'.tmp',path)
    return candidates.length
  }
  for (const {id} of profiles) saveCandidates(id)

  async function search(job) {
    const {source,query,page,id} = job
    const log = {icpId:id,source,query,page}
    if (stalled.has(source)) return {...log, status:'skipped after source cooldown'}
    try {
      const [route,params] = requestPath(source,query,page)
      const url = new URL(route,sources[source])
      url.search = new URLSearchParams(params).toString()
      const response = await fetch(url,{signal:AbortSignal.timeout(12000),headers:{accept:'application/json'}})
      if ([403,429,503].includes(response.status) || response.headers.has('retry-after')) stalled.add(source)
      if (!response.ok) return {...log,status:'http '+response.status,retryAfter:response.headers.get('retry-after')}
      const payload = await response.json()
      if (payload.backoff || payload.quota_remaining === 0) stalled.add(source)
      const docs = documents(source,payload)
      const matches = docs.map(doc => candidate(doc,job)).filter(Boolean)
      rows.get(id).push(...matches)
      if (matches.length) saveCandidates(id)
      return {...log,status:'ok',returned:docs.length,candidates:matches.length}
    } catch (error) {
      return {...log,status:'error',error:error.cause?.code ?? error.message}
    }
  }

  await Promise.all([...new Set(selectedSources)].map(async source => {
    for (const job of allJobs.filter(j => j.source === source)) {
      const result = await search(job)
      logs.push(result)
      appendFileSync(file('search-log.ndjson'),JSON.stringify(result)+'\n',{mode:0o600})
      if (!stalled.has(source)) await new Promise(resolve => setTimeout(resolve,['shop','college'].includes(source) ? 5000 : 650))
    }
  }))
  const summary = profiles.map(profile => {
    return {...profile,candidates:saveCandidates(profile.id),reviewed:0,target:200,
      successfulSearches:logs.filter(l => l.icpId===profile.id && l.status==='ok').length}
  })
  writeFileSync(file('summary.json'),JSON.stringify(summary,null,2)+'\n',{mode:0o600})
  console.table(summary.map(({id,candidates,reviewed,successfulSearches}) => ({id,candidates,reviewed,successfulSearches})))
}

if (import.meta.main) await main()
