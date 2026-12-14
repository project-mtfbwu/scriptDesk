// Provider answers and URLs are leads only. Never pass private context here.
export function parseOpenAI(r) {
  const calls=(r.output??[]).filter(x=>x.type==='web_search_call')
  const content=(r.output??[]).flatMap(x=>x.content??[])
  return {usage:r.usage,request:r.id,queries:calls.map(x=>x.action?.query??x.action?.queries??null),
    urls:[...new Set([...calls.flatMap(x=>x.action?.sources??[]),...content.flatMap(x=>x.annotations??[])].map(x=>x.url).filter(Boolean))],
    answer:content.map(x=>x.text).join(''),searches:calls.length}
}
export function parseClaude(r) {
  const blocks=r.content??[]
  return {usage:r.usage,request:r.id,
    queries:blocks.filter(x=>x.type==='server_tool_use').map(x=>x.input?.query),
    urls:[...new Set(blocks.filter(x=>x.type==='web_search_tool_result'&&Array.isArray(x.content))
      .flatMap(x=>x.content.map(y=>y.url)).filter(Boolean))],
    answer:blocks.filter(x=>x.type==='text').map(x=>x.text).join(''),
    searches:r.usage?.server_tool_use?.web_search_requests??null}
}
export async function native(ai,provider,model,input,search=true) {
  if (provider==='openai') {
    const res=await ai.gateway('default').run({provider,endpoint:'responses',headers:{'Content-Type':'application/json','cf-aig-max-attempts':1},
      query:{model,input,store:false,max_output_tokens:3200,...(search?{tools:[{type:'web_search'}],
        tool_choice:'required',max_tool_calls:1,include:['web_search_call.action.sources']}: {})}})
    if (!res.ok) throw Error('Responses HTTP '+res.status)
    return parseOpenAI(await res.json())
  }
  if(provider!=='anthropic') throw Error('unsupported provider')
  const r=await ai.run('anthropic/'+model,{max_tokens:3200,...(!search&&model==='claude-haiku-5.5'?{thinking:{type:'disabled'}}:{}),messages:[{role:'user',content:input}],
    ...(search?{tools:[{type:'web_search_20250305',name:'web_search',max_uses:1}]}:{})},
    {gateway:{id:'default',retries:{maxAttempts:1}}})
  return parseClaude(r)
}
