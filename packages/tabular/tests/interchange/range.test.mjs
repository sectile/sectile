import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { getTabularRangeValues, mapPasteRange } from '../../.verification-dist/interchange/interchange.js'

const columns = [
  { id: 'name', capabilities: ['edit', 'sort'] },
  { id: 'score', capabilities: ['edit'] },
  { id: 'note' },
  { id: 'tail', capabilities: ['edit'] },
]
const leaves = (count = 5) => Array.from({ length: count }, (_, index) => ({
  kind: 'leaf', id: `r${index + 1}`, cells: { name: `N${index + 1}`, score: index + 1, note: `n${index + 1}`, tail: `t${index + 1}` },
}))
const stateOf = (controller) => controller.getSnapshot().tabular.state

function load(options = {}, create = createDataGrid, rows = leaves()) {
  const controller = create({ columns, cellSelection: true, initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 50, visibleRowCount: null, pagination: null } }, ...options })
  const request = stateOf(controller).requestState.pendingRequest
  const loaded = controller.synchronizeView({
    ...request,
    viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known', value: rows.length },
    visibleRowCount: { kind: 'known', value: rows.length },
    rows,
    columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
    removedRowIDs: [],
  })
  assert.equal(loaded.ok, true, JSON.stringify(loaded))
  return controller
}
const cell = (rowID, columnID) => ({ rowID, columnID })
const dispatch = (controller, event) => controller.dispatch(event)

test('RANGE-01: set-cell-range and extend-cell-range keep a rectangle by IDs and collapse back to none', () => {
  const grid = load()
  assert.equal(dispatch(grid, { type: 'focus-cell', cell: cell('r2', 'name') }).ok, true)
  assert.equal(dispatch(grid, { type: 'extend-cell-range', direction: 'down' }).ok, true)
  assert.equal(dispatch(grid, { type: 'extend-cell-range', direction: 'right' }).ok, true)
  const range = grid.getSnapshot().cellRange
  assert.deepEqual(range, { anchor: cell('r2', 'name'), focus: cell('r3', 'score') })
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r2', 'name'))
  const projection = grid.getProjection()
  assert.equal(projection.cellSelection, true)
  assert.deepEqual([projection.cellRange.firstRowIndex, projection.cellRange.lastRowIndex, projection.cellRange.firstColumnIndex, projection.cellRange.lastColumnIndex], [1, 2, 0, 1])
  assert.equal(projection.cellRange.contains(cell('r3', 'name')), true)
  assert.equal(projection.cellRange.contains(cell('r4', 'name')), false)
  assert.equal(projection.cellRange.contains(cell('r2', 'note')), false)
  assert.equal(grid.getProjection().cellRange, projection.cellRange, 'the resolved range is memoized')
  dispatch(grid, { type: 'extend-cell-range', direction: 'up' })
  dispatch(grid, { type: 'extend-cell-range', direction: 'left' })
  assert.equal(grid.getSnapshot().cellRange, null, 'a range that returns to one cell is cleared')
  grid.dispose()
})

test('RANGE-02: a plain move, a focus or an edit ends the range, and a range needs the cellSelection option', () => {
  const grid = load()
  dispatch(grid, { type: 'focus-cell', cell: cell('r1', 'name') })
  dispatch(grid, { type: 'extend-cell-range', direction: 'down' })
  assert.notEqual(grid.getSnapshot().cellRange, null)
  dispatch(grid, { type: 'move-cell', direction: 'right' })
  assert.equal(grid.getSnapshot().cellRange, null)
  dispatch(grid, { type: 'set-cell-range', range: { anchor: cell('r1', 'name'), focus: cell('r3', 'tail') } })
  assert.notEqual(grid.getSnapshot().cellRange, null)
  dispatch(grid, { type: 'begin-edit', cell: cell('r1', 'name') })
  assert.equal(grid.getSnapshot().cellRange, null)
  grid.dispose()
  const plain = load({ cellSelection: false })
  const refused = dispatch(plain, { type: 'set-cell-range', range: { anchor: cell('r1', 'name'), focus: cell('r2', 'name') } })
  assert.equal(refused.error.code, 'invalid-cell-range')
  assert.equal(plain.getProjection().cellSelection, false)
  plain.dispose()
})

test('RANGE-03: a range holds only projected cells and stays under maxRangeCells', () => {
  const grid = load({ limits: { maxRangeCells: 6 } })
  assert.equal(dispatch(grid, { type: 'set-cell-range', range: { anchor: cell('r1', 'name'), focus: cell('nope', 'name') } }).error.code, 'invalid-cell-range')
  assert.equal(dispatch(grid, { type: 'set-cell-range', range: { anchor: cell('r1', 'name'), focus: cell('r3', 'score') } }).ok, true)
  const refused = dispatch(grid, { type: 'set-cell-range', range: { anchor: cell('r1', 'name'), focus: cell('r4', 'score') } })
  assert.equal(refused.ok, false)
  assert.equal(refused.error.code, 'range-cell-ceiling-exceeded')
  assert.deepEqual(refused.error.details, { actual: 8, ceiling: 6 })
  assert.deepEqual(grid.getSnapshot().cellRange, { anchor: cell('r1', 'name'), focus: cell('r3', 'score') }, 'a refused range leaves the old one')
  grid.dispose()
})

