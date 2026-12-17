import { readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { createSequence, tryApplySequencePatch } from '@sectile/core/sequence'
import { createExtentIndex, createUniformExtentIndex } from '@sectile/virtual/extent-index'
import { applyLinearMeasurements, createLinearLayout, queryLinearLayout, queryLinearWindow } from '@sectile/virtual/linear-layout'
import { applyMasonryMeasurements, applyMasonryMutation, createMasonryLayout, queryMasonryLayout } from '@sectile/virtual/masonry-layout'
import { applyPartitionedTrackGridMeasurements, applyPartitionedTrackGridMutation, createPartitionedTrackGridLayout, queryPartitionedTrackGridLayout } from '@sectile/virtual/partitioned-track-grid-layout'
import { applySpatialMeasurements, applySpatialMutation, createSpatialLayout, querySpatialLayout } from '@sectile/virtual/spatial-layout'
import { applyGridMeasurements, applyTrackGridMutation, createTrackGridLayout, queryTrackGridLayout } from '@sectile/virtual/track-grid-layout'

globalThis.OffscreenCanvas ??= class OffscreenCanvas {
  getContext() {
    return {
      font: '',
      measureText(text) {
        let width = 0
        for (const character of text) width += character.codePointAt(0) > 0x2fff ? 16 : 8
        return { width }
      },
    }
  }
}

const { layout, prepare } = await import('@chenglou/pretext')
// Label results with the same dependency pin used to run them.
const pretextVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).devDependencies['@chenglou/pretext']
const exact = (value) => Object.freeze({ kind: 'exact', value })
const estimated = (value) => Object.freeze({ kind: 'estimated', value })
const prepared = Array.from({ length: 32 }, (_, index) =>
  prepare(`Variable row ${index}: fast text layout with content-dependent wrapping.`, '16px system-ui'))

let sink = 0

function measure(iterations, operation) {
  for (let iteration = 0; iteration < Math.min(iterations, 10_000); iteration += 1) operation(iteration)
  const samples = []
  for (let sample = 0; sample < 7; sample += 1) {
    const startedAt = performance.now()
    for (let iteration = 0; iteration < iterations; iteration += 1) operation(iteration)
    samples.push(((performance.now() - startedAt) * 1_000) / iterations)
  }
  samples.sort((left, right) => left - right)
  return Number(samples[Math.floor(samples.length / 2)].toFixed(3))
}

function measureColdMilliseconds(operation) {
  const samples = []
  for (let sample = 0; sample < 5; sample += 1) {
    const startedAt = performance.now()
    sink += operation(sample)
    samples.push(performance.now() - startedAt)
  }
  samples.sort((left, right) => left - right)
  return Number(samples[2].toFixed(3))
}

const pretextLayoutUs = measure(300_000, (iteration) => {
  sink += layout(prepared[iteration & 31], 240 + (iteration & 15), 20).height
})

const measurements = {}
for (const size of [100_000, 1_000_000]) {
  const initial = Array(size).fill(estimated(44))
  let index = createExtentIndex(initial)
  const lookupUs = measure(100_000, (iteration) => {
    const item = (iteration * 104_729) % size
    const offset = index.offsetAt(item)
    sink += offset === null ? 0 : index.indexAtOffset(offset) ?? 0
  })
  const updates = Array.from({ length: 32 }, (_, item) => ({
    index: Math.floor(((item + 1) * size) / 33),
    extent: exact(36 + (item & 15)),
  }))
  const updateVariants = Array.from({ length: 16 }, (_, variant) => updates.map((update) => ({
    index: update.index,
    extent: exact(36 + ((variant + update.index) & 15)),
  })))
  const batchUpdateUs = measure(2_000, (iteration) => {
    index = index.update(updateVariants[iteration & 15]).value
    sink += index.totalExtent
  })
  const spliceUs = measure(1_000, (iteration) => {
    const start = (iteration * 8191) % (index.size - 8)
    index = index.splice(start, 8, Array(8).fill(estimated(44))).value
    sink += index.size
  })
  measurements[size] = { lookupPairUs: lookupUs, batchUpdate32Us: batchUpdateUs, replace8Us: spliceUs }
}

