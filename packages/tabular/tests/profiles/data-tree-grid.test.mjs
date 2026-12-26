import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'

const columns = [
  { id: 'name', capabilities: ['sort', 'filter', 'group', 'edit'] },
  { id: 'score', capabilities: ['sort', 'filter', 'aggregate'] },
]

function response(controller, rows, overrides = {}) {
  const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  return {
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision: overrides.viewRevision ?? 1,
    access: request.access,
    matchingLeafCount: { kind: 'known', value: rows.filter((row) => row.kind === 'leaf').length },
    visibleRowCount: { kind: 'known', value: rows.length },
    rows,
    columnSchema: { revision: 0, columns, headers: [] },
    removedRowIDs: [],
    ...overrides,
  }
}

const rows = [
  { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A', score: 3 } },
  { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'r2', cells: { name: 'Beta', score: 2 } },
]

test('ISSUE-182: context-only changes invalidate the addressable cell projection', () => {
  const controller = createDataTreeGrid({
    columns,
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 1, size: 2, total: null, pending: null } },
    },
  })
  const acceptedRows = rows.slice(0, 2)
  assert.equal(controller.synchronizeView(response(controller, acceptedRows, { visibleRowCount: { kind: 'known', value: 3 } })).ok, true)
  const generation = controller.getProjection().generation
  const address = { rowID: 'group:a', columnID: 'name' }
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: address }).ok, true)
  controller.requestView()
  const contextRows = [{ ...acceptedRows[0], contextOnly: true }, rows[1], rows[2]]
  assert.equal(controller.synchronizeView(response(controller, contextRows, { viewRevision: 2, visibleRowCount: { kind: 'known', value: 3 } })).ok, true)
  assert.notEqual(controller.getProjection().generation, generation)
  assert.equal(controller.getProjection().rows[0].cells.length, 0)
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: address }).ok, false)
  controller.requestView()
  assert.equal(controller.synchronizeView(response(controller, acceptedRows, { viewRevision: 3, visibleRowCount: { kind: 'known', value: 3 } })).ok, true)
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: address }).ok, true)
  controller.dispose()
})

test('TAB-TGR-01: tree projection derives ordered parentage and navigates visible cells', () => {
  const controller = createDataTreeGrid({ columns })
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  assert.deepEqual(controller.getProjection().rows.map(({ rowID, parentRowID, depth }) => [rowID, parentRowID, depth]), [
    ['group:a', null, 0],
    ['r1', 'group:a', 1],
    ['r2', 'group:a', 1],
  ])
  controller.dispatch({ type: 'focus-cell', cell: { rowID: 'group:a', columnID: 'name' } })
  controller.dispatch({ type: 'move-cell', direction: 'down' })
  assert.deepEqual(controller.getSnapshot().cursor.current, { rowID: 'r1', columnID: 'name' })
})

test('TAB-TGR-02: group cells are read-only while leaf edit commands keep exact payloads', () => {
  const controller = createDataTreeGrid({ columns })
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  controller.dispatch({ type: 'focus-cell', cell: { rowID: 'group:a', columnID: 'name' } })
  assert.equal(controller.dispatch({ type: 'begin-edit' }).error.code, 'invalid-edit-target')

  const cell = { rowID: 'r1', columnID: 'name' }
  const begun = controller.dispatch({ type: 'begin-edit', cell })
  assert.deepEqual(begun.value.commands, [{ type: 'begin-edit', cell }])
  const canceled = controller.dispatch({ type: 'cancel-edit', reason: 'escape' })
  assert.deepEqual(canceled.value.commands, [{ type: 'cancel-edit', cell, reason: 'escape' }])
})

test('ISSUE-122: context-only ancestors remain structural and cannot become record interaction targets', () => {
  const controller = createDataTreeGrid({
    columns,
    initialValues: {
      query: {
        sort: [], filters: [],
        groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }],
        aggregates: [], pivots: [],
      },
      accessState: {
        kind: 'window',
        window: { revision: 0, requestGeneration: 0, start: 1, size: 1, total: null, pending: null },
      },
    },
  })
  const contextRows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, contextOnly: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  ]
  assert.equal(controller.synchronizeView(response(controller, contextRows)).ok, true)
  assert.deepEqual(
    controller.getProjection().rows.map(({ rowID, parentRowID, depth, cells }) => [rowID, parentRowID, depth, cells.length]),
    [['group:a', null, 0, 0], ['r1', 'group:a', 1, 2]],
  )

  const contextCell = { rowID: 'group:a', columnID: 'name' }
  const before = controller.getSnapshot()
  const focus = controller.dispatch({ type: 'focus-cell', cell: contextCell })
  assert.equal(focus.ok, false)
  assert.equal(focus.error.code, 'invalid-edit-target')
  assert.equal(controller.getSnapshot(), before)
  const edit = controller.dispatch({ type: 'begin-edit', cell: contextCell })
  assert.equal(edit.ok, false)
  assert.equal(edit.error.code, 'invalid-edit-target')
  assert.equal(controller.getSnapshot(), before)

  for (const event of [
    { type: 'toggle-row-selection', rowID: 'group:a' },
    { type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: ['group:a'] } },
    { type: 'set-row-selection-range', anchorRowID: 'group:a', rowID: 'r1', selected: true },
  ]) {
    const selected = controller.dispatch(event)
    assert.equal(selected.ok, false)
    assert.equal(selected.error.code, 'profile-view-mismatch')
    assert.equal(controller.getSnapshot(), before)
  }

  const leafCell = { rowID: 'r1', columnID: 'name' }
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: leafCell }).ok, true)
  assert.equal(controller.dispatch({ type: 'begin-edit' }).ok, true)
})

