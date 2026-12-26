import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDataGridVirtualAdapter,
  createDataTableVirtualAdapter,
  createDataTreeGridVirtualAdapter,
  getTabularVirtualRowKey,
  measureTabularVirtualSpan,
  planTabularVirtualAccess,
  planTabularVirtualWindow,
  reconcileDataGridVirtualAdapter,
  reconcileDataTableVirtualAdapter,
  reconcileDataTreeGridVirtualAdapter,
  tryCreateDataGridVirtualAdapter,
  tryCreateDataTableVirtualAdapter,
  tryCreateDataTreeGridVirtualAdapter,
} from '../../.verification-dist/virtual.js'

const exact = (value) => ({ kind: 'exact', value })
const estimated = (value) => ({ kind: 'estimated', value })
const row = (id) => ({ kind: 'leaf', id, cells: { name: id, score: id.length } })
const gap = (start, count) => ({ kind: 'gap', start, count })
const detail = (parentRowID) => ({ kind: 'detail', parentRowID })
const noSpans = { count: 0, cells: new Map(), diagnostics: [], diagnosticCount: 0 }

function tableProjection(ids, generation = 1) {
  return { generation, rows: ids.map(row), columns: { start: [], center: ['name', 'score'], end: [] }, spans: noSpans, rowSelection: { kind: 'explicit-rows', rowIDs: [] }, expansion: [] }
}

function profileRow(entry) {
  const id = entry.kind === 'leaf' ? entry.id : entry.kind === 'gap' ? `gap:${entry.start}` : `detail:${entry.parentRowID}`
  return { row: entry, rowID: id, parentRowID: null, depth: 0, cells: [] }
}

function gridProjection(ids, columns = { start: [], center: ['name', 'score'], end: [] }, generation = 1, spans = noSpans) {
  const all = [...columns.start, ...columns.center, ...columns.end]
  return {
    generation,
    rows: ids.map((id) => ({ row: row(id), rowID: id, parentRowID: null, depth: 0, cells: all.map((columnID) => ({ rowID: id, columnID })) })),
    columns,
    spans,
    spanSemantics: 'visual',
    cursor: { current: null, preferredColumnID: null },
    edit: { kind: 'navigation' },
    rowSelection: { kind: 'explicit-rows', rowIDs: [] },
    expansion: { expandedRowIDs: [] },
  }
}

function spansOf(entries) {
  const cells = new Map()
  for (const [owner, rows, columns] of entries) {
    for (let rowOffset = 0; rowOffset < rows; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < columns; columnOffset += 1) {
        const rowID = `r${Number(owner.rowID.slice(1)) + rowOffset}`
        const columnID = owner.columns[Number(owner.columnIndex) + columnOffset]
        const byColumn = cells.get(rowID) ?? new Map()
        byColumn.set(columnID, { owner: { rowID: owner.rowID, columnID: owner.columns[owner.columnIndex] }, rows, columns })
        cells.set(rowID, byColumn)
      }
    }
  }
  return { count: entries.length, cells, diagnostics: [], diagnosticCount: 0 }
}

function plan(state, strategy, viewport, overscan = 0) {
  const result = strategy.tryQuery(state, { viewport, overscan })
  assert.equal(result.ok, true)
  return result.value
}

test('TAB-VIR-01: DataTable reconciliation preserves measured stable identities across insert remove and reorder', () => {
  const adapter = createDataTableVirtualAdapter({ projection: tableProjection(['r1', 'r2']), rowExtents: { kind: 'uniform', extent: estimated(24) }, crossExtent: 320 })
  const queried = plan(adapter.state, adapter.strategy, { x: 0, y: 0, width: 320, height: 24 })
  assert.deepEqual(queried.placements.map(({ id }) => id), ['r1'])
  assert.equal(queried.placements[0].rect.width, 320)
  assert.equal(queried.contentSize.width, 320)
  const measured = adapter.strategy.tryMeasure(adapter.state, { generation: adapter.state.generation, measurements: [{ index: 0, extent: exact(41) }], anchor: null })
  assert.equal(measured.ok, true)
  const reconciled = reconcileDataTableVirtualAdapter(adapter, measured.value.state, tableProjection(['r3', 'r1'], 9))
  assert.equal(reconciled.ok, true)
  assert.equal(reconciled.value.expectedVirtualGeneration, measured.value.state.generation)
  assert.equal(reconciled.value.projectionGeneration, 9)
  assert.deepEqual(reconciled.value.state.domain.ids, ['r3', 'r1'])
  assert.deepEqual(reconciled.value.state.extents.extentAt(1), exact(41))
  assert.deepEqual(reconciled.value.adapter.locateRow('r1'), { id: 'r1', index: 1 })
})

