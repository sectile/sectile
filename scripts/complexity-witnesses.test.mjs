import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import test from 'node:test'
import {
  tryCreateDisabledIdentitySet, tryReconcileCollectionIdentities,
} from '@sectile/core/adapter-runtime'
import { boundsOfRects } from '@sectile/core/geometry'
import { sameStableIDOrder, tryNormalizeStableIDs } from '@sectile/core/identity'
import { createLayerPresentationState, createLayerStackState } from '@sectile/core/layer-stack'
import { createMenuModel } from '@sectile/core/menu'
import { createMultiThumbSliderState } from '@sectile/core/multi-thumb-slider'
import { createRange } from '@sectile/core/range'
import {
  createSequenceReorderState, createTreeReorderState, getSequenceReorderCohort, getTreeReorderCohort,
} from '@sectile/core/reorder'
import { createSelectionExpression } from '@sectile/core/selection-expression'
import { createSequence } from '@sectile/core/sequence'
import { applyTagsInputEvent, createTagsInputState } from '@sectile/core/tags-input'
import { createToastState, getToastInputs, synchronizeToastState } from '@sectile/core/toast'
import { createTree } from '@sectile/core/tree'
import { createUnitRegistry } from '@sectile/core/units'
import {
  COMPLEXITY_SCALES,
  runDeterministicWitness,
  runHostResourceWitness,
} from '../verification/complexity-contracts/witnesses.mjs'

test('deterministic complexity witnesses hold at 1k, 10k, and 100k', () => {
  for (const size of COMPLEXITY_SCALES) {
    const report = runDeterministicWitness(size)
    assert.equal(report.sequence.predicateCalls, size)
    assert.equal(report.sequence.outputEntries, Math.ceil(size / 2))
    assert.equal(report.sequence.eligibleCalls, 64)
    assert.equal(report.sequence.scanned, 64)
    assert.equal(report.selection.contains, 0)
    assert.equal(report.selection.at, 0)
    assert.equal(report.selection.indexOf, 1)
    assert.equal(report.grid.eligibleCalls, report.grid.scanned)
    assert.ok(report.grid.scanned <= 32)
    assert.equal(report.grid.viewsCached, true)
    assert.equal(report.grid.domainEntries, size)
    assert.equal(report.tree.expansionReads, Math.min(size, 64))
    // Each of the 64 open nodes shows its two children under the root.
    assert.equal(report.tree.visibleEntries, 129)
    assert.equal(report.tree.fullVisibleEntries, size)
    assert.equal(report.tree.fullVisibleVisits, size)
    assert.equal(report.tree.viewsCached, true)
    assert.equal(report.tree.rootIntervalEntries, size)
    assert.equal(report.tree.leafIntervalEntries, 1)
    assert.equal(report.text.outputCodeUnits, size)
    assert.ok(Number.isFinite(report.elapsedMilliseconds))
  }
})

const listIDs = (size) => Array.from({ length: size }, (_, index) => `item-${index}`)
const listNodes = (size) => listIDs(size).map((id, index) => ({ id, parentID: index === 0 ? null : `item-${(index - 1) >> 1}` }))
const layerInputs = (size) => listIDs(size).map((id, index) => ({ id, parentID: index === 0 ? null : `item-${(index - 1) >> 1}` }))
const toastInputs = (size) => listIDs(size).map((id) => ({ id, title: id }))
const toastPolicies = (size) => ({ maxVisible: size })

