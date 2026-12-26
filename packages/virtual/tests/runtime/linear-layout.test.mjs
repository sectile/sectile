import assert from 'node:assert/strict'
import test from 'node:test'
import { createCollectionWindowState } from '@sectile/core/collection-window'
import { createSequence } from '@sectile/core/sequence'
import { createExtentIndex, createUniformExtentIndex } from '../../.verification-dist/indexes/extent-index.js'
import { trackRange } from '../../.verification-dist/layout/track.js'
import {
  applyLinearMeasurements,
  applyLinearPatch,
  collectionWindowEventForLinearPlan,
  createLinearLayout,
  linearScrollTarget,
  linearLayoutStrategyFor,
  queryLinearLayout,
  restoreLinearLayout,
  setLinearCrossExtent,
  snapshotLinearLayout,
  tryApplyLinearMeasurements,
  tryCreateLinearLayout,
  tryLinearScrollTarget,
  trySetLinearCrossExtent,
} from '../../.verification-dist/layout/linear-layout.js'
import {
  applyGridMeasurements,
  applyTrackGridMutation,
  createDenseTrackGridLayout,
  createTrackGridLayout,
  queryTrackGridLayout,
  restoreTrackGridLayout,
  tryApplyGridMeasurements,
  tryCreateTrackGridLayout,
  tryTrackGridScrollTarget,
  snapshotTrackGridLayout,
  trackGridLayoutStrategy,
  trackGridRegionRect,
} from '../../.verification-dist/layout/grid/track-grid-layout.js'
import { createPartitionedTrackGridLayout, partitionedTrackGridLayoutStrategy } from '../../.verification-dist/layout/grid/partitioned-track-grid-layout.js'
import {
  applyMasonryMeasurements,
  applyMasonryMutation,
  createMasonryLayout,
  masonryLayoutStrategy,
  masonryRectAt,
  queryMasonryLayout,
  restoreMasonryLayout,
  snapshotMasonryLayout,
  tryApplyMasonryMeasurements,
  tryMasonryScrollTarget,
} from '../../.verification-dist/layout/masonry/masonry-layout.js'
import {
  applySpatialMeasurements,
  applySpatialMutation,
  createSpatialLayout,
  querySpatialLayout,
  restoreSpatialLayout,
  snapshotSpatialLayout,
  spatialLayoutStrategy,
  spatialRectAt,
  tryApplySpatialMeasurements,
  tryRestoreSpatialLayout,
  trySpatialScrollTarget,
} from '../../.verification-dist/layout/spatial-layout.js'

const estimated = (value) => ({ kind: 'estimated', value })
const exact = (value) => ({ kind: 'exact', value })
const domain = (size, prefix = 'item') => createSequence(
  Array.from({ length: size }, (_, index) => `${prefix}-${index}`),
  { maxItems: Math.max(size + 16, 1) },
)

const viewport = { x: 0, y: 0, width: 500, height: 500 }

function roundTrip(snapshot, restore, query) {
  const transferred = structuredClone(snapshot)
  assert.deepEqual(query(restore(transferred)), query(restore(snapshot)))
}