test('TAB-VIR-02: reconciliation rejects stale unrelated Virtual state without conflating projection generation', () => {
  const adapter = createDataTableVirtualAdapter({ projection: tableProjection(['r1']), rowExtents: { kind: 'uniform', extent: exact(20) }, crossExtent: 320 })
  const first = reconcileDataTableVirtualAdapter(adapter, adapter.state, tableProjection(['r1', 'r2'], 50))
  assert.equal(first.ok, true)
  const stale = reconcileDataTableVirtualAdapter(first.value.adapter, adapter.state, tableProjection(['r1'], 51))
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'virtual-generation-mismatch')
  assert.equal(first.value.projectionGeneration, 50)
  assert.notEqual(first.value.expectedVirtualGeneration, first.value.projectionGeneration)
})

test('TAB-VIR-03: a gap is one entry of its rows, a detail is a measured row, and a gap that changes its count is replaced', () => {
  const extents = { kind: 'entries', row: estimated(40), detail: estimated(120), gapRow: estimated(40), openGapRows: 10 }
  const projection = (rows, generation = 1) => ({ ...tableProjection([]), generation, rows })
  const adapter = createDataTableVirtualAdapter({
    projection: projection([row('r0'), detail('r0'), row('r1'), gap(2, 998)]),
    rowExtents: extents,
    crossExtent: 320,
  })
  assert.deepEqual(adapter.state.domain.ids, ['r0', 'detail:r0', 'r1', 'gap:2:998'])
  assert.equal(adapter.state.extents.extentAt(1).value, 120)
  assert.equal(adapter.state.extents.extentAt(3).value, 998 * 40)
  const open = createDataTableVirtualAdapter({ projection: projection([row('r0'), gap(1, null)]), rowExtents: extents, crossExtent: 320 })
  assert.equal(open.state.extents.extentAt(1).value, 400)

  const measured = adapter.strategy.tryMeasure(adapter.state, { generation: adapter.state.generation, measurements: [{ index: 1, extent: exact(150) }], anchor: null })
  assert.equal(measured.ok, true)
  // A block of rows loads inside the gap: the gap's key and extent change, the measured detail stays.
  const next = reconcileDataTableVirtualAdapter(adapter, measured.value.state, projection([row('r0'), detail('r0'), row('r1'), row('r2'), row('r3'), gap(4, 996)], 2))
  assert.equal(next.ok, true)
  assert.deepEqual(next.value.state.domain.ids, ['r0', 'detail:r0', 'r1', 'r2', 'r3', 'gap:4:996'])
  assert.deepEqual(next.value.state.extents.extentAt(1), exact(150))
  assert.equal(next.value.state.extents.extentAt(5).value, 996 * 40)
  assert.equal(next.value.state.extents.totalExtent, 40 + 150 + 40 * 3 + 996 * 40)
})

test('TAB-VIR-04: a grid is a row layout and a column layout, and a covered cell is located at its owner', () => {
  const columns = { start: ['name'], center: ['score', 'city', 'zip'], end: ['total'] }
  const spans = spansOf([[{ rowID: 'r1', columns: ['name', 'score', 'city', 'zip', 'total'], columnIndex: 1 }, 2, 2]])
  const adapter = createDataGridVirtualAdapter({
    projection: gridProjection(['r0', 'r1', 'r2', 'r3'], columns, 1, spans),
    rowExtents: { kind: 'uniform', extent: estimated(28) },
    columnExtents: { kind: 'by-id', getExtent: (id) => exact(id === 'name' ? 160 : 100) },
  })
  assert.deepEqual(adapter.partitions, { start: 1, center: 3, end: 1 })
  assert.deepEqual(adapter.state.columns.domain.ids, ['name', 'score', 'city', 'zip', 'total'])
  assert.equal(adapter.state.columns.axis, 'horizontal')
  assert.equal(adapter.state.columns.extents.totalExtent, 560)
  assert.deepEqual(adapter.locateColumn('zip'), { id: 'zip', index: 3 })
  assert.deepEqual(adapter.locateCell({ rowID: 'r2', columnID: 'city' }), { cell: { rowID: 'r1', columnID: 'score' }, rowIndex: 1, columnIndex: 1 })
  assert.deepEqual(adapter.locateCell({ rowID: 'r3', columnID: 'zip' }), { cell: { rowID: 'r3', columnID: 'zip' }, rowIndex: 3, columnIndex: 3 })
  assert.equal(adapter.locateCell({ rowID: 'r9', columnID: 'zip' }), null)

  const measured = adapter.rowStrategy.tryMeasure(adapter.state.rows, { generation: adapter.state.rows.generation, measurements: [{ index: 1, extent: exact(37) }], anchor: null })
  const resized = adapter.columnStrategy.tryMeasure(adapter.state.columns, { generation: adapter.state.columns.generation, measurements: [{ index: 1, extent: exact(144) }], anchor: null })
  assert.equal(measured.ok && resized.ok, true)
  // A center column becomes pinned and a row moves: both layouts keep what they measured.
  const next = gridProjection(['r1', 'r0', 'r4'], { start: ['name', 'score'], center: ['city', 'zip'], end: ['total'] }, 7)
  const reconciled = reconcileDataGridVirtualAdapter(adapter, { rows: measured.value.state, columns: resized.value.state }, next)
  assert.equal(reconciled.ok, true)
  assert.deepEqual(reconciled.value.state.rows.domain.ids, ['r1', 'r0', 'r4'])
  assert.deepEqual(reconciled.value.state.rows.extents.extentAt(0), exact(37))
  assert.deepEqual(reconciled.value.state.columns.extents.extentAt(1), exact(144))
  assert.deepEqual(reconciled.value.adapter.partitions, { start: 2, center: 2, end: 1 })
  assert.equal(reconciled.value.projectionGeneration, 7)
  assert.equal(reconciled.value.adapter.rowStrategy, adapter.rowStrategy)

  const tree = createDataTreeGridVirtualAdapter({
    projection: gridProjection(['r1'], { start: [], center: ['name'], end: [] }, 9),
    rowExtents: { kind: 'uniform', extent: estimated(28) },
    columnExtents: { kind: 'uniform', extent: estimated(120) },
  })
  const moved = reconcileDataTreeGridVirtualAdapter(tree, tree.state, gridProjection(['r1', 'r2'], { start: [], center: ['name'], end: [] }, 10))
  assert.deepEqual(moved.value.state.rows.domain.ids, ['r1', 'r2'])
})

