import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {spineOf} from '../src/spine.ts'
import {assertWriterPreview, readWriterContract} from './contract-check.mjs'
import {context} from './desk.mjs'
import {decisionHash, previewWriter} from './writer-adapter.mjs'
import baselines from './loop-results.json' with {type:'json'}
import decisions from './decision-results.json' with {type:'json'}
import pilots from './pilots.json' with {type:'json'}

const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
const spine = readFileSync(new URL('../src/spine.ts', import.meta.url), 'utf8')
const contract = readWriterContract({page, spine})

function readyPreview(channel) {
  const brief = {...pilots.find(row => row.channel === channel),
    episode: 'fixture-' + channel, headline: 'A fictional decision test',
    objective: 'Check a change in a fictional pilot'}
  const {episode, objective} = brief
  const {revision} = context(brief)
  const finding = {
    id: 'E1', url: 'https://example.org/fictional-pilot', hash: 'a'.repeat(64), offset: 12,
    quote: 'The fictional pilot compared two different choices.',
    claim: 'The fictional pilot compared two choices.', limit: 'One fictional pilot.',
    kind: 'reported experiment'
  }
  const source = {...finding, status: 'passages_located', recheck: 'stable', missingNumbers: []}
  const baseline = {episode, revision, objective, sources: [source]}
  const decision = {episode, revision, objective, findings: [finding], approved: true, exact: false,
    action: 'Compare two choices.', guardrail: 'Keep the comparison fixed.'}
  const signed = {episode, revision, decisionHash: decisionHash(decision)}
  const benchmark = {...signed, full: true, score: 4.5, criticalFailures: 0}
  const editorial = {
    ...signed, headline: brief.headline, approved: true, claimReviews: {E1: 'supported'}, evidenceIds: {E1: 'E004'},
    caseAlternative: {approved: true, mode: 'without-case', reason: 'Use the approved comparison alone.'},
    input: {
      chosenHook: 'Which choice fits your plans?\nLet’s compare them.',
      approvedPattern: 'Compare the options.',
      curiosityMap: [{section: 'Comparison', answers: 'What fits?', opens: 'What might change?'}],
      lengthPlan: channel === 'OAS' ? [
        {part: 1, seconds: 90, sections: ['The choices']},
        {part: 2, seconds: 90, sections: ['The comparison']}
      ] : 'one part',
      dossier: 'Fictional pilot [E004].',
      founderLines: {yourVersion: 'Here are the options.', storyNotes: '', input: '', firsthand: ''},
      story: channel === 'OAS' ? {cb: 'The comparison', belief: 'All choices fit.'} : null,
      bridgeLimit: 40
    }
  }
  return previewWriter({brief, baseline, decision, benchmark, editorial})
}

for (const channel of ['OAS', 'PGS']) {
  test(channel + ' synthetic preview matches the page schema and spine', () => {
    const result = readyPreview(channel)
    assert.equal(result.status, 'ready_for_preview')
    assert.equal(result.spine, spineOf(undefined, channel))
    assertWriterPreview(result, contract)
  })
}

test('the recorded pilots remain held and expose no writer input', () => {
  assert.equal(pilots.length, 3)
  for (const brief of pilots) {
    const result = previewWriter({brief, baseline: baselines.find(r => r.episode === brief.episode),
      decision: decisions.find(r => r.episode === brief.episode)})
    assert.equal(result.status, 'held', brief.episode)
    assert.ok(result.blockers.includes('full_benchmark_missing'), brief.episode)
    assert.ok(result.blockers.includes('founder_approval_missing'), brief.episode)
    assertWriterPreview(result, contract)
  }
})

test('detects renamed payload keys in the page and extra keys in the adapter', () => {
  const renamed = page.replace('doesNotSupport:x.doesnt_support', 'limitation:x.doesnt_support')
  assert.throws(() => assertWriterPreview(readyPreview('OAS'), readWriterContract({page: renamed, spine})),
    /input\.evidence keys/)
  const extra = readyPreview('PGS')
  extra.input.founderLines.extra = ''
  assert.throws(() => assertWriterPreview(extra, contract), /input\.founderLines keys/)
})

test('detects page coverage changes and adapter beat reorder', () => {
  const renamed = page.replace('["solution","Solution and the possibility"]', '["possibility","Solution and the possibility"]')
  assert.throws(() => readWriterContract({page: renamed, spine}), /STAB_COVER_PGS prompt beat order/)
  const result = readyPreview('OAS')
  result.beats.reverse()
  assert.throws(() => assertWriterPreview(result, contract), /Writer beat order/)
})

test('detects reordered canonical PGS sections in spine.ts', () => {
  const reordered = spine.replace(/^4\..*\n5\..*$/m, pair => pair.split('\n').reverse().join('\n'))
  assert.throws(() => assertWriterPreview(readyPreview('PGS'), readWriterContract({page, spine: reordered})),
    /Writer outline order/)
})

test('detects a prompt that stops serializing the shared input', () => {
  const disconnected = page.replace('${JSON.stringify(input)}`;', '${JSON.stringify({})}`;')
  assert.throws(() => readWriterContract({page: disconnected, spine}), /Writer prompt input serialization/)
})
