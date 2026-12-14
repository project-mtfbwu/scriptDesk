// Local-only reader. Pin the validated public IPv4 address for the TLS connection.
// No credentials, subresources, browser execution or automatic redirects.
import { lookup } from 'node:dns/promises'
import { get } from 'node:https'
import { BlockList } from 'node:net'
import { createHash } from 'node:crypto'

const blocked = new BlockList()
for (const range of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8',
  '169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24',
  '192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']) {
  const [ip, bits] = range.split('/')
  blocked.addSubnet(ip, Number(bits))
}
export const hash = text => createHash('sha256').update(text).digest('hex')
export function canonical(raw) {
  const u = new URL(raw)
  if (u.protocol !== 'https:' || u.port || u.username || u.password ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)) throw Error('unsafe URL')
  u.hash = ''
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k)
  return u.href
}
export function publicIP(ip) {
  if (blocked.check(ip)) throw Error('private or reserved address')
  return ip
}
export const normalize = t => t.replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim()
export function readable(html) {
  return normalize(html.replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/<(script|style|noscript|svg|template|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&')
    .replace(/&rsquo;|&#39;|&#x27;/gi,"'").replace(/&quot;/gi,'"'))
}
export async function openPage(raw, signal, pdfText=null) {
  const url = canonical(raw)
  const { address } = await lookup(new URL(url).hostname,{family:4})
  publicIP(address)
  return new Promise((resolve,reject)=>{
    const req = get(url,{signal,agent:false,family:4,lookup:(_,opts,done)=>done(null,address,4)},res=>{
      res.on('error',reject)
      const pdf=typeof pdfText==='function'&&/^application\/pdf\b/i.test(res.headers['content-type']||'')
      if (res.statusCode !== 200 || !pdf&&!/^text\/(html|plain)\b/i.test(res.headers['content-type']||'')) {
        res.destroy()
        return reject(Error('unreadable HTTP '+res.statusCode))
      }
      let bytes=0
      const chunks=[]
      res.on('data',chunk=>{
        bytes+=chunk.length
        if (bytes>3500000) res.destroy(Error('page too large'))
        else chunks.push(chunk)
      })
      res.on('end',()=>{
        if(bytes>3500000||signal?.aborted)return reject(Error('cancelled or too large'))
        const data=Buffer.concat(chunks)
        if(pdf&&data.subarray(0,5).toString()!=='%PDF-')return reject(Error('invalid PDF'))
        let text
        try{text=pdf?normalize(pdfText(data)):readable(data.toString())}catch(e){return reject(e)}
        if (text.length<120) return reject(Error('thin page'))
        resolve(text)
      })
    })
    req.on('error',reject)
  })
}