test('TAB-VIR-05: ceilings reject on lengths before a row, a column or an extent is read', () => {
  const count = 100_000
  const reads = { rows: 0, extents: 0 }
  const entries = Array.from({ length: count }, (_, index) => {
    const entry = {}
    Object.defineProperty(entry, 'row', { enumerable: true, get() { reads.rows += 1; return row(`r${index}`) } })
    Object.defineProperty(entry, 'id', { enumerable: true, get() { reads.rows += 1; return `r${index}` } })
    return entry
  })
  const rowExtents = { kind: 'by-id', getExtent: () => { reads.extents += 1; return exact(20) } }
  const columnExtents = { kind: 'by-id', getExtent: () => { reads.extents += 1; return exact(80) } }
  const oneColumn = { start: [], center: ['name'], end: [] }
  const limits = { maxRowEntries: 1, maxColumns: 1 }

  const table = tryCreateDataTableVirtualAdapter({ projection: { generation: 2, rows: entries }, rowExtents, crossExtent: 320, limits })
  assert.equal(table.ok, false)
  assert.equal(table.error.code, 'item-ceiling-exceeded')
  for (const create of [tryCreateDataGridVirtualAdapter, tryCreateDataTreeGridVirtualAdapter]) {
    const result = create({ projection: { generation: 2, rows: entries, columns: oneColumn }, rowExtents, columnExtents, limits })
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'item-ceiling-exceeded')
  }
  assert.deepEqual(reads, { rows: 0, extents: 0 })

  let columnReads = 0
  const wide = new Array(2)
  for (let index = 0; index < wide.length; index += 1) {
    Object.defineProperty(wide, index, { enumerable: true, get() { columnReads += 1; return `c${index}` } })
  }
  const columns = tryCreateDataGridVirtualAdapter({ projection: { ...gridProjection(['r0']), columns: { start: [], center: wide, end: [] } }, rowExtents, columnExtents, limits })
  assert.equal(columns.ok, false)
  assert.equal(columns.error.code, 'item-ceiling-exceeded')
  assert.equal(columnReads, 0)

  const current = tryCreateDataGridVirtualAdapter({ projection: gridProjection(['r0'], oneColumn), rowExtents, columnExtents, limits })
  const rejected = reconcileDataGridVirtualAdapter(current.value, current.value.state, { generation: 3, rows: entries, columns: oneColumn })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'item-ceiling-exceeded')
  assert.equal(reads.rows, 0)
})

test('TAB-VIR-06: by-id extent callbacks fail through a typed coordinate boundary', () => {
  const rows = tryCreateDataTableVirtualAdapter({
    projection: tableProjection(['r1']),
    rowExtents: { kind: 'by-id', getExtent: () => { throw new Error('row failed') } },
    crossExtent: 320,
  })
  assert.equal(rows.ok, false)
  assert.equal(rows.error.code, 'extent-policy-failed')
  assert.deepEqual(rows.error.details, { axis: 'row', id: 'r1', index: 0, message: 'row failed' })

  const columns = tryCreateDataGridVirtualAdapter({
    projection: gridProjection(['r1']),
    rowExtents: { kind: 'uniform', extent: exact(20) },
    columnExtents: { kind: 'by-id', getExtent: (id, index) => {
      if (id === 'score') throw new Error('column failed')
      return exact(80 + index)
    } },
  })
  assert.equal(columns.ok, false)
  assert.equal(columns.error.code, 'extent-policy-failed')
  assert.deepEqual(columns.error.details, { axis: 'column', id: 'score', index: 1, message: 'column failed' })
})

