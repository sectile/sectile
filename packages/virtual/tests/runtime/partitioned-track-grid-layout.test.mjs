import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyPartitionedTrackGridMeasurements,
  applyPartitionedTrackGridMutation,
  createPartitionedTrackGridLayout,
  partitionedTrackGridScrollTarget,
  queryPartitionedTrackGridLayout,
  restorePartitionedTrackGridLayout,
  snapshotPartitionedTrackGridLayout,
  tryApplyPartitionedTrackGridMeasurements,
  tryApplyPartitionedTrackGridMutation,
  tryCreatePartitionedTrackGridLayout,
  tryPartitionedTrackGridScrollTarget,
} from '../../.verification-dist/layout/grid/partitioned-track-grid-layout.js'
import { readRepairDiagnostics } from '../../.verification-dist/layout/repair-diagnostics.js'

const exact = (value) => ({ kind: 'exact', value })
const estimated = (value) => ({ kind: 'estimated', value })

function fixture() {
  return createPartitionedTrackGridLayout(
    [
      { id: 'header', partition: 'start', extent: exact(10) },
      { id: 'body-a', partition: 'center', extent: exact(20) },
      { id: 'body-b', partition: 'center', extent: exact(30) },
      { id: 'footer', partition: 'end', extent: exact(15) },
    ],
    [
      { id: 'left', partition: 'start', extent: exact(40) },
      { id: 'middle', partition: 'center', extent: estimated(100) },
      { id: 'right', partition: 'end', extent: exact(50) },
    ],
    [
      { id: 'header-left', row: 'header', column: 'left' },
      { id: 'header-middle', row: 'header', column: 'middle' },
      { id: 'body-left', row: 'body-a', column: 'left' },
      { id: 'body-middle', row: 'body-a', column: 'middle' },
      { id: 'body-right', row: 'body-b', column: 'right' },
      { id: 'footer-right', row: 'footer', column: 'right' },
    ],
  )
}

test('partitioned grid prefetch bounds nested placements before a dense center segment', ({ mock }) => {
  const rows = Array.from({ length: 4097 }, (_, id) => ({
    id, partition: id === 0 ? 'start' : 'center', extent: exact(id < 3 ? 24 : 0.125),
  }))
  const state = createPartitionedTrackGridLayout(
    rows, [{ id: 'column', partition: 'center', extent: exact(80) }],
    rows.map(({ id }) => ({ id, row: id, column: 'column' })),
  )
  const viewport = { x: 0, y: 24, width: 80, height: 48 }
  const ordinary = queryPartitionedTrackGridLayout(state, { viewport })
  const freeze = Object.freeze
  let placements = 0
  const counter = mock.method(Object, 'freeze', (value) => {
    if (value && typeof value === 'object' && 'visible' in value && 'rect' in value) placements++
    return freeze(value)
  })
  let expanded
  try {
    expanded = queryPartitionedTrackGridLayout(state, { viewport, prefetch: { overscan: { bottom: 384 }, maxItems: 8 } })
  } finally {
    counter.mock.restore()
  }
  assert.deepEqual(expanded, ordinary)
  assert.ok(placements <= 2 * ordinary.placements.length + 8, `materialized ${placements} placements`)
  const nearby = queryPartitionedTrackGridLayout(state, { viewport, prefetch: { overscan: { bottom: 0.25 }, maxItems: 8 } })
  assert.deepEqual(nearby.anchor, ordinary.anchor)
  assert.deepEqual(nearby.placements.map(({ id }) => id), [...ordinary.placements.filter(({ id }) => id !== 0).map(({ id }) => id), 3, 4, 0])
})

test('horizontal prefetch from outside a partitioned grid defers the first row query to viewport entry', () => {
  const columns = Array.from({ length: 4096 }, (_, id) => ({ id, partition: 'center', extent: exact(20) }))
  const state = createPartitionedTrackGridLayout(
    [{ id: 'row', partition: 'start', extent: exact(20) }], columns,
    columns.map(({ id }) => ({ id, row: 'row', column: id })),
  )
  const viewport = { x: columns.length * 20 + 5, y: 0, width: 20, height: 20 }
  const prefetch = { overscan: { left: 20 }, maxItems: 8 }
  assert.deepEqual(queryPartitionedTrackGridLayout(state, { viewport, prefetch }), queryPartitionedTrackGridLayout(state, { viewport }))
  assert.deepEqual(queryPartitionedTrackGridLayout(state, { viewport: { ...viewport, x: viewport.x - 20 } })
    .placements.map(({ id }) => id), [columns.length - 1])
})

