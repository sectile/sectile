import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { nextRevision } from '../../.verification-dist/foundation.js'
import { createClientTabularSource, createTabularViewResponse, resolveClientTabularRequest } from '../../.verification-dist/source/source.js'

const columns = [
  { id: 'name', capabilities: ['sort', 'filter', 'group', 'edit'] },
  { id: 'score', capabilities: ['sort', 'filter', 'aggregate'] },
]

function source(records = [
  { id: 'r1', name: 'Alpha', score: 1 },
  { id: 'r2', name: 'Beta', score: 2 },
  { id: 'r3', name: 'Gamma', score: 3 },
]) {
  return createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
}

function resolve(controller, records) {
  const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  const response = resolveClientTabularRequest(source(records), request)
  assert.equal(response.ok, true)
  return response.value
}

test('TAB-GRD-01: direct focus and axis movement skip disabled cells deterministically', () => {
  const controller = createDataGrid({
    columns,
    isCellDisabled: ({ rowID, columnID }) => rowID === 'r2' && columnID === 'name',
  })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  assert.equal(controller.dispatch({ type: 'move-cell', direction: 'down' }).ok, true)
  assert.deepEqual(controller.getSnapshot().cursor.current, { rowID: 'r3', columnID: 'name' })
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: { rowID: 'missing', columnID: 'name' } }).ok, false)
  for (const event of [null, undefined, 'focus-cell']) assert.equal(controller.dispatch(event).error.code, 'invalid-data-table-event')
  for (const cell of [null, undefined]) assert.equal(controller.dispatch({ type: 'focus-cell', cell }).error.code, 'invalid-edit-target')

  // The projection answers what `focus-cell` accepts, so a grid that enters at its first enabled cell can ask it cell by cell.
  const projection = controller.getProjection()
  for (const cell of projection.rows.flatMap((row) => row.cells)) {
    const accepted = controller.dispatch({ type: 'focus-cell', cell }).ok
    assert.equal(projection.canFocusCell(cell), accepted, `${cell.rowID}:${cell.columnID}`)
  }
  assert.equal(projection.canFocusCell({ rowID: 'r2', columnID: 'name' }), false)
  assert.equal(projection.canFocusCell({ rowID: 'missing', columnID: 'name' }), false)
  const none = createDataGrid({ columns, isCellDisabled: () => true })
  assert.equal(none.synchronizeView(resolve(none)).ok, true)
  assert.equal(none.getProjection().rows.flatMap((row) => row.cells).some((cell) => none.getProjection().canFocusCell(cell)), false)
})

test('TAB-GRD-02: edit events emit exact semantic payloads without reveal or native-table commands', () => {
  const controller = createDataGrid({ columns })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  const observed = []
  controller.subscribeCommands((command) => observed.push(command))

  const cell = { rowID: 'r1', columnID: 'name' }
  controller.dispatch({ type: 'focus-cell', cell })
  const begun = controller.dispatch({ type: 'begin-edit' })
  assert.equal(begun.ok, true)
  assert.deepEqual(begun.value.commands, [{ type: 'begin-edit', cell }])
  const committed = controller.dispatch({ type: 'commit-edit', value: 'Renamed' })
  assert.equal(committed.ok, true)
  assert.deepEqual(committed.value.commands, [{
    type: 'request-value-commit',
    requestID: 1,
    scope: 0,
    changes: [{ cell, value: 'Renamed', baseValue: 'Alpha', mode: 'pessimistic' }],
  }])
  assert.equal(observed.some(({ type }) => type.includes('reveal')), false)

  controller.dispatch({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'score' } })
  assert.equal(controller.dispatch({ type: 'begin-edit' }).ok, false)
  assert.equal(controller.dispatch({ type: 'request-value-commit', cell, value: 'old-event' }).error.code, 'invalid-data-table-event')
})