const sequencePatch = {}
for (const size of [100_000, 1_000_000]) {
  const sequence = createSequence(Array.from({ length: size }, (_, index) => `sequence-${index}`), { maxItems: size + 1 })
  const spliceMs = measureColdMilliseconds((sample) => tryApplySequencePatch(sequence, {
    type: 'splice',
    index: size >>> 1,
    deleteCount: 1,
    inserted: [`inserted-${sample}`],
  }, { maxItems: size + 1 }).value.size)
  const moveMs = measureColdMilliseconds(() => tryApplySequencePatch(sequence, {
    type: 'move',
    from: size >>> 2,
    to: (size * 3) >>> 2,
    count: 32,
  }, { maxItems: size + 1 }).value.size)
  sequencePatch[size] = { replace1Ms: spliceMs, move32Ms: moveMs }
}

const virtualDomain = createSequence(
  Array.from({ length: 100_000 }, (_, index) => `item-${index}`),
  { maxItems: 100_000 },
)
const viewportState = createLinearLayout(
  virtualDomain,
  createExtentIndex(Array(100_000).fill(estimated(44))),
  { crossExtent: 320 },
)
const viewportUpdateUs = measure(100_000, (iteration) => {
  const window = queryLinearWindow(viewportState, {
    viewport: { x: 0, y: (iteration * 97) % 4_300_000, width: 320, height: 800 },
    overscan: { top: 800, bottom: 800 },
  })
  sink += window.renderStart
})
const linearPlanUs = measure(20_000, (iteration) => {
  const plan = queryLinearLayout(viewportState, {
    viewport: { x: 0, y: (iteration * 97) % 4_300_000, width: 320, height: 800 },
    overscan: { top: 800, bottom: 800 },
  })
  sink += plan.placements.length
})

let measuredState = createLinearLayout(
  virtualDomain,
  createExtentIndex(Array(100_000).fill(estimated(44))),
  { crossExtent: 320 },
)
const measurementVariants = [40, 41].map((value) => (
  Array.from({ length: 32 }, (_, item) => ({ index: 50_000 + item, extent: exact(value) }))
))
const virtualMeasurement32Us = measure(2_000, (iteration) => {
  measuredState = applyLinearMeasurements(measuredState, {
    generation: measuredState.generation,
    measurements: measurementVariants[iteration & 1],
  }).state
  sink += measuredState.extents.totalExtent
})
let idempotentState = applyLinearMeasurements(createLinearLayout(
  virtualDomain,
  createExtentIndex(Array(100_000).fill(estimated(44))),
  { crossExtent: 320 },
), { generation: 0, measurements: measurementVariants[0] }).state
const idempotentMeasurement32Us = measure(20_000, () => {
  idempotentState = applyLinearMeasurements(idempotentState, {
    generation: idempotentState.generation,
    measurements: measurementVariants[0],
  }).state
  sink += idempotentState.extents.totalExtent
})
const pretextBatch32Us = measure(20_000, (iteration) => {
  for (let item = 0; item < 32; item += 1) sink += layout(prepared[item], 240 + (iteration & 15), 20).height
})
const combinedBatch32Us = measure(2_000, (iteration) => {
  for (let item = 0; item < 32; item += 1) sink += layout(prepared[item], 240 + (iteration & 15), 20).height
  measuredState = applyLinearMeasurements(measuredState, {
    generation: measuredState.generation,
    measurements: measurementVariants[iteration & 1],
  }).state
  sink += measuredState.extents.totalExtent
})