test('ISSUE-077: Virtual adapter limit accessors fail through typed construction Results', () => {
  const throwingLimits = () => {
    const limits = {}
    Object.defineProperty(limits, 'maxRowEntries', {
      enumerable: true,
      get() { throw new Error('virtual limit getter executed') },
    })
    return limits
  }
  const cases = [
    () => tryCreateDataTableVirtualAdapter({
      projection: tableProjection(['r1']),
      rowExtents: { kind: 'uniform', extent: exact(20) },
      crossExtent: 320,
      limits: throwingLimits(),
    }),
    () => tryCreateDataGridVirtualAdapter({
      projection: gridProjection(['r1']),
      rowExtents: { kind: 'uniform', extent: exact(20) },
      columnExtents: { kind: 'uniform', extent: exact(80) },
      limits: throwingLimits(),
    }),
    () => tryCreateDataTreeGridVirtualAdapter({
      projection: gridProjection(['r1']),
      rowExtents: { kind: 'uniform', extent: exact(20) },
      columnExtents: { kind: 'uniform', extent: exact(80) },
      limits: throwingLimits(),
    }),
  ]
  for (const create of cases) {
    let result
    assert.doesNotThrow(() => { result = create() })
    assert.equal(result.ok, false)
    assert.equal(result.error.class, 'construction')
    assert.equal(result.error.code, 'invalid-max-items')
  }

  const invalidScalar = tryCreateDataTableVirtualAdapter({
    projection: tableProjection(['r1']),
    rowExtents: { kind: 'uniform', extent: exact(20) },
    crossExtent: 320,
    limits: { maxRowEntries: 0 },
  })
  assert.equal(invalidScalar.ok, false)
  assert.equal(invalidScalar.error.code, 'invalid-max-items')
})

test('TAB-VIR-07: sparse repair is bounded and bulk replacement reuses stable measurements', () => {
  const ids = Array.from({ length: 128 }, (_, index) => `r${index}`)
  let extentCalls = 0
  const adapter = createDataTableVirtualAdapter({
    projection: tableProjection(ids),
    rowExtents: { kind: 'by-id', getExtent: (_id, index) => { extentCalls += 1; return estimated(20 + index) } },
    crossExtent: 320,
  })
  const measured = adapter.strategy.tryMeasure(adapter.state, {
    generation: adapter.state.generation,
    measurements: [{ index: 64, extent: exact(77) }],
    anchor: null,
  })
  assert.equal(measured.ok, true)

  const sparse = reconcileDataTableVirtualAdapter(adapter, measured.value.state, tableProjection(['r0', 'new-sparse', ...ids.slice(1)], 2))
  assert.equal(sparse.ok, true)
  assert.equal(sparse.value.mutations.length, 1)
  assert.equal(extentCalls, 129)

  const rotatedIDs = [...ids.slice(31), ...ids.slice(0, 31)]
  const rotated = reconcileDataTableVirtualAdapter(adapter, measured.value.state, tableProjection(rotatedIDs, 3))
  assert.equal(rotated.ok, true)
  assert.equal(rotated.value.mutations.length, 1)
  assert.equal(rotated.value.mutations[0].patch.type, 'move')

  const target = ['new-bulk-a', ...ids.slice(4).reverse(), 'new-bulk-b']
  const bulk = reconcileDataTableVirtualAdapter(adapter, measured.value.state, tableProjection(target, 4))
  assert.equal(bulk.ok, true)
  assert.equal(bulk.value.mutations.length, 1)
  assert.deepEqual(bulk.value.mutations[0].patch, { type: 'splice', index: 0, deleteCount: 128, inserted: target })
  assert.equal(extentCalls, 131)
  assert.deepEqual(bulk.value.state.extents.extentAt(target.indexOf('r64')), exact(77))
})

test('TAB-VIR-13: a block that replaces a gap is one splice, whatever number of rows it brings', () => {
  const extents = { kind: 'entries', row: estimated(40), detail: estimated(96), gapRow: estimated(40) }
  const projection = (rows, generation) => ({ ...tableProjection([]), generation, rows })
  const adapter = createDataTableVirtualAdapter({
    projection: projection([gap(0, 500), row('r500'), row('r501'), gap(502, 498)], 1),
    rowExtents: extents,
    crossExtent: 320,
  })
  const block = Array.from({ length: 100 }, (_, index) => row(`r${index}`))
  const arrived = reconcileDataTableVirtualAdapter(adapter, adapter.state, projection([...block, detail('r3'), gap(100, 400), row('r500'), row('r501'), gap(502, 498)], 2))
  assert.equal(arrived.ok, true)
  assert.equal(arrived.value.mutations.length, 1, 'removing the gap and adding the rows is one replacement')
  assert.deepEqual(
    [arrived.value.mutations[0].patch.index, arrived.value.mutations[0].patch.deleteCount, arrived.value.mutations[0].patch.inserted.length],
    [0, 1, 102],
  )
  // Separate runs stay separate patches, in order, each at its place after the earlier ones were applied.
  const spread = reconcileDataTableVirtualAdapter(adapter, adapter.state, projection([row('new-top'), gap(0, 500), row('r501'), gap(502, 498), row('new-end')], 3))
  assert.equal(spread.ok, true)
  assert.deepEqual(spread.value.mutations.map(({ patch }) => [patch.index, patch.deleteCount, patch.inserted.join()]), [[0, 0, 'new-top'], [2, 1, ''], [4, 0, 'new-end']])
  assert.deepEqual(spread.value.state.domain.ids, ['new-top', 'gap:0:500', 'r501', 'gap:502:498', 'new-end'])
})

