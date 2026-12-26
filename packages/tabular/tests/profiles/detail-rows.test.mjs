import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { projectTabularDetails, projectTabularRows } from '../../.verification-dist/model/window.js'
import { createTabularViewResponse } from '../../.verification-dist/source/source.js'

const columns = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const page = (itemsPerPage) => ({ kind: 'page', page: 1, itemsPerPage, visibleRowCount: null, pagination: null })

function leaves(count) {
  return Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${index + 1}`, cells: { a: index, b: index, c: index } }))
}

function respond(controller, rows, details = {}) {
  const snapshot = controller.getSnapshot()
  const request = (snapshot.tabular ?? snapshot).state.requestState.pendingRequest
  assert.notEqual(request, null)
  return controller.synchronizeView({
    ...request,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    rows,
    columnSchema: { revision: request.columnSchemaRevision, columns: details.columns ?? columns, headers: [] },
    removedRowIDs: details.removedRowIDs ?? [],
  })
}

function load(create, rowCount = 5, options = {}) {
  const controller = create({ columns, initialValues: { accessState: page(Math.max(rowCount, 1)) }, ...options })
  assert.equal(respond(controller, options.rows ?? leaves(rowCount)).ok, true)
  return controller
}

const stateOf = (controller) => {
  const snapshot = controller.getSnapshot()
  return (snapshot.tabular ?? snapshot).state
}
const kinds = (controller) => controller.getProjection().rows.map((row) => (row.kind === 'detail' ? `detail:${row.parentRowID}` : row.kind === 'gap' ? 'gap' : row.id))
const open = (controller, rowID, value = true) => controller.dispatch({ type: 'set-row-detail-expanded', rowID, open: value })

test('DET-00: the cursor of a row that left goes to the next row, whatever details are open above it', () => {
  const grid = load(createDataGrid, 8)
  for (const rowID of ['r1', 'r2']) assert.equal(open(grid, rowID).ok, true)
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: { rowID: 'r4', columnID: 'b' } }).ok, true)
  assert.equal(grid.requestView().ok, true)
  assert.equal(respond(grid, leaves(8).filter((row) => row.id !== 'r4')).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { rowID: 'r5', columnID: 'a' })
})

test('DET-01: a detail follows its leaf row, and nothing is added while none is open', () => {
  const table = load(createDataTable)
  const before = table.getProjection()
  assert.equal(before.detailRowCount, 0)
  assert.equal(before.rows, stateOf(table).acceptedViewState.view.rows, 'no open detail returns the view rows themselves')
  assert.equal(open(table, 'r2').ok, true)
  assert.equal(open(table, 'r4').ok, true)
  assert.deepEqual(kinds(table), ['r1', 'r2', 'detail:r2', 'r3', 'r4', 'detail:r4', 'r5'])
  assert.equal(table.getProjection().detailRowCount, 2)
  assert.deepEqual(table.getProjection().detailExpansion, ['r2', 'r4'])
  assert.equal(open(table, 'r2', false).ok, true)
  assert.deepEqual(kinds(table), ['r1', 'r2', 'r3', 'r4', 'detail:r4', 'r5'])
  table.dispose()
})

test('DET-02: a detail is not a row: it has no ID, no cells and is never found by ID', () => {
  const grid = load(createDataGrid)
  open(grid, 'r1')
  const projection = grid.getProjection()
  const detail = projection.rows[1]
  assert.equal(detail.row.kind, 'detail')
  assert.equal(detail.row.parentRowID, 'r1')
  assert.deepEqual(detail.cells, [])
  assert.equal(projection.rows.filter((entry) => entry.row.kind === 'leaf').length, 5)
  grid.dispose()
})

test('DET-03: opening a detail issues no request and advances no revision', () => {
  const table = load(createDataTable)
  const before = stateOf(table)
  const commands = []
  table.subscribeCommands((command) => commands.push(command))
  const update = open(table, 'r3')
  assert.equal(update.ok, true)
  const after = stateOf(table)
  assert.deepEqual(commands, [])
  assert.equal(after.requestRevision, before.requestRevision)
  assert.equal(after.requestState, before.requestState)
  assert.equal(after.expansionRevision, before.expansionRevision)
  assert.equal(after.queryRevision, before.queryRevision)
  assert.equal(after.acceptedViewState, before.acceptedViewState)
  assert.equal(after.projectionGeneration, before.projectionGeneration + 1, 'the projection changed')
  assert.equal(open(table, 'r3').ok, true)
  assert.equal(stateOf(table).projectionGeneration, after.projectionGeneration, 'opening an open detail changes nothing')
  table.dispose()
})

test('DET-04: an ID that is unloaded, filtered out or a group adds no detail, and a group is rejected by the event', () => {
  const table = load(createDataTable)
  assert.equal(open(table, 'not-loaded').ok, true)
  assert.equal(table.getProjection().detailRowCount, 0)
  assert.deepEqual(table.getProjection().detailExpansion, ['not-loaded'], 'the ID stays, so the detail shows when the row loads')
  const grouped = createDataTreeGrid({ columns, initialValues: { accessState: page(10) } })
  assert.equal(respond(grouped, [
    { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: true, cells: { a: 'g', b: 0, c: 0 } },
    { kind: 'leaf', id: 'r1', cells: { a: 1, b: 1, c: 1 } },
  ]).ok, true)
  const rejected = open(grouped, 'g1')
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-data-table-event')
  assert.equal(grouped.getProjection().detailExpansion.length, 0)
  table.dispose()
  grouped.dispose()
})

test('DET-05: the open details are bounded by the selection identity ceiling', () => {
  const table = load(createDataTable, 5, { limits: { maxSelectionIDs: 2 } })
  assert.equal(open(table, 'r1').ok, true)
  assert.equal(open(table, 'r2').ok, true)
  const refused = open(table, 'r3')
  assert.equal(refused.ok, false)
  assert.equal(refused.error.code, 'selection-id-ceiling-exceeded')
  assert.deepEqual(stateOf(table).detailExpansion, ['r1', 'r2'])
  assert.equal(open(table, 'r1', false).ok, true)
  assert.equal(open(table, 'r3').ok, true, 'closing one makes room')
  assert.equal(table.dispatch({ type: 'set-detail-expansion', detailExpansion: ['r1', 'r2', 'r3'] }).error.code, 'selection-id-ceiling-exceeded')
  table.dispose()
})

test('DET-06: set-detail-expansion replaces the set and rejects duplicates', () => {
  const table = load(createDataTable)
  assert.equal(table.dispatch({ type: 'set-detail-expansion', detailExpansion: ['r1', 'r5'] }).ok, true)
  assert.deepEqual(kinds(table), ['r1', 'detail:r1', 'r2', 'r3', 'r4', 'r5', 'detail:r5'])
  const duplicate = table.dispatch({ type: 'set-detail-expansion', detailExpansion: ['r1', 'r1'] })
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-identity')
  table.dispose()
})

test('DET-07: removal prunes open details, an ordinary response keeps them, and a source replacement clears them', () => {
  const table = load(createDataTable)
  open(table, 'r2')
  open(table, 'r4')
  assert.equal(table.requestView().ok, true)
  assert.equal(respond(table, leaves(5)).ok, true)
  assert.deepEqual(stateOf(table).detailExpansion, ['r2', 'r4'])
  const kept = stateOf(table).detailExpansion
  assert.equal(table.requestView().ok, true)
  const removed = respond(table, leaves(5).filter((row) => row.id !== 'r2'), { removedRowIDs: ['r2', 'unrelated'] })
  assert.equal(removed.ok, true, JSON.stringify(removed))
  assert.deepEqual(stateOf(table).detailExpansion, ['r4'])
  assert.notEqual(stateOf(table).detailExpansion, kept)
  assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
  assert.deepEqual(stateOf(table).detailExpansion, [])
  table.dispose()
})

test('DET-08: the projection is cached per view and expansion array, and computed in one pass', () => {
  const rows = leaves(10_000)
  const table = load(createDataTable, rows.length, { rows })
  const expansion = Array.from({ length: 50 }, (_, index) => `r${index * 200 + 1}`)
  assert.equal(table.dispatch({ type: 'set-detail-expansion', detailExpansion: expansion }).ok, true)
  const view = stateOf(table).acceptedViewState.view
  const detailExpansion = stateOf(table).detailExpansion
  const first = projectTabularDetails(view, detailExpansion)
  assert.equal(first.count, 50)
  assert.equal(first.rows.length, rows.length + 50)
  assert.equal(projectTabularDetails(view, detailExpansion), first, 'the same expansion reuses the projection')
  assert.equal(projectTabularRows(view, detailExpansion), first.rows)
  assert.equal(projectTabularRows(view), view.rows, 'without an expansion the view rows are returned as they are')
  assert.equal(projectTabularRows(view, ['unknown']), view.rows, 'an expansion that matches nothing allocates nothing')
  table.dispose()
})

test('DET-09: controlled detail expansion reverts local changes and follows the host', () => {
  const seen = []
  const table = load(createDataTable, 5, {
    controlled: { detailExpansion: true },
    initialValues: { accessState: page(5), detailExpansion: ['r1'] },
    onDetailExpansionChange: (value) => seen.push(value),
  })
  assert.deepEqual(kinds(table).slice(0, 3), ['r1', 'detail:r1', 'r2'])
  assert.equal(open(table, 'r3').ok, true)
  assert.deepEqual(seen, [['r1', 'r3']])
  assert.deepEqual(stateOf(table).detailExpansion, ['r1'], 'the host decides')
  assert.equal(table.syncControlledValues({ detailExpansion: ['r1', 'r3'] }).ok, true)
  assert.deepEqual(kinds(table), ['r1', 'detail:r1', 'r2', 'r3', 'detail:r3', 'r4', 'r5'])
  const same = stateOf(table).detailExpansion
  assert.equal(table.syncControlledValues({ detailExpansion: ['r1', 'r3'] }).ok, true)
  assert.equal(stateOf(table).detailExpansion, same, 'an equal value keeps the array identity')
  assert.equal(table.syncControlledValues({}).ok, false, 'ownership cannot change after construction')
  table.dispose()
})

test('DET-10: uncontrolled detail expansion reports changes and starts from the initial value', () => {
  const seen = []
  const table = load(createDataTable, 5, { initialValues: { accessState: page(5), detailExpansion: ['r5'] }, onDetailExpansionChange: (value) => seen.push(value) })
  assert.deepEqual(kinds(table).slice(-2), ['r5', 'detail:r5'])
  open(table, 'r1')
  assert.deepEqual(seen, [['r5', 'r1']])
  table.dispose()
})

test('DET-11: a detail ends a merged run of cells', () => {
  const merged = [{ id: 'a', rowSpan: { kind: 'equal-adjacent' } }, { id: 'b' }, { id: 'c' }]
  const rows = [
    { kind: 'leaf', id: 'r1', cells: { a: 'x', b: 1, c: 1 } },
    { kind: 'leaf', id: 'r2', cells: { a: 'x', b: 2, c: 2 } },
    { kind: 'leaf', id: 'r3', cells: { a: 'x', b: 3, c: 3 } },
  ]
  const grid = createDataGrid({ columns: merged, initialValues: { accessState: page(10) } })
  assert.equal(respond(grid, rows, { columns: merged }).ok, true)
  assert.equal(grid.getProjection().spans.cells.get('r1').get('a').rows, 3)
  open(grid, 'r2')
  const spans = grid.getProjection().spans
  assert.equal(spans.cells.get('r1')?.get('a')?.rows, 2)
  assert.equal(spans.cells.get('r3'), undefined)
  grid.dispose()
})

test('DET-12: a window view projects details beside its gaps and counts them', () => {
  const table = createDataTable({
    columns,
    windowBlockSize: 3,
    initialValues: { accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 3, total: null, pending: null } } },
  })
  const request = stateOf(table).requestState.pendingRequest
  assert.equal(table.synchronizeView(createTabularViewResponse(request, {
    columns,
    rows: leaves(3),
    visibleRowCount: 500,
  })).ok, true)
  open(table, 'r2')
  const rows = table.getProjection().rows
  assert.deepEqual(rows.map((row) => row.kind), ['leaf', 'leaf', 'detail', 'leaf', 'gap'])
  assert.equal(table.getProjection().detailRowCount, 1)
  assert.equal(rows[4].start, 3)
  assert.equal(rows[4].count, 497)
  table.dispose()
})

test('DET-13: the grid cursor steps onto a detail and returns to the column it left', () => {
  const grid = load(createDataGrid, 4)
  open(grid, 'r2')
  grid.dispatch({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'b' } })
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'down' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor, { current: { kind: 'detail', rowID: 'r2' }, preferredColumnID: 'b' })
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'right' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { kind: 'detail', rowID: 'r2' }, 'a horizontal move has nowhere to go')
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'down' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor, { current: { rowID: 'r3', columnID: 'b' }, preferredColumnID: null })
  grid.dispatch({ type: 'move-cell', direction: 'up' })
  grid.dispatch({ type: 'move-cell', direction: 'up' })
  assert.deepEqual(grid.getSnapshot().cursor.current, { rowID: 'r2', columnID: 'b' })
  grid.dispose()
})

test('DET-14: page, edge and edit moves treat a detail as one stop that cannot be edited', () => {
  const grid = load(createDataGrid, 8, { columns: [{ id: 'a', capabilities: ['edit'] }, { id: 'b' }, { id: 'c' }] })
  open(grid, 'r2')
  assert.equal(grid.dispatch({ type: 'focus-detail', rowID: 'r2' }).ok, true)
  assert.equal(grid.dispatch({ type: 'begin-edit' }).ok, false)
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'row-end' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { kind: 'detail', rowID: 'r2' })
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'down', count: 3, boundary: 'stop' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { rowID: 'r5', columnID: 'a' })
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'up', count: 3, boundary: 'stop' }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { kind: 'detail', rowID: 'r2' })
  assert.equal(grid.dispatch({ type: 'focus-detail', rowID: 'r7' }).ok, false, 'only an open row has a detail to focus')
  grid.dispose()
})

test('DET-15: closing the detail under the cursor, or removing its row, returns the cursor to a cell', () => {
  const grid = load(createDataGrid, 4)
  open(grid, 'r2')
  grid.dispatch({ type: 'focus-detail', rowID: 'r2' })
  open(grid, 'r2', false)
  assert.deepEqual(grid.getSnapshot().cursor.current, { rowID: 'r2', columnID: 'a' })
  open(grid, 'r3')
  grid.dispatch({ type: 'focus-detail', rowID: 'r3' })
  assert.equal(grid.requestView().ok, true)
  assert.equal(respond(grid, leaves(4).filter((row) => row.id !== 'r3'), { removedRowIDs: ['r3'] }).ok, true)
  const current = grid.getSnapshot().cursor.current
  assert.equal('kind' in current, false)
  assert.deepEqual(grid.getProjection().detailExpansion, [])
  grid.dispose()
})

test('DET-16: a controlled cursor may stand on a detail only while its row is open', () => {
  const grid = createDataGrid({
    columns,
    controlled: { cursor: true },
    initialValues: { accessState: page(5), cursor: { current: null }, detailExpansion: ['r2'] },
  })
  assert.equal(respond(grid, leaves(5)).ok, true)
  assert.equal(grid.syncControlledValues({ cursor: { current: { kind: 'detail', rowID: 'r2' }, preferredColumnID: 'c' } }).ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, { kind: 'detail', rowID: 'r2' })
  const refused = grid.syncControlledValues({ cursor: { current: { kind: 'detail', rowID: 'r4' } } })
  assert.equal(refused.ok, false)
  assert.equal(grid.syncControlledValues({ cursor: { current: { kind: 'detail', rowID: '' } } }).ok, false)
  grid.dispose()
})

test('DET-17: a tree grid places a detail at the level of its row', () => {
  const tree = createDataTreeGrid({ columns, initialValues: { accessState: page(10), expansion: ['g1'] } })
  assert.equal(respond(tree, [
    { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: true, cells: { a: 'g', b: 0, c: 0 } },
    { kind: 'leaf', id: 'r1', cells: { a: 1, b: 1, c: 1 } },
    { kind: 'leaf', id: 'r2', cells: { a: 2, b: 2, c: 2 } },
  ]).ok, true)
  open(tree, 'r1')
  const rows = tree.getProjection().rows
  assert.deepEqual(rows.map((row) => row.row.kind), ['group', 'leaf', 'detail', 'leaf'])
  assert.equal(rows[2].parentRowID, 'g1')
  assert.equal(rows[2].depth, 1)
  assert.equal(tree.dispatch({ type: 'set-row-expanded', rowID: 'g1', open: false }).ok, true)
  tree.dispose()
})
