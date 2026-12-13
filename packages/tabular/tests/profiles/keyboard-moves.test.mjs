import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'

const columns = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const page = (itemsPerPage) => ({ kind: 'page', page: 1, itemsPerPage, visibleRowCount: null, pagination: null })

function leaves(count) {
  return Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${index + 1}`, cells: { a: index, b: index, c: index } }))
}

function load(controller, rows, schemaColumns = columns, viewRevision = 1) {
  const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  const leafCount = rows.length
  assert.equal(controller.synchronizeView({
    ...request,
    viewRevision,
    matchingLeafCount: { kind: 'known', value: leafCount },
    visibleRowCount: { kind: 'known', value: rows.length },
    rows,
    columnSchema: { revision: request.columnSchemaRevision, columns: schemaColumns, headers: [] },
    removedRowIDs: [],
  }).ok, true)
}

function grid(rowCount = 40, options = {}) {
  const controller = createDataGrid({ columns, initialValues: { accessState: page(Math.max(rowCount, 1)) }, ...options })
  load(controller, leaves(rowCount))
  return controller
}

const at = (rowID, columnID) => ({ rowID, columnID })
const focus = (controller, rowID, columnID) => assert.equal(controller.dispatch({ type: 'focus-cell', cell: at(rowID, columnID) }).ok, true)
const move = (controller, direction, extra = {}) => controller.dispatch({ type: 'move-cell', direction, ...extra })
const cursor = (controller) => controller.getSnapshot().cursor.current

test('KEY-01: row-start and row-end go to the edges of the cursor row', () => {
  const controller = grid(5)
  focus(controller, 'r3', 'b')
  assert.equal(move(controller, 'row-end').ok, true)
  assert.deepEqual(cursor(controller), at('r3', 'c'))
  move(controller, 'row-start')
  assert.deepEqual(cursor(controller), at('r3', 'a'))
  controller.dispose()
})

test('KEY-02: first and last go to the first and last enabled cells', () => {
  const controller = grid(5, { isCellDisabled: ({ rowID, columnID }) => (rowID === 'r1' && columnID === 'a') || (rowID === 'r5' && columnID === 'c') })
  focus(controller, 'r3', 'b')
  move(controller, 'first')
  assert.deepEqual(cursor(controller), at('r1', 'b'))
  move(controller, 'last')
  assert.deepEqual(cursor(controller), at('r5', 'b'))
  controller.dispose()
})

test('KEY-03: row edges skip disabled cells and a cell a span of another row covers', () => {
  const spanColumns = [{ id: 'a', rowSpan: { kind: 'equal-adjacent' } }, { id: 'b' }, { id: 'c' }]
  const spanning = createDataGrid({
    columns: spanColumns,
    initialValues: { accessState: page(4) },
    isCellDisabled: ({ columnID }) => columnID === 'c',
  })
  load(spanning, [
    { kind: 'leaf', id: 'r1', cells: { a: 'x', b: 1, c: 1 } },
    { kind: 'leaf', id: 'r2', cells: { a: 'x', b: 2, c: 2 } },
    { kind: 'leaf', id: 'r3', cells: { a: 'y', b: 3, c: 3 } },
  ], spanColumns)
  focus(spanning, 'r2', 'b')
  move(spanning, 'row-start')
  // Column a of r2 is covered by the span that starts in r1, so the row start is column b.
  assert.deepEqual(cursor(spanning), at('r2', 'b'))
  move(spanning, 'row-end')
  assert.deepEqual(cursor(spanning), at('r2', 'b'), 'column c is disabled')
  spanning.dispose()
})

test('KEY-04: page moves jump by count, clamp to the edge and never wrap', () => {
  const controller = grid(40)
  focus(controller, 'r2', 'b')
  move(controller, 'down', { count: 10 })
  assert.deepEqual(cursor(controller), at('r12', 'b'))
  move(controller, 'down', { count: 100 })
  assert.deepEqual(cursor(controller), at('r40', 'b'))
  const revision = controller.getSnapshot().revision
  move(controller, 'down', { count: 10 })
  assert.deepEqual(cursor(controller), at('r40', 'b'))
  assert.equal(controller.getSnapshot().revision, revision + 1)
  move(controller, 'up', { count: 100 })
  assert.deepEqual(cursor(controller), at('r1', 'b'))
  controller.dispose()
})

test('KEY-05: a page move that lands on a disabled cell takes the nearest enabled one toward the edge, then back', () => {
  const blocked = new Set(['r12', 'r13', 'r14'])
  const controller = grid(14, { isCellDisabled: ({ rowID, columnID }) => columnID === 'b' && blocked.has(rowID) })
  focus(controller, 'r2', 'b')
  move(controller, 'down', { count: 10 })
  assert.deepEqual(cursor(controller), at('r11', 'b'), 'rows 12 to the edge are disabled, so the move comes back to row 11')
  controller.dispose()
})

test('KEY-06: a page move leaves a merged cell from its far edge and keeps the preferred column', () => {
  const spanColumns = [{ id: 'a', rowSpan: { kind: 'equal-adjacent' } }, { id: 'b' }]
  const controller = createDataGrid({ columns: spanColumns, initialValues: { accessState: page(8) } })
  load(controller, Array.from({ length: 8 }, (_, index) => ({ kind: 'leaf', id: `r${index + 1}`, cells: { a: index < 4 ? 'x' : `y${index}`, b: index } })),
    spanColumns)
  focus(controller, 'r1', 'a')
  move(controller, 'down', { count: 2 })
  // The span covers r1 to r4, so two rows below its far edge is r6.
  assert.deepEqual(cursor(controller), at('r6', 'a'))
  move(controller, 'up', { count: 3 })
  assert.deepEqual(cursor(controller), at('r1', 'a'), 'rows r5, r4 and r3 up from r6 land inside the span, so its owner takes the cursor')
  controller.dispose()
})

test('KEY-07: invalid counts and directions are rejected without changing the cursor', () => {
  const controller = grid(5)
  focus(controller, 'r2', 'b')
  const before = controller.getSnapshot()
  for (const event of [
    { direction: 'down', count: 0 },
    { direction: 'down', count: -1 },
    { direction: 'down', count: 1.5 },
    { direction: 'down', count: Number.MAX_SAFE_INTEGER + 1 },
    { direction: 'left', count: 2 },
    { direction: 'first', count: 2 },
    { direction: 'down', count: 2, boundary: 'wrap-axis' },
    { direction: 'sideways' },
  ]) assert.equal(move(controller, event.direction, event).error?.code, 'invalid-cell-move', JSON.stringify(event))
  assert.equal(controller.getSnapshot(), before)
  controller.dispose()
})

test('KEY-08: edge moves with no cursor start at the edge, and an empty grid has no cell', () => {
  const controller = grid(4)
  move(controller, 'last')
  assert.deepEqual(cursor(controller), at('r4', 'c'))
  const empty = createDataGrid({ columns })
  load(empty, [])
  assert.equal(move(empty, 'first').ok, true)
  assert.equal(cursor(empty), null)
  controller.dispose()
  empty.dispose()
})

test('KEY-09: moves stay constant in cost on a large projection', () => {
  const controller = grid(20_000)
  let calls = 0
  const counted = createDataGrid({
    columns, initialValues: { accessState: page(20_000) },
    isCellDisabled: () => { calls += 1; return false },
  })
  load(counted, leaves(20_000))
  focus(counted, 'r10000', 'b')
  calls = 0
  move(counted, 'first')
  assert.equal(calls, 1, 'first reads one cell')
  calls = 0
  move(counted, 'last')
  assert.equal(calls, 1, 'last reads one cell')
  calls = 0
  focus(counted, 'r10000', 'b')
  calls = 0
  move(counted, 'row-start')
  move(counted, 'row-end')
  assert.equal(calls, 2)
  calls = 0
  move(counted, 'down', { count: 30 })
  assert.equal(calls, 1, 'a page move reads the landing cell only')
  controller.dispose()
  counted.dispose()
})

const tree = [
  { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: true, cells: { a: 'G', b: null, c: null } },
  { kind: 'leaf', id: 'r1', cells: { a: 1, b: 1, c: 1 } },
  { kind: 'leaf', id: 'r2', cells: { a: 2, b: 2, c: 2 } },
]

test('KEY-10: set-cursor-row-expanded opens, closes and toggles the group row under the cursor', () => {
  const controller = createDataTreeGrid({
    columns: [{ id: 'a', capabilities: ['group'] }, { id: 'b' }, { id: 'c' }],
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-a', columnID: 'a', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 3, total: null, pending: null } },
    },
  })
  load(controller, tree, [{ id: 'a', capabilities: ['group'] }, { id: 'b' }, { id: 'c' }])
  focus(controller, 'r1', 'a')
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded', open: false }).ok, false, 'a leaf row has nothing to collapse')
  focus(controller, 'g1', 'a')
  const expansion = () => [...controller.getSnapshot().tabular.state.expansion]
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded', open: true }).ok, true)
  assert.deepEqual(expansion(), ['g1'])
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded', open: true }).ok, true)
  assert.deepEqual(expansion(), ['g1'], 'opening an open row keeps one entry')
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded' }).ok, true)
  assert.deepEqual(expansion(), [], 'omitting open toggles what the view shows')
  load(controller, [{ ...tree[0], expanded: false }], [{ id: 'a', capabilities: ['group'] }, { id: 'b' }, { id: 'c' }], 2)
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded' }).ok, true)
  assert.deepEqual(expansion(), ['g1'])
  controller.dispose()
})

test('KEY-10b: toggling a row to the expansion a pending request already asks for sends no second request', () => {
  const treeColumns = [{ id: 'a', capabilities: ['group'] }, { id: 'b' }, { id: 'c' }]
  const controller = createDataTreeGrid({
    columns: treeColumns,
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-a', columnID: 'a', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 3, total: null, pending: null } },
    },
  })
  load(controller, [{ ...tree[0], expanded: false }, tree[1], tree[2]], treeColumns)
  const requestID = () => controller.getSnapshot().tabular.state.requestState.pendingRequest?.requestID
  const opened = controller.dispatch({ type: 'set-row-expanded', rowID: 'g1', open: true })
  assert.equal(opened.ok, true)
  const pending = requestID()
  assert.notEqual(pending, undefined)
  for (const event of [{ type: 'set-row-expanded', rowID: 'g1' }, { type: 'set-row-expanded', rowID: 'g1', open: true }]) {
    const again = controller.dispatch(event)
    assert.equal(again.ok, true)
    assert.equal(again.value.commands.length, 0, 'the pending request already asks for this expansion')
    assert.equal(requestID(), pending)
  }
  assert.equal(controller.failRequest(pending, { error: 'down' }).ok, true)
  assert.equal(controller.dispatch({ type: 'set-row-expanded', rowID: 'g1', open: true }).ok, true)
  assert.notEqual(requestID(), pending, 'after a failure the same toggle asks again')
  controller.dispose()
})

test('KEY-10c: a stated open that is not a boolean is rejected by both expansion events', () => {
  const treeColumns = [{ id: 'a', capabilities: ['group'] }, { id: 'b' }, { id: 'c' }]
  const controller = createDataTreeGrid({
    columns: treeColumns,
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-a', columnID: 'a', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 3, total: null, pending: null } },
    },
  })
  load(controller, tree, treeColumns)
  focus(controller, 'g1', 'a')
  for (const open of ['yes', 1, null]) {
    assert.equal(controller.dispatch({ type: 'set-row-expanded', rowID: 'g1', open }).ok, false, `set-row-expanded rejects ${String(open)}`)
    assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded', open }).ok, false, `set-cursor-row-expanded rejects ${String(open)}`)
  }
  assert.deepEqual([...controller.getSnapshot().tabular.state.expansion], [])
  controller.dispose()
})

test('KEY-11: DataGrid owns no expansion', () => {
  const controller = grid(3)
  focus(controller, 'r1', 'a')
  assert.equal(controller.dispatch({ type: 'set-cursor-row-expanded', open: true }).ok, false)
  assert.equal(createDataTreeGrid({ columns }).dispatch({ type: 'set-cursor-row-expanded' }).ok, false, 'no cursor')
  controller.dispose()
})