test('TAB-VIR-14: the patches of any reconciliation turn the old entries into the new ones and stay immutable', () => {
  let seed = 20_261_214
  const random = (bound) => {
    seed = (seed + 0x6d2b79f5) | 0
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return (((mixed ^ (mixed >>> 14)) >>> 0) % bound)
  }
  const projection = (ids, generation) => ({ ...tableProjection(ids), generation })
  for (let round = 0; round < 300; round += 1) {
    const size = 1 + random(60)
    const ids = Array.from({ length: size }, (_, index) => `r${index}`)
    const target = ids.filter(() => random(5) !== 0)
    for (let additions = random(12), serial = 0; additions > 0; additions -= 1, serial += 1) {
      target.splice(random(target.length + 1), 0, `n${serial}`)
    }
    if (random(4) === 0 && target.length > 1) { const from = random(target.length); target.splice(random(target.length), 0, ...target.splice(from, 1)) }
    const adapter = createDataTableVirtualAdapter({ projection: projection(ids, 1), rowExtents: { kind: 'uniform', extent: exact(20) }, crossExtent: 320 })
    const next = reconcileDataTableVirtualAdapter(adapter, adapter.state, projection(target, 2))
    assert.equal(next.ok, true, `round ${round}`)
    const applied = [...ids]
    for (const { patch } of next.value.mutations) {
      assert.equal(Object.isFrozen(patch), true)
      if (patch.type === 'splice') {
        assert.equal(Object.isFrozen(patch.inserted), true)
        applied.splice(patch.index, patch.deleteCount, ...patch.inserted)
      } else applied.splice(patch.to, 0, ...applied.splice(patch.from, patch.count))
    }
    assert.deepEqual(applied, target, `round ${round}: the patches apply to the target`)
    assert.deepEqual(next.value.state.domain.ids, target, `round ${round}: the state follows the target`)
  }
})

test('TAB-VIR-08: locators reuse production indexes without array scans', () => {
  const ids = Array.from({ length: 256 }, (_, index) => `r${index}`)
  const table = createDataTableVirtualAdapter({ projection: tableProjection(ids), rowExtents: { kind: 'uniform', extent: exact(20) }, crossExtent: 320 })
  const grid = createDataGridVirtualAdapter({
    projection: gridProjection(ids),
    rowExtents: { kind: 'uniform', extent: exact(20) },
    columnExtents: { kind: 'uniform', extent: exact(80) },
  })
  const originalIndexOf = Array.prototype.indexOf
  let scans = 0
  Array.prototype.indexOf = function (...args) { scans += 1; return originalIndexOf.apply(this, args) }
  try {
    for (let index = 0; index < 100; index += 1) {
      assert.deepEqual(table.locateRow('r255'), { id: 'r255', index: 255 })
      assert.deepEqual(grid.locateRow('r255'), { id: 'r255', index: 255 })
      assert.deepEqual(grid.locateColumn('score'), { id: 'score', index: 1 })
      assert.deepEqual(grid.locateCell({ rowID: 'r255', columnID: 'score' }), { cell: { rowID: 'r255', columnID: 'score' }, rowIndex: 255, columnIndex: 1 })
    }
  } finally {
    Array.prototype.indexOf = originalIndexOf
  }
  assert.equal(scans, 0)
})