test('VRT-01: render placements contain visible placements across axes and flows', () => {
  const state = createLinearLayout(domain(100), createExtentIndex(Array(100).fill(estimated(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 250, width: 100, height: 100 }, overscan: 50 })
  assert.deepEqual(plan.placements.map(({ index }) => index), Array.from({ length: 20 }, (_, index) => index + 20))
  assert.deepEqual(plan.placements.filter(({ visible }) => visible).map(({ index }) => index), Array.from({ length: 10 }, (_, index) => index + 25))

  const horizontalReverse = createLinearLayout(domain(3), createExtentIndex([exact(10), exact(20), exact(30)]), {
    axis: 'horizontal', flow: 'reverse', gap: 2, crossExtent: 40,
  })
  assert.deepEqual(queryLinearLayout(horizontalReverse, { viewport: { x: 0, y: 0, width: 64, height: 40 } }).placements.map(({ index, rect }) => [index, rect.x]), [[0, 54], [1, 32], [2, 0]])
})

test('linear layouts preserve mixed primitive identities through the shared strategy', () => {
  const mixed = createLinearLayout(
    createSequence([1, '1', -1, '-1']),
    createExtentIndex(Array(4).fill(exact(10))),
    { crossExtent: 20 },
  )
  const plan = queryLinearLayout(mixed, { viewport: { x: 0, y: 0, width: 20, height: 40 } })
  assert.deepEqual(plan.placements.map(({ id }) => id), [1, '1', -1, '-1'])
  assert.equal(linearLayoutStrategyFor(), linearLayoutStrategyFor())
})

test('prefetch keeps the complete base window when speculative rows exceed their budget', () => {
  const state = createLinearLayout(domain(100_000), createUniformExtentIndex(100_000, exact(1)), { crossExtent: 100 })
  const input = { viewport: { x: 0, y: 1000, width: 100, height: 50 }, overscan: 20 }
  const base = queryLinearLayout(state, input)
  const within = queryLinearLayout(state, { ...input, prefetch: { overscan: { bottom: 40 }, maxItems: 20 } })
  const exceeds = queryLinearLayout(state, { ...input, prefetch: { overscan: { bottom: 800 }, maxItems: 20 } })
  assert.equal(within.placements.length, base.placements.length + 20)
  assert.deepEqual(within.anchor, base.anchor)
  assert.deepEqual(exceeds, base)
})

test('grid, masonry and spatial fall back to their full base plan at a dense speculative edge', () => {
  const size = 2_000
  const rows = createUniformExtentIndex(size, exact(1))
  const columns = createUniformExtentIndex(1, exact(100))
  const grid = createDenseTrackGridLayout(rows, columns, domain(size).ids)
  const masonry = createMasonryLayout(domain(size), createExtentIndex(Array.from({ length: size }, (_, index) => exact(1 + index % 2))), {
    laneCount: 1, laneExtent: 100, measurementPolicy: 'preserve-lanes',
  })
  const spatial = createSpatialLayout(Array.from({ length: size }, (_, id) => ({
    id, rect: { x: 0, y: id === 0 ? 0 : 100, width: 100, height: 1 },
  })))
  const viewport = { x: 0, y: 0, width: 100, height: 50 }
  const prefetch = { overscan: { bottom: 300 }, maxItems: 8 }
  for (const [state, query] of [[grid, queryTrackGridLayout], [masonry, queryMasonryLayout], [spatial, querySpatialLayout]]) {
    assert.deepEqual(query(state, { viewport, prefetch }), query(state, { viewport }))
  }
})

test('a large observed shrink requests a bounded contiguous range for the next measurement batch', () => {
  const strategy = linearLayoutStrategyFor()
  for (const flow of ['forward', 'reverse']) {
    const state = createLinearLayout(domain(2000), createUniformExtentIndex(2000, estimated(450)), { crossExtent: 100, flow })
    const viewport = { x: 0, y: 450_030, width: 100, height: 286 }
    const existing = queryLinearLayout(state, { viewport })
    const moved = { ...viewport, y: viewport.y + 800 }
    assert.deepEqual(strategy.tryAnchor(state, moved), { ok: true, value: queryLinearLayout(state, { viewport: moved }).anchor })
    let reads = 0
    const measurement = applyLinearMeasurements(state, {
      generation: state.generation,
      measurements: [{ index: existing.placements[0].index, get extent() { reads++; return exact(20) } }],
      anchor: existing.anchor,
    })
    assert.equal(reads, 1)
    const repairedViewport = { ...viewport, y: viewport.y + measurement.scrollDelta.y }
    const next = queryLinearLayout(measurement.state, { viewport: repairedViewport, measurementRepair: measurement.measurementRepair })
    const ordinary = queryLinearLayout(measurement.state, { viewport: repairedViewport })
    assert.deepEqual(next.anchor, ordinary.anchor)
    assert.ok(next.placements.length >= 15 && next.placements.length <= 64)
    assert.equal(next.placements.at(-1).index - next.placements[0].index + 1, next.placements.length)
    const covered = { ...viewport, y: viewport.y + 40, height: 80 }
    assert.deepEqual(strategy.tryAnchor(state, covered), { ok: true, value: queryLinearLayout(state, { viewport: covered }).anchor })
  }
})

test('anchor-only queries preserve fractional track boundaries in both axes and flows', () => {
  const strategy = linearLayoutStrategyFor()
  const extents = createExtentIndex([0.1, 0.2, 0.3, 0.4, 0.5].map(exact))
  for (const flow of ['forward', 'reverse']) {
    for (const axis of ['vertical', 'horizontal']) {
      const state = createLinearLayout(domain(5), extents, { flow, axis, gap: 0.1, crossExtent: 10 })
      for (const offset of [0, 0.3, 0.9, 1.3, 1.4]) {
        const viewport = axis === 'vertical' ? { x: 0, y: offset, width: 10, height: 0.2 }
          : { x: offset, y: 0, width: 0.2, height: 10 }
        assert.deepEqual(strategy.tryAnchor(state, viewport), { ok: true, value: queryLinearLayout(state, { viewport }).anchor })
      }
    }
  }
})

test('linear prefetch budgets every placement when entering from outside the cross axis', () => {
  const extents = createUniformExtentIndex(1000, exact(20))
  for (const axis of ['vertical', 'horizontal']) {
    const state = createLinearLayout(domain(1000), extents, { axis, crossExtent: 100 })
    const viewport = axis === 'vertical' ? { x: 100, y: 20, width: 50, height: 600 }
      : { x: 20, y: 100, width: 600, height: 50 }
    const overscan = axis === 'vertical' ? { left: 20 } : { top: 20 }
    const base = queryLinearLayout(state, { viewport })
    assert.equal(base.placements.length, 0)
    assert.deepEqual(queryLinearLayout(state, { viewport, prefetch: { overscan, maxItems: 4 } }), base)
    const entered = queryLinearLayout(state, { viewport, prefetch: { overscan, maxItems: 30 } })
    assert.equal(entered.placements.length, 30)
  }
})

test('linear prefetch preserves ordinary placement arithmetic at fractional boundaries', () => {
  const state = createLinearLayout(domain(6), createExtentIndex([0, 0.4, 0.3, 0, 0.5, 0.5].map(exact)), { gap: 0.1, crossExtent: 4 })
  const viewport = { x: 0, y: 0.8999999999999999, width: 0.8, height: 0.8 }
  const base = queryLinearLayout(state, { viewport })
  const expanded = queryLinearLayout(state, { viewport, prefetch: { overscan: { top: 0.5 }, maxItems: 4 } })
  assert.ok(expanded.placements.length > base.placements.length)
  assert.deepEqual(expanded.anchor, base.anchor)
  assert.deepEqual(expanded.placements.filter(item => item.visible), base.placements)
})

test('linear cross extent changes are constant-time state transitions with stable no-ops', () => {
  const state = createLinearLayout(
    domain(3),
    createExtentIndex(Array(3).fill(exact(10))),
    { crossExtent: 20 },
  )
  assert.equal(setLinearCrossExtent(state, 20), state)

  const resized = setLinearCrossExtent(state, 80)
  assert.equal(resized.generation, state.generation + 1)
  assert.equal(resized.domain, state.domain)
  assert.equal(resized.extents, state.extents)
  assert.equal(resized.crossExtent, 80)
  const plan = queryLinearLayout(resized, {
    viewport: { x: 0, y: 0, width: 80, height: 30 },
  })
  assert.deepEqual(plan.contentSize, { width: 80, height: 30 })
  assert.deepEqual(plan.placements.map(({ rect }) => rect.width), [80, 80, 80])

  const invalid = trySetLinearCrossExtent(resized, Number.NaN)
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'virtual-layout-geometry-invalid')
})

test('VRT-07: serializable snapshots restore every strategy with identical observations', () => {
  const linear = createLinearLayout(
    domain(4, 'linear'),
    createExtentIndex([exact(10), estimated(20), exact(30), exact(40)], { maxItems: 17 }),
    { gap: 2, crossExtent: 100, flow: 'reverse' },
  )
  roundTrip(
    snapshotLinearLayout(linear),
    restoreLinearLayout,
    (state) => queryLinearLayout(state, { viewport }),
  )

  const masonry = createMasonryLayout(
    domain(5, 'masonry'),
    createExtentIndex([exact(20), exact(10), exact(40), exact(30), exact(15)], { maxItems: 19 }),
    { laneCount: 2, laneExtent: 80, laneGap: 5, itemGap: 3 },
  )
  roundTrip(
    snapshotMasonryLayout(masonry),
    restoreMasonryLayout,
    (state) => queryMasonryLayout(state, { viewport }),
  )

  const spatial = createSpatialLayout([
    { id: 'back', rect: { x: 10, y: 5, width: 50, height: 20 }, zIndex: -1 },
    { id: 'front', rect: { x: 20, y: 10, width: 15, height: 30 }, zIndex: 2 },
  ], { maxItems: 11 })
  roundTrip(
    snapshotSpatialLayout(spatial),
    restoreSpatialLayout,
    (state) => querySpatialLayout(state, { viewport }),
  )

  const grid = createTrackGridLayout(
    createExtentIndex([exact(20), exact(30)], { maxItems: 7 }),
    createExtentIndex([exact(40), exact(50), exact(60)], { maxItems: 9 }),
    [{ id: 'merged', row: 0, column: 1, rowSpan: 2, columnSpan: 2 }],
    { rowGap: 2, columnGap: 3, rowFlow: 'reverse', maxRegions: 8 },
  )
  roundTrip(
    snapshotTrackGridLayout(grid),
    restoreTrackGridLayout,
    (state) => queryTrackGridLayout(state, { viewport }),
  )

  const longID = 'x'.repeat(1_100)
  const resourceAware = createLinearLayout(
    createSequence([longID], { maxItems: 9, maxIDCodeUnits: 1_200 }),
    createExtentIndex([exact(20)]),
    { crossExtent: 100 },
  )
  const resourceSnapshot = snapshotLinearLayout(resourceAware)
  const resourceRestored = restoreLinearLayout(structuredClone(resourceSnapshot))
  assert.equal(resourceSnapshot.schemaVersion, 1)
  assert.equal(resourceSnapshot.kind, 'linear')
  assert.equal(resourceRestored.domain.maxItems, 9)
  assert.equal(resourceRestored.domain.maxIDCodeUnits, 1_200)
  assert.equal(resourceRestored.domain.at(0), longID)

  const invalid = tryRestoreSpatialLayout({
    schemaVersion: 1,
    kind: 'spatial',
    items: [],
    maxItems: 0,
    generation: -1,
  })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'virtual-layout-snapshot-invalid')
})

