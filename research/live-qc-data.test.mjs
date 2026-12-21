import { deepEqual, equal, match, ok, throws } from 'node:assert/strict';
import { test } from 'node:test';
import { priorities } from '../src/icp-priorities.ts';
import { buildViewerData } from './live-qc-data.mjs';

const script = {
  title: 'Sample script',
  beats: Array.from({ length: 7 }, () => ({ label: 'Beat', text: 'Text' })),
  sources: [],
};
const benchmark = {
  comparison: {
    baseline: { means: { 'discovery depth': 2.5, 'accuracy and verification': 3 } },
    candidate: { means: { 'discovery depth': 4, 'accuracy and verification': 3.5 } },
  },
  topics: { F: {}, A: {}, P: {} },
};

test('limits sample links, excludes duplicated anchors and retains the full count', () => {
  const [priority] = priorities('OAS');
  const { name, account } = priority;
  const candidates = Array.from({ length: 8 }, (_, i) => ({
    name, pain: 'Unreviewed pain', note: 'Snippet', url: 'https://example.com/' + i,
  }));
  candidates.push({ ...candidates[0], url: candidates[0].url + '?utm_source=test' });
  candidates.push({ ...candidates[0], url: account.url + '#discussion' });
  const { profiles, metrics } = buildViewerData(script, benchmark, candidates);
  const [profile] = profiles;
  equal(profiles.length, 20);
  ok(profiles.every(item => item.offer && item.action.includes('KPI: ')));
  equal(profile.verified, 1);
  equal(profile.candidates, 8);
  equal(profile.items.length, 7);
  ok(profile.items[0].pain.includes(account.role));
  ok(profile.items[0].note.includes(account.reason));
  ok(profile.items[0].note.includes(account.limit));
  ok(profile.items.slice(1).every(item => item.note.startsWith('Candidate')));
  deepEqual(metrics.map(item => item.value), ['2.50 → 4.00', '3.00 → 3.50', 20, 8]);
  match(metrics[0].note, /3 benchmark topics/);
});

test('excludes unchecked and indirect evidence from verified counts', () => {
  const readPriorities = ch => priorities(ch).map((priority, index) => ({
    ...priority,
    account: { ...priority.account, ...(index ? { fit: 'Indirect' } : { checked: '' }) },
  }));
  const { profiles } = buildViewerData(script, benchmark, [], [], readPriorities);
  ok(profiles.every(profile => profile.verified === 0 && profile.items.length === 0));
});

test('rejects unknown candidate profile names', () => {
  throws(() => buildViewerData(script, benchmark, [{ name: 'Unknown' }]), /Unknown candidate profile/);
});

test('counts manually reviewed reports once and excludes them from candidate coverage', () => {
  const [, priority] = priorities('OAS');
  const report = { name: priority.name, url: 'https://example.com/report', pain: 'Delivery fee unclear', note: 'One public report. No order outcome.' };
  const unknown = { name: priority.name, url: 'https://example.com/candidate', note: 'Needs review' };
  const { profiles, metrics } = buildViewerData(script, benchmark, [report, unknown], [report, { ...report, url: report.url + '#excerpt' }]);
  const profile = profiles[1];
  equal(profile.verified, 2);
  equal(profile.candidates, 1);
  equal(profile.items[1].pain, report.pain);
  equal(profile.items[2].pain, 'Candidate source');
  match(profile.action, /delivered fee and handover endpoint \/ all attempts/);
  equal(metrics[2].label, 'Reviewed reports');
  equal(metrics[2].value, 21);
});

test('normalizes forum topic and post links with or without a slug', () => {
  const [priority] = priorities('OAS');
  const domains = ['community.shopify.com', 'talk.collegeconfidential.com'];
  const reviewed = domains.map(domain => ({
    name: priority.name, url: 'https://' + domain + '/t/123.json', pain: 'Reviewed topic',
  }));
  const candidates = domains.map(domain => ({
    name: priority.name, url: 'https://' + domain + '/t/topic-slug/123/5',
  }));
  const { profiles, qcStatus } = buildViewerData(script, benchmark, candidates, reviewed);
  equal(profiles[0].verified, 3);
  equal(profiles[0].candidates, 0);
  equal(qcStatus, 'Draft for QC · below 4.5/5');
  const passing = structuredClone(benchmark);
  passing.comparison.candidate.means = { 'discovery depth': 4.5, 'accuracy and verification': 4.75 };
  match(buildViewerData(script, passing, []).qcStatus, /meets 4.5/);
});