test('a measured center-track shrink reserves nearby tracks while preserving pinned placements', () => {
  const columns = Array.from({ length: 300 }, (_, id) => ({
    id, partition: id === 0 ? 'start' : 'center', extent: id === 0 ? exact(12) : estimated(450),
  }))
  const state = createPartitionedTrackGridLayout(
    [{ id: 'row', partition: 'center', extent: exact(20) }], columns,
    columns.map(({ id }) => ({ id, row: 'row', column: id })),
  )
  const measured = applyPartitionedTrackGridMeasurements(state, {
    generation: state.generation, measurements: [{ axis: 'column', id: 100, extent: exact(20) }],
  })
  const viewport = { x: 12 + 99 * 450, y: 0, width: 286, height: 20 }
  const ordinary = queryPartitionedTrackGridLayout(measured.state, { viewport })
  const repaired = queryPartitionedTrackGridLayout(measured.state, { viewport, measurementRepair: measured.measurementRepair })
  assert.deepEqual(measured.measurementRepair, { x: { previous: 450, measured: 20 } })
  assert.deepEqual(repaired.anchor, ordinary.anchor)
  assert.deepEqual(repaired.placements.at(-1), ordinary.placements.at(-1))
  assert.ok(repaired.placements.length >= 15 && repaired.placements.length - ordinary.placements.length <= 128)
})

test('partitioned measurement batches keep typed track identities local to each axis', () => {
  const state = createPartitionedTrackGridLayout(
    [{ id: 1, partition: 'start', extent: estimated(100) }, { id: '1', partition: 'center', extent: estimated(100) }],
    [{ id: 1, partition: 'center', extent: estimated(200) }],
    [{ id: 'numeric', row: 1, column: 1 }, { id: 'string', row: '1', column: 1 }],
  )
  const row = { axis: 'row', id: 1, extent: exact(120) }
  const otherRow = { axis: 'row', id: '1', extent: exact(140) }
  const column = { axis: 'column', id: 1, extent: exact(224) }
  const result = applyPartitionedTrackGridMeasurements(state, { generation: state.generation, measurements: [row, otherRow, column] })
  assert.deepEqual(result.state.rows.toArray().map(({ extent }) => extent), [exact(120), exact(140)])
  assert.deepEqual(result.state.columns.at(0).extent, exact(224))
  assert.equal(result.state.generation, state.generation + 1)
  for (const rejected of [row, { ...column, axis: 'depth' }, { ...column, id: 'missing' }]) {
    assert.equal(tryApplyPartitionedTrackGridMeasurements(state, { generation: state.generation, measurements: [row, rejected] }).ok, false)
    assert.deepEqual(state.rows.at(0).extent, estimated(100))
  }
})

test('ISSUE-081: partitioned track grids reject non-finite derived gap geometry', () => {
  const rows = [
    { id: 'a', partition: 'center', extent: exact(1) },
    { id: 'b', partition: 'center', extent: exact(1) },
    { id: 'c', partition: 'center', extent: exact(1) },
  ]
  const columns = [{ id: 'value', partition: 'center', extent: exact(1) }]
  const invalid = tryCreatePartitionedTrackGridLayout(rows, columns, [], { rowGap: 1e308 })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'virtual-layout-geometry-invalid')

  const boundary = tryCreatePartitionedTrackGridLayout(rows, columns, [], { rowGap: Number.MAX_VALUE / 2 })
  assert.equal(boundary.ok, true)
  const plan = queryPartitionedTrackGridLayout(boundary.value, { viewport: { x: 0, y: 0, width: 1, height: 1 } })
  assert.equal(Number.isFinite(plan.contentSize.height), true)
})