test('VRT-02, VRT-03: measurements preserve the anchor and reject stale generations', () => {
  const state = createLinearLayout(domain(100), createExtentIndex(Array(100).fill(estimated(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 250, width: 100, height: 100 } })
  const changed = applyLinearMeasurements(state, {
    generation: plan.generation,
    anchor: plan.anchor,
    measurements: [{ index: 0, extent: exact(15) }],
  })
  assert.deepEqual(changed.scrollDelta, { x: 0, y: 5 })
  assert.equal(tryApplyLinearMeasurements(changed.state, { generation: plan.generation, measurements: [] }).ok, false)
})

test('ISSUE-099: unchanged measurements preserve state, generation, and current work', () => {
  const cases = [
    {
      state: createLinearLayout(domain(2, 'linear-noop'), createExtentIndex([exact(10), exact(20)]), { crossExtent: 100 }),
      apply: tryApplyLinearMeasurements,
      noOp: [{ index: 0, extent: exact(10) }],
      changed: [{ index: 1, extent: exact(25) }],
      mixed: [{ index: 0, extent: exact(10) }, { index: 1, extent: exact(25) }],
      knowledgeState: createLinearLayout(domain(1, 'linear-kind'), createExtentIndex([estimated(10)]), { crossExtent: 100 }),
      knowledge: [{ index: 0, extent: exact(10) }],
    },
    {
      state: createMasonryLayout(domain(2, 'masonry-noop'), createExtentIndex([exact(10), exact(20)]), { laneCount: 1, laneExtent: 100 }),
      apply: tryApplyMasonryMeasurements,
      noOp: [{ index: 0, extent: exact(10) }],
      changed: [{ index: 1, extent: exact(25) }],
      mixed: [{ index: 0, extent: exact(10) }, { index: 1, extent: exact(25) }],
      knowledgeState: createMasonryLayout(domain(1, 'masonry-kind'), createExtentIndex([estimated(10)]), { laneCount: 1, laneExtent: 100 }),
      knowledge: [{ index: 0, extent: exact(10) }],
    },
    {
      state: createTrackGridLayout(
        createExtentIndex([exact(10), exact(20)]),
        createExtentIndex([exact(30)]),
        [{ id: 'grid-noop', row: 0, column: 0 }],
      ),
      apply: tryApplyGridMeasurements,
      noOp: [{ axis: 'row', index: 0, extent: exact(10) }],
      changed: [{ axis: 'column', index: 0, extent: exact(35) }],
      mixed: [
        { axis: 'row', index: 0, extent: exact(10) },
        { axis: 'column', index: 0, extent: exact(35) },
      ],
      knowledgeState: createTrackGridLayout(
        createExtentIndex([estimated(10)]),
        createExtentIndex([exact(30)]),
        [{ id: 'grid-kind', row: 0, column: 0 }],
      ),
      knowledge: [{ axis: 'row', index: 0, extent: exact(10) }],
    },
  ]

  for (const fixture of cases) {
    const noOp = fixture.apply(fixture.state, {
      generation: fixture.state.generation,
      measurements: fixture.noOp,
    })
    assert.equal(noOp.ok, true)
    assert.equal(noOp.value.state, fixture.state)
    assert.equal(noOp.value.state.generation, fixture.state.generation)
    assert.deepEqual(noOp.value.scrollDelta, { x: 0, y: 0 })

    const followup = fixture.apply(noOp.value.state, {
      generation: fixture.state.generation,
      measurements: fixture.changed,
    })
    assert.equal(followup.ok, true)
    assert.equal(followup.value.state.generation, fixture.state.generation + 1)

    const mixed = fixture.apply(fixture.state, {
      generation: fixture.state.generation,
      measurements: fixture.mixed,
    })
    assert.equal(mixed.ok, true)
    assert.notEqual(mixed.value.state, fixture.state)
    assert.equal(mixed.value.state.generation, fixture.state.generation + 1)

    const knowledge = fixture.apply(fixture.knowledgeState, {
      generation: fixture.knowledgeState.generation,
      measurements: fixture.knowledge,
    })
    assert.equal(knowledge.ok, true)
    assert.notEqual(knowledge.value.state, fixture.knowledgeState)
    assert.equal(knowledge.value.state.generation, fixture.knowledgeState.generation + 1)
  }
})

test('ISSUE-091: built-in measurements capture one anchor for the full transition', () => {
  const changingBatch = (generation, measurements, first, second) => {
    let reads = 0
    const batch = { generation, measurements }
    Object.defineProperty(batch, 'anchor', {
      enumerable: true,
      get() {
        reads += 1
        return reads === 1 ? first : second
      },
    })
    return { batch, reads: () => reads }
  }
  const point = { x: 0, y: 0 }

  const linear = createLinearLayout(domain(2), createExtentIndex([exact(10), exact(10)]), { crossExtent: 100 })
  const linearBatch = changingBatch(
    linear.generation,
    [{ index: 0, extent: exact(10) }],
    { id: 'item-0', viewportOffset: point },
    { id: 'item-1', viewportOffset: { x: 0, y: 10 } },
  )
  const linearResult = tryApplyLinearMeasurements(linear, linearBatch.batch)
  assert.equal(linearResult.ok, true)
  assert.equal(linearBatch.reads(), 1)
  assert.deepEqual(linearResult.value.scrollDelta, { x: 0, y: 0 })

  const masonry = createMasonryLayout(domain(2), createExtentIndex([exact(10), exact(10)]), { laneCount: 1, laneExtent: 100 })
  const masonryBatch = changingBatch(
    masonry.generation,
    [{ index: 0, extent: exact(10) }],
    { id: 'item-0', viewportOffset: point },
    { id: 'item-1', viewportOffset: { x: 0, y: 10 } },
  )
  const masonryResult = tryApplyMasonryMeasurements(masonry, masonryBatch.batch)
  assert.equal(masonryResult.ok, true)
  assert.equal(masonryBatch.reads(), 1)
  assert.deepEqual(masonryResult.value.scrollDelta, { x: 0, y: 0 })

  const grid = createTrackGridLayout(
    createExtentIndex([exact(10), exact(10)]),
    createExtentIndex([exact(10)]),
    [{ id: 'a', row: 0, column: 0 }, { id: 'b', row: 1, column: 0 }],
  )
  const gridBatch = changingBatch(
    grid.generation,
    [{ axis: 'row', index: 0, extent: exact(10) }],
    { id: 'a', viewportOffset: point },
    { id: 'b', viewportOffset: { x: 0, y: 10 } },
  )
  const gridResult = tryApplyGridMeasurements(grid, gridBatch.batch)
  assert.equal(gridResult.ok, true)
  assert.equal(gridBatch.reads(), 1)
  assert.deepEqual(gridResult.value.scrollDelta, { x: 0, y: 0 })

  const spatial = createSpatialLayout([
    { id: 'a', rect: { x: 0, y: 0, width: 10, height: 10 } },
    { id: 'b', rect: { x: 0, y: 20, width: 10, height: 10 } },
  ])
  const spatialBatch = changingBatch(
    spatial.generation,
    [{ id: 'b', rect: { x: 0, y: 20, width: 20, height: 10 } }],
    { id: 'a', viewportOffset: point },
    { id: 'b', viewportOffset: { x: 0, y: 20 } },
  )
  const spatialResult = tryApplySpatialMeasurements(spatial, spatialBatch.batch)
  assert.equal(spatialResult.ok, true)
  assert.equal(spatialBatch.reads(), 1)
  assert.deepEqual(spatialResult.value.scrollDelta, { x: 0, y: 0 })
})

test('VRT-04: sequence patches preserve surviving viewport anchors', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 50, width: 100, height: 30 } })
  const changed = applyLinearPatch(state, {
    patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['inserted'] },
    insertedExtents: [exact(20)],
  }, plan.anchor)
  assert.equal(changed.state.domain.at(0), 'inserted')
  assert.deepEqual(changed.scrollDelta, { x: 0, y: 20 })
})