test('TAB-GRD-03: hierarchical views reject before changing the flat profile state', () => {
  const controller = createDataGrid({ columns })
  const response = resolve(controller)
  const before = controller.getSnapshot()
  const group = {
    kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: false,
    cells: { name: 'A', score: 1 },
  }
  const result = controller.synchronizeView({ ...response, rows: [group], visibleRowCount: { kind: 'known', value: 1 } })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'profile-view-mismatch')
  assert.equal(controller.getSnapshot(), before)
})

test('ISSUE-122: DataGrid rejects leaf context rows before they enter the flat profile', () => {
  const controller = createDataGrid({ columns })
  const base = resolve(controller)
  const before = controller.getSnapshot()
  const result = controller.synchronizeView({
    ...base,
    rows: [{ ...base.rows[0], contextOnly: true }, ...base.rows.slice(1)],
  })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'response-envelope-mismatch')
  assert.equal(controller.getSnapshot(), before)
})

test('ISSUE-060: grid profile validation only inspects bounded canonical response rows', () => {
  const controller = createDataGrid({ columns, limits: { maxRows: 1 } })
  const base = resolve(controller)
  let kindReads = 0
  const rows = base.rows.slice(0, 2).map((row) => ({
    get kind() { kindReads += 1; return row.kind },
    id: row.id,
    cells: row.cells,
  }))
  const oversized = controller.synchronizeView({ ...base, rows })
  assert.equal(oversized.ok, false)
  assert.equal(oversized.error.code, 'row-ceiling-exceeded')
  assert.equal(kindReads, 0)

  const malformed = controller.synchronizeView({ ...base, rows: null })
  assert.equal(malformed.ok, false)
  assert.equal(malformed.error.code, 'row-ceiling-exceeded')
})

test('TAB-GRD-04: removed edit targets cancel before cursor recovery and source reset', () => {
  const controller = createDataGrid({ columns })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  const observed = []
  controller.subscribeCommands((command) => observed.push(command))
  const edited = { rowID: 'r2', columnID: 'name' }
  controller.dispatch({ type: 'focus-cell', cell: edited })
  controller.dispatch({ type: 'begin-edit' })
  assert.equal(controller.requestView().ok, true)
  const replacement = { ...resolve(controller, [
    { id: 'r1', name: 'Alpha', score: 1 },
    { id: 'r3', name: 'Gamma', score: 3 },
  ]), viewRevision: 2, removedRowIDs: ['r2'] }
  assert.equal(controller.synchronizeView(replacement).ok, true)
  assert.deepEqual(observed.find((command) => command.type === 'cancel-edit'), {
    type: 'cancel-edit', cell: edited, reason: 'cell-removed',
  })
  assert.deepEqual(controller.getSnapshot().cursor.current, { rowID: 'r3', columnID: 'name' })

  controller.dispatch({ type: 'begin-edit' })
  const reset = controller.dispatch({ type: 'replace-source' })
  assert.equal(reset.ok, true)
  assert.equal(reset.value.commands[0].type, 'cancel-edit')
  assert.equal(reset.value.commands[0].reason, 'source-reset')
  assert.equal(reset.value.commands[1].type, 'request-view')
})

test('TAB-GRD-05: request execution remains single-owner and disposable', () => {
  const controller = createDataGrid({ columns })
  const requests = []
  const attached = controller.attachRequestExecutor((command) => requests.push(command))
  assert.equal(attached.ok, true)
  assert.equal(requests.length, 1)
  assert.equal(controller.attachRequestExecutor(() => {}).error.code, 'duplicate-source-executor')
  attached.value()
  const reattached = controller.attachRequestExecutor(() => {})
  assert.equal(reattached.ok, true)
  const before = controller.getSnapshot()
  controller.dispose()
  controller.dispose()
  reattached.value()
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
  controller.subscribeCommands(() => assert.fail('disposed observer attached'))()
  assert.doesNotThrow(() => controller.getProjection())
})

