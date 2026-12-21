import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const amazon=/\b(?:amazon|seller central|sellercentral)\b/i
const masters=/\b(?:master'?s|msc|mba|ma program|ms program|meng)\b/i
const degree=/\b(?:colleges?|universit(?:y|ies)|degrees?|programmes?|programs?|undergrad(?:uate)?|bachelors?)\b/i
const overseas=/\b(?:study abroad|studying abroad|overseas|international student|foreign university|student visa|international (?:applicant|degree|tuition))\b/i
const applicant=/\b(?:appl(?:y|ied|ying|icant|ication)|admission|offer|accept(?:ed|ance)?|admitted|intake|enrol(?:l)?(?:ed|ment)?)\b/i
const parent=/\b(?:my|our) (?:son|daughter|child|kid)\b|\bas a parent\b/i
const doctorate=/\b(?:ph\.?d\.?|doctorate|doctoral)\b/i
const options=/\b(?:choos\w*|decid\w*|compar\w*|torn|between|versus|vs\.?|which|alternative|or)\b/i

// Each profile pairs the service decision with domain and customer role evidence.
const rules={
 OAS1:[amazon,/\b(?:ppc|acos|roas|sponsored products?|ad (?:spend|budget)|amazon (?:ads|advertising))\b/i,/\b(?:seller|sell(?:ing)? on amazon|seller central|fba|my (?:sku|products?|listings?|campaigns?)|our (?:brand|listings?|campaigns?))\b/i,'Verify seller ownership and campaign economics for a SKU profitability audit.'],
 OAS2:[/\b(?:furniture|sofas?|showroom)\b/i,/\b(?:ship\w*|deliver\w*|quotes?|pickup|ecommerce|online sales)\b/i,/\b(?:my|our|we (?:own|run|operate))\b.{0,50}\b(?:furniture (?:store|business|shop)|showroom|retail (?:store|business))\b/i,'Verify showroom ownership and the delivered-price or quote decision.'],
 OAS3:[/\b(?:d2c|dtc|e-?commerce|shopify|online store|product brand)\b/i,/\b(?:cac|cpa|acquisition costs?|ad spend|cost per acquisition|paid ads)\b/i,/\b(?:rising|increase\w*|expensive|no profit|unprofitable|margins?|break even|more costly)\b/i,'Verify direct sales and acquisition economics for a kept-order contribution audit.'],
 OAS4:[/\b(?:manufactur\w*|factory|producer|production)\b/i,/\b(?:distributors?|dealers?|wholesale buyers?)\b/i,/\b(?:seek\w*|find\w*|qualif\w*|territor\w*|minimum order|payment terms|stockists?)\b/i,'Verify the producer role and distributor qualification or trial territory decision.'],
 OAS5:[/\b(?:plumb\w*|hvac|landscap\w*|cleaning business|service business|technicians?|local service)\b/i,/\b(?:service radius|service area|leads?|bookings?|missed calls|local search|google business)\b/i,/\b(?:my|our|we (?:run|own|operate|serve))\b.{0,55}\b(?:business|customers?|team|jobs|technicians?|clients?|service area)\b/i,'Verify operator role and lead quality or service radius for a local search pilot.'],
 OAS6:[/\b(?:apparel|clothing|fashion|garments?|shoes?)\b/i,/\b(?:returns?|refunds?|exchanges?)\b/i,/\b(?:size|sizing|fit|margins?|costs?|rates?|store|brand|customers?)\b/i,'Verify seller-side return economics and whether sizing guidance could help.'],
 OAS7:[/\b(?:interior design\w*|interior studio|design studio)\b/i,/\b(?:consultations?|leads?|proposals?|qualif\w*)\b/i,/\b(?:budgets?|low.fit|unqualified|pricing|scope|clients?)\b/i,'Verify studio role and fit or budget friction for consultation screening.'],
 OAS8:[/\b(?:packaged food|food (?:brand|product)|snacks?|beverages?|sauces?)\b/i,/\b(?:retail\w*|wholesale|distribut\w*|stockists?)\b/i,/\b(?:sampl\w*|reorders?|repeat purchas\w*|shelf life|expand\w*|launch\w*|sell\w*)\b/i,'Verify brand ownership and the retail sampling or repeat-purchase decision.'],
 OAS9:[/\b(?:saas|b2b|enterprise software|software (?:company|startup))\b/i,/\b(?:sales demos?|demos?|pilots?|procurement)\b/i,/\b(?:stall\w*|ghost\w*|no sales|no reply|no response|sales cycle|conversion|convert\w*|approval|next step|pipeline)\b/i,'Verify founder role and the buyer-controlled step blocking sales after the demo.'],
 OAS10:[/\b(?:stores?|retail\w*|shopify|branches?)\b/i,/\b(?:pick[ -]?up|inventory|stock|transfers?)\b/i,/\b(?:multi.location|locations?|branches|multiple stores|other store|another store)\b/i,'Verify inventory ownership across locations and the pickup or transfer decision.',text=>/\b(?:pick[ -]?up|fulfil\w*|orders?|availability|customers?|transfers?)\b/i.test(text)],
 PGS1:[masters,/\b(?:offers?|admitted|admissions)\b/i,options,'Verify concurrent master’s offers and the remaining comparison criteria.',text=>!doctorate.test(text)&&/\b(?:two|both|between|versus|vs\.?|or)\b/i.test(text)],
 PGS2:[parent,degree,/\b(?:tuition|costs?|afford\w*|pay\w*|financ\w*|fees|budget|fund\w*)\b/i,'Verify responsibility for funding a first overseas degree and the full cost difference.',text=>overseas.test(text)&&!masters.test(text)&&!doctorate.test(text)],
 PGS3:[masters,/\b(?:scholarship|fellowship|funding|bursary|financial aid)\b/i,/\b(?:deposit|deadline|afford\w*|pending|waiting|unfunded|conditional|funding decision)\b/i,'Verify funding dependence and the decision deadline against official programme terms.',text=>applicant.test(text)&&!doctorate.test(text)],
 PGS4:[/\b(?:undergrad\w*|freshm[ae]n|high school|school leaver|bachelor\w*)\b/i,/\b(?:major|subject|degree|course)\b/i,options,'Verify an overseas first-degree choice and the student’s subject priorities.',text=>overseas.test(text)&&!doctorate.test(text)],
 PGS5:[masters,/\b(?:career (?:change|switch|transition)|switch careers?|quit\w* (?:my |a )?job|leav\w* (?:my |a )?job)\b/i,/\b(?:my (?:job|career|work)|years? (?:of experience|working)|working (?:as|in)|salary|opportunity cost|industry experience|full.time)\b/i,'Verify current employment and the study versus work opportunity cost.',text=>!doctorate.test(text)],
 PGS6:[degree,options,/\b(?:country|countries|destination|abroad|international|overseas|student visa)\b/i,'Verify both destinations and which constraints would change the choice.',text=>!doctorate.test(text)&&destinationCount(text)>=2],
 PGS7:[masters,/\b(?:low|poor|bad|borderline|uneven|weak|backlogs?|failed|failing)\b/i,/\b(?:gpa|cgpa|grades?|transcripts?|backlogs?|failed (?:classes|courses))\b/i,'Verify the grades or backlogs against the programme’s published eligibility rules.',text=>applicant.test(text)&&!doctorate.test(text)],
 PGS8:[/\b(?:research|thesis|lab work)\b/i,/\b(?:industry|industry job|professional track|employment)\b/i,options,'Verify the competing research and industry routes and what would change the choice.',text=>degree.test(text)&&!doctorate.test(text)],
 PGS9:[parent,degree,/\b(?:safety|housing|accommodation|homesick\w*|independent living|emergency|support|first week)\b/i,'Verify the overseas living concern and the student’s preferred backup plan.',(text,excerpt)=>overseas.test(text)&&!/\bhigh school\b/i.test(text)&&rules.PGS9[2].test(excerpt)],
 PGS10:[/\b(?:defer\w*|next intake|gap year|postpone\w*)\b/i,applicant,/\b(?:visa|funding|payment|scholarship|health|deposit|deadline|family (?:issue|emergency)|delay\w*|medical)\b/i,'Verify the specific intake blocker and the institution’s deferral terms.',text=>!doctorate.test(text)],
}

const countries=[/\b(?:uk|united kingdom|england|scotland|wales|britain)\b/i,/\b(?:usa|united states|u\.s\.|the us|us universities)\b/i,...['canada','germany','australia','ireland','france','netherlands','singapore','new zealand','sweden','finland','denmark','japan','spain','italy','switzerland','norway','belgium','austria','china','south korea','india'].map(name=>new RegExp('\\b'+name+'\\b','i'))]
function destinationCount(text){
 const destinations=text.replace(/\b(?:originally |currently )?(?:based in|from|citizen of|living in) (?:the )?[a-z]+(?: [a-z]+)?/gi,'').replace(/\bUS\b/g,'USA')
 return countries.filter(country=>country.test(destinations)).length
}

const voice=/\b(?:i(?:'m|'ve|'d| am| have| received| got| applied| currently| run| own| sell| need| want| work| operate)|my|our|we(?:'re|'ve| are| have| run| own| sell| operate| need| want))\b/i
const decision=/\?|\b(?:should|whether|unsure|not sure|cannot|can't|couldn't|need|advice|guidance|consider\w*|choos\w*|decid\w*|struggl\w*|looking for|what would|how (?:can|do|should))\b/i
const marketing=/^\s*(?:show hn|launch hn|hire me)\s*:|\b(?:we (?:built|developed|launched|offer|provide|help) (?:a|an|our|businesses|sellers|clients)|i (?:built|launched) (?:a|an) (?:tool|platform|app)|our (?:clients|customers) (?:can use|have seen)|book a (?:call|demo)|free trial|case study|dm me|we specialize)\b/i
const adviceReply=/^(?:if you\b|you (?:should|could|can|may|need to|will)\b)|\bi(?:'d| would) (?:highly )?(?:advise|recommend|suggest)\b/i
const businessRole=/\b(?:my|our) (?:\w+ ){0,3}(?:business|store|brand|product|sales|customers|clients|shop|company|startup|furniture showroom|campaigns|listings|factory|demo\w*|inventory)|\b(?:i|we) (?:run|own|operate|manufacture|sell|founded|started)\b/i
const hosts={shop:'community.shopify.com',hn:'news.ycombinator.com',acad:'academia.stackexchange.com',college:'talk.collegeconfidential.com'}
const clean=value=>String(value??'').normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim()
const fingerprint=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()

function thread(row){
 try{
  const url=new URL(row.url)
  if(!Object.hasOwn(hosts,row.source)||url.protocol!=='https:'||url.host!==hosts[row.source]||url.username||url.password||!/^\d+$/.test(row.threadId))return null
  const id=row.source==='hn'&&url.pathname==='/item'?url.searchParams.get('id'):
   row.source==='acad'?url.pathname.match(/^\/questions\/(\d+)(?:\/|$)/)?.[1]:
   url.pathname.match(/^\/t\/(?:[^/]+\/)?(\d+)(?:\/\d+)?\/?$/)?.[1]
  return id===String(row.threadId)?[url,row.source+':'+id]:null
 }catch{
  return null
 }
}

export function triage(rows){
 const counts={input:rows.length,invalid:0,promotional:0,noCustomerVoice:0,noDecision:0,noServiceFit:0,duplicate:0,leads:0}
 const threads=new Set()
 const contents=new Set()
 const leads=[]
 for(const row of rows){
  const rule=Object.hasOwn(rules,row?.icpId)?rules[row.icpId]:null
  const source=rule&&thread(row)
  const title=clean(row?.title)
  const excerpt=clean(row?.excerpt)
  if(!source||row.status!=='candidate'||!clean(row.icp)||!title||excerpt.length<24){
   counts.invalid++
   continue
  }
  const [domain,topic,issue,note,extra]=rule
  const text=title+' '+excerpt
  if(marketing.test(text)){
   counts.promotional++
   continue
  }
  if(!voice.test(excerpt)||adviceReply.test(excerpt)||(row.icpId.startsWith('OAS')&&!businessRole.test(excerpt))||
     (['PGS2','PGS9'].includes(row.icpId)&&!parent.test(excerpt))||
     (row.icpId==='OAS9'&&!/\b(?:founder|cofounder|ceo|i founded|i started|our (?:company|startup|saas|software|demo\w*))\b/i.test(excerpt))){
   counts.noCustomerVoice++
   continue
  }
  if(!decision.test(text)){
   counts.noDecision++
   continue
  }
  const signals=[domain,topic,issue]
  if(!signals.every(signal=>signal.test(text))||!signals.some(signal=>signal.test(title))||
     !signals.some(signal=>signal.test(excerpt))||(extra&&!extra(text,excerpt))){
   counts.noServiceFit++
   continue
  }
  const [url,key]=source
  const bodyKey=fingerprint(excerpt)
  if(threads.has(key)||contents.has(bodyKey)){
   counts.duplicate++
   threads.add(key)
   contents.add(bodyKey)
   continue
  }
  threads.add(key)
  contents.add(bodyKey)
  leads.push({name:clean(row.icp),pain:title,url:url.href,note,icpId:row.icpId})
 }
 counts.leads=leads.length
 return {counts,leads}
}

function main([output,...dirs]){
 if(!output||!dirs.length)throw Error('Usage: node customer-triage.mjs OUTPUT.json HARVEST_DIR [HARVEST_DIR ...]')
 const rows=dirs.flatMap(dir=>Object.keys(rules).flatMap(icpId=>{
  const path=join(dir,icpId+'.json')
  const records=JSON.parse(readFileSync(path,'utf8'))
  if(!Array.isArray(records)||records.some(row=>row?.icpId!==icpId))throw Error('Invalid candidate file '+path)
  return records
 }))
 const {counts,leads}=triage(rows)
 writeFileSync(output,JSON.stringify(leads,null,2)+'\n',{flag:'wx',mode:0o600})
 console.log(JSON.stringify(counts,null,2))
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2))
