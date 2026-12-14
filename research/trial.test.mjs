import assert from 'node:assert/strict'
import test from 'node:test'
import baselines from './loop-results.json' with { type: 'json' }
import pilots from './pilots.json' with { type: 'json' }
import refinements from './refinement-results.json' with { type: 'json' }
import { hash, normalize } from './reader.mjs'
import { runTrial } from './trial.mjs'
import { decisionHash } from './writer-adapter.mjs'

test('the saved pilots produce held previews when public reads are blocked', async () => {
  const attempted = []
  const rows = await runTrial({ read(url, signal) {
    assert.ok(signal instanceof AbortSignal)
    attempted.push(url)
    throw Error('Reader blocked')
  } })

  assert.deepEqual(rows.map(row => row.episode), pilots.map(row => row.episode))
  assert.deepEqual(attempted.sort(), refinements.flatMap(row => row.findings
    .filter(finding => finding.provenance === 'reader').map(finding => finding.url)).sort())
  for (const [i, row] of rows.entries()) {
    assert.equal(row.revision, refinements[i].revision)
    assert.equal(row.decisionHash, decisionHash(refinements[i]))
    assert.equal(row.audience.revision, row.revision)
    assert.equal(row.audience.approved, false)
    assert.deepEqual(row.captures, { episode: row.episode, revision: row.revision, sources: [] })
    assert.equal(row.status, 'held')
    assert.equal(row.input, null)
    assert.ok(row.blockers.includes('verified_evidence_missing'))
    assert.ok(row.blockers.includes('full_benchmark_missing'))
    assert.ok(row.blockers.includes('founder_approval_missing'))
    assert.ok(!row.blockers.includes('research_revision_mismatch'))
    assert.ok(!row.blockers.includes('incomplete_decision'))
  }
  assert.deepEqual(rows[0].outline, rows[0].beats)
  assert.deepEqual(rows[1].outline, rows[1].beats)
  assert.deepEqual(rows[2].outline,
    ['narrator hook', 'founder line', 'recognize', 'discovery', 'validation', 'solution', 'CTA and warm close'])
})

test('a fresh capture verifies the exact passage and rejects hash and offset mismatches', async () => {
  const decisions = structuredClone(refinements)
  const original = decisions[0].findings[0]
  const page = 'Public research.\n\n' + original.quote + ' More details.'
  const normalized = normalize(page)
  const stable = { ...original, claim: original.quote, hash: hash(normalized),
    offset: normalized.indexOf(original.quote) }
  const wrongHash = { ...stable, id: 'E002', hash: 'f'.repeat(64) }
  const wrongOffset = { ...stable, id: 'E003', offset: stable.offset + 1 }
  decisions[0].findings = [stable, wrongHash, wrongOffset]

  const [row] = await runTrial({ decisions, read: async url => {
    if (url === stable.url) return page
    throw Error('Reader blocked')
  } })
  assert.deepEqual(row.captures.sources.map(source => source.id), [stable.id])
  assert.deepEqual(row.evidence.map(finding => finding.verified), [true, false, false])
  assert.ok(row.blockers.includes('verified_evidence_missing'))
  assert.equal(row.status, 'held')
})

test('matching archived baseline evidence cannot verify a failed fresh read', async () => {
  const decisions = structuredClone(refinements)
  const stored = baselines[0].sources.find(source => source.recheck === 'stable' &&
    source.status === 'passages_located' && source.missingNumbers?.length === 0)
  assert.ok(stored)
  decisions[0].findings = [{ ...stored, kind: 'reported behavior', provenance: 'reader' }]

  const [row] = await runTrial({ decisions, read: async () => { throw Error('Reader blocked') } })
  assert.deepEqual(row.captures.sources, [])
  assert.equal(row.evidence[0].verified, false)
  assert.ok(row.blockers.includes('verified_evidence_missing'))
})

test('a decision for an old revision is held without reading its sources', async () => {
  const decisions = structuredClone(refinements)
  decisions[0].revision = 'f'.repeat(64)
  const attempted = []
  const [row] = await runTrial({ decisions, read: async url => {
    attempted.push(url)
    throw Error('Reader blocked')
  } })
  assert.ok(attempted.length)
  assert.ok(decisions[0].findings.every(finding => !attempted.includes(finding.url)))
  assert.equal(row.revision, refinements[0].revision)
  assert.equal(row.decisionRevision, decisions[0].revision)
  assert.deepEqual(row.captures.sources, [])
  assert.ok(row.blockers.includes('research_revision_mismatch'))
  assert.equal(row.status, 'held')
})