test('VRT-04: deleting the active anchor preserves the next surviving row', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 50, width: 100, height: 30 } })
  assert.equal(plan.anchor.id, 'item-5')
  const changed = applyLinearPatch(state, {
    patch: { type: 'splice', index: 5, deleteCount: 1, inserted: [] },
  }, plan.anchor)
  assert.deepEqual(changed.scrollDelta, { x: 0, y: -10 })
  assert.equal(changed.state.domain.at(5), 'item-6')
})

test('VRT-04: entries that replace the active anchor leave the viewport at its offset from the entry above', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 50, width: 100, height: 30 } })
  assert.equal(plan.anchor.id, 'item-5')
  const replaced = applyLinearPatch(state, {
    patch: { type: 'splice', index: 5, deleteCount: 1, inserted: ['new-a', 'new-b'] },
    insertedExtents: [estimated(15), estimated(15)],
  }, plan.anchor)
  assert.deepEqual(replaced.scrollDelta, { x: 0, y: 0 }, 'content that fills the anchor slot is not content before the viewport')
  const first = queryLinearLayout(state, { viewport: { x: 0, y: 0, width: 100, height: 30 } })
  assert.equal(first.anchor.id, 'item-0')
  const atStart = applyLinearPatch(state, {
    patch: { type: 'splice', index: 0, deleteCount: 2, inserted: ['new-a', 'new-b', 'new-c'] },
    insertedExtents: [estimated(40), estimated(40), estimated(40)],
  }, first.anchor)
  assert.deepEqual(atStart.scrollDelta, { x: 0, y: 0 }, 'a viewport at the start stays there')
  // Replacing the whole domain: the survivors keep their identity, the entry above moves, and that is compensated.
  const ids = [...state.domain.ids]
  const rebuilt = applyLinearPatch(state, {
    patch: { type: 'splice', index: 0, deleteCount: 10, inserted: [...ids.slice(0, 5), 'added-before-anchor', ...ids.slice(5)] },
    insertedExtents: [...Array(5).fill(exact(10)), exact(30), ...Array(5).fill(exact(10))],
  }, plan.anchor)
  assert.deepEqual(rebuilt.scrollDelta, { x: 0, y: 30 }, 'content inserted above the anchor still moves the viewport')
  const dissolved = applyLinearPatch(state, {
    patch: { type: 'splice', index: 0, deleteCount: 10, inserted: [...ids.slice(0, 4), 'new-b', 'new-a', ...ids.slice(6)] },
    insertedExtents: [...Array(4).fill(exact(10)), exact(30), exact(25), ...Array(4).fill(exact(10))],
  }, plan.anchor)
  assert.deepEqual(dissolved.scrollDelta, { x: 0, y: 0 }, 'a replaced anchor follows the entry above, which did not move')
})

test('VRT-04: a reverse flow follows the entry that lies physically above the replaced anchor', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100, flow: 'reverse' })
  const replace = (viewport, index, deleteCount = 1) => {
    const plan = queryLinearLayout(state, { viewport: { x: 0, width: 100, height: 30, ...viewport } })
    const inserted = ['new-a', 'new-b']
    return { plan, changed: applyLinearPatch(state, {
      patch: { type: 'splice', index, deleteCount, inserted },
      insertedExtents: [estimated(15), estimated(15)],
    }, plan.anchor) }
  }
  // Item 0 is the bottom entry, so the entry above a slot has the higher index and the anchor is the topmost one.
  const middle = replace({ y: 50 }, 4)
  assert.equal(middle.plan.anchor.id, 'item-4')
  assert.deepEqual(middle.changed.scrollDelta, { x: 0, y: 0 }, 'the entry above the slot stays')
  const bottom = replace({ y: 90, height: 10 }, 0)
  assert.equal(bottom.plan.anchor.id, 'item-0')
  assert.deepEqual(bottom.changed.scrollDelta, { x: 0, y: 0 })
  const top = replace({ y: 0 }, 9)
  assert.equal(top.plan.anchor.id, 'item-9')
  assert.deepEqual(top.changed.scrollDelta, { x: 0, y: 0 }, 'with no entry above the slot nothing is corrected')
  const removed = applyLinearPatch(state, { patch: { type: 'splice', index: 4, deleteCount: 1, inserted: [] } }, middle.plan.anchor)
  assert.deepEqual(removed.scrollDelta, { x: 0, y: 0 }, 'a plain removal keeps following the entry after the anchor, which is above it')
  assert.equal(removed.anchor.id, 'item-5', 'the result names the entry the delta was measured against')
  assert.equal(middle.changed.anchor.id, 'item-5', 'a replacement names the entry above its slot')
  assert.deepEqual(middle.changed.anchor.viewportOffset, { x: 0, y: -10 }, 'with its own offset in the viewport')
  assert.equal(top.changed.anchor, null, 'with no entry above the slot there is none to name')
  const removedAbove = applyLinearPatch(state, {
    patch: { type: 'splice', index: 4, deleteCount: 3, inserted: ['x'] }, insertedExtents: [exact(10)],
  }, middle.plan.anchor)
  assert.deepEqual(removedAbove.scrollDelta, { x: 0, y: 0 }, 'removals above the anchor in the same splice are not told apart from the replacement')
  const horizontal = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100, axis: 'horizontal', flow: 'reverse' })
  const sideways = queryLinearLayout(horizontal, { viewport: { x: 50, y: 0, width: 30, height: 100 } })
  assert.equal(sideways.anchor.id, 'item-4')
  assert.deepEqual(applyLinearPatch(horizontal, {
    patch: { type: 'splice', index: 4, deleteCount: 1, inserted: ['new-a', 'new-b'] },
    insertedExtents: [estimated(15), estimated(15)],
  }, sideways.anchor).scrollDelta, { x: 0, y: 0 })
})