test('RANGE-04: onCellRangeChange reports each change once and a query or source change clears the range', () => {
  const seen = []
  const grid = load({ onCellRangeChange: (range) => seen.push(range) })
  dispatch(grid, { type: 'focus-cell', cell: cell('r1', 'name') })
  dispatch(grid, { type: 'extend-cell-range', direction: 'down' })
  dispatch(grid, { type: 'extend-cell-range', direction: 'down' })
  assert.equal(seen.length, 2)
  assert.deepEqual(seen.at(-1), { anchor: cell('r1', 'name'), focus: cell('r3', 'name') })
  assert.equal(dispatch(grid, { type: 'toggle-column-sort', columnID: 'name', mode: 'replace' }).ok, true)
  assert.equal(grid.getSnapshot().cellRange, null)
  assert.equal(seen.at(-1), null)
  grid.dispose()
})

test('RANGE-05: getTabularRangeValues reads the range, the cursor cell or an explicit range, rows by columns', () => {
  const grid = load()
  const none = getTabularRangeValues(grid.getProjection())
  assert.equal(none.ok, false)
  dispatch(grid, { type: 'focus-cell', cell: cell('r2', 'score') })
  assert.deepEqual(getTabularRangeValues(grid.getProjection()).value.values, [[2]])
  dispatch(grid, { type: 'extend-cell-range', direction: 'down' })
  dispatch(grid, { type: 'extend-cell-range', direction: 'right' })
  dispatch(grid, { type: 'extend-cell-range', direction: 'right' })
  const read = getTabularRangeValues(grid.getProjection())
  assert.deepEqual(read.value.columnIDs, ['score', 'note', 'tail'])
  assert.deepEqual(read.value.rowIDs, ['r2', 'r3'])
  assert.deepEqual(read.value.values, [[2, 'n2', 't2'], [3, 'n3', 't3']])
  assert.equal(read.value.complete, true)
  const explicit = getTabularRangeValues(grid.getProjection(), { anchor: cell('r5', 'note'), focus: cell('r4', 'name') })
  assert.deepEqual(explicit.value.values, [['N4', 4, 'n4'], ['N5', 5, 'n5']])
  assert.equal(getTabularRangeValues(grid.getProjection(), { anchor: cell('zz', 'note'), focus: cell('r4', 'name') }).error.code, 'invalid-cell-range')
  grid.dispose()
})

test('RANGE-06: mapPasteRange lays the matrix from the anchor, clips at the edges and skips cells the grid cannot write', () => {
  const grid = load()
  const projection = grid.getProjection()
  const mapped = mapPasteRange(cell('r4', 'score'), [['a', 'b', 'c'], ['d', 'e'], ['f'], ['g']], { projection })
  assert.equal(mapped.ok, true)
  assert.deepEqual(mapped.value.changes.map((change) => [change.cell.rowID, change.cell.columnID, change.value]), [
    ['r4', 'score', 'a'], ['r4', 'tail', 'c'], ['r5', 'score', 'd'],
  ])
  assert.equal(mapped.value.skipped, 2, 'note is not editable in either row')
  assert.equal(mapped.value.clipped, 2, 'f and g fall below the last row')
  const parsed = mapPasteRange(cell('r1', 'score'), [['5', 'z', '7']], { projection, parse: (text, address) => (address.columnID === 'score' ? Number(text) : text) })
  assert.deepEqual(parsed.value.changes.map((change) => [change.cell.columnID, change.value]), [['score', 5], ['tail', '7']])
  assert.equal(mapPasteRange(cell('zz', 'name'), [['a']], { projection }).error.code, 'invalid-cell-range')
  grid.dispose()
})

test('RANGE-07: a pasted matrix commits through commit-values as one request and counts toward maxCommitCells', () => {
  const grid = load({ limits: { maxCommitCells: 4 } })
  const projection = grid.getProjection()
  const small = mapPasteRange(cell('r1', 'name'), [['a', 'b'], ['c', 'd']], { projection })
  const issued = dispatch(grid, { type: 'commit-values', changes: small.value.changes })
  assert.equal(issued.ok, true)
  const requests = issued.value.commands.filter((command) => command.type === 'request-value-commit')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].changes.length, 4)
  const more = mapPasteRange(cell('r3', 'name'), [['e', 'f']], { projection })
  const refused = dispatch(grid, { type: 'commit-values', changes: more.value.changes })
  assert.equal(refused.ok, false)
  assert.equal(refused.error.code, 'commit-ceiling-exceeded')
  grid.dispose()
})

test('RANGE-08: the tree grid skips group rows and detail rows while mapping a paste', () => {
  const rows = [
    { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'Group', score: 3, note: '', tail: '' } },
    { kind: 'leaf', id: 'a', cells: { name: 'A', score: 1, note: '', tail: '' } },
    { kind: 'leaf', id: 'b', cells: { name: 'B', score: 2, note: '', tail: '' } },
  ]
  const grid = load({}, createDataTreeGrid, rows)
  const projection = grid.getProjection()
  const mapped = mapPasteRange(cell('g1', 'name'), [['x'], ['y'], ['z']], { projection })
  assert.equal(mapped.ok, true)
  assert.deepEqual(mapped.value.changes.map((change) => change.cell.rowID), ['a', 'b'])
  assert.equal(mapped.value.skipped, 1, 'the group row cell')
  const read = getTabularRangeValues(projection, { anchor: cell('g1', 'name'), focus: cell('b', 'score') })
  assert.deepEqual(read.value.rowIDs, ['g1', 'a', 'b'])
  grid.dispose()
})
