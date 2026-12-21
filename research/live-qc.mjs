import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const target = 200;
const here = new URL('./', import.meta.url);
const escape = (value = '') => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const number = value => value.toLocaleString('en-US');

function source(url, label) {
  try {
    const parsed = new URL(url);
    if (['https:', 'http:'].includes(parsed.protocol)) {
      return '<a href="' + escape(parsed.href) + '">' + escape(label || parsed.hostname) + ' ↗</a>';
    }
  } catch {}
  return '<span>Source link unavailable</span>';
}

function renderProfile(profile, index) {
  const { name, ch, why, action, offer, verified, candidates, items } = profile;
  const gap = Math.max(0, target - verified);
  return `<article class="profile paper" id="profile-${index + 1}" aria-labelledby="name-${index + 1}">
    <p class="kicker">${escape(ch)}</p>
    <h3 id="name-${index + 1}">${escape(name)}</h3>
    <dl class="coverage">
      <div><dt>Reviewed</dt><dd>${number(verified)}</dd></div>
      <div><dt>Candidates</dt><dd>${number(candidates)}</dd></div>
      <div><dt>Gap to target</dt><dd>${number(gap)}</dd></div>
    </dl>
    <meter aria-label="Reviewed reports against target" min="0" max="${target}" value="${Math.min(verified, target)}"></meter>
    <dl class="decisions">
      <div><dt>Why this profile</dt><dd>${escape(why)}</dd></div>
      <div><dt>Action</dt><dd>${escape(action)}</dd></div>
      <div><dt>Proposed service fit</dt><dd>${escape(offer)}</dd></div>
    </dl>
    <h4>Evidence to inspect</h4>
    <p class="kicker">No observed business outcome</p>
    ${items.length ? `<ul class="evidence">${items.map(item => `<li>
      <strong>${escape(item.pain)}</strong><p>${escape(item.note)}</p>${source(item.url)}
    </li>`).join('')}</ul>` : '<p>No evidence entries supplied for this profile.</p>'}
  </article>`;
}

function render(data, css) {
  const { profiles, script, metrics } = data;
  const collection = script.collection;
  const collectionSummary = collection
    ? `<p class="collection-summary"><strong>Collection scope</strong> · ${number(collection.queries)} successful queries · ${number(collection.results)} raw hits · ${number(collection.leads)} rough matches before manual checks · ${number(collection.shortlisted)} strict shortlist sources</p>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Customer discovery QC</title>
  <style>${css}</style>
</head>
<body>
  <a href="#main" class="skip">Skip to content</a>
  <header class="top wrap"><a href="#main" class="brand">Customer discovery <span>QC</span></a>
    <nav aria-label="Sections"><a href="#script">Sample script</a><a href="#profiles">Profiles</a></nav>
  </header>
  <main class="wrap" id="main">
    <div class="hero">
      <h1>Customer discovery<br>quality review</h1>
      <p>Review the sample script, then trace each customer profile from pain evidence to the proposed service fit and next action.</p>
    </div>
    ${collectionSummary}
    ${metrics.length ? `<dl class="metrics">${metrics.map(metric => `<div><dt>${escape(metric.label)}</dt><dd>${escape(metric.value)}</dd><p>${escape(metric.note)}</p></div>`).join('')}</dl>` : ''}
    <section class="sample paper" id="script" aria-labelledby="script-title">
      <div class="script-intro"><p class="kicker">OAS sample · Script QC</p><h2 id="script-title">${escape(script.title)}</h2>
        <p><strong>${escape(data.qcStatus || 'Draft for QC')}</strong></p>
        <p>DM ONLINE requires manual follow-up.</p>
        ${script.sources.length ? `<h3>Script sources</h3><ul class="sources">${script.sources.map(item => `<li>${source(item.url, item.title)}</li>`).join('')}</ul>` : ''}
      </div>
      <ol class="beats">${script.beats.map(beat => `<li><div><strong>${escape(beat.label)}</strong><p>${escape(beat.text)}</p></div></li>`).join('')}</ol>
    </section>
    <section id="profiles" aria-labelledby="profiles-title">
      <div class="section-heading"><h2 id="profiles-title">Customer profiles</h2>
        <p>Target per profile: ${target} reviewed reports. Reviewed examples show signals in their original context. Exact profile fit remains unverified. Reviewed reports can overlap. No ICP has 200 verified distinct pains. Candidate counts track unreviewed sources separately, and the links shown are a sample.</p></div>
      <div class="profile-grid">
        <nav class="picker" aria-label="Customer profiles">
          <ul>${profiles.map((profile, index) => `<li><a href="#profile-${index + 1}">${escape(profile.name)}</a></li>`).join('')}</ul>
        </nav>
        <div>${profiles.map(renderProfile).join('')}</div>
      </div>
    </section>
  </main>
<script>
const panels = [...document.querySelectorAll('.profile')];
const links = [...document.querySelectorAll('.picker a')];
function selectProfile(moveFocus = false) {
  const selected = panels.find(panel => '#' + panel.id === location.hash) || panels.find(panel => !panel.hidden) || panels[0];
  for (const panel of panels) panel.hidden = panel !== selected;
  for (const link of links) {
    if (link.hash === '#' + selected.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus && location.hash === '#' + selected.id) {
    const heading = selected.querySelector('h3');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    selected.scrollIntoView({ block: 'nearest' });
  }
}
if (panels.length) {
  for (const link of links) link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    selectProfile(true);
  });
  window.addEventListener('hashchange', () => selectProfile(true));
  selectProfile();
  if (panels.some(panel => '#' + panel.id === location.hash)) selectProfile(true);
}
</script>
</body>
</html>`;
}

const [input, output = fileURLToPath(new URL('runs/live-qc/', here))] = process.argv.slice(2);
if (!input) throw new Error('Usage: node live-qc.mjs <input.json> [output directory]');
const data = JSON.parse(await readFile(input, 'utf8'));
for (const profile of data.profiles) {
  if (![profile.verified, profile.candidates].every(value => Number.isSafeInteger(value) && value >= 0)) {
    throw new Error('Expected non-negative integer evidence counts for ' + profile.name);
  }
}
const html = render(data, await readFile(new URL('live-qc.css', here), 'utf8'));
const dir = resolve(output);
await mkdir(dir, { recursive: true });
const config = {
  name: 'customer-discovery-qc-4da0cf6',
  main: 'worker.mjs',
  compatibility_date: '2025-01-01',
};
const worker = `const html = ${JSON.stringify(html)};
export default {
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/' && pathname !== '/index.html') return new Response('Not found', { status: 404 });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    return new Response(request.method === 'HEAD' ? null : html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      },
    });
  },
};
`;
await Promise.all([
  writeFile(resolve(dir, 'index.html'), html),
  writeFile(resolve(dir, 'worker.mjs'), worker),
  writeFile(resolve(dir, 'wrangler.json'), JSON.stringify(config, null, 2) + '\n'),
]);
console.log(dir);