const strategySize = 100_000
const gridRows = createExtentIndex(Array(strategySize).fill(estimated(32)))
const gridColumns = createExtentIndex(Array(64).fill(exact(96)))
const gridRegions = Array.from({ length: strategySize }, (_, index) => ({ id: `grid-${index}`, row: index, column: index & 63 }))
const gridState = createTrackGridLayout(gridRows, gridColumns, gridRegions)
const gridQueryUs = measure(20_000, (iteration) => {
  const plan = queryTrackGridLayout(gridState, {
    viewport: { x: ((iteration * 193) % 6_000), y: ((iteration * 997) % 3_100_000), width: 960, height: 800 },
    overscan: 320,
  })
  sink += plan.placements.length
})
const gridBuildRows = createUniformExtentIndex(1, estimated(32), { maxItems: 1 })
const gridBuildColumns = createUniformExtentIndex(strategySize, exact(96), { maxItems: strategySize })
const gridBuildRegions = Array.from({ length: strategySize }, (_, column) => ({ id: `grid-build-${column}`, row: 0, column }))
const gridBuildMs = measureColdMilliseconds(() => createTrackGridLayout(
  gridBuildRows,
  gridBuildColumns,
  gridBuildRegions,
  { maxRegions: strategySize },
).generation)
let measuredGrid = gridState
const gridMeasurementVariants = [30, 34].map((value) => Array.from({ length: 32 }, (_, index) => ({ axis: 'row', index: 50_000 + index, extent: exact(value) })))
const gridMeasurement32Us = measure(2_000, (iteration) => {
  measuredGrid = applyGridMeasurements(measuredGrid, { generation: measuredGrid.generation, measurements: gridMeasurementVariants[iteration & 1] }).state
  sink += measuredGrid.rows.totalExtent
})
const gridInsertTrackMs = measureColdMilliseconds(() => applyTrackGridMutation(gridState, {
  type: 'splice-tracks', axis: 'row', index: 0, deleteCount: 0, inserted: [exact(28)],
}).state.generation)
const gridAppendTrackByRegionsMs = {}
for (const regionCount of [1_000, 10_000, 100_000]) {
  const state = regionCount === strategySize
    ? gridState
    : createTrackGridLayout(
        gridRows,
        gridColumns,
        gridRegions.slice(0, regionCount),
        { maxRegions: strategySize },
      )
  gridAppendTrackByRegionsMs[regionCount] = measureColdMilliseconds(() => applyTrackGridMutation(state, {
    type: 'splice-tracks', axis: 'row', index: strategySize, deleteCount: 0, inserted: [exact(28)],
  }).state.generation)
}
const gridReplaceRegionByPreviousRegionsMs = {}
for (const previousRegionCount of [1_000, 10_000, 100_000]) {
  const state = previousRegionCount === strategySize
    ? gridState
    : createTrackGridLayout(
        gridRows,
        gridColumns,
        gridRegions.slice(0, previousRegionCount),
        { maxRegions: strategySize },
      )
  gridReplaceRegionByPreviousRegionsMs[previousRegionCount] = measureColdMilliseconds(() => applyTrackGridMutation(state, {
    type: 'replace-regions',
    regions: [{ id: 'grid-replacement', row: strategySize - 1, column: 0 }],
  }).state.generation)
}