test('ISSUE-084: partitioned scroll targets reject invalid viewport geometry', () => {
  const state = fixture()
  for (const viewport of [
    { x: Number.POSITIVE_INFINITY, y: 0, width: 10, height: 10 },
    { x: 0, y: 0, width: -1, height: 10 },
  ]) {
    const result = tryPartitionedTrackGridScrollTarget(state, 'body-middle', viewport)
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'virtual-layout-geometry-invalid')
  }
  const valid = tryPartitionedTrackGridScrollTarget(state, 'body-middle', { x: 0, y: 0, width: 10, height: 10 })
  assert.equal(valid.ok, true)
  assert.equal(Number.isFinite(valid.value.x) && Number.isFinite(valid.value.y), true)
})

test('PTG-01: logical partitions project to viewport edges with deterministic overlap layers', () => {
  const state = fixture()
  const viewport = { x: 60, y: 15, width: 100, height: 50 }
  const plan = queryPartitionedTrackGridLayout(state, { viewport })
  const byID = new Map(plan.placements.map((placement) => [placement.id, placement]))

  assert.deepEqual(byID.get('header-left')?.rect, { x: 60, y: 15, width: 40, height: 10 })
  assert.equal(byID.get('header-left')?.zIndex, 2)
  assert.deepEqual(byID.get('body-left')?.rect, { x: 60, y: 10, width: 40, height: 20 })
  assert.equal(byID.get('body-left')?.zIndex, 1)
  assert.deepEqual(byID.get('body-right')?.rect, { x: 110, y: 30, width: 50, height: 30 })
  assert.equal(byID.get('body-right')?.zIndex, 1)
  assert.deepEqual(byID.get('footer-right')?.rect, { x: 110, y: 50, width: 50, height: 15 })
  assert.equal(byID.get('footer-right')?.zIndex, 2)
  assert.equal(plan.pinnedStartWidth, 40)
  assert.equal(plan.pinnedEndWidth, 50)
  assert.equal(plan.pinnedStartHeight, 10)
  assert.equal(plan.pinnedEndHeight, 15)
})

test('PTG-01: pinned tracks stay within the grid when the viewport is larger or past its end', () => {
  const state = fixture()
  const rects = (viewport) => Object.fromEntries(queryPartitionedTrackGridLayout(state, { viewport }).placements.map(({ id, rect }) => [id, rect]))
  const large = rects({ x: 0, y: 0, width: 400, height: 300 })
  assert.deepEqual(large['footer-right'], { x: 140, y: 60, width: 50, height: 15 }, 'the end tracks follow the last center track')
  assert.deepEqual(large['header-left'], { x: 0, y: 0, width: 40, height: 10 })
  for (const { x, y, width, height } of Object.values(rects({ x: 150, y: 50, width: 400, height: 300 }))) {
    assert.ok(x >= 0 && y >= 0 && x + width <= 190 && y + height <= 75, 'nothing leaves the grid')
  }
})

test('PTG-02: the anchor is a cell of the scrolling part and not one that is pinned', () => {
  const rows = [
    { id: 'head', partition: 'start', extent: exact(20) },
    ...Array.from({ length: 20 }, (_, index) => ({ id: `r${index}`, partition: 'center', extent: exact(20) })),
  ]
  const columns = [{ id: 'name', partition: 'start', extent: exact(30) }, { id: 'value', partition: 'center', extent: exact(70) }]
  const regions = rows.flatMap(({ id }) => columns.map((column) => ({ id: `${id}-${column.id}`, row: id, column: column.id })))
  const state = createPartitionedTrackGridLayout(rows, columns, regions)
  const viewport = { x: 0, y: 100, width: 100, height: 100 }
  const plan = queryPartitionedTrackGridLayout(state, { viewport })
  assert.equal(plan.anchor.id, 'r5-value')
  const grown = applyPartitionedTrackGridMeasurements(state, {
    generation: state.generation,
    anchor: plan.anchor,
    measurements: [{ axis: 'row', id: 'r1', extent: exact(50) }],
  })
  assert.deepEqual(grown.scrollDelta, { x: 0, y: 30 }, 'the rows on screen stay where they are')
})

