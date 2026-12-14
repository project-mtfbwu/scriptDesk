import {getPlatformProxy} from 'wrangler'
import {native} from './providers.mjs'
if(!['--paid-openai','--paid-claude'].includes(process.argv[2])) throw Error('requires --paid-openai')
const p=await getPlatformProxy({configPath:'proxy.json',persist:false,envFiles:[]})
try {
  console.log(JSON.stringify(await native(p.env.AI,...(process.argv[2]==='--paid-openai'?['openai','gpt-6-luna']:['anthropic','claude-haiku-5.5']),'Find a public furniture retailer A/B test about delivery information on product pages. State limitations.')).slice(0,1300))
} catch(e){ console.log(e.message.slice(0,200)) } finally {await p.dispose()}