const partitionedRows = Array.from({ length: strategySize }, (_, index) => Object.freeze({
  id: `partitioned-row-${index}`,
  partition: index === 0 ? 'start' : index === strategySize - 1 ? 'end' : 'center',
  extent: estimated(32),
}))
const partitionedColumns = Array.from({ length: 64 }, (_, index) => Object.freeze({
  id: `partitioned-column-${index}`,
  partition: index === 0 ? 'start' : index === 63 ? 'end' : 'center',
  extent: exact(96),
}))
const partitionedRegions = Array.from({ length: strategySize }, (_, index) => Object.freeze({
  id: `partitioned-${index}`,
  row: `partitioned-row-${index}`,
  column: `partitioned-column-${index & 63}`,
}))
const partitionedState = createPartitionedTrackGridLayout(
  partitionedRows,
  partitionedColumns,
  partitionedRegions,
)
const partitionedQueryUs = measure(20_000, (iteration) => {
  const plan = queryPartitionedTrackGridLayout(partitionedState, {
    viewport: { x: ((iteration * 193) % 6_000), y: ((iteration * 997) % 3_100_000), width: 960, height: 800 },
    overscan: 320,
  })
  sink += plan.placements.length + plan.pinnedStartHeight + plan.pinnedEndWidth
})
const partitionedBuildMs = measureColdMilliseconds(() => createPartitionedTrackGridLayout(
  partitionedRows,
  partitionedColumns,
  partitionedRegions,
).generation)
let measuredPartitioned = partitionedState
const partitionedMeasurementVariants = [30, 34].map((value) => Array.from({ length: 32 }, (_, index) => ({
  axis: 'row',
  id: `partitioned-row-${50_000 + index}`,
  extent: exact(value),
})))
const partitionedMeasurement32Us = measure(2_000, (iteration) => {
  measuredPartitioned = applyPartitionedTrackGridMeasurements(measuredPartitioned, {
    generation: measuredPartitioned.generation,
    measurements: partitionedMeasurementVariants[iteration & 1],
  }).state
  sink += measuredPartitioned.generation
})
const partitionedReplaceRegionMs = measureColdMilliseconds(() => applyPartitionedTrackGridMutation(partitionedState, {
  type: 'replace-regions',
  regions: [{ id: 'partitioned-replacement', row: 'partitioned-row-50000', column: 'partitioned-column-32' }],
}).state.generation)