test('VRT-04: a patch names the anchor only when it replaced the one it was given', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 50, width: 100, height: 30 } })
  const kept = applyLinearPatch(state, { patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['new'] }, insertedExtents: [exact(10)] }, plan.anchor)
  assert.equal('anchor' in kept, false)
  const replaced = applyLinearPatch(state, { patch: { type: 'splice', index: 5, deleteCount: 1, inserted: ['new'] }, insertedExtents: [exact(10)] }, plan.anchor)
  assert.equal(replaced.anchor.id, 'item-4')
  assert.deepEqual(replaced.anchor.viewportOffset, { x: 0, y: -10 }, 'the survivor carries its own offset in the viewport, not the replaced anchor\'s')
  const unanchored = applyLinearPatch(state, { patch: { type: 'splice', index: 5, deleteCount: 1, inserted: ['new'] }, insertedExtents: [exact(10)] })
  assert.equal('anchor' in unanchored, false)
})

test('VRT-04: a horizontal layout keeps its offset from the entry before a replaced anchor', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100, axis: 'horizontal' })
  const plan = queryLinearLayout(state, { viewport: { x: 50, y: 0, width: 30, height: 100 } })
  assert.equal(plan.anchor.id, 'item-5')
  const changed = applyLinearPatch(state, {
    patch: { type: 'splice', index: 5, deleteCount: 1, inserted: ['new-a', 'new-b'] },
    insertedExtents: [estimated(15), estimated(15)],
  }, plan.anchor)
  assert.deepEqual(changed.scrollDelta, { x: 0, y: 0 })
  assert.equal(changed.anchor.id, 'item-4')
  assert.deepEqual(changed.anchor.viewportOffset, { x: -10, y: 0 }, 'the survivor carries its own offset along the axis')
})

test('VRT-04: removals between the entry above and the anchor are not told apart from the replacement', () => {
  const state = createLinearLayout(domain(10), createExtentIndex(Array(10).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 50, width: 100, height: 30 } })
  const changed = applyLinearPatch(state, {
    patch: { type: 'splice', index: 3, deleteCount: 3, inserted: ['x'] },
    insertedExtents: [exact(10)],
  }, plan.anchor)
  assert.deepEqual(changed.scrollDelta, { x: 0, y: 0 }, 'the list below the slot moves up into the viewport')
})

test('VRT-05: target scrolling returns an explicit two-dimensional offset', () => {
  const state = createLinearLayout(domain(20), createExtentIndex(Array(20).fill(exact(10))), { crossExtent: 100 })
  assert.deepEqual(linearScrollTarget(state, 'item-15', { x: 0, y: 0, width: 100, height: 50 }, 'center'), { x: 0, y: 130 })
})

test('ISSUE-084: built-in scroll targets share the query viewport geometry boundary', () => {
  const linear = createLinearLayout(domain(1), createExtentIndex([exact(10)]), { crossExtent: 10 })
  const masonry = createMasonryLayout(domain(1), createExtentIndex([exact(10)]), { laneCount: 1, laneExtent: 10 })
  const spatial = createSpatialLayout([{ id: 'spatial', rect: { x: 0, y: 0, width: 10, height: 10 } }])
  const grid = createTrackGridLayout(
    createExtentIndex([exact(10)]),
    createExtentIndex([exact(10)]),
    [{ id: 'cell', row: 0, column: 0 }],
  )
  const invalidViewports = [
    { x: Number.NaN, y: 0, width: 10, height: 10 },
    { x: 0, y: 0, width: 10, height: -1 },
  ]
  const direct = [
    (viewport) => tryLinearScrollTarget(linear, 'item-0', viewport),
    (viewport) => tryMasonryScrollTarget(masonry, 'item-0', viewport),
    (viewport) => trySpatialScrollTarget(spatial, 'spatial', viewport),
    (viewport) => tryTrackGridScrollTarget(grid, 'cell', viewport),
  ]
  for (const viewport of invalidViewports) {
    for (const invoke of direct) {
      const result = invoke(viewport)
      assert.equal(result.ok, false)
      assert.equal(result.error.code, 'virtual-layout-geometry-invalid')
    }
    const strategyResult = linearLayoutStrategyFor().tryScrollTarget(linear, 'item-0', viewport)
    assert.equal(strategyResult.ok, false)
    assert.equal(strategyResult.error.code, 'virtual-layout-geometry-invalid')
  }

  const validViewport = { x: 0, y: 0, width: 10, height: 10 }
  for (const invoke of direct) {
    const result = invoke(validViewport)
    assert.equal(result.ok, true)
    assert.equal(Number.isFinite(result.value.x) && Number.isFinite(result.value.y), true)
  }
})

test('ISSUE-079: linear layouts only consume finite canonical extent aggregates', () => {
  const halfMaximum = Number.MAX_VALUE / 2
  const state = createLinearLayout(
    domain(2),
    createExtentIndex([exact(halfMaximum), exact(halfMaximum)]),
    { crossExtent: 100 },
  )
  const viewport = { x: 0, y: 0, width: 100, height: 50 }
  const plan = queryLinearLayout(state, { viewport })
  assert.equal(Number.isFinite(plan.contentSize.height), true)
  const target = linearScrollTarget(state, 'item-1', viewport, 'end')
  assert.equal(Number.isFinite(target.y), true)
})