test('TAB-GRD-06: projection cells and indexes are retained across adjacent movement', () => {
  let disabledChecks = 0
  const controller = createDataGrid({
    columns,
    isCellDisabled: () => { disabledChecks += 1; return false },
  })
  const pendingFirst = controller.getProjection()
  const pendingSecond = controller.getProjection()
  assert.equal(pendingSecond.rows, pendingFirst.rows)
  assert.equal(pendingSecond.columns, pendingFirst.columns)
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  const first = controller.getProjection()
  const second = controller.getProjection()
  assert.notEqual(second, first)
  assert.equal(second.rows, first.rows)
  assert.equal(second.columns, first.columns)
  assert.equal(second.rows[0].cells[0], first.rows[0].cells[0])

  assert.equal(controller.dispatch({ type: 'focus-cell', cell: first.rows[0].cells[0] }).ok, true)
  const afterFocus = disabledChecks
  assert.equal(controller.dispatch({ type: 'move-cell', direction: 'down' }).ok, true)
  assert.equal(disabledChecks, afterFocus + 1)
  const afterMove = controller.getProjection()
  assert.equal(afterMove.rows, first.rows)
  assert.equal(afterMove.rows[1].cells[0], first.rows[1].cells[0])
})

test('ISSUE-059: failed controlled Grid synchronization leaves the shared base and requests untouched', () => {
  const visible = { order: ['name', 'score'], hidden: [], pinnedStart: [], pinnedEnd: [] }
  const hidden = { ...visible, hidden: ['name'] }
  const cell = { rowID: 'r1', columnID: 'name' }
  const controller = createDataGrid({
    columns,
    controlled: { columnState: true, cursor: true },
    initialValues: { columnState: visible, cursor: { current: null } },
  })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  assert.equal(controller.syncControlledValues({ columnState: visible, cursor: { current: cell } }).ok, true)
  const before = controller.getSnapshot()
  const beforeProjection = controller.getProjection()
  const rejected = controller.syncControlledValues({ columnState: hidden, cursor: { current: { ...cell, rowID: 'r2' } } })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-edit-target')
  assert.equal(controller.getSnapshot(), before)
  assert.deepEqual(controller.getProjection().columns, beforeProjection.columns)

  const query = controller.getSnapshot().tabular.state.query
  const requestController = createDataGrid({
    columns,
    controlled: { query: true, cursor: true },
    initialValues: { query, cursor: { current: null } },
  })
  assert.equal(requestController.synchronizeView(resolve(requestController)).ok, true)
  const currentQuery = requestController.getSnapshot().tabular.state.query
  assert.equal(requestController.syncControlledValues({ query: currentQuery, cursor: { current: cell } }).ok, true)
  let requests = 0
  assert.equal(requestController.attachRequestExecutor(() => { requests += 1 }).ok, true)
  requests = 0
  const requestBefore = requestController.getSnapshot()
  const nextQuery = { ...currentQuery, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  const requestRejected = requestController.syncControlledValues({
    query: nextQuery,
    cursor: { current: { rowID: 'missing', columnID: 'name' } },
  })
  assert.equal(requestRejected.ok, false)
  assert.equal(requestRejected.error.code, 'invalid-edit-target')
  assert.equal(requests, 0)
  assert.equal(requestController.getSnapshot(), requestBefore)
})

test('ISSUE-064: committed Grid publication completes callbacks and a stable observer cohort', () => {
  const trace = []
  const cursorError = new Error('cursor callback failed')
  const controller = createDataGrid({
    columns,
    onCursorChange() { trace.push('cursor'); throw cursorError },
    onEditStateChange() { trace.push('edit') },
  })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  controller.subscribeCommands((command) => trace.push(`command:${command.type}`))
  const cell = { rowID: 'r1', columnID: 'name' }
  assert.throws(
    () => controller.dispatch({ type: 'begin-edit', cell }),
    (error) => error === cursorError,
  )
  assert.deepEqual(trace, ['command:begin-edit', 'cursor', 'edit'])
  assert.deepEqual(controller.getSnapshot().cursor.current, cell)
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'editing', cell, entry: 'preserve', baseValue: 'Alpha', draft: 'Alpha', error: null, conflict: null })

  const observers = createDataGrid({ columns })
  assert.equal(observers.synchronizeView(resolve(observers)).ok, true)
  const delivered = []
  const observerError = new Error('observer failed')
  let stopSecond = () => undefined
  let failOnce = true
  observers.subscribeCommands((command) => {
    delivered.push(`first:${command.type}`)
    if (command.type === 'begin-edit') {
      stopSecond()
      observers.subscribeCommands((next) => delivered.push(`late:${next.type}`))
      if (failOnce) { failOnce = false; throw observerError }
    }
  })
  stopSecond = observers.subscribeCommands((command) => delivered.push(`second:${command.type}`))
  observers.subscribeCommands((command) => delivered.push(`third:${command.type}`))
  assert.throws(
    () => observers.dispatch({ type: 'begin-edit', cell }),
    (error) => error === observerError,
  )
  assert.deepEqual(delivered, ['first:begin-edit', 'second:begin-edit', 'third:begin-edit'])
  delivered.length = 0
  assert.equal(observers.dispatch({ type: 'commit-edit', value: 'done' }).ok, true)
  assert.deepEqual(delivered, ['first:request-value-commit', 'third:request-value-commit', 'late:request-value-commit'])

  const multiple = createDataGrid({ columns })
  assert.equal(multiple.synchronizeView(resolve(multiple)).ok, true)
  assert.equal(multiple.dispatch({ type: 'begin-edit', cell }).ok, true)
  const multiTrace = []
  const multiError = new Error('cancel observer failed')
  multiple.subscribeCommands((command) => {
    multiTrace.push(`first:${command.type}`)
    if (command.type === 'cancel-edit') throw multiError
  })
  multiple.subscribeCommands((command) => multiTrace.push(`second:${command.type}`))
  assert.throws(
    () => multiple.dispatch({ type: 'replace-source' }),
    (error) => error === multiError,
  )
  assert.deepEqual(multiTrace, [
    'first:cancel-edit', 'second:cancel-edit',
    'first:request-view', 'second:request-view',
  ])
})