const strategyDomain = createSequence(Array.from({ length: strategySize }, (_, index) => `strategy-${index}`), { maxItems: strategySize + 1 })
const strategyExtents = createExtentIndex(Array.from({ length: strategySize }, (_, index) => estimated(24 + (index % 73))))
const masonryState = createMasonryLayout(strategyDomain, strategyExtents, { laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12 })
const masonryQueryUs = measure(20_000, (iteration) => {
  const plan = queryMasonryLayout(masonryState, {
    viewport: { x: 0, y: (iteration * 977) % 800_000, width: 1_364, height: 800 },
    overscan: 320,
  })
  sink += plan.placements.length
})
const masonryBuildMs = measureColdMilliseconds(() => createMasonryLayout(strategyDomain, strategyExtents, { laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12 }).generation)
const masonryMeasurement1Ms = measureColdMilliseconds((sample) => applyMasonryMeasurements(masonryState, {
  generation: masonryState.generation,
  measurements: [{ index: sample & 1 ? 1 : strategySize - 2, extent: exact(72 + sample) }],
}).state.generation)
const masonryMeasurements32 = Array.from({ length: 32 }, (_, index) => ({ index: 40_000 + index * 127, extent: exact(48 + (index % 17)) }))
const masonryMeasurement32Ms = measureColdMilliseconds(() => applyMasonryMeasurements(masonryState, {
  generation: masonryState.generation,
  measurements: masonryMeasurements32,
}).state.generation)
const masonryInsertEarlyMs = measureColdMilliseconds((sample) => applyMasonryMutation(masonryState, {
  type: 'items',
  patch: { type: 'splice', index: 1, deleteCount: 0, inserted: [`masonry-early-${sample}`] },
  insertedExtents: [exact(44)],
}).state.generation)
const masonryInsertLateMs = measureColdMilliseconds((sample) => applyMasonryMutation(masonryState, {
  type: 'items',
  patch: { type: 'splice', index: strategySize - 1, deleteCount: 0, inserted: [`masonry-late-${sample}`] },
  insertedExtents: [exact(44)],
}).state.generation)
const masonryGeometryNoopByItemsMs = {}
const masonryProjectionByItemsMs = {}
for (const itemCount of [1_000, 10_000, 100_000]) {
  const state = itemCount === strategySize
    ? masonryState
    : createMasonryLayout(
        createSequence(Array.from({ length: itemCount }, (_, index) => `masonry-geometry-${index}`), { maxItems: itemCount }),
        createExtentIndex(Array.from({ length: itemCount }, (_, index) => estimated(24 + (index % 73)))),
        { laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12 },
      )
  masonryGeometryNoopByItemsMs[itemCount] = measureColdMilliseconds(() => applyMasonryMutation(state, {
    type: 'geometry',
  }).state.generation)
  masonryProjectionByItemsMs[itemCount] = measureColdMilliseconds((sample) => applyMasonryMutation(state, {
    type: 'geometry', laneExtent: 161 + sample,
  }).state.generation)
}
// Vue and Opus default to preserved lanes; streaming feeds append and prepend cards one page at a time.
const preservedMasonryDomain = createSequence(strategyDomain.ids,{ maxItems: strategySize + 1_024 })
const preservedMasonryState = createMasonryLayout(preservedMasonryDomain, strategyExtents, {
  laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12, measurementPolicy: 'preserve-lanes',
})
const preservedMasonryQueryUs = measure(20_000, (iteration) => {
  const plan = queryMasonryLayout(preservedMasonryState, {
    viewport: { x: 0, y: (iteration * 977) % 800_000, width: 1_364, height: 800 },
    overscan: 320,
  })
  sink += plan.placements.length
})
const preservedMasonryBuildMs = measureColdMilliseconds(() => createMasonryLayout(strategyDomain, strategyExtents, {
  laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12, measurementPolicy: 'preserve-lanes',
}).generation)
const preservedMasonryMeasurement32Ms = measureColdMilliseconds((sample) => applyMasonryMeasurements(preservedMasonryState, {
  generation: preservedMasonryState.generation,
  measurements: masonryMeasurements32.map(({ index, extent }) => ({ index, extent: exact(extent.value + sample + 1) })),
}).state.generation)
const preservedMasonryPage = (sample) => Array.from({ length: 24 }, (_, index) => `masonry-page-${sample}-${index}`)
const preservedMasonryPageExtents = Array.from({ length: 24 }, (_, index) => estimated(40 + index * 3))
const preservedMasonryAppend24Ms = measureColdMilliseconds((sample) => applyMasonryMutation(preservedMasonryState, {
  type: 'items',
  patch: { type: 'splice', index: strategySize, deleteCount: 0, inserted: preservedMasonryPage(sample) },
  insertedExtents: preservedMasonryPageExtents,
}).state.generation)
const preservedMasonryPrepend24Ms = measureColdMilliseconds((sample) => applyMasonryMutation(preservedMasonryState, {
  type: 'items',
  patch: { type: 'splice', index: 0, deleteCount: 0, inserted: preservedMasonryPage(sample) },
  insertedExtents: preservedMasonryPageExtents,
}).state.generation)
const preservedMasonryMove32Ms = measureColdMilliseconds(() => applyMasonryMutation(preservedMasonryState, {
  type: 'items',
  patch: { type: 'move', from: strategySize >>> 2, to: strategySize >>> 1, count: 32 },
}).state.generation)
const uniformMasonryExtent = exact(44)
const uniformMasonryState = createMasonryLayout(
  strategyDomain,
  createUniformExtentIndex(strategySize, uniformMasonryExtent, { maxItems: strategySize + 1 }),
  { laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12 },
)
const uniformMasonryQueryUs = measure(20_000, (iteration) => {
  const plan = queryMasonryLayout(uniformMasonryState, {
    viewport: { x: 0, y: (iteration * 977) % 500_000, width: 1_364, height: 800 },
    overscan: 320,
  })
  sink += plan.placements.length
})
const uniformMasonryBuildMs = measureColdMilliseconds(() => createMasonryLayout(
  strategyDomain,
  createUniformExtentIndex(strategySize, uniformMasonryExtent, { maxItems: strategySize + 1 }),
  { laneCount: 8, laneExtent: 160, laneGap: 12, itemGap: 12 },
).generation)
const uniformMasonryInsertEarlyMs = measureColdMilliseconds((sample) => applyMasonryMutation(uniformMasonryState, {
  type: 'items',
  patch: { type: 'splice', index: 1, deleteCount: 0, inserted: [`uniform-masonry-${sample}`] },
  insertedExtents: [uniformMasonryExtent],
}).state.generation)