test('PTG-02: replaced tracks keep what was measured and take an exact extent of the author', () => {
  const state = applyPartitionedTrackGridMeasurements(fixture(), {
    generation: 0,
    measurements: [{ axis: 'column', id: 'middle', extent: exact(120) }],
  }).state
  const extents = (extent) => applyPartitionedTrackGridMutation(state, {
    type: 'replace-column-tracks',
    tracks: state.columns.toArray().map((track) => track.id === 'middle' ? { ...track, extent } : track),
  }).state.columns.toArray().map(({ extent: value }) => value.value)
  assert.deepEqual(extents(estimated(80)), [40, 120, 50], 'an estimate does not replace a measurement')
  assert.deepEqual(extents(exact(80)), [40, 80, 50], 'a width that is given does')
})

test('PTG-02: measurement follows track identity across reorder and partition mutation', () => {
  const state = fixture()
  const measured = applyPartitionedTrackGridMeasurements(state, {
    generation: state.generation,
    measurements: [{ axis: 'column', id: 'middle', extent: exact(120) }],
  }).state
  const changed = applyPartitionedTrackGridMutation(measured, {
    type: 'replace-column-tracks',
    tracks: [
      { id: 'left', partition: 'center', extent: estimated(1) },
      { id: 'right', partition: 'end', extent: estimated(1) },
      { id: 'middle', partition: 'start', extent: estimated(1) },
    ],
  }).state

  assert.deepEqual(changed.columns.toArray().map(({ id, partition, extent }) => [id, partition, extent]), [
    ['middle', 'start', exact(120)],
    ['left', 'center', exact(40)],
    ['right', 'end', exact(50)],
  ])
  assert.equal(changed.generation, 2)
  assert.equal(queryPartitionedTrackGridLayout(changed, {
    viewport: { x: 0, y: 0, width: 200, height: 100 },
  }).placements.some(({ id }) => id === 'body-middle'), true)
})

test('ISSUE-091: partitioned measurements capture one anchor for the full transition', () => {
  const state = fixture()
  let anchorReads = 0
  const batch = {
    generation: state.generation,
    measurements: [{ axis: 'row', id: 'body-b', extent: exact(35) }],
  }
  Object.defineProperty(batch, 'anchor', {
    enumerable: true,
    get() {
      anchorReads += 1
      return anchorReads === 1
        ? { id: 'header-left', viewportOffset: { x: 0, y: 0 } }
        : { id: 'body-middle', viewportOffset: { x: 0, y: 10 } }
    },
  })
  const measured = tryApplyPartitionedTrackGridMeasurements(state, batch)
  assert.equal(measured.ok, true)
  assert.equal(anchorReads, 1)
  assert.deepEqual(measured.value.scrollDelta, { x: 0, y: 0 })
})

test('ISSUE-093: region-only replacement retains every track owner', () => {
  const rowCount = 4_096
  const rows = Array.from({ length: rowCount }, (_, index) => ({
    id: `row-${index}`,
    partition: 'center',
    extent: exact(10),
  }))
  const columns = [{ id: 'column', partition: 'center', extent: exact(20) }]
  const state = createPartitionedTrackGridLayout(
    rows,
    columns,
    [{ id: 'before', row: 'row-0', column: 'column' }],
    { maxTracks: rowCount, maxRegions: 4 },
  )
  const changed = applyPartitionedTrackGridMutation(state, {
    type: 'replace-regions',
    regions: [{ id: 'after', row: `row-${rowCount - 1}`, column: 'column' }],
  }).state

  assert.equal(changed.rows, state.rows)
  assert.equal(changed.columns, state.columns)
  assert.deepEqual(changed.regions, [{ id: 'after', row: `row-${rowCount - 1}`, column: 'column' }])
  assert.deepEqual(
    queryPartitionedTrackGridLayout(changed, {
      viewport: { x: 0, y: (rowCount - 2) * 10, width: 20, height: 30 },
    }).placements.map(({ id }) => id),
    ['after'],
  )

  const invalid = tryApplyPartitionedTrackGridMutation(state, {
    type: 'replace-regions',
    regions: [{ id: 'crossing', row: 'row-0', column: 'column', rowSpan: rowCount + 1 }],
  })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'virtual-layout-region-invalid')
  assert.equal(state.generation, 0)
})