test('ISSUE-081: finite gaps cannot publish non-finite Linear or Track Grid geometry', () => {
  const extents = createExtentIndex([exact(1), exact(1), exact(1)])
  const linear = tryCreateLinearLayout(domain(3), extents, { gap: 1e308, crossExtent: 10 })
  assert.equal(linear.ok, false)
  assert.equal(linear.error.code, 'virtual-layout-geometry-invalid')

  const grid = tryCreateTrackGridLayout(extents, createExtentIndex([exact(1)]), [], { rowGap: 1e308 })
  assert.equal(grid.ok, false)
  assert.equal(grid.error.code, 'virtual-layout-geometry-invalid')

  const boundaryGap = Number.MAX_VALUE / 2
  const boundaryLinear = tryCreateLinearLayout(domain(3), extents, { gap: boundaryGap, crossExtent: 10 })
  assert.equal(boundaryLinear.ok, true)
  const linearPlan = queryLinearLayout(boundaryLinear.value, { viewport: { x: 0, y: 0, width: 10, height: 1 } })
  assert.equal(Number.isFinite(linearPlan.contentSize.height), true)

  const boundaryGrid = tryCreateTrackGridLayout(extents, createExtentIndex([exact(1)]), [], { rowGap: boundaryGap })
  assert.equal(boundaryGrid.ok, true)
  const gridPlan = queryTrackGridLayout(boundaryGrid.value, { viewport: { x: 0, y: 0, width: 1, height: 1 } })
  assert.equal(Number.isFinite(gridPlan.contentSize.height), true)
})

test('VRT-06: data loading remains a generation-bound collection-window concern', () => {
  const state = createLinearLayout(domain(100), createExtentIndex(Array(100).fill(exact(10))), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 500, width: 100, height: 50 }, overscan: 20 })
  const collection = createCollectionWindowState({ start: 50, size: 5, total: 100 })
  assert.deepEqual(collectionWindowEventForLinearPlan(plan, collection, domain(5, 'loaded')), { ok: true, value: { type: 'request-window', direction: 'after', anchor: 'loaded-4' } })

  const above = queryLinearLayout(state, { viewport: { x: 0, y: 100, width: 100, height: 50 }, overscan: 20 })
  assert.deepEqual(collectionWindowEventForLinearPlan(above, collection, domain(5, 'loaded')), { ok: true, value: { type: 'request-window', direction: 'before', anchor: 'loaded-0' } })
  const pending = { ...collection, pending: { direction: 'before', anchor: 'loaded-0' } }
  assert.deepEqual(collectionWindowEventForLinearPlan(above, pending, domain(5, 'loaded')), { ok: true, value: null })
})

test('VRT-06: a collection of unknown length asks for more at the end of what it has', () => {
  const state = createLinearLayout(domain(20), createExtentIndex(Array(20).fill(exact(10))), { crossExtent: 100 })
  const collection = createCollectionWindowState({ start: 0, size: 20, total: null })
  const at = (y) => collectionWindowEventForLinearPlan(queryLinearLayout(state, { viewport: { x: 0, y, width: 100, height: 50 } }), collection, domain(20)).value
  assert.equal(at(0), null)
  assert.deepEqual(at(150), { type: 'request-window', direction: 'after', anchor: 'item-19' })
  const nothing = createLinearLayout(domain(0), createExtentIndex([]), { crossExtent: 100 })
  const plan = queryLinearLayout(nothing, { viewport: { x: 0, y: 0, width: 100, height: 50 } })
  const empty = (total) => collectionWindowEventForLinearPlan(plan, createCollectionWindowState({ start: 0, size: 0, total }), domain(0)).value
  assert.deepEqual(empty(null), { type: 'request-window', direction: 'after', anchor: null })
  assert.equal(empty(0), null)
})

test('ISSUE-080: non-zero-gap track ranges preserve full safe-integer cardinalities', () => {
  const sizes = [2 ** 32 - 1, 2 ** 32, 2 ** 32 + 1]
  for (const size of sizes) {
    const rows = createUniformExtentIndex(size, exact(1), { maxItems: size })
    const columns = createUniformExtentIndex(1, exact(1), { maxItems: 1 })
    const state = createTrackGridLayout(rows, columns, [], { rowGap: 1 })
    const first = queryTrackGridLayout(state, { viewport: { x: 0, y: 0, width: 1, height: 1 } })
    assert.deepEqual(first.rowRange, { start: 0, end: 1 })

    const tailStart = 2 * (size - 1)
    const tail = queryTrackGridLayout(state, { viewport: { x: 0, y: tailStart, width: 1, height: 1 } })
    assert.deepEqual(tail.rowRange, { start: size - 1, end: size })
  }

  const size = 2 ** 40 + 1
  const source = createUniformExtentIndex(size, exact(1), { maxItems: size })
  let offsetReads = 0
  let extentReads = 0
  const counted = {
    size: source.size,
    totalExtent: source.totalExtent,
    offsetAt(index) { offsetReads += 1; return source.offsetAt(index) },
    extentAt(index) { extentReads += 1; return source.extentAt(index) },
  }
  const tailStart = 2 * (size - 1)
  assert.deepEqual(trackRange(counted, 1, 'forward', tailStart, tailStart + 1), { start: size - 1, end: size })
  const stepCeiling = Math.ceil(Math.log2(size)) + 1
  assert.ok(offsetReads <= stepCeiling * 2, `${offsetReads} offsets for ${stepCeiling} steps`)
  // One more for the item that starts on the far edge, which is there when it has no extent.
  assert.ok(extentReads <= stepCeiling + 1, `${extentReads} extents for ${stepCeiling} steps`)
})

test('VRT-01: items without extent are placed on the edges of the viewport too', () => {
  const zero = { kind: 'unknown', fallback: 0 }
  const viewport = { x: 0, y: 0, width: 100, height: 40 }
  const ids = (plan) => plan.placements.map(({ id }) => id)
  for (const gap of [0, 4]) {
    const hidden = createLinearLayout(domain(3), createExtentIndex([zero, zero, zero]), { gap, crossExtent: 100 })
    assert.deepEqual(ids(queryLinearLayout(hidden, { viewport })), ['item-0', 'item-1', 'item-2'], `gap ${gap}`)
    const lanes = createMasonryLayout(domain(4), createExtentIndex([zero, zero, zero, zero]), { laneCount: 2, laneExtent: 50, itemGap: gap })
    assert.deepEqual(ids(queryMasonryLayout(lanes, { viewport })).sort(), ['item-0', 'item-1', 'item-2', 'item-3'], `lanes, gap ${gap}`)
  }
  const mixed = createLinearLayout(domain(5), createExtentIndex([exact(40), zero, exact(40), zero, exact(40)]), { crossExtent: 100 })
  assert.deepEqual(ids(queryLinearLayout(mixed, { viewport })), ['item-0', 'item-1'], 'an item with an extent only touches the edge')
  assert.deepEqual(ids(queryLinearLayout(mixed, { viewport: { ...viewport, y: 40 } })), ['item-1', 'item-2', 'item-3'])
  const unmeasured = createLinearLayout(domain(3), createExtentIndex([exact(20), exact(20), exact(20)]))
  assert.deepEqual(ids(queryLinearLayout(unmeasured, { viewport })), ['item-0', 'item-1'], 'a width nobody has given yet hides nothing')
})