test('controlled DataGrid callback synchronization preserves the latest shared-base revision', () => {
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const next = { ...query, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  let controller
  controller = createDataGrid({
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
  assert.equal(controller.getSnapshot().revision, 1)
  assert.equal(controller.getSnapshot().tabular.revision, 2)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].requestID, controller.getSnapshot().tabular.state.requestState.pendingRequest.requestID)
})

test('TAB-GRD-07: controlled cursor and edit proposals wait for owner sync including null and navigation', () => {
  const cursorProposals = []
  const editProposals = []
  const controller = createDataGrid({
    columns,
    controlled: { cursor: true, edit: true },
    initialValues: { cursor: { current: null }, edit: { kind: 'navigation' } },
    onCursorChange: (value) => cursorProposals.push(value),
    onEditStateChange: (value) => editProposals.push(value),
  })
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  const cell = { rowID: 'r2', columnID: 'name' }
  const focused = controller.dispatch({ type: 'focus-cell', cell })
  assert.equal(focused.ok, true)
  assert.deepEqual(focused.value.commands, [])
  assert.equal(controller.getSnapshot().cursor.current, null)
  assert.deepEqual(cursorProposals.at(-1), { current: cell, preferredColumnID: null })

  assert.equal(controller.syncControlledValues({ cursor: { current: cell }, edit: { kind: 'navigation' } }).ok, true)
  assert.deepEqual(controller.getSnapshot().cursor.current, cell)
  const begun = controller.dispatch({ type: 'begin-edit' })
  assert.equal(begun.ok, true)
  assert.deepEqual(begun.value.commands, [])
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'navigation' })
  const editing = { kind: 'editing', cell, entry: 'preserve', baseValue: 'Beta', draft: 'Beta', error: null, conflict: null }
  assert.deepEqual(editProposals.at(-1), editing)

  assert.equal(controller.syncControlledValues({ cursor: { current: cell }, edit: { kind: 'editing', cell, baseValue: 'Beta' } }).ok, true)
  assert.deepEqual(controller.getSnapshot().edit, editing)
  assert.equal(controller.syncControlledValues({ cursor: { current: null }, edit: { kind: 'navigation' } }).ok, true)
  assert.equal(controller.getSnapshot().cursor.current, null)
  assert.deepEqual(controller.getSnapshot().edit, { kind: 'navigation' })
})