test('PTG-03: stale measurement and cross-partition spans reject atomically', () => {
  const state = fixture()
  const measured = applyPartitionedTrackGridMeasurements(state, {
    generation: state.generation,
    measurements: [{ axis: 'row', id: 'body-a', extent: exact(25) }],
  }).state
  assert.equal(tryApplyPartitionedTrackGridMeasurements(measured, {
    generation: state.generation,
    measurements: [{ axis: 'row', id: 'body-a', extent: exact(30) }],
  }).ok, false)
  assert.equal(measured.rows.toArray().find(({ id }) => id === 'body-a')?.extent.value, 25)

  const invalid = tryCreatePartitionedTrackGridLayout(
    [
      { id: 'pinned', partition: 'start', extent: exact(10) },
      { id: 'scrolling', partition: 'center', extent: exact(10) },
    ],
    [{ id: 'column', partition: 'center', extent: exact(10) }],
    [{ id: 'crossing', row: 'pinned', column: 'column', rowSpan: 2 }],
  )
  assert.equal(invalid.ok, false)
  assert.equal(tryApplyPartitionedTrackGridMutation(state, {
    type: 'replace-row-tracks',
    tracks: state.rows.toArray().filter(({ id }) => id !== 'body-a'),
  }).ok, false)
  assert.equal(state.generation, 0)
})

test('PTG-04: pinned axes do not request scrolling and snapshots preserve observations', () => {
  const state = fixture()
  const viewport = { x: 60, y: 15, width: 80, height: 40 }
  assert.deepEqual(partitionedTrackGridScrollTarget(state, 'header-left', viewport), { x: 60, y: 15 })
  assert.deepEqual(partitionedTrackGridScrollTarget(state, 'body-middle', viewport, 'start'), { x: 0, y: 0 }, 'the cell begins beside the pinned tracks')

  const restored = restorePartitionedTrackGridLayout(snapshotPartitionedTrackGridLayout(state))
  assert.deepEqual(
    queryPartitionedTrackGridLayout(restored, { viewport }),
    queryPartitionedTrackGridLayout(state, { viewport }),
  )
})

test('PTG-01: an all-pinned grid remains queryable without a center partition', () => {
  const state = createPartitionedTrackGridLayout(
    [
      { id: 'top', partition: 'start', extent: exact(20) },
      { id: 'bottom', partition: 'end', extent: exact(20) },
    ],
    [
      { id: 'left', partition: 'start', extent: exact(30) },
      { id: 'right', partition: 'end', extent: exact(30) },
    ],
    [
      { id: 'top-left', row: 'top', column: 'left' },
      { id: 'bottom-right', row: 'bottom', column: 'right' },
    ],
  )
  const plan = queryPartitionedTrackGridLayout(state, {
    viewport: { x: 0, y: 0, width: 200, height: 120 },
  })
  assert.deepEqual(plan.placements.map(({ id, visible, zIndex }) => [id, visible, zIndex]), [
    ['top-left', true, 2],
    ['bottom-right', true, 2],
  ])
  const past = queryPartitionedTrackGridLayout(state, { viewport: { x: 100, y: 50, width: 200, height: 120 } })
  assert.deepEqual(past.placements, [], 'a viewport past the grid shows nothing of it')
})