test('ISSUE-122: accepted context transition drops stale group selection and preserves off-window rows', () => {
  const controller = createDataTreeGrid({
    columns,
    initialValues: {
      query: {
        sort: [], filters: [],
        groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }],
        aggregates: [], pivots: [],
      },
      accessState: {
        kind: 'window',
        window: { revision: 0, requestGeneration: 0, start: 0, size: 2, total: null, pending: null },
      },
    },
  })
  const ordinaryRows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  ]
  assert.equal(controller.synchronizeView(response(controller, ordinaryRows)).ok, true)
  assert.equal(controller.dispatch({
    type: 'set-row-selection',
    selection: { kind: 'explicit-rows', rowIDs: ['group:a', 'off-window'] },
  }).ok, true)
  assert.deepEqual(controller.getProjection().rowSelection, {
    kind: 'explicit-rows', rowIDs: ['group:a', 'off-window'],
  })

  assert.equal(controller.dispatch({
    type: 'set-access',
    accessState: {
      kind: 'window',
      window: { revision: 0, requestGeneration: 0, start: 1, size: 1, total: null, pending: null },
    },
  }).ok, true)
  // The accepted window already covers the new viewport, so only a refresh asks the source again.
  assert.equal(controller.getSnapshot().tabular.state.requestState.pendingRequest, null)
  assert.equal(controller.requestView().ok, true)
  const contextRows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, contextOnly: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  ]
  assert.equal(controller.synchronizeView(response(controller, contextRows, { viewRevision: 2 })).ok, true)
  assert.deepEqual(controller.getSnapshot().tabular.state.rowSelection, {
    kind: 'explicit-rows', rowIDs: ['off-window'],
  })
  assert.deepEqual(controller.getProjection().rowSelection, {
    kind: 'explicit-rows', rowIDs: ['off-window'],
  })
})

test('ISSUE-122: accepted context leaves unrelated explicit and all-matching selection identities intact', () => {
  const contextRows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, contextOnly: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  ]
  const query = {
    sort: [], filters: [],
    groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }],
    aggregates: [], pivots: [],
  }
  const accessState = {
    kind: 'window',
    window: { revision: 0, requestGeneration: 0, start: 1, size: 1, total: null, pending: null },
  }
  for (const rowSelection of [
    { kind: 'explicit-rows', rowIDs: ['off-window'] },
    { kind: 'all-matching', sourceGeneration: 0, matchRevision: 0, excludedRowIDs: ['excluded'] },
  ]) {
    const controller = createDataTreeGrid({ columns, initialValues: { query, accessState, rowSelection } })
    const before = controller.getSnapshot().tabular.state.rowSelection
    assert.equal(controller.synchronizeView(response(controller, contextRows)).ok, true)
    assert.equal(controller.getSnapshot().tabular.state.rowSelection, before)
  }
})

test('TAB-TGR-03: row expansion is source intent and malformed ancestry rejects atomically', () => {
  const controller = createDataTreeGrid({ columns })
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  const expanded = controller.dispatch({ type: 'set-row-expanded', rowID: 'group:a', open: true })
  assert.equal(expanded.ok, true)
  assert.equal(expanded.value.commands.at(-1).type, 'request-view')
  assert.deepEqual(expanded.value.snapshot.tabular.state.expansion, ['group:a'])

  const malformedController = createDataTreeGrid({ columns })
  const malformed = [{
    kind: 'group', id: 'child', parentGroupID: 'missing', depth: 1, expanded: false,
    cells: { name: 'Child', score: 0 },
  }]
  const before = malformedController.getSnapshot()
  const rejected = malformedController.synchronizeView(response(malformedController, malformed))
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'profile-view-mismatch')
  assert.equal(malformedController.getSnapshot(), before)
})