test('TAB-VIR-09: the window renders the plan, the retained rows and the owners of merged cells, with the room around them', () => {
  const ids = Array.from({ length: 200 }, (_, index) => `r${index}`)
  const columns = { start: ['name'], center: Array.from({ length: 40 }, (_, index) => `c${index}`), end: ['total'] }
  const all = [...columns.start, ...columns.center, ...columns.end]
  // r50 owns a block of 3 rows by 2 columns at c10; c4 of r60 spans into c5.
  const spans = spansOf([
    [{ rowID: 'r50', columns: all, columnIndex: 11 }, 3, 2],
    [{ rowID: 'r60', columns: all, columnIndex: 5 }, 1, 2],
  ])
  const adapter = createDataGridVirtualAdapter({
    projection: gridProjection(ids, columns, 1, spans),
    rowExtents: { kind: 'uniform', extent: exact(20) },
    columnExtents: { kind: 'by-id', getExtent: (id) => exact(id === 'name' || id === 'total' ? 100 : 50) },
  })
  const rowPlan = plan(adapter.state.rows, adapter.rowStrategy, { x: 0, y: 52 * 20, width: 400, height: 100 })
  const columnPlan = plan(adapter.state.columns, adapter.columnStrategy, { x: 100 + 10 * 50, width: 200, y: 0, height: 1 })
  const window = planTabularVirtualWindow(adapter, { columns, spans }, { rows: rowPlan, columns: columnPlan, layouts: adapter.state, retain: ['r5', null, 'missing', 'r5'] })
  // 5 rows at 52..56 plus the retained r5 and the owner of the merged block that covers r52, r53 and r54.
  assert.deepEqual(window.rows.map(({ key }) => key), ['r5', 'r50', 'r52', 'r53', 'r54', 'r55', 'r56'].toSorted((left, right) => Number(left.slice(1)) - Number(right.slice(1))))
  assert.deepEqual(window.rows[0], { index: 5, key: 'r5', offset: 100, extent: 20 })
  const owner = window.rows.find(({ key }) => key === 'r50')
  assert.deepEqual(owner, { index: 50, key: 'r50', offset: 1000, extent: 20 })
  assert.equal(window.tail, 200 * 20 - 57 * 20)
  // Columns 10 to 13 are visible; the merged block starts at c10, inside the range, and no owner sits further left.
  assert.deepEqual(window.columns, { start: 10, end: 14, before: 500, after: (40 - 14) * 50 })
  assert.equal(window.columns.before + window.columns.after + (window.columns.end - window.columns.start) * 50, 40 * 50)

  // Scrolled so that only c11 of the span is in the window: its owner at c10 is added.
  const narrow = plan(adapter.state.columns, adapter.columnStrategy, { x: 100 + 11 * 50, width: 40, y: 0, height: 1 })
  const closed = planTabularVirtualWindow(adapter, { columns, spans }, { rows: rowPlan, columns: narrow, layouts: adapter.state })
  assert.equal(closed.columns.start, 10)
  assert.equal(closed.columns.before, 500)
  // A covered cell of an unrendered column asks nothing of its owner.
  const away = plan(adapter.state.columns, adapter.columnStrategy, { x: 100 + 30 * 50, width: 100, y: 0, height: 1 })
  const far = planTabularVirtualWindow(adapter, { columns, spans }, { rows: rowPlan, columns: away, layouts: adapter.state })
  assert.equal(far.columns.start, 30)
  assert.deepEqual(far.rows.map(({ key }) => key), ['r52', 'r53', 'r54', 'r55', 'r56'])

  // Rows measured and columns resized since the adapter was made move what lies outside the plans too.
  const measure = (strategy, state, count, value) => strategy.tryMeasure(state, { generation: state.generation, measurements: Array.from({ length: count }, (_, index) => ({ index, extent: exact(value) })) }).value.state
  const layouts = { rows: measure(adapter.rowStrategy, adapter.state.rows, 60, 10), columns: measure(adapter.columnStrategy, adapter.state.columns, 11, 30) }
  const measured = planTabularVirtualWindow(adapter, { columns, spans }, {
    layouts, retain: ['r5'],
    rows: plan(layouts.rows, adapter.rowStrategy, { x: 0, y: 520, width: 400, height: 50 }),
    columns: plan(layouts.columns, adapter.columnStrategy, { x: 30 + 10 * 30, width: 200, y: 0, height: 1 }),
  })
  assert.deepEqual(measured.rows[0], { index: 5, key: 'r5', offset: 50, extent: 10 })
  assert.equal(measured.columns.before, 300)

  const table = createDataTableVirtualAdapter({ projection: tableProjection(ids), rowExtents: { kind: 'uniform', extent: exact(20) }, crossExtent: 320 })
  const tablePlan = plan(table.state, table.strategy, { x: 0, y: 52 * 20, width: 320, height: 40 })
  const rowspan = planTabularVirtualWindow(table, { spans: spansOf([[{ rowID: 'r50', columns: ['name'], columnIndex: 0 }, 4, 1]]) }, { rows: tablePlan, layouts: { rows: table.state } })
  // A native table keeps the rows between the owner and the plan, so a rowspan never crosses omitted rows.
  assert.deepEqual(rowspan.rows.map(({ key }) => key), ['r50', 'r51', 'r52', 'r53'])
  assert.equal(rowspan.columns, null)
})

test('TAB-VIR-16: a retained row of a table brings only itself, and the rows up to its merged cell', () => {
  const ids = Array.from({ length: 1_000 }, (_, index) => `r${index}`)
  const table = createDataTableVirtualAdapter({ projection: tableProjection(ids), rowExtents: { kind: 'uniform', extent: exact(20) }, crossExtent: 320 })
  const keys = (top, retain, spans = noSpans) => planTabularVirtualWindow(table, { spans }, {
    rows: plan(table.state, table.strategy, { x: 0, y: top * 20, width: 320, height: 40 }), layouts: { rows: table.state }, retain,
  }).rows.map(({ key }) => key)
  assert.deepEqual(keys(500, ['r3']), ['r3', 'r500', 'r501'])
  assert.deepEqual(keys(500, ['r900']), ['r500', 'r501', 'r900'])
  const merged = spansOf([[{ rowID: 'r100', columns: ['name'], columnIndex: 0 }, 5, 1]])
  assert.deepEqual(keys(0, ['r103'], merged), ['r0', 'r1', 'r100', 'r101', 'r102', 'r103'])
})