test('VRT-04: a patch without a change keeps the state', () => {
  const extents = createExtentIndex([exact(10), exact(20)])
  const linear = createLinearLayout(domain(2), extents, { crossExtent: 100 })
  const lanes = createMasonryLayout(domain(2), extents, { laneCount: 1, laneExtent: 100 })
  const dense = createDenseTrackGridLayout(extents, createExtentIndex([exact(30)]), domain(2).ids)
  for (const patch of [
    { type: 'splice', index: 1, deleteCount: 0, inserted: [] },
    { type: 'move', from: 1, to: 1, count: 1 },
  ]) {
    assert.equal(applyLinearPatch(linear, { patch }).state, linear)
    assert.equal(applyMasonryMutation(lanes, { type: 'items', patch }).state, lanes)
    assert.equal(applyTrackGridMutation(dense, { type: 'patch-dense-regions', patch }).state, dense)
  }
})

test('VRT-04: a moved item takes its own height along', () => {
  const heights = [10, 20, 30, 40, 50]
  const state = createLinearLayout(domain(5), createExtentIndex(heights.map(exact)), { crossExtent: 100 })
  const plan = queryLinearLayout(state, { viewport: { x: 0, y: 60, width: 100, height: 30 } })
  assert.equal(plan.anchor.id, 'item-3')
  const moved = applyLinearPatch(state, { patch: { type: 'move', from: 0, to: 4, count: 1 } }, plan.anchor)
  const order = ['item-1', 'item-2', 'item-3', 'item-4', 'item-0']
  assert.deepEqual(moved.state.domain.ids, order)
  assert.deepEqual(order.map((_, index) => moved.state.extents.extentAt(index)), [20, 30, 40, 50, 10].map(exact))
  assert.deepEqual(moved.scrollDelta, { x: 0, y: -10 }, 'the ten pixels before the anchor went behind it')
})

test('VRT-07: a dense grid is dense again after a snapshot', () => {
  const state = createDenseTrackGridLayout(createExtentIndex([exact(10), exact(20)]), createExtentIndex([exact(30), exact(30)]), domain(4).ids)
  const snapshot = structuredClone(snapshotTrackGridLayout(state))
  const restored = restoreTrackGridLayout(snapshot)
  const viewport = { x: 0, y: 0, width: 60, height: 30 }
  assert.deepEqual(queryTrackGridLayout(restored, { viewport }), queryTrackGridLayout(state, { viewport }))
  const patch = { type: 'splice', index: 0, deleteCount: 1, inserted: [] }
  assert.deepEqual(
    queryTrackGridLayout(applyTrackGridMutation(restored, { type: 'patch-dense-regions', patch }).state, { viewport }).placements,
    queryTrackGridLayout(applyTrackGridMutation(state, { type: 'patch-dense-regions', patch }).state, { viewport }).placements,
  )
  assert.throws(() => restoreTrackGridLayout({ ...snapshot, regions: [...snapshot.regions].reverse() }))
  const sparse = createTrackGridLayout(createExtentIndex([exact(10)]), createExtentIndex([exact(30)]), [{ id: 'only', row: 0, column: 0 }])
  assert.equal('dense' in snapshotTrackGridLayout(sparse), false)
})

test('VRT-02, VRT-04: input of another shape is refused with a typed error', () => {
  const extents = createExtentIndex([exact(10)])
  const states = [
    [createLinearLayout(domain(1), extents, { crossExtent: 10 }), linearLayoutStrategyFor(), [{}, { patch: {} }, { patch: { type: 'splice', index: 0, deleteCount: 0 } }, { patch: { type: 'splice', index: 0, deleteCount: 0, inserted: [] }, insertedExtents: 3 }]],
    [createMasonryLayout(domain(1), extents, { laneCount: 1, laneExtent: 10 }), masonryLayoutStrategy, [{ type: 'items' }, { type: 'items', patch: null }, { type: 'replace-extents' }]],
    [createTrackGridLayout(extents, extents, [{ id: 'a', row: 0, column: 0 }]), trackGridLayoutStrategy, [{ type: 'replace-regions' }, { type: 'replace-regions', regions: [null] }, { type: 'splice-tracks', axis: 'row', index: 0, deleteCount: 0 }, { type: 'splice-tracks', axis: 'rows', index: 0, deleteCount: 0, inserted: [] }]],
    [createDenseTrackGridLayout(extents, extents, ['a']), trackGridLayoutStrategy, [{ type: 'patch-dense-regions' }, { type: 'reconfigure-dense', rowPatch: { index: 0, deleteCount: 0 } }, { type: 'reconfigure-dense', regionPatch: 4 }]],
    [createPartitionedTrackGridLayout([{ id: 'r', partition: 'center', extent: exact(10) }], [{ id: 'c', partition: 'center', extent: exact(10) }], []), partitionedTrackGridLayoutStrategy, [{ type: 'replace-regions' }, { type: 'replace-row-tracks', tracks: [null] }]],
    [createSpatialLayout([{ id: 'a', rect: { x: 0, y: 0, width: 1, height: 1 } }]), spatialLayoutStrategy, [{ type: 'replace' }, { type: 'patch' }, { type: 'update', upsert: 1 }]],
  ]
  for (const [state, strategy, mutations] of states) {
    for (const mutation of [null, undefined, ...mutations]) {
      const result = strategy.tryMutate(state, { mutation })
      assert.equal(result.ok, false, `${strategy.kind} ${JSON.stringify(mutation)}`)
      assert.equal(result.error.code, 'virtual-layout-mutation-invalid', `${strategy.kind} ${JSON.stringify(mutation)}`)
    }
    for (const batch of [null, {}, { generation: 0 }, { generation: 0, measurements: 1 }, { generation: 0, measurements: [null] }]) {
      const result = strategy.tryMeasure(state, batch)
      assert.equal(result.ok, false, `${strategy.kind} ${JSON.stringify(batch)}`)
      assert.equal(result.error.class, 'transition-rejection')
    }
    const viewport = { x: 0, y: 0, width: 5, height: 5 }
    for (const alignment of [null, 'middle', 1]) {
      assert.equal(strategy.tryScrollTarget(state, 'a', viewport, alignment).error?.code, 'virtual-layout-scroll-target-invalid', `${strategy.kind} ${alignment}`)
    }
  }
  const rect = { x: 0, y: 0, width: 2, height: 2 }
  const twice = tryApplySpatialMeasurements(states[5][0], { generation: 0, measurements: [{ id: 'a', rect }, { id: 'a', rect }] })
  assert.equal(twice.error?.code, 'virtual-layout-measurement-invalid', 'one measurement for each item')
})