const spatialItems = Array.from({ length: strategySize }, (_, index) => ({
  id: `spatial-${index}`,
  rect: { x: (index % 1_000) * 24, y: Math.floor(index / 1_000) * 24, width: 28, height: 28 },
  zIndex: index % 7,
}))
const spatialDomain = createSequence(spatialItems.map(({ id }) => id), { maxItems: strategySize })
const spatialState = createSpatialLayout(spatialItems)
const spatialQueryUs = measure(5_000, (iteration) => {
  const plan = querySpatialLayout(spatialState, {
    viewport: { x: (iteration * 193) % 23_000, y: (iteration * 47) % 2_000, width: 240, height: 240 },
    overscan: 48,
  })
  sink += plan.placements.length
})
const spatialBuildMs = measureColdMilliseconds(() => createSpatialLayout(spatialItems).generation)
const spatialPreparedBuildMs = measureColdMilliseconds(() => createSpatialLayout(spatialItems, {
  domain: spatialDomain,
}).generation)
const spatialMeasurement1Ms = measureColdMilliseconds((sample) => applySpatialMeasurements(spatialState, {
  generation: spatialState.generation,
  measurements: [{ id: `spatial-${sample & 1 ? 1 : strategySize - 2}`, rect: { x: 12 + sample, y: 18 + sample, width: 30, height: 30 } }],
}).state.generation)
const spatialConcentrated32 = Array.from({ length: 32 }, (_, index) => ({
  id: `spatial-${index}`,
  rect: { x: 400 + index, y: 500 + index, width: 30, height: 30 },
}))
const spatialDistributed32 = Array.from({ length: 32 }, (_, index) => ({
  id: `spatial-${index * 3_001}`,
  rect: { x: (index * 719) % 20_000, y: (index * 283) % 2_000, width: 30, height: 30 },
}))
const spatialConcentrated32Ms = measureColdMilliseconds(() => applySpatialMeasurements(spatialState, {
  generation: spatialState.generation,
  measurements: spatialConcentrated32,
}).state.generation)
const spatialDistributed32Ms = measureColdMilliseconds(() => applySpatialMeasurements(spatialState, {
  generation: spatialState.generation,
  measurements: spatialDistributed32,
}).state.generation)
const spatialMove32Ms = measureColdMilliseconds(() => applySpatialMutation(spatialState, {
  type: 'patch',
  patch: { type: 'move', from: strategySize >>> 2, to: strategySize >>> 1, count: 32 },
  inserted: [],
}).state.generation)
const spatialOverlayItem = { id: 'spatial-overlay', rect: { x: 10, y: 20, width: 30, height: 40 } }
const spatialInsert1Ms = measureColdMilliseconds(() => applySpatialMutation(spatialState, {
  type: 'patch',
  patch: { type: 'splice', index: 1, deleteCount: 0, inserted: [spatialOverlayItem.id] },
  inserted: [spatialOverlayItem],
}).state.generation)
const spatialUpdateExistingByItemsMs = {}
for (const itemCount of [1_000, 10_000, 100_000]) {
  const state = itemCount === strategySize
    ? spatialState
    : createSpatialLayout(spatialItems.slice(0, itemCount))
  const index = itemCount >>> 1
  const item = state.items.at(index)
  spatialUpdateExistingByItemsMs[itemCount] = measureColdMilliseconds((sample) => applySpatialMutation(state, {
    type: 'update',
    upsert: [{
      id: item.id,
      rect: { ...item.rect, width: item.rect.width + 1 + sample },
      ...(item.zIndex === undefined ? {} : { zIndex: item.zIndex }),
    }],
  }).state.generation)
}
const spatialInsertRemoveByItemsMs = {}
for (const itemCount of [1_000, 10_000, 100_000]) {
  const state = itemCount === strategySize
    ? spatialState
    : createSpatialLayout(spatialItems.slice(0, itemCount))
  const removeID = state.domain.at(itemCount >>> 1)
  spatialInsertRemoveByItemsMs[itemCount] = measureColdMilliseconds((sample) => applySpatialMutation(state, {
    type: 'update',
    remove: [removeID],
    upsert: [{ id: `spatial-added-${itemCount}`, rect: { x: 10 + sample, y: 20, width: 30, height: 40 } }],
  }).state.generation)
}
const spatialInsertRemoveMs = spatialInsertRemoveByItemsMs[strategySize]

