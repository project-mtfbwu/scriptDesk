import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const parse = (file, source) => ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)

function declaration(scope, name) {
  const declarations = scope.statements.flatMap(statement =>
    ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : [])
  const result = declarations.find(node => node.name.getText() === name)?.initializer
  assert.ok(result, 'Missing source declaration: ' + name)
  return result
}

function functionBody(source, name) {
  const body = source.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === name)?.body
  assert.ok(body, 'Missing source function: ' + name)
  return body
}

function properties(node) {
  assert.ok(node && ts.isObjectLiteralExpression(node), 'Expected a source object literal')
  return Object.fromEntries(node.properties.map(property => {
    assert.ok(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property),
      'Unexpected source property: ' + property.getText())
    return [property.name.getText(), property.initializer]
  }))
}

function mappedRow(node) {
  assert.ok(node && ts.isCallExpression(node) && ts.isArrowFunction(node.arguments[0]),
    'Expected a source map with an inline row')
  const body = node.arguments[0].body
  return ts.isParenthesizedExpression(body) ? body.expression : body
}

const spineLabels = {
  hook: 'narrator hook',
  founder: 'founder line',
  recognition: 'recognize',
  discovery: 'discovery',
  validation: 'validation',
  solution: 'solution',
  cta: 'CTA and warm close'
}

export function readWriterContract({
  page = read('../public/index.html'),
  spine = read('../src/spine.ts')
} = {}) {
  const inline = [...page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .find(([, body]) => body.includes('function stabilityDraft'))
  assert.ok(inline, 'Missing Stability Writer inline script')
  const source = parse('index.js', inline[1])
  assert.equal(source.parseDiagnostics.length, 0, 'Could not parse the Stability Writer inline script')
  const writer = functionBody(source, 'stabilityDraft')
  const pgs = functionBody(source, 'stabPgsPrompt')
  const prompt = declaration(writer, 'prompt')
  const pgsPrompt = pgs.statements.find(ts.isReturnStatement)?.expression
  assert.ok(ts.isConditionalExpression(prompt) && ts.isCallExpression(prompt.whenTrue) &&
    prompt.whenTrue.expression.getText() === 'stabPgsPrompt', 'Missing the PGS prompt branch')
  const pgsInput = prompt.whenTrue.arguments[0]
  assert.ok(pgsInput && ts.isObjectLiteralExpression(pgsInput) && pgsInput.properties.some(property =>
    ts.isShorthandPropertyAssignment(property) && property.name.text === 'input'),
  'PGS no longer receives the shared writer input')

  const backEnd = parse('spine.ts', spine)
  const canonicalPGS = declaration(backEnd, 'PGS_SPINE')
  assert.ok(ts.isNoSubstitutionTemplateLiteral(canonicalPGS), 'Expected a literal PGS spine')
  const outline = [...canonicalPGS.text.matchAll(/^\d+\. ([A-Za-z]+)\b/gm)]
    .map(([, heading]) => {
      assert.ok(Object.hasOwn(spineLabels, heading.toLowerCase()), 'Unknown PGS spine heading: ' + heading)
      return spineLabels[heading.toLowerCase()]
    })
  assert.equal(outline.length, Object.keys(spineLabels).length, 'PGS outline length')

  function beatsFor(template, coverage) {
    const expected = JSON.parse(declaration(source, coverage).getText()).map(([key]) => key)
    assert.ok(template && ts.isTemplateExpression(template), 'Expected the writer prompt template')
    const interpolations = template.templateSpans.map(span => span.expression.getText())
    assert.ok(interpolations.some(text => text.startsWith(coverage + '.map(')),
      coverage + ' no longer supplies prompt beat keys')
    assert.equal(interpolations.at(-1), 'JSON.stringify(input)', 'Writer prompt input serialization')
    const directives = [...template.getText().matchAll(/^\s*-\s+([\w-]+):/gm)].map(([, key]) => key)
    assert.deepEqual(directives, expected, coverage + ' prompt beat order')
    return expected
  }

  const input = properties(declaration(writer, 'input'))
  assert.ok(input.story && ts.isConditionalExpression(input.story), 'Expected nullable story input')
  assert.ok(input.lengthPlan && ts.isBinaryExpression(input.lengthPlan) &&
    input.lengthPlan.left.getText() === 'parts' && ts.isStringLiteral(input.lengthPlan.right),
  'Expected a split plan or a one-part marker')
  const parts = declaration(writer, 'parts')
  assert.ok(ts.isConditionalExpression(parts), 'Expected a conditional split plan')
  return {
    input: Object.keys(input),
    rows: Object.fromEntries(['curiosityMap', 'evidence'].map(key =>
      [key, Object.keys(properties(mappedRow(input[key])))])),
    founderLines: Object.keys(properties(input.founderLines)),
    story: Object.keys(properties(input.story.whenTrue)),
    part: Object.keys(properties(mappedRow(parts.whenTrue))),
    onePart: input.lengthPlan.right.text,
    channels: {
      OAS: {spine: 'oas', beats: beatsFor(prompt.whenFalse, 'STAB_COVER')},
      PGS: {spine: 'pgs', beats: beatsFor(pgsPrompt, 'STAB_COVER_PGS'), outline}
    }
  }
}

export function assertWriterPreview(preview, contract) {
  const schema = contract.channels[preview.channel]
  assert.ok(schema, 'Unrecognized writer preview channel')
  assert.equal(preview.previewOnly, true, 'Preview-only marker')
  assert.equal(preview.spine, schema.spine, 'Writer spine')
  assert.deepEqual(preview.beats, schema.beats, 'Writer beat order')
  assert.deepEqual(preview.outline, schema.outline, 'Writer outline order')

  if (preview.status === 'held') {
    assert.ok(preview.blockers.length, 'Held writer preview needs a blocker')
    assert.equal(preview.input, null, 'Held writer preview exposed input')
    return
  }

  assert.equal(preview.status, 'ready_for_preview', 'Writer preview status')
  assert.deepEqual(preview.blockers, [], 'Ready writer preview carries blockers')
  const input = preview.input
  function keys(value, expected, path) {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), path + ' must be an object')
    assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), path + ' keys')
  }
  keys(input, contract.input, 'input')
  for (const [key, expected] of Object.entries(contract.rows)) {
    assert.ok(Array.isArray(input[key]), 'input.' + key + ' must be an array')
    for (const row of input[key]) keys(row, expected, 'input.' + key)
  }
  keys(input.founderLines, contract.founderLines, 'input.founderLines')
  if (input.story !== null) keys(input.story, contract.story, 'input.story')
  if (Array.isArray(input.lengthPlan)) {
    for (const part of input.lengthPlan) keys(part, contract.part, 'input.lengthPlan')
  } else {
    assert.equal(input.lengthPlan, contract.onePart, 'One-part length plan')
  }
}