test('VRT-01, VRT-05: sparse track grids project merged, reversed, two-dimensional regions', () => {
  const grid = createTrackGridLayout(
    createExtentIndex([exact(20), exact(30), exact(40)]),
    createExtentIndex([exact(50), exact(60), exact(70)]),
    [
      { id: 'title', row: 0, column: 0, columnSpan: 2 },
      { id: 'value', row: 2, column: 2 },
    ],
    { rowGap: 2, columnGap: 3, rowFlow: 'reverse' },
  )
  assert.deepEqual(trackGridRegionRect(grid, 'title'), { x: 0, y: 74, width: 113, height: 20 })
  const plan = queryTrackGridLayout(grid, { viewport: { x: 40, y: 0, width: 100, height: 100 } })
  assert.deepEqual(plan.rowRange, { start: 0, end: 3 })
  assert.deepEqual(plan.placements.map(({ id }) => id), ['title', 'value'])
})

test('VRT-02, VRT-03, VRT-04: grid measurements and track splices preserve explicit anchors', () => {
  const grid = createTrackGridLayout(
    createExtentIndex([exact(20), estimated(20), exact(20)]),
    createExtentIndex([exact(50)]),
    [{ id: 'anchor', row: 2, column: 0 }],
  )
  const measured = applyGridMeasurements(grid, {
    generation: 0,
    anchor: { id: 'anchor', viewportOffset: { x: 0, y: 0 } },
    measurements: [{ axis: 'row', index: 0, extent: exact(30) }],
  })
  assert.deepEqual(measured.scrollDelta, { x: 0, y: 10 })
  const inserted = applyTrackGridMutation(measured.state, {
    type: 'splice-tracks', axis: 'row', index: 0, deleteCount: 0, inserted: [exact(5)],
  }, { id: 'anchor', viewportOffset: { x: 0, y: 0 } })
  assert.deepEqual(trackGridRegionRect(inserted.state, 'anchor'), { x: 0, y: 55, width: 50, height: 20 })
  assert.deepEqual(inserted.scrollDelta, { x: 0, y: 5 })
})

test('VRT-01, VRT-05: masonry queries balanced lanes across axes and reverse flow', () => {
  const masonry = createMasonryLayout(
    domain(4),
    createExtentIndex([exact(40), exact(20), exact(30), exact(50)]),
    { laneCount: 2, laneExtent: 100, laneGap: 10, itemGap: 5, flow: 'reverse' },
  )
  assert.deepEqual(masonryRectAt(masonry, 'item-0'), { x: 0, y: 55, width: 100, height: 40 })
  assert.deepEqual(masonryRectAt(masonry, 'item-3'), { x: 0, y: 0, width: 100, height: 50 })
  assert.deepEqual(queryMasonryLayout(masonry, { viewport: { x: 105, y: 0, width: 105, height: 60 } }).placements.map(({ id }) => id), ['item-2'])
})

test('ISSUE-090: masonry repair starts from the extent snapshot actually committed', () => {
  const masonry = createMasonryLayout(
    domain(3),
    createExtentIndex([exact(10), exact(10), exact(10)]),
    { laneCount: 1, laneExtent: 100 },
  )
  let indexReads = 0
  let extentReads = 0
  const measured = tryApplyMasonryMeasurements(masonry, {
    generation: masonry.generation,
    measurements: [{
      get index() { indexReads += 1; return indexReads === 1 ? 0 : 2 },
      get extent() { extentReads += 1; return extentReads === 1 ? exact(30) : exact(10) },
    }],
  })
  assert.equal(measured.ok, true)
  assert.deepEqual([indexReads, extentReads], [1, 1])
  assert.deepEqual(measured.value.state.extents.extentAt(0), exact(30))
  assert.deepEqual(masonryRectAt(measured.value.state, 'item-1'), { x: 0, y: 30, width: 100, height: 10 })
  assert.deepEqual(masonryRectAt(measured.value.state, 'item-2'), { x: 0, y: 40, width: 100, height: 10 })

  const unreadable = tryApplyMasonryMeasurements(masonry, {
    generation: masonry.generation,
    measurements: [{
      get index() { throw new Error('index getter failed') },
      extent: exact(20),
    }],
  })
  assert.equal(unreadable.ok, false)
  assert.equal(unreadable.error.code, 'extent-index-update-invalid')
})

test('VRT-02, VRT-03, VRT-04: masonry measurements and responsive geometry preserve anchors', () => {
  const masonry = createMasonryLayout(
    domain(4),
    createExtentIndex([exact(40), estimated(20), exact(30), exact(50)]),
    { laneCount: 2, laneExtent: 100, itemGap: 5 },
  )
  const measured = applyMasonryMeasurements(masonry, {
    generation: 0,
    anchor: { id: 'item-3', viewportOffset: { x: 0, y: 0 } },
    measurements: [{ index: 1, extent: exact(60) }],
  })
  assert.deepEqual(measured.scrollDelta, { x: 100, y: 20 })
  const responsive = applyMasonryMutation(measured.state, {
    type: 'geometry', laneCount: 1, laneExtent: 200,
  }, { id: 'item-3', viewportOffset: { x: 0, y: 0 } })
  assert.deepEqual(masonryRectAt(responsive.state, 'item-3'), { x: 0, y: 145, width: 200, height: 50 })
})

test('VRT-01, VRT-05: spatial BVH queries overlapping regions in deterministic paint order', () => {
  const spatial = createSpatialLayout([
    { id: 'back', rect: { x: 0, y: 0, width: 100, height: 100 }, zIndex: 2 },
    { id: 'front', rect: { x: 50, y: 50, width: 20, height: 20 }, zIndex: 1 },
    { id: 'far', rect: { x: 1_000, y: 1_000, width: 50, height: 50 } },
  ])
  const plan = querySpatialLayout(spatial, { viewport: { x: 40, y: 40, width: 40, height: 40 } })
  assert.deepEqual(plan.placements.map(({ id }) => id), ['front', 'back'])
  assert.deepEqual(plan.contentSize, { width: 1_050, height: 1_050 })
})

test('VRT-02, VRT-03, VRT-04: spatial measurement and updates preserve identity anchors', () => {
  const spatial = createSpatialLayout([
    { id: 'anchor', rect: { x: 10, y: 20, width: 40, height: 40 } },
    { id: 'remove', rect: { x: 100, y: 100, width: 20, height: 20 } },
  ])
  const measured = applySpatialMeasurements(spatial, {
    generation: 0,
    anchor: { id: 'anchor', viewportOffset: { x: 0, y: 0 } },
    measurements: [{ id: 'anchor', rect: { x: 15, y: 30, width: 50, height: 60 } }],
  })
  assert.deepEqual(measured.scrollDelta, { x: 5, y: 10 })
  const updated = applySpatialMutation(measured.state, {
    type: 'update',
    remove: ['remove'],
    upsert: [{ id: 'added', rect: { x: 200, y: 300, width: 10, height: 10 } }],
  })
  assert.deepEqual(updated.state.domain.ids, ['anchor', 'added'])
  assert.deepEqual(spatialRectAt(updated.state, 'added'), { x: 200, y: 300, width: 10, height: 10 })
})