const result = {
  benchmark: 'sectile-virtualization-vs-pretext',
  units: 'microseconds-per-operation',
  environment: { node: process.version, platform: `${process.platform}-${process.arch}` },
  pretext: { version: pretextVersion, layoutUs: pretextLayoutUs, batch32Us: pretextBatch32Us },
  extentIndex: measurements,
  sequencePatch,
  linearLayout: {
    viewportUpdateUs,
    materializedPlanUs: linearPlanUs,
    changedMeasurement32Us: virtualMeasurement32Us,
    idempotentMeasurement32Us,
  },
  trackGrid: {
    items: strategySize,
    queryUs: gridQueryUs,
    changedRowMeasurement32Us: gridMeasurement32Us,
    insertTrackMs: gridInsertTrackMs,
    appendTrackByRegionsMs: gridAppendTrackByRegionsMs,
    replaceRegionByPreviousRegionsMs: gridReplaceRegionByPreviousRegionsMs,
    buildMs: gridBuildMs,
  },
  partitionedTrackGrid: {
    items: strategySize,
    pinnedRows: 2,
    pinnedColumns: 2,
    queryUs: partitionedQueryUs,
    changedRowMeasurement32Us: partitionedMeasurement32Us,
    replaceRegionMs: partitionedReplaceRegionMs,
    buildMs: partitionedBuildMs,
  },
  masonry: {
    items: strategySize,
    lanes: 8,
    queryUs: masonryQueryUs,
    buildMs: masonryBuildMs,
    changedMeasurement1Ms: masonryMeasurement1Ms,
    changedMeasurement32Ms: masonryMeasurement32Ms,
    insertEarlyMs: masonryInsertEarlyMs,
    insertLateMs: masonryInsertLateMs,
    geometryNoopByItemsMs: masonryGeometryNoopByItemsMs,
    projectionOnlyByItemsMs: masonryProjectionByItemsMs,
    preserved: {
      queryUs: preservedMasonryQueryUs,
      buildMs: preservedMasonryBuildMs,
      changedMeasurement32Ms: preservedMasonryMeasurement32Ms,
      append24Ms: preservedMasonryAppend24Ms,
      prepend24Ms: preservedMasonryPrepend24Ms,
      move32Ms: preservedMasonryMove32Ms,
    },
    uniform: {
      queryUs: uniformMasonryQueryUs,
      buildMs: uniformMasonryBuildMs,
      insertEarlyMs: uniformMasonryInsertEarlyMs,
    },
  },
  spatial: {
    items: strategySize,
    queryUs: spatialQueryUs,
    buildMs: spatialBuildMs,
    preparedDomainBuildMs: spatialPreparedBuildMs,
    changedMeasurement1Ms: spatialMeasurement1Ms,
    changedMeasurementConcentrated32Ms: spatialConcentrated32Ms,
    changedMeasurementDistributed32Ms: spatialDistributed32Ms,
    move32Ms: spatialMove32Ms,
    insert1Ms: spatialInsert1Ms,
    updateExisting1ByItemsMs: spatialUpdateExistingByItemsMs,
    insertRemove1ByItemsMs: spatialInsertRemoveByItemsMs,
    insertRemove1Ms: spatialInsertRemoveMs,
  },
  integration: {
    pretextAndBatchUpdate32Us: combinedBatch32Us,
    addedBookkeepingUs: Number((combinedBatch32Us - pretextBatch32Us).toFixed(3)),
  },
}

if (!Number.isFinite(sink)) throw new Error('Benchmark sink became invalid.')
console.log(JSON.stringify(result))