/** A loaded grid whose edit is open on r1, with what it told and sent since. */
function editingGrid(controlled) {
  const cell = { rowID: 'r1', columnID: 'name' }
  const target = { rowID: 'r2', columnID: 'name' }
  const seen = []
  const grid = createDataGrid({
    columns,
    controlled,
    initialValues: { ...(controlled.cursor ? { cursor: { current: null } } : {}), ...(controlled.edit ? { edit: { kind: 'navigation' } } : {}) },
    onCursorChange: ({ current }) => seen.push(`cursor ${current?.rowID}`),
    onEditStateChange: ({ kind }) => seen.push(kind),
  })
  assert.equal(grid.synchronizeView(resolve(grid)).ok, true)
  grid.dispatch({ type: 'focus-cell', cell })
  if (controlled.cursor) grid.syncControlledValues({ cursor: { current: cell } })
  grid.dispatch({ type: 'begin-edit' })
  if (controlled.edit) grid.syncControlledValues({ edit: { kind: 'editing', cell, baseValue: 'Alpha' } })
  assert.equal(grid.getSnapshot().edit.kind, 'editing')
  grid.subscribeCommands((command) => seen.push(command.type))
  seen.length = 0
  const state = () => [grid.getSnapshot().cursor.current?.rowID, grid.getSnapshot().edit.kind]
  return { grid, cell, target, state, take: () => seen.splice(0) }
}

test('TAB-GRD-12: an edit of the grid is left by going to another cell, although the cursor waits for its owner', () => {
  const { grid, target, state, take } = editingGrid({ cursor: true })
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: target, settle: { kind: 'commit', value: 'Changed' } }).ok, true)
  assert.deepEqual([state(), take()], [['r1', 'navigation'], ['request-value-commit', 'cursor r2', 'navigation']])
  assert.equal(grid.syncControlledValues({ cursor: { current: target } }).ok, true)
  assert.deepEqual([state(), take()], [['r2', 'navigation'], []])

  // An edit that opens on another cell waits for the cursor there, and stays closed when the owner sends it elsewhere.
  assert.equal(grid.dispatch({ type: 'begin-edit', cell: { rowID: 'r3', columnID: 'name' } }).ok, true)
  assert.deepEqual([state(), take()], [['r2', 'navigation'], ['cursor r3']])
  assert.equal(grid.syncControlledValues({ cursor: { current: { rowID: 'r3', columnID: 'name' } } }).ok, true)
  assert.deepEqual([state(), take()], [['r3', 'editing'], ['begin-edit', 'editing']])
  // The owner moves the cursor by itself, so the edit has lost its cell.
  assert.equal(grid.syncControlledValues({ cursor: { current: target } }).ok, true)
  assert.deepEqual([state(), take()], [['r2', 'navigation'], ['cancel-edit', 'navigation']])
})

test('TAB-GRD-13: a cursor of the grid moves although the edit waits for its owner, and follows an edit the owner opens', () => {
  const { grid, target, state, take } = editingGrid({ edit: true })
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: target }).ok, true)
  assert.deepEqual([state(), take()], [['r2', 'editing'], ['cursor r2', 'navigation']])
  assert.equal(grid.syncControlledValues({ edit: { kind: 'navigation' } }).ok, true)
  assert.deepEqual([state(), take()], [['r2', 'navigation'], []])
  assert.equal(grid.syncControlledValues({ edit: { kind: 'editing', cell: { rowID: 'r3', columnID: 'name' }, baseValue: 'Gamma' } }).ok, true)
  assert.deepEqual([state(), take()], [['r3', 'editing'], ['cursor r3']])
  assert.equal(grid.syncControlledValues({ edit: { kind: 'editing', cell: { rowID: 'r3', columnID: 'score' }, baseValue: 3 } }).error.code, 'invalid-edit-target')
})

