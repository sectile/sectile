import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { assertThirdPartyRuntime, validateInstallBaseline } from './consumer-install/check.mjs'

test('diagnostic install reports cannot overwrite the baseline or admit ambiguous output paths', () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const owner = fileURLToPath(new URL('./consumer-install/run.mjs', import.meta.url))
  const baseline = fileURLToPath(new URL('../verification/consumer-install/baseline.json', import.meta.url))
  const before = readFileSync(baseline)
  for (const [args, message] of [
    [['--report='], /requires a new output path/u],
    [['--report=first.json', '--report=second.json'], /at most one --report/u],
    [['--report=' + baseline], /cannot overwrite the canonical install baseline/u],
  ]) {
    const result = spawnSync(process.execPath, [owner, 'check', ...args], { cwd: root, encoding: 'utf8' })
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, message)
    assert.deepEqual(readFileSync(baseline), before)
  }
})

test('payload, installed payload, dependency, and third-party regressions fail', () => {
  const baseline = fixture()
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.installs[0].optionalPeersPresent.push('@sectile/form') })), /optional domain peer/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.packages.core.categories.runtimeJS.bytes = 140 })), /140 bytes > 137 byte ceiling \(baseline 100\)/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { for (const key of ['runtimeJS', 'declarations', 'sourceMaps']) copy.packages.core.categories[key].bytes = 120 })), /payload budget/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.installs[0].installedPayloadBytes = 2_000 })), /installed payload budget/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.installs[0].dependencyNames.push('unexpected') })), /dependency tree expanded/u)
  for (const dependency of ['colord', '@standard-schema/spec', '@floating-ui/dom']) {
    assert.throws(
      () => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.installs[0].dependencyNames.push(dependency) })),
      new RegExp(dependency.replace('/', '\\/')),
    )
  }
})

function fixture() {
  return {
    schemaVersion: 2,
    packages: { core: { tarballBytes: 100, categories: Object.fromEntries(['runtimeJS', 'declarations', 'sourceMaps', 'other'].map((key) => [key, { bytes: 100 }])) } },
    installs: [{ packageManager: 'npm', installedBytes: 100, installedPayloadBytes: 100, dependencyNames: ['base'], optionalPeersPresent: [] }],
    opusInstalls: [{ packageManager: 'npm', installedBytes: 1_000, installedPayloadBytes: 1_000, dependencyNames: ['@sectile/opus', 'postcss'] }],
  }
}

test('only Opus has third-party runtime dependencies, and only its recorded set', () => {
  const opus = ['@lucide/vue', 'postcss', 'postcss-value-parser', 'unimport', 'unplugin-vue-components']
  const manifest = (dependencies) => ({ dependencies: { '@sectile/vue': '^1.0.0', ...Object.fromEntries(dependencies.map((name) => [name, '1.0.0'])) } })
  assert.doesNotThrow(() => assertThirdPartyRuntime('opus', manifest([...opus].reverse())))
  assert.doesNotThrow(() => assertThirdPartyRuntime('vue', manifest([])))
  assert.throws(() => assertThirdPartyRuntime('vue', manifest(['postcss'])), /vue: third-party runtime dependency set drifted/u)
  assert.throws(() => assertThirdPartyRuntime('opus', manifest([...opus, 'colord'])), /opus: third-party runtime dependency set drifted/u)
  assert.throws(() => assertThirdPartyRuntime('opus', manifest(opus.slice(1))), /opus: third-party runtime dependency set drifted/u)
})

test('Opus install coverage, payload, and dependency closure regressions fail', () => {
  const baseline = fixture()
  assert.doesNotThrow(() => validateInstallBaseline(baseline, structuredClone(baseline)))
  for (const opusInstalls of [undefined, [], [baseline.opusInstalls[0], { ...baseline.opusInstalls[0], packageManager: 'pnpm' }]]) {
    assert.throws(() => validateInstallBaseline(baseline, { ...baseline, opusInstalls }), /Opus install/u)
  }
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.opusInstalls[0].installedPayloadBytes = 2_100 })), /opus npm: installed payload budget/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.opusInstalls[0].dependencyNames.push('unexpected') })), /opus npm: dependency tree expanded/u)
  assert.throws(() => validateInstallBaseline(baseline, mutate(baseline, (copy) => { copy.opusInstalls[0].dependencyNames.push('@floating-ui/dom') })), /opus npm: @floating-ui\/dom remains installed/u)
  const legacy = mutate(baseline, (copy) => { delete copy.opusInstalls[0].installedPayloadBytes })
  assert.throws(() => validateInstallBaseline(legacy, baseline), /opus npm: install baseline missing payload bytes/u)
})

test('install checks require the exact package-manager coverage', () => {
  const baseline = fixture()
  baseline.installs.push({ ...structuredClone(baseline.installs[0]), packageManager: 'pnpm' })
  assert.doesNotThrow(() => validateInstallBaseline(baseline, structuredClone(baseline)))
  for (const installs of [[], baseline.installs.slice(0, 1), [baseline.installs[0], baseline.installs[0]]]) {
    assert.throws(() => validateInstallBaseline(baseline, { ...baseline, installs }), /package-manager coverage/u)
  }
})

test('metadata growth is reported without consuming payload allowances', () => {
  const baseline = fixture()
  const current = mutate(baseline, (copy) => {
    copy.packages.core.categories.other.bytes = 1_000_000
    copy.packages.core.tarballBytes = 1_000_000
    copy.installs[0].installedBytes = 1_000_000
  })
  assert.doesNotThrow(() => validateInstallBaseline(baseline, current))
})

test('installed payload uses recorded measurements or the conservative legacy bound', () => {
  const baseline = fixture()
  baseline.installs[0].installedBytes = 10_000
  delete baseline.installs[0].installedPayloadBytes
  const current = structuredClone(baseline)
  current.installs[0].installedPayloadBytes = 11_419
  assert.doesNotThrow(() => validateInstallBaseline(baseline, current))
  current.installs[0].installedPayloadBytes += 1
  assert.throws(() => validateInstallBaseline(baseline, current), /installed payload budget/u)
  baseline.installs[0].installedPayloadBytes = 100
  assert.throws(() => validateInstallBaseline(baseline, current), /installed payload budget/u)
  delete current.installs[0].installedPayloadBytes
  assert.throws(() => validateInstallBaseline(baseline, current), /invalid installed payload/u)
})

test('root checks preserve the absolute declaration and map ceilings of each package', () => {
  for (const [name, declarations, sourceMaps] of [
    ['core', 393_000, 570_000], ['chart', 120_000, 350_000],
    ['form', 35_000, 80_000], ['tabular', 172_000, 268_000],
    ['temporal', 149_000, 220_000], ['virtual', 63_000, 175_000],
  ]) {
    for (const [category, ceiling] of Object.entries({ declarations, sourceMaps })) {
      const baseline = fixture()
      baseline.packages[name] = baseline.packages.core
      if (name !== 'core') delete baseline.packages.core
      baseline.packages[name].categories[category].bytes = ceiling - 1
      const current = structuredClone(baseline)
      current.packages[name].categories[category].bytes = ceiling
      assert.throws(() => validateInstallBaseline(baseline, current), /absolute ceiling/u)
    }
  }
})

function mutate(value, operation) {
  const copy = structuredClone(value)
  operation(copy)
  return copy
}