test('TAB-VIR-15: a row whose ID reads like the key of a detail or a gap has a key of its own', () => {
  const extents = { kind: 'entries', row: estimated(40), detail: estimated(120), gapRow: estimated(40) }
  const entries = [row('a'), detail('a'), row('detail:a'), detail('detail:a'), row('row:detail:a'), row('gap:6:4'), gap(6, 4)]
  const adapter = createDataTableVirtualAdapter({ projection: { ...tableProjection([]), rows: entries }, rowExtents: extents, crossExtent: 320 })
  assert.equal(new Set(adapter.state.domain.ids).size, entries.length)
  assert.deepEqual(entries.map(getTabularVirtualRowKey), adapter.state.domain.ids)
  const index = (id) => adapter.locateRow(id)?.index ?? null
  assert.deepEqual(['a', 'detail:a', 'row:detail:a', 'gap:6:4', 'detail:detail:a', 'missing'].map(index), [0, 2, 4, 5, 3, null], 'a row goes before the entry its ID reads like')

  const columns = { start: [], center: ['name', 'score'], end: [] }
  const projection = gridProjection(['a', 'detail:a', 'z'], columns)
  const spans = { count: 1, cells: new Map([['detail:a', new Map([['name', { owner: { rowID: 'detail:a', columnID: 'name' }, rows: 2, columns: 1 }]])], ['z', new Map([['name', { owner: { rowID: 'detail:a', columnID: 'name' }, rows: 2, columns: 1 }]])]]), diagnostics: [], diagnosticCount: 0 }
  const rows = projection.rows.toSpliced(1, 0, profileRow(detail('a')))
  const grid = createDataGridVirtualAdapter({ projection: { ...projection, rows, spans }, rowExtents: { kind: 'by-id', getExtent: (id) => exact(id === 'detail:a' ? 30 : 10) }, columnExtents: { kind: 'uniform', extent: exact(30) } })
  assert.deepEqual(grid.locateCell({ rowID: 'z', columnID: 'name' }), { cell: { rowID: 'detail:a', columnID: 'name' }, rowIndex: 2, columnIndex: 0 })
  assert.equal(grid.state.rows.extents.extentAt(2).value, 30, 'the policy is asked for the row by its ID')
  assert.deepEqual(measureTabularVirtualSpan(grid.state.rows, rows.map(({ row: entry }) => entry), { rowID: 'detail:a', rows: 2 }), { size: 40, own: 30 })
  const window = planTabularVirtualWindow(grid, { columns, spans }, {
    rows: plan(grid.state.rows, grid.rowStrategy, { x: 0, y: 70, width: 60, height: 10 }), layouts: grid.state,
  })
  assert.deepEqual(window.rows.map(({ index: at }) => at), [2, 3])
})

test('TAB-VIR-10: a gap maps to the rows of its extent and the access is aligned to blocks', () => {
  const entries = [gap(0, 200), row('r200'), row('r201'), detail('r201'), row('r202'), gap(203, 997)]
  const extents = { kind: 'entries', row: exact(40), gapRow: estimated(40), detail: estimated(100), openGapRows: 8 }
  const adapter = createDataTableVirtualAdapter({ projection: { generation: 1, rows: entries, columns: { start: [], center: [], end: [] }, spans: noSpans }, rowExtents: extents, crossExtent: 320 })
  assert.equal(adapter.state.extents.totalExtent, 200 * 40 + 40 + 40 + 100 + 40 + 997 * 40)
  // The viewport sits 50 rows into the first gap.
  const inGap = plan(adapter.state, adapter.strategy, { x: 0, y: 50 * 40, width: 320, height: 10 * 40 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, inGap, { blockSize: 100, total: 1200 }), { start: 0, size: 100 })
  const seam = plan(adapter.state, adapter.strategy, { x: 0, y: 190 * 40, width: 320, height: 20 * 40 })
  // Rows 190 to 199 are in the gap and r200 and later are loaded: two blocks.
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, seam, { blockSize: 100, total: 1200 }), { start: 100, size: 200 })
  // The second gap starts at 8,220; 500 rows into it is row 703.
  const tailGap = plan(adapter.state, adapter.strategy, { x: 0, y: 8220 + 500 * 40 + 100, width: 320, height: 400 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, tailGap, { blockSize: 100, total: 1200 }), { start: 700, size: 100 })
  // The known total bounds the last block.
  const end = plan(adapter.state, adapter.strategy, { x: 0, y: adapter.state.extents.totalExtent - 200, width: 320, height: 200 })
  const last = planTabularVirtualAccess(adapter, entries, end, { blockSize: 500, total: 1200 })
  assert.equal(last.start + last.size, 1200)
  assert.equal(planTabularVirtualAccess(adapter, [], inGap, { blockSize: 100 }), null)

  const open = [row('r0'), row('r1'), gap(2, null)]
  const openAdapter = createDataTableVirtualAdapter({ projection: { generation: 1, rows: open, columns: { start: [], center: [], end: [] }, spans: noSpans }, rowExtents: extents, crossExtent: 320 })
  const openPlan = plan(openAdapter.state, openAdapter.strategy, { x: 0, y: 0, width: 320, height: 400 })
  assert.deepEqual(planTabularVirtualAccess(openAdapter, open, openPlan, { blockSize: 4 }), { start: 0, size: 12 })
})