test('TAB-GRD-14: columns that the owner hides take the cursor of the grid along and ask the owner of the cursor for another', () => {
  const visible = { order: ['name', 'score'], hidden: [], pinnedStart: [], pinnedEnd: [] }
  const hidden = { ...visible, hidden: ['name'] }
  const cell = { rowID: 'r2', columnID: 'name' }
  for (const owned of [false, true]) {
    const cursors = []
    const grid = createDataGrid({
      columns,
      controlled: { columnState: true, ...(owned ? { cursor: true } : {}) },
      initialValues: { columnState: visible, ...(owned ? { cursor: { current: null } } : {}) },
      onCursorChange: ({ current }) => cursors.push(current),
    })
    const given = (columnState) => ({ columnState, ...(owned ? { cursor: { current: cell } } : {}) })
    assert.equal(grid.synchronizeView(resolve(grid)).ok, true)
    grid.dispatch({ type: 'focus-cell', cell })
    assert.equal(grid.syncControlledValues(given(visible)).ok, true)
    cursors.length = 0
    assert.equal(grid.syncControlledValues(given(hidden)).ok, true)
    assert.deepEqual(grid.getProjection().columns.center, ['score'])
    assert.deepEqual(cursors, [{ rowID: 'r2', columnID: 'score' }])
    assert.deepEqual(grid.getSnapshot().cursor.current, owned ? cell : cursors[0])
  }
})

test('TAB-GRD-09: grid profile revisions stop at the safe-integer ceiling', () => {
  const maximum = Number.MAX_SAFE_INTEGER
  const finalSafe = nextRevision(maximum - 1)
  assert.equal(finalSafe.ok, true)
  assert.equal(finalSafe.value, maximum)
  const exhausted = nextRevision(maximum)
  assert.equal(exhausted.ok, false)
  assert.equal(exhausted.error.class, 'resource-rejection')
  assert.equal(exhausted.error.code, 'revision-ceiling-reached')
})

test('TAB-GRD-08: async first-view default cursor is applied exactly once', () => {
  const preferred = { rowID: 'r2', columnID: 'score' }
  const controller = createDataGrid({ columns, initialValues: { cursor: { current: preferred } } })
  assert.equal(controller.getSnapshot().cursor.current, null)
  assert.equal(controller.synchronizeView(resolve(controller)).ok, true)
  assert.deepEqual(controller.getSnapshot().cursor.current, preferred)
  const replacement = { rowID: 'r1', columnID: 'name' }
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: replacement }).ok, true)
  assert.equal(controller.requestView().ok, true)
  assert.equal(controller.synchronizeView({ ...resolve(controller), viewRevision: 2 }).ok, true)
  assert.deepEqual(controller.getSnapshot().cursor.current, replacement)
})