test('PTG-01: partitioned queries equal an independent full geometry scan', () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({
    id: `row-${index}`,
    partition: index === 0 ? 'start' : index === 11 ? 'end' : 'center',
    extent: exact(10 + (index % 3)),
  }))
  const columns = Array.from({ length: 10 }, (_, index) => ({
    id: `column-${index}`,
    partition: index < 2 ? 'start' : index >= 8 ? 'end' : 'center',
    extent: exact(15 + (index % 4)),
  }))
  const regions = rows.flatMap((row, rowIndex) => columns.map((column, columnIndex) => ({
    id: `${rowIndex}:${columnIndex}`,
    row: row.id,
    column: column.id,
  })))
  const state = createPartitionedTrackGridLayout(rows, columns, regions, { rowGap: 1, columnGap: 2 })
  const rowGeometry = referenceTracks(rows, 1)
  const columnGeometry = referenceTracks(columns, 2)

  for (let step = 0; step < 32; step += 1) {
    const viewport = { x: (step * 37) % 140, y: (step * 29) % 100, width: 91, height: 73 }
    const expected = regions.filter((region) => {
      const row = rowGeometry.byID.get(region.row)
      const column = columnGeometry.byID.get(region.column)
      const rect = {
        x: referenceProjection(column, columnGeometry, viewport.x, viewport.width),
        y: referenceProjection(row, rowGeometry, viewport.y, viewport.height),
        width: column.extent,
        height: row.extent,
      }
      return intersects(rect, viewport)
    }).map(({ id }) => id).sort()
    const actual = queryPartitionedTrackGridLayout(state, { viewport }).placements.map(({ id }) => id).sort()
    assert.deepEqual(actual, expected)
  }
})

test('ISSUE-088: sparse measurements retain one axis identity and extent observation', () => {
  const rows = Array.from({ length: 600 }, (_, index) => ({ id: `r${index}`, partition: 'center', extent: exact(10) }))
  const columns = Array.from({ length: 600 }, (_, index) => ({ id: `c${index}`, partition: 'center', extent: exact(20) }))
  const state = createPartitionedTrackGridLayout(rows, columns, [{ id: 'cell', row: 'r0', column: 'c0' }])
  let axisReads = 0
  let idReads = 0
  let extentReads = 0
  let kindReads = 0
  let valueReads = 0
  const extent = {
    get kind() { kindReads += 1; return 'exact' },
    get value() { valueReads += 1; return valueReads === 1 ? 15 : 99 },
  }
  const measurement = {
    get axis() { axisReads += 1; return axisReads === 1 ? 'row' : 'column' },
    get id() { idReads += 1; return idReads === 1 ? 'r0' : 'c0' },
    get extent() { extentReads += 1; return extentReads === 1 ? extent : exact(99) },
  }
  const measured = tryApplyPartitionedTrackGridMeasurements(state, {
    generation: state.generation,
    measurements: [measurement],
  })
  assert.equal(measured.ok, true)
  assert.equal(readRepairDiagnostics(measured.value.state)?.mode, 'incremental')
  assert.deepEqual([axisReads, idReads, extentReads, kindReads, valueReads], [1, 1, 1, 1, 1])
  assert.equal(measured.value.state.rows.at(0).id, 'r0')
  assert.deepEqual(measured.value.state.rows.at(0).extent, exact(15))
  assert.equal(measured.value.state.columns.at(0).id, 'c0')
  assert.deepEqual(measured.value.state.columns.at(0).extent, exact(20))

  const stable = tryApplyPartitionedTrackGridMeasurements(measured.value.state, {
    generation: measured.value.state.generation,
    measurements: [{ axis: 'row', id: 'r0', extent: exact(16) }],
  })
  assert.equal(stable.ok, true)
  assert.equal(stable.value.state.rows.at(0).id, 'r0')
  assert.deepEqual(stable.value.state.rows.at(0).extent, exact(16))
})

