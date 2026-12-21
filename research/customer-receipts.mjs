import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('./', import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name, root), 'utf8'));
const original = await read('accuracy-sources.json');
const evidence = await read('customer-evidence.json');
const seeds = {
  A1: /(?:different|wrong) (?:product|item|size|sku)|size chart/i,
  A2: /some of the labels on my items were printed with the incorrect FNSKU/i,
  A3: /size chart|wrong (?:size|item|product)/i,
  A4: /registered trademark|pending trademark/i,
  A9: /wrong (?:size|item|product)|size chart/i,
  P1: /(?:still|been) waiting|(?:got|received) (?:an? )?(?:offer|rejection)/i,
  P2: /(?:still|been) waiting|(?:got|received) (?:an? )?(?:offer|rejection)/i,
  P3: /a maximum of 1,000 words|your application may be considered incomplete/gi,
  P5: /must not have previously studied a course at the same level|put on a waiting list are not eligible/gi,
  P6: /automatically considered for Clarendon/i,
  P11: /application is complete|supporting documents|references have been received/i,
  P14: /two of the three references|register three referees/i,
  F2: /free to the ground floor|carrying a sofa up by stairs/i,
  F3: /till the 4th floor only|building security\/reception/i,
  F4: /small elevator|get in touch with us prior to your delivery/i,
};
const targets = Object.entries(seeds).map(([id, pattern]) => ({ id, url: original[id], pattern }));
for (const [topic, { sources }] of Object.entries(evidence)) {
  for (const [index, item] of sources.entries()) {
    targets.push({ id: topic + '-evidence-' + (index + 1), url: item.url, anchors: item.anchors || [item.anchor] });
  }
}
for (const [id, pattern] of [
  [45815, /difficult to apply shipping costs until after the order is placed/i],
  [141154, /ready made items need a different layout, different delivery and different marketing/i],
  [369021, /different shipping rates based on postcode|different delivery services/i],
]) {
  targets.push({ id: 'shopify-' + id, url: 'https://community.shopify.com/t/' + id + '.json',
    pattern });
}

const parser = String.raw`
from html.parser import HTMLParser
import sys
class Page(HTMLParser):
 def __init__(self):
  super().__init__()
  self.skip = 0
  self.parts = []
 def handle_starttag(self, tag, attrs):
  if tag in ('script','style','template','noscript','svg','head'): self.skip += 1
  elif tag in ('div','p','li','br','h1','h2','h3','section','article','td','th'): self.parts.append(' ')
 def handle_endtag(self, tag):
  if tag in ('script','style','template','noscript','svg','head'): self.skip -= 1
  elif tag in ('div','p','li','h1','h2','h3','section','article','td','th'): self.parts.append(' ')
 def handle_data(self, data):
  if self.skip == 0: self.parts.append(data)
parser = Page()
parser.feed(sys.stdin.read())
parser.close()
print(''.join(parser.parts))
`;
const normalize = text => text.normalize('NFKC').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/gu, ' ').trim();
const hash = value => createHash('sha256').update(value).digest('hex');

function excerpts(text, target) {
  const words = [...text.matchAll(/\S+/gu)];
  const matches = target.anchors
    ? target.anchors.map(anchor => {
        const key = normalize(anchor);
        return { index: text.toLowerCase().indexOf(key.toLowerCase()), length: key.length };
      })
    : [...text.matchAll(new RegExp(target.pattern.source, 'gi'))].slice(0, 2)
      .map(match => ({ index: match.index, length: match[0].length }));
  return matches.filter(match => match.index >= 0).flatMap(({ index, length }) => {
    const endIndex = words.findIndex(word => word.index + word[0].length >= index + length);
    const startIndex = words.findIndex(word => word.index + word[0].length > index);
    const first = Math.max(0, endIndex - 13, startIndex - 3);
    const last = Math.min(words.length - 1, Math.max(first + 11, endIndex + 2));
    if (last - first + 1 < 10 || endIndex >= last + 1) return [];
    const offset = words[first].index;
    const end = words[last].index + words[last][0].length;
    const anchor = text.slice(offset, end);
    if (/@|\b\d{8,}\b/u.test(anchor)) return [];
    return [{ anchor, offset, end }];
  });
}

async function receipt(target) {
  const { id, url } = target;
  const entry = { id, url, date: new Date().toISOString() };
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(9500) });
    Object.assign(entry, { status: response.status, finalURL: response.url });
    if (!response.ok || !response.url.startsWith('https:')) return { ...entry, result: 'excluded: response' };
    const bytes = Buffer.from(await response.arrayBuffer());
    let raw = bytes.toString('utf8');
    if (url.endsWith('.json')) {
      const posts = JSON.parse(raw)?.post_stream?.posts;
      if (!posts?.length) return { ...entry, result: 'excluded: no public posts' };
      raw = posts.map(post => post.cooked).filter(Boolean).join('\n');
    }
    const text = normalize(execFileSync('python3', ['-c', parser], { input: raw, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 }));
    if (text.length < 120 || /captcha|just a moment|verify you are human/i.test(text.slice(0, 180))) {
      return { ...entry, result: 'excluded: incomplete text' };
    }
    const anchors = excerpts(text, target);
    if (!anchors.length || (target.anchors && anchors.length !== target.anchors.length)) {
      return { ...entry, result: 'excluded: expected decision text absent' };
    }
    return { ...entry, result: 'text match, review required', responseSHA256: hash(bytes), normalizedTextSHA256: hash(text), offsetUnit: 'UTF-16 code units', anchors };
  } catch (error) {
    return { ...entry, result: 'excluded: ' + (error.cause?.code || error.name) };
  }
}

const dir = await mkdtemp(fileURLToPath(new URL('runs/customer-receipts-', root)));
const receipts = await Promise.all(targets.map(receipt));
await writeFile(dir + '/receipts.json', JSON.stringify(receipts, null, 2) + '\n', { mode: 0o600 });
console.log(dir);
for (const { id, status, result, anchors } of receipts) console.log(id, status, result, anchors?.map(item => item.anchor));