// A flat window over 100 rows in blocks of 10. `serve` answers every pending request and counts them by block start,
// so a block that is requested again and again (a livelock) fails instead of ending the loop quietly.
function windowGrid(create, limit, size = 10, options = {}) {
  const controller = create({
    columns,
    windowBlockSize: 10,
    limits: { maxRetainedWindowRows: limit },
    ...options,
    initialValues: { ...options.initialValues, accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size, total: null, pending: null } } },
  })
  const pending = () => controller.getSnapshot().tabular.state.requestState.pendingRequest
  const requested = []
  const serve = () => {
    const starts = []
    while (pending() !== null) {
      const { access } = pending()
      assert.ok(starts.length < 12, `requests do not settle: ${starts.join(',')}`)
      starts.push(access.start)
      requested.push(access.start)
      const count = Math.max(0, Math.min(access.count, 100 - access.start))
      const rows = Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${access.start + index}`, cells: { name: 'n', score: access.start + index } }))
      assert.equal(controller.synchronizeView(createTabularViewResponse(pending(), { columns, rows, visibleRowCount: 100 })).ok, true)
    }
    assert.equal(new Set(starts).size, starts.length, `a block was requested again: ${starts.join(',')}`)
    return starts
  }
  const moveWindow = (start, length = size) => controller.dispatch({
    type: 'set-access',
    accessState: { kind: 'window', window: { ...controller.getSnapshot().tabular.state.accessState.window, start, size: length } },
  })
  const blocks = () => controller.getSnapshot().tabular.state.acceptedViewState.view.windowBlocks.map((block) => block.start)
  return { controller, pending, requested, serve, moveWindow, blocks }
}

const cursorCell = { rowID: 'r85', columnID: 'score' }

test('a window block that arrives keeps the block of the cursor row and the cursor stays on its cell', () => {
  const { controller, serve, moveWindow, blocks } = windowGrid(createDataGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: cursorCell }).ok, true)
  // The viewport goes back to the top and the blocks near it load, which is more rows than the ceiling keeps.
  for (const start of [0, 10, 20]) {
    assert.equal(moveWindow(start).ok, true)
    serve()
  }
  assert.deepEqual(controller.getSnapshot().cursor.current, cursorCell, 'the cursor does not move to another row because a block was dropped')
  // The ceiling bounds the rows that are not kept; the block of the cursor row comes on top of it.
  assert.deepEqual(blocks(), [0, 10, 20, 80])
})

test('a viewport that fills the ceiling next to the block of the cursor settles without asking again', () => {
  // Blocks 10, 20 and 30 are the viewport and fill the ceiling; block 80 holds the cursor and does not count against it.
  const { controller, pending, serve, moveWindow, blocks } = windowGrid(createDataGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: cursorCell }).ok, true)
  assert.equal(moveWindow(15, 20).ok, true)
  assert.deepEqual(serve(), [10, 20, 30])
  assert.equal(pending(), null)
  assert.deepEqual(blocks(), [10, 20, 30, 80])
  assert.deepEqual(controller.getSnapshot().cursor.current, cursorCell)
})

test('a ceiling of one block still retains the viewport block next to the block of the cursor', () => {
  const { controller, pending, serve, moveWindow, blocks } = windowGrid(createDataGrid, 10, 5)
  serve()
  assert.equal(moveWindow(80, 10).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: cursorCell }).ok, true)
  assert.equal(moveWindow(0, 5).ok, true)
  assert.deepEqual(serve(), [0])
  assert.equal(pending(), null)
  assert.deepEqual(blocks(), [0, 80])
  assert.deepEqual(controller.getSnapshot().cursor.current, cursorCell)
})

test('an empty viewport on a block boundary asks for its block once and keeps it', () => {
  // The planner asks for the block at `start` even when the viewport has no rows, so the merge must treat that block as the
  // viewport too: it is as near as the block before it, and the later one must not be the one that goes.
  const { controller, pending, serve, moveWindow, blocks } = windowGrid(createDataGrid, 10, 5)
  serve()
  assert.deepEqual(blocks(), [0])
  assert.equal(moveWindow(10, 0).ok, true, 'a viewport of no rows is a valid access')
  assert.deepEqual(serve(), [10])
  assert.equal(pending(), null)
  assert.deepEqual(blocks(), [10])
  assert.equal(controller.getSnapshot().tabular.state.acceptedViewState.view.rows.length, 10)
})

test('a grid without a cursor keeps evicting the blocks farthest from the viewport', () => {
  const { controller, serve, moveWindow, blocks } = windowGrid(createDataGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  for (const start of [0, 10, 20]) {
    assert.equal(moveWindow(start).ok, true)
    serve()
  }
  assert.equal(controller.getSnapshot().cursor.current, null)
  assert.deepEqual(blocks(), [0, 10, 20])
})

test('the edited row keeps its block as the cursor row does', () => {
  const { controller, serve, moveWindow, blocks } = windowGrid(createDataGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: { rowID: 'r85', columnID: 'name' } }).ok, true)
  assert.equal(controller.dispatch({ type: 'begin-edit' }).ok, true)
  assert.equal(controller.getSnapshot().edit.kind, 'editing')
  for (const start of [0, 10, 20, 30]) {
    assert.equal(moveWindow(start).ok, true)
    serve()
  }
  assert.equal(controller.getSnapshot().edit.kind, 'editing')
  assert.deepEqual(controller.getSnapshot().edit.cell, { rowID: 'r85', columnID: 'name' })
  // The cursor and the edit share one cell, so one block is kept and counted once: the other blocks fill the ceiling.
  assert.deepEqual(blocks(), [10, 20, 30, 80])
})

test('an edit on another cell than the cursor is refused, so a grid keeps one block at most', () => {
  const grid = windowGrid(createDataGrid, 30, 10, { controlled: { cursor: true, edit: true }, initialValues: { cursor: { current: null }, edit: { kind: 'navigation' } } })
  grid.serve()
  assert.equal(grid.moveWindow(80).ok, true)
  grid.serve()
  const edit = { kind: 'editing', cell: { rowID: 'r5', columnID: 'name' }, entry: 'preserve', baseValue: 'n', draft: 'n', error: null, conflict: null }
  const refused = grid.controller.syncControlledValues({ cursor: { current: cursorCell }, edit })
  assert.equal(refused.ok, false)
  assert.equal(refused.error.code, 'invalid-edit-target')
})

test('a query change drops the kept block with the rest, so no stale block stays pinned', () => {
  const { controller, serve, moveWindow, blocks } = windowGrid(createDataGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: cursorCell }).ok, true)
  assert.equal(moveWindow(0).ok, true)
  serve()
  assert.ok(blocks().includes(80))
  // A sort replaces the view: the blocks of the old order are stale, and so is the pin on one of them.
  const sorted = controller.dispatch({ type: 'set-query', query: { sort: [{ id: 'score', columnID: 'score', direction: 'descending', comparator: 'number', nulls: 'last' }], filters: [], groups: [], aggregates: [], pivots: [] } })
  assert.equal(sorted.ok, true, JSON.stringify(sorted))
  serve()
  assert.deepEqual(blocks(), [0])
  // The cursor went to a loaded cell of block 0, so block 0 is the one that stays; block 80 is gone with its pin.
  assert.match(controller.getSnapshot().cursor.current.rowID, /^r[0-9]$/)
  for (const start of [10, 20, 30]) {
    assert.equal(moveWindow(start).ok, true)
    serve()
  }
  assert.deepEqual(blocks(), [0, 10, 20, 30])
})

test('DataTreeGrid keeps the block of its cursor row in a flat window too', () => {
  const { controller, serve, moveWindow, blocks } = windowGrid(createDataTreeGrid, 30)
  serve()
  assert.equal(moveWindow(80).ok, true)
  serve()
  assert.equal(controller.dispatch({ type: 'focus-cell', cell: cursorCell }).ok, true)
  for (const start of [0, 10, 20]) {
    assert.equal(moveWindow(start).ok, true)
    serve()
  }
  assert.deepEqual(controller.getSnapshot().cursor.current, cursorCell)
  assert.ok(blocks().includes(80))
  // An expansion change asks for the view again: the blocks of the old expansion are stale, and so is the pin.
  assert.equal(controller.dispatch({ type: 'set-expansion', expansion: ['g1'] }).ok, true)
  serve()
  assert.ok(!blocks().includes(80))
  assert.ok(blocks().includes(20), 'the viewport block is loaded again')
})