/** Every public function of Core that takes a list. Each gets the size and answers with the call to measure. */
const listCalls = {
  createSequence: (size) => { const ids = listIDs(size); return () => createSequence(ids) },
  createSelectionExpression: (size) => { const ids = listIDs(size); return () => createSelectionExpression('explicit', ids) },
  boundsOfRects: (size) => { const rects = listIDs(size).map((_, index) => ({ x: index, y: 0, width: 1, height: 1 })); return () => boundsOfRects(rects) },
  createTree: (size) => { const nodes = listNodes(size); return () => createTree(nodes) },
  sameStableIDOrder: (size) => { const left = listIDs(size), right = listIDs(size); return () => sameStableIDOrder(left, right) },
  tryNormalizeStableIDs: (size) => { const ids = listIDs(size); return () => tryNormalizeStableIDs(ids) },
  tryReconcileCollectionIdentities: (size) => { const ids = listIDs(size); return () => tryReconcileCollectionIdentities(ids, ids, ids[0], ids, 'multiple') },
  tryCreateDisabledIdentitySet: (size) => { const ids = listIDs(size), domain = createSequence(ids); return () => tryCreateDisabledIdentitySet(domain, ids) },
  createLayerPresentationState: (size) => { const layers = layerInputs(size); return () => createLayerPresentationState(layers) },
  createLayerStackState: (size) => { const layers = layerInputs(size); return () => createLayerStackState(layers) },
  createSequenceReorderState: (size) => { const ids = listIDs(size); return () => createSequenceReorderState(ids) },
  getSequenceReorderCohort: (size) => { const ids = listIDs(size), state = createSequenceReorderState(ids); return () => getSequenceReorderCohort(state, ids) },
  getTreeReorderCohort: (size) => { const state = createTreeReorderState(listNodes(size)), ids = listIDs(size); return () => getTreeReorderCohort(state, ids) },
  createTagsInputState: (size) => { const ids = listIDs(size); return () => createTagsInputState(ids) },
  applyTagsInputEvent: (size) => {
    const values = listIDs(size), state = createTagsInputState()
    return () => assert.equal(applyTagsInputEvent(state, { type: 'add-all', values }, { maxTags: size }).ok, true)
  },
  createUnitRegistry: (size) => {
    const definitions = listIDs(size).map((id, index) => ({ id, symbol: id, dimension: { [`base-${index}`]: 1 }, scale: '1' }))
    return () => createUnitRegistry(definitions)
  },
  getToastInputs: (size) => { const { items } = createToastState({ items: toastInputs(size) }, toastPolicies(size)); return () => getToastInputs(items) },
  synchronizeToastState: (size) => { const state = createToastState({}, toastPolicies(size)), items = toastInputs(size); return () => assert.equal(synchronizeToastState(state, items, toastPolicies(size)).ok, true) },
  createMultiThumbSliderState: (size) => {
    const thumbs = createSequence(listIDs(size)), range = createRange({ origin: '0', step: '1', count: size }), values = listIDs(size).map((_, index) => String(index))
    return () => createMultiThumbSliderState(thumbs, range, values)
  },
  createMenuModel: (size) => { const nodes = listNodes(size); return () => createMenuModel(nodes) },
}
/** A list of at most 128 characters. */
const shortLists = ['createPinInputState']

test('every public function of Core that takes a list has a growth witness', () => {
  const root = new URL('../packages/core/', import.meta.url)
  const { exports } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  const found = new Set()
  for (const { types } of Object.values(exports)) {
    if (types === undefined) continue
    for (const [, name, parameters] of readFileSync(new URL(types, root), 'utf8').matchAll(/export (?:declare )?function (\w+)(?:<[^(]*>)?\(([\s\S]*?)\):/gu)) {
      if (/readonly [^,)]*\[\]|Iterable</u.test(parameters)) found.add(name)
    }
  }
  const named = new Set([...Object.keys(listCalls), ...shortLists])
  // A function that throws and its try form are one computation.
  const missing = [...found].filter((name) => !named.has(name) && !named.has(name.replace(/^tryC/u, 'c')))
  assert.deepEqual(missing, [])
})

test('no public function of Core grows with the square of the list it is given', () => {
  const sizes = [4_000, 32_000]
  for (const [name, prepare] of Object.entries(listCalls)) {
    const [small, large] = sizes.map((size) => {
      const call = prepare(size)
      let best = Infinity
      for (let run = 0; run < 6; run += 1) {
        const startedAt = performance.now()
        call()
        best = Math.min(best, performance.now() - startedAt)
      }
      return best
    })
    // Eight times the list takes 8 times as long where the work is linear and 64 times where it is quadratic.
    assert.ok(large <= Math.max(small, 0.05) * 30, `${name}: ${small.toFixed(3)} ms for ${sizes[0]} entries, ${large.toFixed(3)} ms for ${sizes[1]}`)
  }
})

test('controller and facade resource witnesses release subscriptions exactly once', () => {
  assert.deepEqual(runHostResourceWitness(), {
    reducerCalls: 1,
    effectCalls: 1,
    facadeNotifications: 2,
    subscriptions: 0,
    disconnects: 1,
    facadeDestroy: {
      facades: 40,
      subscribed: 2_560,
      disconnectLookups: 40,
      disconnectCalls: 32,
      failures: 32,
      retainedSubscribers: 0,
      retainedPayloads: 0,
    },
  })
})

test('isolated heap witnesses separate retained output from lookup auxiliary space', () => {
  const reports = COMPLEXITY_SCALES.map((size) => JSON.parse(execFileSync(
    process.execPath,
    ['--expose-gc', 'scripts/complexity-heap-worker.mjs', String(size)],
    { encoding: 'utf8' },
  )))
  for (const report of reports) {
    assert.equal(report.outputEntries, report.size)
    assert.ok(report.outputRetainedDelta > 0)
    assert.ok(report.auxiliaryRetainedDelta <= Math.max(1_048_576, report.outputRetainedDelta))
    assert.ok(Number.isFinite(report.elapsedMilliseconds))
  }
  assert.ok(reports[2].outputRetainedDelta > reports[0].outputRetainedDelta * 20)
})
