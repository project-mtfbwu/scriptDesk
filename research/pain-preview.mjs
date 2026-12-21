// Build only the browser viewer. Never read private run files here.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import {brief} from './pain-bank.mjs'
const demo={cards:[{ch:'OAS',id:'DEMO',title:'Will this table fit through my door?',who:'Example shopper comparing tables',analysis:'A shopper knows the dining room measurements but cannot check the narrow turn in the hallway.',method:'Show packed dimensions and which parts can be removed before delivery.',measure:'Orders delayed by access problems',status:'Illustration only',offer:'Product page copy and an explainer'},{ch:'PGS',id:'DEMO',title:'Can I actually take that elective?',who:'Example applicant comparing courses',analysis:'An attractive elective appears in the catalogue. Access for this intake is unclear.',method:'Check prerequisites, timetable conflicts and availability with the department.',measure:'Modules confirmed in writing',status:'Illustration only'}],profiles:[]}
const page=readFileSync('pain-view.html','utf8').replace('/*BRIEF*/',()=>brief.toString()).replace('/*DATA*/null',()=>JSON.stringify(demo))
 .replace('Local file　','Try the examples or open bank.json locally. Your data stays in the browser.　')
if(/rec[a-zA-Z0-9]{14}|PP-0\d\d|sellercentral|appApw/.test(page))throw Error('Unexpected private identifier')
mkdirSync('runs',{recursive:true,mode:0o700})
const dir=mkdtempSync('runs/preview-')
writeFileSync(dir+'/worker.js',`export default {fetch(req){if(!['HEAD','GET'].includes(req.method))return new Response(null,{status:405});return new Response(${JSON.stringify(page)},{headers:{'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}})}}`)
writeFileSync(dir+'/wrangler.json', JSON.stringify({name:'icp-pain-discovery-5530c65',main:'worker.js',compatibility_date:'2026-01-01',workers_dev:true,preview_urls:false}))
console.log(dir)
