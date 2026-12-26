import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { runTests } from '@sectile/tooling/laws'

const packedConsumer = 'verification/consumer-install/form.mjs'
const manifest = JSON.parse(await readFile('verification/form-scenarios.json', 'utf8'))
assert.equal(manifest.schemaVersion, 1, 'Unsupported Form scenario schema.')
assert.ok(Array.isArray(manifest.scenarios), 'Form scenarios must be an array.')
assert.deepEqual(
  manifest.scenarios.map(({ id }) => id),
  Array.from({ length: 24 }, (_, index) => index + 1),
  'Form scenarios must cover the specification exactly once and in order.',
)

/**
 * A witness is a test that passes here, a check that the packed consumers run under that name, or an assertion of the
 * public type tests. The latter two run in stages of their own, so here they are only looked up.
 */
const tests = []
let elsewhere = 0
for (const { id, description, evidence } of manifest.scenarios) {
  assert.ok(typeof description === 'string' && description.length > 0, `Scenario ${id} needs a description.`)
  assert.ok(Array.isArray(evidence) && evidence.length > 0, `Scenario ${id} needs evidence.`)
  const seen = new Set()
  for (const witness of evidence) {
    const { file, test, check, type } = witness
    const [kind, ...more] = Object.keys(witness).filter((key) => key !== 'file')
    assert.ok(typeof file === 'string' && more.length === 0 && ['test', 'check', 'type'].includes(kind) && typeof witness[kind] === 'string',
      `Scenario ${id} evidence needs a file and one test, check or type.`)
    const key = `${file}: ${witness[kind]}`
    assert.equal(seen.has(key), false, `Scenario ${id} repeats evidence ${key}.`)
    seen.add(key)
    if (test !== undefined) { tests.push({ id, file, title: test }); continue }
    elsewhere += 1
    const source = await readFile(file, 'utf8')
    if (check !== undefined) {
      assert.equal(file, packedConsumer, `Scenario ${id}: only ${packedConsumer} names checks.`)
      assert.ok(source.includes(`\n  '${check}': `), `Scenario ${id} evidence is stale: ${file} has no check ${check}.`)
      continue
    }
    assert.match(file, /^packages\/[a-z]+\/type-tests\//u, `Scenario ${id}: ${file} is no public type test.`)
    assert.ok(source.includes(type), `Scenario ${id} evidence is stale: ${file} does not contain ${type}.`)
  }
}

const { passed, failed } = await runTests([...new Set(tests.map(({ file }) => resolve(file)))])
assert.deepEqual(failed, [], 'Evidence failed.')
assert.deepEqual(tests.filter(({ file, title }) => !passed.get(resolve(file)).has(title))
  .map(({ id, file, title }) => `scenario ${id}: ${file}: ${title}`), [], 'No passed test has these titles.')

console.log(`Form scenarios: ${manifest.scenarios.length} with evidence, ${tests.length} times a test that passed here and ${elsewhere} times a packed consumer or a public type test`)