test('ISSUE-060: tree-grid profile traversal starts only after source row ceilings', () => {
  const controller = createDataTreeGrid({ columns, limits: { maxRows: 1 } })
  const base = response(controller, rows)
  let kindReads = 0
  const oversizedRows = rows.slice(1).map((row) => ({
    get kind() { kindReads += 1; return row.kind },
    id: row.id,
    cells: row.cells,
  }))
  const rejected = controller.synchronizeView({ ...base, rows: oversizedRows })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'row-ceiling-exceeded')
  assert.equal(kindReads, 0)
})

test('TAB-TGR-04: tree profile emits no renderer reveal commands', () => {
  const controller = createDataTreeGrid({ columns })
  const observed = []
  controller.subscribeCommands((command) => observed.push(command))
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  controller.dispatch({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'name' } })
  controller.dispatch({ type: 'begin-edit' })
  assert.equal(observed.some(({ type }) => type.includes('reveal')), false)
})

test('ISSUE-064: DataTreeGrid uses the shared completion-safe command publisher', () => {
  const controller = createDataTreeGrid({ columns })
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  const trace = []
  const error = new Error('tree observer failed')
  controller.subscribeCommands((command) => { trace.push(`first:${command.type}`); throw error })
  controller.subscribeCommands((command) => trace.push(`second:${command.type}`))
  const cell = { rowID: 'r1', columnID: 'name' }
  assert.throws(() => controller.dispatch({ type: 'begin-edit', cell }), (cause) => cause === error)
  assert.deepEqual(trace, ['first:begin-edit', 'second:begin-edit'])
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'editing', cell, entry: 'preserve', baseValue: 'Alpha', draft: 'Alpha', error: null, conflict: null })
})

test('disposed DataTreeGrid rejects mutation and reconnection without state changes', () => {
  const controller = createDataTreeGrid({ columns })
  const before = controller.getSnapshot()
  controller.dispose()
  controller.dispose()

  const failures = [
    controller.dispatch({ type: 'request-view' }),
    controller.synchronizeView({}),
    controller.syncControlledValues({}),
    controller.requestView(),
    controller.abandonRequest(1),
    controller.attachRequestExecutor(() => assert.fail('disposed executor attached')),
  ]
  for (const result of failures) {
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'controller-disposed')
    assert.equal(controller.getSnapshot(), before)
  }
})

test('controlled DataTreeGrid callback synchronization preserves the latest shared-base revision', () => {
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const next = { ...query, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  let controller
  controller = createDataTreeGrid({
    columns,
    controlled: { query: true },
    initialValues: { query },
    onQueryChange(value) {
      assert.equal(controller.syncControlledValues({ query: value }).ok, true)
    },
  })
  const requests = []
  controller.subscribeCommands((command) => {
    if (command.type === 'request-view') requests.push(command.request)
  })

  const outer = controller.dispatch({ type: 'set-query', query: next })
  assert.equal(outer.ok, true)
  assert.deepEqual(controller.getSnapshot().tabular.state.query, next)
  assert.notEqual(controller.getSnapshot().tabular.state.query, next)
  assert.equal(outer.value.snapshot.revision, 1)
  assert.equal(controller.getSnapshot().revision, 2)
  assert.equal(controller.getSnapshot().tabular.revision, 2)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].requestID, controller.getSnapshot().tabular.state.requestState.pendingRequest.requestID)
})

test('TAB-TGR-05: controlled tree-grid owner synchronizes null cursor and navigation edit state', () => {
  const controller = createDataTreeGrid({
    columns,
    controlled: { cursor: true, edit: true },
    initialValues: { cursor: { current: null }, edit: { kind: 'navigation' } },
  })
  assert.equal(controller.synchronizeView(response(controller, rows)).ok, true)
  const cell = { rowID: 'r1', columnID: 'name' }
  assert.equal(controller.syncControlledValues({ cursor: { current: cell }, edit: { kind: 'editing', cell } }).ok, true)
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'editing', cell, entry: 'preserve', baseValue: 'Alpha', draft: 'Alpha', error: null, conflict: null })
  assert.equal(controller.syncControlledValues({ cursor: { current: null }, edit: { kind: 'navigation' } }).ok, true)
  assert.equal(controller.getSnapshot().cursor.current, null)
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'navigation' })
})

const groupedQuery = { sort: [], filters: [], groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }], aggregates: [], pivots: [] }
const windowAccess = (start, size, revision = 0) => ({
  kind: 'window',
  window: { revision, requestGeneration: 0, start, size, total: null, pending: null },
})
const groupRow = (id, extra = {}) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded: true, cells: { name: id, score: 1 }, ...extra })
const leafRow = (id) => ({ kind: 'leaf', id, cells: { name: id, score: 1 } })
const entryShape = (controller) => controller.getProjection().rows.map(({ row }) => (
  row.kind === 'gap' ? ['gap', row.start, row.count] : [row.kind === 'group' && row.contextOnly === true ? 'context' : row.kind, row.id]
))