test('TAB-VIR-12: a grouped window projects its gaps, so the layout is as tall as the total and any block can be asked for', () => {
  // Window 20 to 24 of 50 rows, with one context row in front that takes the position before it.
  const entries = [gap(0, 19), row('context'), row('t0'), row('t1'), row('t2'), row('t3'), row('t4'), gap(25, 25)]
  const extents = { kind: 'entries', row: exact(40), gapRow: estimated(40), detail: estimated(100), openGapRows: 8 }
  const adapter = createDataTableVirtualAdapter({ projection: { generation: 1, rows: entries, columns: { start: [], center: [], end: [] }, spans: noSpans }, rowExtents: extents, crossExtent: 320 })
  assert.equal(adapter.state.extents.totalExtent, 50 * 40)
  const options = { blockSize: 10, total: 50 }
  // Rows 20 to 24 are positioned by the gap before them, whatever their place among the entries.
  const loaded = plan(adapter.state, adapter.strategy, { x: 0, y: 20 * 40, width: 320, height: 5 * 40 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, loaded, options), { start: 20, size: 10 })
  // Scrolling back up into the leading gap asks for the blocks above, and down into the trailing gap for the blocks below.
  const above = plan(adapter.state, adapter.strategy, { x: 0, y: 3 * 40, width: 320, height: 4 * 40 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, above, options), { start: 0, size: 10 })
  const below = plan(adapter.state, adapter.strategy, { x: 0, y: 45 * 40, width: 320, height: 4 * 40 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, below, options), { start: 40, size: 10 })
  // A viewport over the seam between the leading gap and the rows reaches both runs.
  const seam = plan(adapter.state, adapter.strategy, { x: 0, y: 15 * 40, width: 320, height: 10 * 40 })
  assert.deepEqual(planTabularVirtualAccess(adapter, entries, seam, options), { start: 10, size: 20 })
})

test('TAB-VIR-11: a merged cell takes the extents of the rows and details it covers, and the other axis never hides a plan', () => {
  const entries = [row('r0'), row('r1'), detail('r1'), row('r2'), row('r3')]
  const extents = { kind: 'entries', row: estimated(40), detail: estimated(60), gapRow: estimated(40) }
  const adapter = createDataTableVirtualAdapter({ projection: { generation: 1, rows: entries, columns: { start: [], center: [], end: [] }, spans: noSpans }, rowExtents: extents })
  // r1 covers 2 rows: itself, its own detail and r2.
  assert.deepEqual(measureTabularVirtualSpan(adapter.state, entries, { rowID: 'r1', rows: 2 }), { size: 40 + 60 + 40, own: 40 })
  assert.deepEqual(measureTabularVirtualSpan(adapter.state, entries, { rowID: 'r0', rows: 1 }), { size: 40, own: 40 })
  // A span cannot run past the last entry, and an unknown row has no extent.
  assert.deepEqual(measureTabularVirtualSpan(adapter.state, entries, { rowID: 'r3', rows: 5 }), { size: 40, own: 40 })
  assert.equal(measureTabularVirtualSpan(adapter.state, entries, { rowID: 'missing', rows: 2 }), null)

  // A table or grid scrolls on both axes, and each layout plans one of them: scrolling the other
  // axis far past anything the layout holds still plans the rows in view.
  const scrolledSideways = plan(adapter.state, adapter.strategy, { x: 5000, y: 0, width: 300, height: 100 })
  assert.deepEqual(scrolledSideways.placements.map(({ id }) => id), ['r0', 'r1', 'detail:r1'])
  const grid = createDataGridVirtualAdapter({
    projection: gridProjection(['r0', 'r1', 'r2'], { start: [], center: ['name', 'score'], end: [] }),
    rowExtents: { kind: 'uniform', extent: exact(20) },
    columnExtents: { kind: 'by-id', getExtent: () => exact(50) },
  })
  assert.equal(plan(grid.state.rows, grid.rowStrategy, { x: 10_000, y: 0, width: 100, height: 30 }).placements.length, 2)
  assert.equal(plan(grid.state.columns, grid.columnStrategy, { x: 0, y: 10_000_000, width: 60, height: 30 }).placements.length, 2)
})
