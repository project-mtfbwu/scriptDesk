import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { audiencePlan } from './audience.mjs'
import { assertWriterPreview, readWriterContract } from './contract-check.mjs'
import { recheck } from './decision-captures.mjs'
import { context } from './desk.mjs'
import { openPage } from './reader.mjs'
import { decisionHash, previewWriter } from './writer-adapter.mjs'
import baselines from './loop-results.json' with { type: 'json' }
import pilots from './pilots.json' with { type: 'json' }
import refinements from './refinement-results.json' with { type: 'json' }

export async function runTrial({ read, decisions = refinements } = {}) {
  if (typeof read !== 'function') throw new TypeError('A trial reader is required')
  const contract = readWriterContract()
  const trials = pilots.map(brief => {
    const card = context(brief)
    const audience = audiencePlan(card)
    const matches = decisions.filter(row => row.episode === brief.episode)
    if (matches.length !== 1) throw Error('Expected one saved decision for ' + brief.episode)
    const decision = matches[0]
    const recorded = baselines.find(row => row.episode === brief.episode)
    // Keep the recorded research target while requiring fresh passage captures.
    const { episode, revision, objective } = recorded
    const baseline = { episode, revision, objective }
    return { brief, card, audience, decision, baseline }
  })

  return Promise.all(trials.map(async ({ brief, card, audience, decision, baseline }) => {
    const { captures } = await recheck(decision, async (url, signal) => {
      if (decision.revision !== card.revision) throw Error('Stale decision revision')
      return read(url, signal)
    })
    const preview = previewWriter({ brief, baseline, decision, captures })
    assertWriterPreview(preview, contract)
    return {
      ...preview,
      decisionRevision: decision.revision,
      decisionHash: decisionHash(decision),
      audience,
      captures,
      outline: preview.outline ?? preview.beats
    }
  }))
}

if (import.meta.main) {
  if (process.argv.length !== 3 || process.argv[2] !== '--live') {
    console.error('Usage: node trial.mjs --live')
    process.exitCode = 1
  } else {
    const report = await runTrial({ read: openPage })
    const runs = fileURLToPath(new URL('./runs/', import.meta.url))
    await mkdir(runs, { recursive: true, mode: 0o700 })
    const directory = await mkdtemp(join(runs, 'trial-'))
    const path = join(directory, 'report.json')
    await writeFile(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(path)
  }
}
