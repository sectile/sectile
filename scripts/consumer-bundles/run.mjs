#!/usr/bin/env node
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { bundleFixture, bundleUnusedModules, deriveFixtures } from './bundle.mjs'
import { selectFixtureShard, validateBaseline, validateCurrentResults, validateUnusedModules } from './check.mjs'
import {
  PACKAGE_NAMES,
  deriveSurfaceFragment,
  loadSurfaceFragments,
  validateSurfaceFragment,
} from './surfaces.mjs'

const repoRoot = resolve('.')
const mode = process.argv[2] ?? 'check'
assert.ok(mode === 'record' || mode === 'check', 'Usage: run.mjs <record|check> [package ...] [--shard=<index>/<count>]')
const arguments_ = process.argv.slice(3).filter((argument) => argument !== '--')
const shardArguments = arguments_.filter((argument) => argument.startsWith('--shard='))
assert.ok(shardArguments.length <= 1, 'consumer bundle verification accepts at most one --shard option')
const unexpectedArguments = arguments_.filter((argument) => argument.startsWith('--') && !argument.startsWith('--shard='))
assert.deepEqual(unexpectedArguments, [], `unexpected consumer bundle arguments: ${unexpectedArguments.join(', ')}`)
const shard = shardArguments.length === 0 ? undefined : parseShard(shardArguments[0].slice('--shard='.length))
const requestedPackages = arguments_.filter((argument) => !argument.startsWith('--')).map(normalizePackageName)
const packageNames = requestedPackages.length === 0 ? PACKAGE_NAMES : Object.freeze([...new Set(requestedPackages)])
if (mode === 'record') assert.equal(shard, undefined, 'record does not accept --shard')

const allFragments = await loadSurfaceFragments(repoRoot)
const fragments = allFragments.filter((entry) => packageNames.includes(entry.package))
for (const packageName of packageNames) {
  const fragment = fragments.find((entry) => entry.package === packageName)
  assert.ok(fragment !== undefined, `${packageName}: missing consumer surface fragment`)
  validateSurfaceFragment(fragment, await deriveSurfaceFragment(repoRoot, packageName))
}

// Every module of a package at once, so one shard is enough.
if (shard === undefined || shard.index === 1) {
  for (const packageName of packageNames) validateUnusedModules(packageName, await bundleUnusedModules(repoRoot, packageName))
}

const allFixtures = deriveFixtures(fragments)
const fixtures = shard === undefined ? allFixtures : selectFixtureShard(allFixtures, shard)
const concurrency = readConcurrency()
let completedFixtures = 0
const results = (await mapWithConcurrency(fixtures, concurrency, async (fixture) => {
  const bundled = await Promise.all(['esbuild', 'vite'].map((bundler) => bundleFixture(repoRoot, fixture, bundler)))
  completedFixtures += 1
  if (completedFixtures % 50 === 0 || completedFixtures === fixtures.length) {
    process.stderr.write(`consumer fixtures ${completedFixtures}/${fixtures.length} complete\n`)
  }
  return bundled
})).flat()
validateCurrentResults(fixtures, results)

const report = Object.freeze({
  schemaVersion: 1,
  packages: Object.freeze([...packageNames]),
  shard,
  fixtures: Object.freeze(fixtures),
  results: Object.freeze(results),
})
const baselinePath = resolve(repoRoot, 'verification/consumer-bundles/baseline.json')
if (mode === 'record') {
  // Recording named packages replaces only their fixtures and results; other baselines stay as recorded.
  const kept = requestedPackages.length === 0
    ? { fixtures: [], results: [] }
    : JSON.parse(await readFile(baselinePath, 'utf8'))
  const keep = (entry) => !packageNames.includes(entry.package ?? entry.id.slice(0, entry.id.indexOf(':')))
  const byID = (left, right) => left.id.localeCompare(right.id)
  await writeFile(baselinePath, `${JSON.stringify({
    schemaVersion: 1,
    packages: PACKAGE_NAMES,
    fixtures: [...kept.fixtures.filter(keep), ...fixtures].sort(byID),
    results: [...kept.results.filter(keep), ...results].sort((left, right) => byID(left, right) || left.bundler.localeCompare(right.bundler)),
  }, null, 2)}\n`, 'utf8')
} else {
  const baseline = JSON.parse(await readFile(baselinePath, 'utf8'))
  validateBaseline(baseline, report)
}

console.log(JSON.stringify({
  status: 'passed',
  mode,
  packages: packageNames,
  shard: shard ?? null,
  surfaces: fragments.reduce((total, fragment) => total + fragment.surfaces.length, 0),
  fixtures: fixtures.length,
  bundles: results.length,
}))

function parseShard(value) {
  const match = /^(\d+)\/(\d+)$/u.exec(value)
  assert.ok(match !== null, `invalid consumer bundle shard: ${value}; expected <index>/<count>`)
  const index = Number(match[1])
  const count = Number(match[2])
  assert.ok(Number.isSafeInteger(index) && index >= 1, `invalid consumer bundle shard index: ${value}`)
  assert.ok(Number.isSafeInteger(count) && count >= 1, `invalid consumer bundle shard count: ${value}`)
  assert.ok(index <= count, `consumer bundle shard index exceeds count: ${value}`)
  return Object.freeze({ index, count })
}

function normalizePackageName(value) {
  const packageName = value.startsWith('@sectile/') ? value.slice('@sectile/'.length) : value
  assert.ok(PACKAGE_NAMES.includes(packageName), `unknown consumer bundle package ${value}`)
  return packageName
}

function readConcurrency() {
  const raw = process.env.SECTILE_CONSUMER_BUNDLE_CONCURRENCY ?? '4'
  const concurrency = Number(raw)
  assert.ok(Number.isSafeInteger(concurrency) && concurrency >= 1 && concurrency <= 16, `invalid consumer bundle concurrency: ${raw}`)
  return concurrency
}

async function mapWithConcurrency(values, concurrency, action) {
  const results = new Array(values.length)
  let nextIndex = 0
  async function worker() {
    while (true) {
      const index = nextIndex
      nextIndex += 1
      if (index >= values.length) return
      results[index] = await action(values[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, () => worker()))
  return results
}
