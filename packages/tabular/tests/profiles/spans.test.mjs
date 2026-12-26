import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { getTabularCellSpan, isTabularCellCovered } from '../../.verification-dist/model/spans.js'
import { createDataGridVirtualAdapter, planTabularVirtualWindow } from '../../.verification-dist/virtual.js'
import { createClientTabularSource, resolveClientTabularRequest } from '../../.verification-dist/source/source.js'

const records = [
  { id: 'r1', group: 'A', name: 'a1', score: 1 },
  { id: 'r2', group: 'A', name: 'a2', score: 2 },
  { id: 'r3', group: 'B', name: 'b1', score: 3 },
  { id: 'r4', group: 'B', name: 'b2', score: 4 },
  { id: 'r5', group: 'B', name: 'b3', score: 5 },
]

const columns = [
  { id: 'group', rowSpan: { kind: 'equal-adjacent' } },
  { id: 'name', capabilities: ['edit'], colSpan: { kind: 'policy', policy: 'wide' } },
  { id: 'score', capabilities: ['edit'] },
]

const spanPolicies = { colSpan: { wide: (row) => (row.id === 'r3' ? 2 : 1) } }

function sourceFor(schema, rows = records) {
  return createClientTabularSource({
    records: rows,
    columnSchema: { revision: 0, columns: schema, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
}

function loaded(create, options = {}) {
  const schema = options.columns ?? columns
  const controller = create({ columns: schema, ...options })
  const request = controller.getSnapshot().tabular?.state.requestState.pendingRequest
    ?? controller.getSnapshot().state.requestState.pendingRequest
  assert.notEqual(request, null)
  const response = resolveClientTabularRequest(sourceFor(schema, options.records), request)
  assert.equal(response.ok, true)
  assert.equal(controller.synchronizeView(response.value).ok, true)
  return controller
}

const cell = (rowID, columnID) => ({ rowID, columnID })
const shape = (spans, rowID, columnID) => {
  const span = getTabularCellSpan(spans, cell(rowID, columnID))
  return span === null ? null : [span.owner.rowID, span.owner.columnID, span.rows, span.columns]
}

test('TAB-SPN-01: equal adjacent rows and policy column spans project once per view with their owners', () => {
  const grid = loaded(createDataGrid, { spanPolicies })
  const { spans } = grid.getProjection()
  assert.equal(spans.count, 3)
  assert.deepEqual(shape(spans, 'r1', 'group'), ['r1', 'group', 2, 1])
  assert.deepEqual(shape(spans, 'r2', 'group'), ['r1', 'group', 2, 1])
  assert.deepEqual(shape(spans, 'r4', 'group'), ['r3', 'group', 3, 1])
  assert.deepEqual(shape(spans, 'r3', 'score'), ['r3', 'name', 1, 2])
  assert.equal(shape(spans, 'r2', 'name'), null)
  assert.equal(isTabularCellCovered(getTabularCellSpan(spans, cell('r2', 'group')), cell('r2', 'group')), true)
  assert.equal(isTabularCellCovered(getTabularCellSpan(spans, cell('r1', 'group')), cell('r1', 'group')), false)
  assert.equal(grid.getProjection().spans, spans, 'the projection is reused until the view or columns change')
  assert.deepEqual(spans.diagnostics, [])
})

test('TAB-SPN-02: a table projects the same spans and a span-free schema pays one shared empty projection', () => {
  const table = loaded(createDataTable, { spanPolicies })
  assert.deepEqual(shape(table.getProjection().spans, 'r4', 'group'), ['r3', 'group', 3, 1])
  const plain = loaded(createDataTable, { columns: [{ id: 'group' }, { id: 'name' }] })
  const other = loaded(createDataGrid, { columns: [{ id: 'group' }, { id: 'name' }] })
  assert.equal(plain.getProjection().spans.count, 0)
  assert.equal(plain.getProjection().spans, other.getProjection().spans)
  assert.equal(plain.getProjection().spans.cells.size, 0)
})

test('TAB-SPN-03: a custom equality policy decides which neighbours merge', () => {
  const equality = { sameLetter: (left, right) => String(left)[0] === String(right)[0] }
  const grid = loaded(createDataGrid, {
    columns: [{ id: 'group' }, { id: 'name', rowSpan: { kind: 'equal-adjacent', equality: 'sameLetter' } }],
    spanPolicies: { equality },
  })
  const { spans } = grid.getProjection()
  assert.deepEqual(shape(spans, 'r2', 'name'), ['r1', 'name', 2, 1])
  assert.deepEqual(shape(spans, 'r5', 'name'), ['r3', 'name', 3, 1])
})

test('TAB-SPN-04: spans clip at limits.maxCellSpan and at the partition edge', () => {
  const clipped = loaded(createDataGrid, { spanPolicies, limits: { maxCellSpan: 2 } })
  const { spans } = clipped.getProjection()
  assert.deepEqual(shape(spans, 'r3', 'group'), ['r3', 'group', 2, 1])
  assert.equal(shape(spans, 'r5', 'group'), null, 'the run restarts only on the next unclaimed row, never past the ceiling')
  assert.deepEqual(shape(spans, 'r4', 'group'), ['r3', 'group', 2, 1])

  const wide = loaded(createDataGrid, {
    columns: [{ id: 'group', colSpan: { kind: 'policy', policy: 'all' } }, { id: 'name' }, { id: 'score', initialPin: 'end' }],
    spanPolicies: { colSpan: { all: () => 99 } },
  })
  assert.deepEqual(shape(wide.getProjection().spans, 'r1', 'group'), ['r1', 'group', 1, 2], 'a span never reaches the pinned partition')
  assert.equal(shape(wide.getProjection().spans, 'r1', 'score'), null)
})

test('TAB-SPN-05: overlapping spans keep the first owner in row-major order and report the loser', () => {
  const grid = loaded(createDataGrid, {
    columns: [
      { id: 'group', colSpan: { kind: 'policy', policy: 'second' } },
      { id: 'name', rowSpan: { kind: 'equal-adjacent' } },
      { id: 'score' },
    ],
    records: [
      { id: 'r1', group: 'x', name: 'same', score: 1 },
      { id: 'r2', group: 'y', name: 'same', score: 2 },
    ],
    spanPolicies: { colSpan: { second: (row) => (row.id === 'r2' ? 2 : 1) } },
  })
  const { spans } = grid.getProjection()
  assert.deepEqual(shape(spans, 'r2', 'name'), ['r1', 'name', 2, 1])
  assert.equal(shape(spans, 'r2', 'group'), null)
  assert.equal(spans.diagnosticCount, 1)
  assert.deepEqual(spans.diagnostics[0], { code: 'span-overlap', owner: cell('r2', 'group'), blockedBy: cell('r1', 'name') })
})

test('TAB-SPN-06: a policy that throws or returns a non-count is reported and leaves the cell unmerged', () => {
  const grid = loaded(createDataGrid, {
    columns: [{ id: 'group', colSpan: { kind: 'policy', policy: 'bad' } }, { id: 'name' }],
    spanPolicies: { colSpan: { bad: (row) => { if (row.id === 'r1') throw new Error('x'); return 0 } } },
  })
  const { spans } = grid.getProjection()
  assert.equal(spans.count, 0)
  assert.equal(spans.diagnosticCount, 5)
  assert.equal(spans.diagnostics.length, 5)
  assert.equal(spans.diagnostics.every((entry) => entry.code === 'invalid-span'), true)
})

test('an equality policy that throws ends its run of cells and is reported', () => {
  const equality = { strict: (left, right) => { if (left === 'B') throw new Error('x'); return left === right } }
  for (const create of [createDataTable, createDataGrid]) {
    const table = loaded(create, { columns: [{ id: 'group', rowSpan: { kind: 'equal-adjacent', equality: 'strict' } }, { id: 'name' }], spanPolicies: { equality } })
    const { spans } = table.getProjection()
    assert.equal(getTabularCellSpan(spans, cell('r1', 'group')).rows, 2)
    assert.equal(getTabularCellSpan(spans, cell('r3', 'group')), null)
    assert.ok(spans.diagnosticCount > 0)
    assert.equal(spans.diagnostics.every(({ code }) => code === 'invalid-span'), true)
  }
})

test('TAB-SPN-07: a policy that is not a function is rejected and an unregistered name is reported', () => {
  assert.throws(() => createDataGrid({ columns, spanPolicies: { colSpan: { wide: 1 } } }), /must be a function/)
  const grid = loaded(createDataGrid, {})
  const { spans } = grid.getProjection()
  assert.equal(spans.count, 2, 'the two row runs still merge; only the column whose policy is missing stays unmerged')
  assert.deepEqual(spans.diagnostics, [{ code: 'unknown-span-policy', columnID: 'name', policy: 'wide' }])
})

test('TAB-SPN-08: focus on a covered cell resolves to its owner and vertical moves keep the original column', () => {
  const grid = loaded(createDataGrid, { spanPolicies })
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: cell('r2', 'group') }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r1', 'group'))

  assert.equal(grid.dispatch({ type: 'focus-cell', cell: cell('r3', 'score') }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r3', 'name'))
  assert.equal(grid.getSnapshot().cursor.preferredColumnID, 'score')
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'down' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r4', 'score'))
  assert.equal(grid.getSnapshot().cursor.preferredColumnID, null)
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'up' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r3', 'name'), 'the column span owner holds the aimed column')
})

test('TAB-SPN-09: arrows leave a merged cell from its far edge', () => {
  const grid = loaded(createDataGrid, { spanPolicies })
  grid.dispatch({ type: 'focus-cell', cell: cell('r3', 'name') })
  grid.dispatch({ type: 'move-cell', direction: 'right' })
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r3', 'name'), 'the owner already reaches the last column, so a stopping boundary stays')
  grid.dispatch({ type: 'move-cell', direction: 'left' })
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r3', 'group'))

  grid.dispatch({ type: 'focus-cell', cell: cell('r1', 'group') })
  grid.dispatch({ type: 'move-cell', direction: 'down' })
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r3', 'group'), 'moving down passes the rows the merged cell covers')
  grid.dispatch({ type: 'move-cell', direction: 'up' })
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r1', 'group'))
})

test('TAB-SPN-10: a row-spanned cell is read-only and a column-spanned cell edits its owner column', () => {
  const grid = loaded(createDataGrid, {
    columns: [{ ...columns[0], capabilities: ['edit'] }, columns[1], columns[2]],
    spanPolicies,
  })
  grid.dispatch({ type: 'focus-cell', cell: cell('r1', 'group') })
  assert.equal(grid.dispatch({ type: 'begin-edit' }).ok, false)
  assert.equal(grid.getSnapshot().edit.kind, 'navigation')

  grid.dispatch({ type: 'focus-cell', cell: cell('r3', 'score') })
  const begun = grid.dispatch({ type: 'begin-edit' })
  assert.equal(begun.ok, true)
  assert.deepEqual(grid.getSnapshot().edit, { kind: 'editing', cell: cell('r3', 'name'), entry: 'preserve', baseValue: 'b1', draft: 'b1', error: null, conflict: null })
})

test('TAB-SPN-13: the virtual grid locates a covered cell at its owner and renders the owner of a covered row', () => {
  const grid = loaded(createDataGrid, { spanPolicies })
  const projection = grid.getProjection()
  const created = createDataGridVirtualAdapter({
    projection,
    rowExtents: { kind: 'uniform', extent: { kind: 'exact', value: 20 } },
    columnExtents: { kind: 'uniform', extent: { kind: 'exact', value: 80 } },
  })
  // The layouts hold one entry for each row and column and never one for each cell, merged or not.
  assert.equal(created.state.rows.domain.size, 5)
  assert.equal(created.state.columns.domain.size, 3)
  const located = (rowID, columnID) => created.locateCell(cell(rowID, columnID))
  assert.deepEqual(located('r2', 'group').cell, cell('r1', 'group'), 'a covered cell is located at its owner')
  assert.deepEqual(located('r3', 'score').cell, located('r3', 'name').cell)
  for (const [rowID, columnID] of [['r1', 'name'], ['r2', 'score'], ['r4', 'name'], ['r5', 'score']]) {
    assert.deepEqual(located(rowID, columnID).cell, cell(rowID, columnID))
  }
  // Rows 4 and 5 are in view; the merged cell of (r3,group) covers r3 to r5, so its owner row is added.
  const plan = created.rowStrategy.tryQuery(created.state.rows, { viewport: { x: 0, y: 60, width: 1, height: 40 } })
  assert.equal(plan.ok, true)
  const window = planTabularVirtualWindow(created, projection, { rows: plan.value, layouts: created.state })
  assert.deepEqual(window.rows.map(({ key }) => key), ['r3', 'r4', 'r5'])

  const plain = loaded(createDataGrid, { columns: [{ id: 'group' }, { id: 'name' }] })
  const flat = createDataGridVirtualAdapter({
    projection: plain.getProjection(),
    rowExtents: { kind: 'uniform', extent: { kind: 'exact', value: 20 } },
    columnExtents: { kind: 'uniform', extent: { kind: 'exact', value: 80 } },
  })
  assert.equal(flat.state.rows.domain.size, 5)
  assert.equal(flat.state.columns.domain.size, 2)
})

test('TAB-SPN-11: the spanSemantics option reaches the projection and defaults to visual', () => {
  assert.equal(loaded(createDataGrid, { spanPolicies }).getProjection().spanSemantics, 'visual')
  assert.equal(loaded(createDataGrid, { spanPolicies, spanSemantics: 'merged' }).getProjection().spanSemantics, 'merged')
})
