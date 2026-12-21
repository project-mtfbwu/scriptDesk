import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { priorities } from '../src/icp-priorities.ts';

const offers = new Map([
  ['Amazon brand owner dependent on ads', 'Marketplace listing and SKU profitability audit'],
  ['Family furniture showroom owner', 'One-territory delivered-price and quote pilot'],
  ['D2C founder with rising acquisition costs', 'Kept-order contribution audit and product demo test'],
  ['Manufacturer seeking qualified distributors', 'Dealer qualification page and trial territory brief'],
  ['Established local service firm', 'Profitable service-radius and local search pilot'],
  ['Apparel brand losing margin to returns', 'Returns diagnostic and fit-guidance test'],
  ['Interior studio booking low-fit consultations', 'Scope and budget qualification page'],
  ['Packaged food founder expanding beyond retail', 'Retail sampling and repeat-purchase pilot'],
  ['B2B software founder with stalled demos', 'Buyer-owned next-step and internal approval kit'],
  ['Multi-location retailer protecting local demand', 'Pickup availability and transfer messaging pilot'],
  ['Master’s applicant choosing between offers', 'Offer comparison and project-access review'],
  ['Parent funding a first overseas degree', 'Student-led priorities and all-in-cost comparison'],
  ['Graduate dependent on a scholarship', 'Funding decision and deposit deadline planner'],
  ['School leaver choosing a subject abroad', 'Subject exploration and first-year options review'],
  ['Working professional considering a career switch', 'Career transition and study opportunity-cost review'],
  ['Applicant deciding between countries', 'Country and programme comparison with verified constraints'],
  ['Applicant with uneven grades or backlogs', 'Eligibility check and application shortlist'],
  ['Student choosing research or industry', 'Research and industry pathway comparison'],
  ['Parent concerned about independent living', 'Student-led first-week and backup contact plan'],
  ['Applicant deciding whether to defer', 'Intake and deferral decision review'],
]);

function publicURL(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.href : null;
  } catch {
    return null;
  }
}

function sourceKey(value) {
  const url = new URL(value);
  if (['community.shopify.com', 'talk.collegeconfidential.com'].includes(url.hostname)) {
    const topic = url.pathname.match(/^\/t\/(?:[^/]+\/)?(\d+)(?:\.json)?(?:\/\d+)?\/?$/);
    if (topic) return url.hostname + '/t/' + topic[1];
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.host + url.pathname.replace(/\/$/, '') + url.search;
}

function buildMetrics(benchmark, profiles) {
  const { baseline, candidate } = benchmark.comparison;
  const topicCount = Object.keys(benchmark.topics).length;
  const scores = [
    ['Discovery depth', 'discovery depth'],
    ['Accuracy and verification', 'accuracy and verification'],
  ];
  return [
    ...scores.map(([label, key]) => {
      const start = baseline.means[key];
      const end = candidate.means[key];
      if (![start, end].every(value => Number.isFinite(value) && value >= 0 && value <= 5)) {
        throw new Error('Invalid benchmark score for ' + key);
      }
      return {
        label,
        value: start.toFixed(2) + ' → ' + end.toFixed(2),
        note: 'Baseline → candidate, mean score out of 5. Covers ' + topicCount + ' benchmark topics. The profile list covers ' + profiles.length + ' audiences.',
      };
    }),
    {
      label: 'Reviewed reports',
      value: profiles.reduce((sum, profile) => sum + profile.verified, 0),
      note: 'Public reports and sources checked for a relevant signal. Exact ICP fit remains unverified.',
    },
    {
      label: 'Candidate links',
      value: profiles.reduce((sum, profile) => sum + profile.candidates, 0),
      note: 'Awaiting verification. Up to six samples shown per profile.',
    },
  ];
}

export function buildViewerData(script, benchmark, candidates, reviewed = [], readPriorities = priorities) {
  if (script.beats.length !== 7) throw new Error('Expected exactly seven OAS script beats');
  const profiles = ['OAS', 'PGS'].flatMap(ch => readPriorities(ch).map(priority => {
    const { name, account } = priority;
    const offer = offers.get(name);
    if (!offer) throw new Error('Missing offer for ' + name);
    const url = publicURL(account?.url);
    const verified = Number(Boolean(url && account.fit === 'Direct' && account.checked?.trim()));
    const items = verified ? [{
      pain: 'Reported problem · ' + account.role,
      url,
      note: 'Reviewed on ' + account.checked + '. ' + account.reason + ' Context limit: ' + account.limit,
    }] : [];
    const action = (verified ? account.action : priority.action) + ' KPI: ' +
      (priority.pilot === 'OAS-109' ? 'Attempts with agreement on both the delivered fee and handover endpoint / all attempts.' : priority.measure);
    return { name, ch, offer, action, why: verified ? account.reason : priority.why, verified, candidates: 0, items };
  }));

  const byName = new Map(profiles.map(profile => [profile.name, profile]));
  const seen = new Map(profiles.map(profile => [
    profile.name, new Set(profile.items.map(item => sourceKey(item.url))),
  ]));
  for (const item of reviewed) {
    const profile = byName.get(item.name);
    if (!profile) throw new Error('Unknown reviewed profile: ' + item.name);
    const url = publicURL(item.url);
    if (!url) throw new Error('Invalid reviewed source URL for ' + item.name);
    const key = sourceKey(url);
    const links = seen.get(item.name);
    if (links.has(key)) continue;
    links.add(key);
    profile.verified += 1;
    profile.items.push({ pain: item.pain, url, note: 'Reviewed report · ' + item.note });
  }

  for (const item of candidates) {
    const profile = byName.get(item.name);
    if (!profile) throw new Error('Unknown candidate profile: ' + item.name);
    const url = publicURL(item.url);
    if (!url) throw new Error('Invalid candidate source URL for ' + item.name);
    const key = sourceKey(url);
    const links = seen.get(item.name);
    if (links.has(key)) continue;
    links.add(key);
    profile.candidates += 1;
    if (profile.candidates <= 6) {
      profile.items.push({
        pain: item.pain || 'Candidate source',
        url,
        note: 'Candidate · Pending verification. ' + (item.note ?? ''),
      });
    }
  }

  const metrics = buildMetrics(benchmark, profiles);
  const candidateScores = benchmark.comparison.candidate.means;
  const threshold = 4.5;
  const passes = ['discovery depth', 'accuracy and verification'].every(key => candidateScores[key] >= threshold);
  return {
    profiles, script, metrics,
    qcStatus: passes ? 'Draft for QC · meets 4.5/5 score gate' : 'Draft for QC · below 4.5/5',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [scriptPath, benchmarkPath, candidatesPath, reviewedPath, outputPath] = process.argv.slice(2);
  if (!outputPath) {
    throw new Error('Usage: node live-qc-data.mjs <script.json> <benchmark-summary.json> <candidates.json> <reviewed.json> <output.json>');
  }
  const [script, benchmark, candidates, reviewed] = await Promise.all(
    [scriptPath, benchmarkPath, candidatesPath, reviewedPath].map(async path => JSON.parse(await readFile(path, 'utf8'))),
  );
  const data = buildViewerData(script, benchmark, candidates, reviewed);
  await writeFile(outputPath, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  console.log(outputPath);
}