test('TAB-GWIN-01: an accepted grouped window asks again only for a viewport it does not cover', () => {
  const controller = createDataTreeGrid({ columns, initialValues: { query: groupedQuery, accessState: windowAccess(0, 5) } })
  const state = () => controller.getSnapshot().tabular.state
  assert.equal(state().requestRevision, 1)
  const first = [groupRow('g0'), leafRow('a'), leafRow('b'), leafRow('c'), leafRow('d')]
  assert.equal(controller.synchronizeView(response(controller, first, { visibleRowCount: { kind: 'known', value: 50 } })).ok, true)
  assert.equal(state().requestState.pendingRequest, null, 'the response does not trigger the request it answered')
  assert.equal(state().requestRevision, 1)
  // A viewport inside the accepted range, as a scroll within it or the clamp after a total, holds.
  assert.equal(controller.dispatch({ type: 'set-access', accessState: windowAccess(1, 3, 1) }).ok, true)
  assert.equal(state().requestRevision, 1)
  // A viewport past it is a new window that replaces the view.
  assert.equal(controller.dispatch({ type: 'set-access', accessState: windowAccess(20, 5, 2) }).ok, true)
  assert.equal(state().requestRevision, 2)
  assert.deepEqual(state().requestState.pendingRequest.access, { kind: 'window', start: 20, count: 5 })
  const second = [groupRow('g1', { contextOnly: true }), leafRow('t0'), leafRow('t1'), leafRow('t2'), leafRow('t3'), leafRow('t4')]
  assert.equal(controller.synchronizeView(response(controller, second, { viewRevision: 2, visibleRowCount: { kind: 'known', value: 50 } })).ok, true)
  assert.equal(state().requestState.pendingRequest, null)
  // A refresh asks again even when the viewport is covered.
  assert.equal(controller.requestView().ok, true)
  assert.equal(state().requestRevision, 3)
  controller.dispose()
})

test('TAB-GWIN-02: a grouped window projects a leading and a trailing gap up to the known total', () => {
  const controller = createDataTreeGrid({ columns, initialValues: { query: groupedQuery, accessState: windowAccess(20, 5) } })
  const rowsOf = [groupRow('g1', { contextOnly: true }), leafRow('t0'), leafRow('t1'), leafRow('t2'), leafRow('t3'), leafRow('t4')]
  assert.equal(controller.synchronizeView(response(controller, rowsOf, { visibleRowCount: { kind: 'known', value: 50 } })).ok, true)
  // The context row takes the position before the window, so the leading gap is one shorter and every row keeps its position.
  assert.deepEqual(entryShape(controller), [
    ['gap', 0, 19], ['context', 'g1'], ['leaf', 't0'], ['leaf', 't1'], ['leaf', 't2'], ['leaf', 't3'], ['leaf', 't4'], ['gap', 25, 25],
  ])
  assert.equal(controller.getProjection().rowOffset, 0)
  const generation = controller.getProjection().generation
  // The same rows at another start put the gaps elsewhere, so the projection changes.
  assert.equal(controller.dispatch({ type: 'set-access', accessState: windowAccess(30, 5, 1) }).ok, true)
  assert.equal(controller.synchronizeView(response(controller, rowsOf, { viewRevision: 2, visibleRowCount: { kind: 'known', value: 50 } })).ok, true)
  assert.deepEqual(entryShape(controller)[0], ['gap', 0, 29])
  assert.notEqual(controller.getProjection().generation, generation)
  controller.dispose()
})

test('TAB-GWIN-03: an unknown total stays open until a short window or the last page settles it', () => {
  const controller = createDataTreeGrid({ columns, initialValues: { query: groupedQuery, accessState: windowAccess(0, 3) } })
  const full = [groupRow('g0'), leafRow('a'), leafRow('b')]
  assert.equal(controller.synchronizeView(response(controller, full, { visibleRowCount: { kind: 'unknown' } })).ok, true)
  assert.deepEqual(entryShape(controller).at(-1), ['gap', 3, null])
  assert.equal(controller.dispatch({ type: 'set-access', accessState: windowAccess(3, 3, 1) }).ok, true)
  const short = [groupRow('g0', { contextOnly: true }), leafRow('c')]
  assert.equal(controller.synchronizeView(response(controller, short, { viewRevision: 2, visibleRowCount: { kind: 'unknown' } })).ok, true)
  assert.deepEqual(entryShape(controller), [['gap', 0, 2], ['context', 'g0'], ['leaf', 'c']])
  assert.deepEqual(controller.getSnapshot().tabular.state.acceptedViewState.view.visibleRowCount, { kind: 'known', value: 4 })
  controller.dispose()
})