test('PTG-02: mixed-axis sparse batches commit once and dense batches rebuild', () => {
  const rows = Array.from({ length: 1_024 }, (_, index) => ({ id: `row-${index}`, partition: 'center', extent: exact(10) }))
  const columns = Array.from({ length: 64 }, (_, index) => ({ id: `column-${index}`, partition: 'center', extent: exact(12) }))
  const regions = [{ id: 'region', row: 'row-500', column: 'column-32' }]
  const state = createPartitionedTrackGridLayout(rows, columns, regions)
  const combined = applyPartitionedTrackGridMeasurements(state, {
    generation: state.generation,
    measurements: [
      { axis: 'row', id: 'row-500', extent: exact(17) },
      { axis: 'column', id: 'column-32', extent: exact(19) },
    ],
  }).state
  assert.equal(combined.generation, state.generation + 1)
  const sparseWork = readRepairDiagnostics(combined)
  assert.equal(sparseWork?.mode, 'incremental')
  assert.equal(sparseWork?.changed, 2)
  assert.ok(sparseWork.copiedEntries <= sparseWork.repairBound)
  assert.deepEqual(combined.rows.at(500).extent, exact(17))
  assert.deepEqual(combined.columns.at(32).extent, exact(19))
  const same = applyPartitionedTrackGridMeasurements(combined, {
    generation: combined.generation,
    measurements: [
      { axis: 'row', id: 'row-500', extent: exact(17) },
      { axis: 'column', id: 'column-32', extent: exact(19) },
    ],
  }).state
  assert.equal(same, combined)

  const measurements = Array.from({ length: 16 }, (_, index) => ({ axis: 'row', id: `row-${index}`, extent: exact(11) }))
  const dense = applyPartitionedTrackGridMeasurements(combined, { generation: combined.generation, measurements }).state
  assert.equal(readRepairDiagnostics(dense)?.mode, 'rebuild')
  const rebuilt = createPartitionedTrackGridLayout(dense.rows.toArray(), dense.columns.toArray(), regions)
  const viewport = { x: 350, y: 4_800, width: 300, height: 300 }
  assert.deepEqual(
    queryPartitionedTrackGridLayout(dense, { viewport }).placements,
    queryPartitionedTrackGridLayout(rebuilt, { viewport }).placements,
  )
})

function referenceTracks(tracks, gap) {
  const ordered = ['start', 'center', 'end'].flatMap((partition) => tracks.filter((track) => track.partition === partition))
  let offset = 0
  const byID = new Map()
  const ranges = {}
  for (const partition of ['start', 'center', 'end']) {
    const first = offset
    for (const track of ordered.filter((candidate) => candidate.partition === partition)) {
      byID.set(track.id, { partition, offset, extent: track.extent.value })
      offset += track.extent.value + gap
    }
    if (offset > first) offset -= gap
    ranges[partition] = { offset: first, extent: offset - first }
    if (ordered.some((track) => track.partition === partition)) offset += gap
  }
  if (offset > 0) offset -= gap
  return { byID, ranges }
}

function referenceProjection(track, geometry, viewportStart, viewportExtent) {
  if (track.partition === 'start') return viewportStart + track.offset - geometry.ranges.start.offset
  if (track.partition === 'end') return viewportStart + viewportExtent - geometry.ranges.end.extent + track.offset - geometry.ranges.end.offset
  return track.offset
}

function intersects(left, right) {
  return left.x < right.x + right.width && right.x < left.x + left.width
    && left.y < right.y + right.height && right.y < left.y + left.height
}

test('the same tracks and regions leave a partitioned grid as it is', () => {
  const state = fixture()
  const { rows, columns, regions } = snapshotPartitionedTrackGridLayout(state)
  for (const mutation of [
    { type: 'replace-regions', regions: regions.map((region) => ({ ...region, rowSpan: 1 })) },
    { type: 'replace-row-tracks', tracks: rows },
    { type: 'replace-column-tracks', tracks: columns.map((track) => ({ ...track, extent: { ...track.extent } })) },
  ]) {
    assert.equal(applyPartitionedTrackGridMutation(state, mutation).state, state, mutation.type)
    const key = mutation.regions === undefined ? 'tracks' : 'regions'
    const fewer = applyPartitionedTrackGridMutation(state, key === 'regions' ? { ...mutation, regions: regions.slice(1) } : { ...mutation, tracks: mutation.tracks.map((track) => ({ ...track, extent: exact(7) })) }).state
    assert.equal(fewer.generation, state.generation + 1, mutation.type)
  }
})

test('a partitioned grid refuses what is no list of tracks or regions', () => {
  const track = { id: 'a', partition: 'center', extent: exact(1) }
  for (const value of [null, undefined, {}, [null]]) {
    for (const lists of [[value, [track], []], [[track], value, []], [[track], [track], value]]) {
      assert.equal(tryCreatePartitionedTrackGridLayout(...lists).error?.code, 'virtual-layout-domain-mismatch')
    }
  }
})
