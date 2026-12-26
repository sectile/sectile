import assert from 'node:assert/strict'
import test from 'node:test'
import { applyDataTableEvent, createDataTable, getAllMatchingSelectionState, getGroupSelectionState, tryCreateDataTable } from '../../.verification-dist/profiles/data-table.js'
import { prepareControlledDataTableState } from '../../.verification-dist/profiles/table-state.js'
import { createTabularModel, tryCreateTabularState } from '../../.verification-dist/model/model.js'
import {
  createClientTabularSource, createInitialTabularViewResponse, createTabularViewResponse, resolveClientTabularRequest,
} from '../../.verification-dist/source/source.js'

const columns = [
  { id: 'name', capabilities: ['sort', 'filter', 'group', 'edit'] },
  { id: 'score', capabilities: ['sort', 'filter', 'aggregate'] },
]
const source = createClientTabularSource({
  records: [{ id: 'a', name: 'Alpha', score: 1 }, { id: 'b', name: 'Beta', score: 2 }],
  columnSchema: { revision: 0, columns, headers: [] },
  getRowID: (record) => record.id,
  getValue: (record, columnID) => record[columnID],
})

test('a new source answers with the version of its own columns, whether that is higher or lower than the former one', () => {
  const versioned = (revision) => createClientTabularSource({
    records: [{ id: 'a', name: 'Alpha', score: 1 }], columnSchema: { revision, columns, headers: [] },
    getRowID: (record) => record.id, getValue: (record, columnID) => record[columnID],
  })
  const table = createDataTable({ columns })
  try {
    const answer = (from) => {
      const view = resolveClientTabularRequest(from, table.getSnapshot().state.requestState.pendingRequest)
      assert.equal(view.ok, true, view.error?.message)
      assert.equal(table.synchronizeView(view.value).ok, true)
      return table.getSnapshot().state.columnSchemaRevision
    }
    assert.equal(answer(versioned(1)), 1)
    for (const revision of [4, 2]) {
      assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
      assert.equal(answer(versioned(revision)), revision)
    }
  } finally { table.dispose() }
})

test('a source without a row that the former one held takes it out of the selection, the statuses and the open details', () => {
  const sourceOf = (ids) => createClientTabularSource({
    records: ids.map((id) => ({ id, name: id, score: 1 })),
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id, getValue: (record, columnID) => record[columnID],
  })
  const selections = []
  // The page shows one row, so the table itself cannot see which of the others are left.
  const table = createDataTable({
    columns, initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 1, visibleRowCount: null, pagination: null }, rowSelection: { kind: 'explicit-rows', rowIDs: ['a', 'b', 'd', 'remote'] } },
    onRowSelectionChange: (selection) => selections.push(selection.rowIDs),
  })
  const answer = (source) => {
    const request = table.getSnapshot().state.requestState.pendingRequest
    const { value } = resolveClientTabularRequest(source, request)
    assert.equal(table.synchronizeView({ ...value, viewRevision: request.requestID, hasRow: value.hasRow }).ok, true)
  }
  answer(sourceOf(['a', 'b', 'c', 'd']))
  assert.equal(table.dispatch({ type: 'set-detail-expansion', detailExpansion: ['a', 'd'] }).ok, true)
  assert.deepEqual(table.getSnapshot().state.rowSelection.rowIDs, ['a', 'b', 'd', 'remote'], 'a row that no source held may still arrive')
  table.requestView()
  answer(sourceOf(['a', 'b', 'c']))
  const { rowSelection, detailExpansion } = table.getSnapshot().state
  assert.deepEqual([rowSelection.rowIDs, detailExpansion, selections], [['a', 'b', 'remote'], ['a'], [['a', 'b', 'remote']]])
  table.dispose()
})

test('an owner of the selection and the open details is told which rows are left and keeps what it holds until it answers', () => {
  const told = []
  const chosen = { rowSelection: { kind: 'explicit-rows', rowIDs: ['a', 'b'] }, detailExpansion: ['b'] }
  const table = createDataTable({
    columns, controlled: { rowSelection: true, detailExpansion: true }, initialValues: chosen,
    onRowSelectionChange: ({ rowIDs }) => told.push(rowIDs), onDetailExpansionChange: (rowIDs) => told.push(rowIDs),
  })
  const answer = (rows, removedRowIDs = []) => {
    const response = createTabularViewResponse(table.getSnapshot().state.requestState.pendingRequest, { columns, rows, removedRowIDs })
    assert.equal(table.synchronizeView(response).ok, true)
  }
  const row = (id) => ({ id, cells: { name: id, score: 1 } })
  answer([row('a'), row('b')])
  table.requestView()
  answer([row('a')], ['b'])
  assert.deepEqual([told, table.getSnapshot().state.rowSelection.rowIDs], [[['a'], []], ['a', 'b']])
  assert.equal(table.syncControlledValues({ rowSelection: { kind: 'explicit-rows', rowIDs: ['a'] }, detailExpansion: [] }).ok, true)
  assert.deepEqual([told.length, table.getSnapshot().state.rowSelection.rowIDs], [2, ['a']])
  table.dispose()
})

test('controlled selection updates preserve an equivalent query and reject obsolete scope', () => {
  const filter = { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: { a: ['x'], b: 1 } }
  const query = { sort: [], filters: [filter], groups: [], aggregates: [], pivots: [] }
  const empty = { kind: 'explicit-rows', rowIDs: [] }
  const selected = { kind: 'all-matching', sourceGeneration: 0, matchRevision: 0, excludedRowIDs: [] }
  const table = createDataTable({ columns, controlled: { query: true, rowSelection: true }, initialValues: { query, rowSelection: empty } })
  try {
    const before = table.getSnapshot().state
    const equivalentlyAuthored = { ...query, filters: [{ ...filter, value: { b: 1, a: ['x'] } }] }
    assert.equal(table.syncControlledValues({ query: equivalentlyAuthored, rowSelection: selected }).ok, true)
    assert.equal(table.getSnapshot().state.query, before.query)
    assert.equal(table.getSnapshot().state.queryRevision, before.queryRevision)
    assert.equal(table.getSnapshot().state.requestState, before.requestState)
    const changed = { ...query, filters: [] }
    assert.equal(table.syncControlledValues({ query: changed, rowSelection: selected }).ok, true)
    assert.equal(table.getSnapshot().state.queryRevision, 1)
    assert.deepEqual(table.getSnapshot().state.rowSelection, empty)
    assert.equal(table.dispatch({ type: 'set-row-selection', selection: selected }).error.code, 'stale-query-revision')
  } finally { table.dispose() }
})

test('an expansion a pending request already asks for is not requested again, and a failed request is retried by asking again', () => {
  const table = createDataTable({ columns })
  try {
    const first = table.dispatch({ type: 'set-expansion', expansion: ['g1'] })
    assert.equal(first.ok, true)
    assert.equal(first.value.commands.length, 1)
    const pending = table.getSnapshot().state.requestState.pendingRequest
    const again = table.dispatch({ type: 'set-expansion', expansion: ['g1'] })
    assert.equal(again.ok, true)
    assert.equal(again.value.commands.length, 0, 'the pending request already asks for this expansion')
    assert.equal(table.getSnapshot().state.requestState.pendingRequest, pending)
    assert.equal(table.failRequest(pending.requestID, { error: 'down' }).ok, true)
    const retried = table.dispatch({ type: 'set-expansion', expansion: ['g1'] })
    assert.equal(retried.ok, true)
    assert.equal(retried.value.commands.length, 1, 'a failed request is retried by asking again')
    assert.notEqual(table.getSnapshot().state.requestState.pendingRequest.requestID, pending.requestID)
  } finally { table.dispose() }
})

test('new all-matching scope ignores a retained zero count from the prior query', () => {
  const table = createDataTable({ columns })
  try {
    const pending = table.getSnapshot().state.requestState.pendingRequest
    assert.equal(table.synchronizeView({ ...pending, viewRevision: 1, rows: [], removedRowIDs: [],
      matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 },
      columnSchema: { revision: pending.columnSchemaRevision, columns, headers: [] },
    }).ok, true)
    const state = table.getSnapshot().state
    assert.equal(table.dispatch({ type: 'set-query', query: { ...state.query } }).ok, true)
    assert.equal(table.getSnapshot().state.queryRevision, state.queryRevision)
    const filters = [{ id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'Alpha' }]
    assert.equal(table.dispatch({ type: 'set-query', query: { ...state.query, filters } }).ok, true)
    assert.equal(table.dispatch({ type: 'select-all-matching' }).ok, true)
    assert.equal(getAllMatchingSelectionState(table.getSnapshot()), 'checked')
  } finally { table.dispose() }
})

test('remote response builders answer a new controller first request and later requests', () => {
  const table = createDataTable({ columns })
  try {
    const first = table.getSnapshot().state.requestState.pendingRequest
    const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } }]
    const initial = createInitialTabularViewResponse(first.access, { columns, rows })
    assert.deepEqual(
      { ...initial, rows: undefined, columnSchema: undefined },
      { protocolVersion: 1, requestID: first.requestID, sourceGeneration: first.sourceGeneration, queryRevision: first.queryRevision,
        expansionRevision: first.expansionRevision, viewRevision: first.requestID, access: first.access, rows: undefined, columnSchema: undefined,
        matchingLeafCount: { kind: 'unknown' }, visibleRowCount: { kind: 'unknown' }, removedRowIDs: [] },
    )
    assert.equal(initial.columnSchema.revision, first.columnSchemaRevision)
    assert.equal(table.synchronizeView(initial).ok, true)
    // Nothing was told about other rows, now or before, so these are all of them.
    const { view } = table.getSnapshot().state.acceptedViewState
    assert.deepEqual([view.visibleRowCount, view.matchingLeafCount], [{ kind: 'known', value: 1 }, { kind: 'known', value: 1 }])
    assert.equal(table.dispatch({ type: 'set-query', query: { ...table.getSnapshot().state.query, sort: [{ id: 'name', columnID: 'name', direction: 'descending', comparator: 'text' }] } }).ok, true)
    const next = table.getSnapshot().state.requestState.pendingRequest
    const response = createTabularViewResponse(next, { columns, rows })
    assert.equal(response.viewRevision, next.requestID)
    assert.equal(table.synchronizeView(response).ok, true)
    const unknown = createTabularViewResponse(next, { columns, rows, matchingLeafCount: 'unknown', visibleRowCount: 'unknown' })
    assert.deepEqual([unknown.matchingLeafCount, unknown.visibleRowCount], [{ kind: 'unknown' }, { kind: 'unknown' }])
  } finally { table.dispose() }
})

function groupSelectionFixture(table) {
  const state = () => table.getSnapshot().state
  const membership = membershipRevision => table.dispatch({ type: 'sync-group-membership-revision', membershipRevision,
    sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision })
  const aggregate = (selectedLeafCount, totalLeafCount = 2) => ({ totalLeafCount, selectedLeafCount, scope: {
    groupID: 'g', sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision,
    membershipRevision: state().groupSelection.membershipRevision, rowSelectionRevision: state().rowSelectionRevision,
  } })
  const request = (selected, total) => {
    const result = table.dispatch({ type: 'request-group-leaf-selection', groupID: 'g', aggregate: aggregate(selected, total) })
    assert.equal(result.ok, true, JSON.stringify(result))
    return result.value.commands[0].target.intent
  }
  const resolve = ({ requestID, scope }, changedRowIDs) => table.dispatch({ type: 'resolve-group-leaf-selection', requestID, scope, changedRowIDs })
  assert.equal(membership(1).ok, true)
  return { state, membership, aggregate, request, resolve }
}

test('remote group deltas keep outside selection and reject obsolete responses', () => {
  for (const allMatching of [false, true]) {
    const rowSelection = allMatching
      ? { kind: 'all-matching', sourceGeneration: 0, matchRevision: 0, excludedRowIDs: ['b', 'z'] }
      : { kind: 'explicit-rows', rowIDs: ['a', 'z'] }
    const table = createDataTable({ columns, initialValues: { rowSelection } })
    try {
      const { state, membership, aggregate, request, resolve } = groupSelectionFixture(table)
      const firstAggregate = aggregate(1)
      assert.equal(getGroupSelectionState(table.getSnapshot(), 'g', firstAggregate).state, 'indeterminate')
      const select = request(1)
      assert.equal(select.selected, true)
      assert.equal(select.rowSelection, state().rowSelection)
      assert.equal(getGroupSelectionState(table.getSnapshot(), 'g', firstAggregate).pending, true)
      assert.equal(table.dispatch({ type: 'request-group-leaf-selection', groupID: 'g', aggregate: firstAggregate }).error.code, 'group-selection-pending')
      assert.equal(table.requestView().ok, true)
      assert.equal(state().groupSelection.pending, select)
      assert.equal(resolve(select, ['b']).ok, true)
      assert.deepEqual(allMatching ? state().rowSelection.excludedRowIDs : state().rowSelection.rowIDs, allMatching ? ['z'] : ['a', 'z', 'b'])
      assert.equal(getGroupSelectionState(table.getSnapshot(), 'g', firstAggregate).state, 'unavailable')
      const clear = request(2)
      assert.equal(clear.selected, false)
      assert.equal(resolve(select, ['b']).error?.code, 'stale-request')
      assert.equal(state().groupSelection.pending, clear)
      assert.equal(resolve(clear, ['a', 'b']).ok, true)
      assert.deepEqual(allMatching ? new Set(state().rowSelection.excludedRowIDs) : state().rowSelection.rowIDs,
        allMatching ? new Set(['a', 'b', 'z']) : ['z'])
      const stale = request(0)
      assert.equal(membership(2).ok, true)
      assert.equal(membership(1).ok, true)
      assert.equal(state().groupSelection.membershipRevision, 2)
      const before = state()
      assert.equal(resolve(stale, ['a', 'b']).error?.code, 'stale-request')
      assert.equal(table.dispatch({ type: 'fail-group-leaf-selection', requestID: stale.requestID, scope: stale.scope }).error?.code, 'stale-request')
      assert.equal(state(), before)
    } finally { table.dispose() }
  }
})

test('a pending group request marks its own group busy and blocks the others without disabling them', () => {
  const table = createDataTable({ columns })
  try {
    const { state, aggregate, request } = groupSelectionFixture(table)
    const project = (groupID, value) => getGroupSelectionState(table.getSnapshot(), groupID, { ...value, scope: { ...value.scope, groupID } })
    const other = aggregate(1)
    const empty = aggregate(0, 0)
    assert.deepEqual([project('h', other), project('z', empty)].map(({ pending, blocked, disabled }) => [pending, blocked, disabled]), [[false, false, false], [false, false, true]])
    request(1)
    assert.equal(state().groupSelection.pending.scope.groupID, 'g')
    assert.deepEqual([project('g', aggregate(1)), project('h', other), project('z', empty)].map(({ pending, blocked, disabled }) => [pending, blocked, disabled]),
      [[true, true, false], [false, true, false], [false, true, true]],
      'the pressed group is busy, every group is blocked, and only a group with no leaves is disabled for its own reason')
  } finally { table.dispose() }
})

test('remote group response admission cannot overwrite a newer membership revision', () => {
  const table = createDataTable({ columns })
  try {
    const { state, membership, request, resolve } = groupSelectionFixture(table)
    const pending = request(0, 1)
    const response = []
    Object.defineProperty(response, '0', { get() { membership(2); return 'a' } })
    assert.equal(resolve(pending, response).error.code, 'stale-revision')
    assert.equal(state().groupSelection.membershipRevision, 2)
    assert.deepEqual(state().rowSelection.rowIDs, [])
    const current = request(0, 1)
    const invalid = new Proxy(['a'], { get() { throw new Error('unreadable response') } })
    assert.equal(resolve(current, invalid).ok, true)
    assert.equal(state().groupSelection.error.code, 'invalid-group-selection-delta')
    assert.equal(state().groupSelection.pending, null)
  } finally { table.dispose() }
})

test('remote group failures and controlled proposals use the accepted selection revision', () => {
  const rowSelection = { kind: 'explicit-rows', rowIDs: ['outside'] }
  let proposed
  const table = createDataTable({ columns, limits: { maxSelectionIDs: 2 }, controlled: { rowSelection: true },
    initialValues: { rowSelection }, onRowSelectionChange: value => { proposed = value } })
  try {
    const { state, request, resolve } = groupSelectionFixture(table)
    assert.equal(resolve(request(0), ['a', 'a']).ok, true)
    assert.equal(state().groupSelection.error.code, 'invalid-group-selection-delta')
    assert.equal(resolve(request(0), ['a', 'b']).ok, true)
    assert.equal(state().groupSelection.error.code, 'selection-id-ceiling-exceeded')
    const selected = request(0, 1)
    assert.equal(table.syncControlledValues({ rowSelection }).ok, true)
    assert.equal(state().groupSelection.pending, selected)
    assert.equal(resolve(selected, ['a']).ok, true)
    assert.equal(state().rowSelectionRevision, 0)
    assert.deepEqual(proposed.rowIDs, ['outside', 'a'])
    assert.equal(table.syncControlledValues({ rowSelection: proposed }).ok, true)
    assert.equal(state().rowSelectionRevision, 1)
    const clear = request(1, 1)
    assert.equal(table.dispatch({ type: 'fail-group-leaf-selection', requestID: clear.requestID, scope: clear.scope }).ok, true)
    assert.equal(state().groupSelection.error.code, 'group-selection-failed')
    assert.deepEqual(state().rowSelection.rowIDs, ['outside', 'a'])
  } finally { table.dispose() }
})

test('controlled columns reconcile against the accepted source schema', () => {
  const table = createDataTable({ columns: [], controlled: { columnState: true },
    initialValues: { columnState: { order: [], hidden: [], pinnedStart: [], pinnedEnd: [] } } })
  try {
    const request = table.getSnapshot().state.requestState.pendingRequest
    assert.equal(table.synchronizeView(resolveClientTabularRequest(source, request).value).ok, true)
    const state = { order: ['score', 'name'], hidden: ['name'], pinnedStart: [], pinnedEnd: [] }
    const accepted = table.syncControlledValues({ columnState: state })
    assert.equal(accepted.ok, true, JSON.stringify(accepted))
    assert.deepEqual(table.getProjection().columns, { start: [], center: ['score'], end: [] })
    assert.deepEqual(table.getSnapshot().state.columnState, state)
    const invalid = table.syncControlledValues({ columnState: { ...state, order: ['score', 'unknown'] } })
    assert.equal(invalid.ok, false); assert.equal(invalid.error.code, 'invalid-controlled-shape')
    assert.deepEqual(table.getSnapshot().state.columnState, state)
  } finally { table.dispose() }
})

test('ISSUE-136: response getter reentrancy cannot clear a newer request or commit after dispose', () => {
  for (const operation of ['requestView', 'dispose']) {
    const table = createDataTable({ columns })
    const pending = table.getSnapshot().state.requestState.pendingRequest
    const resolved = resolveClientTabularRequest(source, pending).value
    const response = { ...resolved, get rows() {
      table[operation]()
      return resolved.rows
    } }
    const result = table.synchronizeView(response)
    assert.equal(result.ok, false, operation)
    assert.equal(table.getSnapshot().state.acceptedViewState.kind, 'none')
    if (operation === 'requestView') {
      assert.notEqual(table.getSnapshot().state.requestState.pendingRequest.requestID, pending.requestID)
      assert.equal(result.error.code, 'stale-request')
    }
    table.dispose()
  }
})

test('TAB-TBL-01: controller begins pending and one executor resolves the current native-table projection', () => {
  const table = createDataTable({ columns })
  assert.equal(table.getSnapshot().state.requestState.kind, 'pending')
  assert.deepEqual(table.getProjection().rows, [])
  let executions = 0
  const attached = table.attachRequestExecutor((command) => {
    executions += 1
    const response = resolveClientTabularRequest(source, command.request)
    assert.equal(response.ok, true)
    assert.equal(table.synchronizeView(response.value).ok, true)
  })
  assert.equal(attached.ok, true)
  assert.equal(executions, 1)
  assert.deepEqual(table.getProjection().rows.map((row) => row.id), ['a', 'b'])
  assert.equal(table.getSnapshot().state.requestState.kind, 'ready')
  assert.equal(table.getProjection().generation, 1)
})

test('ISSUE-077: DataTable construction preserves the model limit Result boundary', () => {
  const limits = {}
  Object.defineProperty(limits, 'maxColumns', {
    enumerable: true,
    get() { throw new Error('table limit getter executed') },
  })
  let result
  assert.doesNotThrow(() => {
    result = tryCreateDataTable({ columns, limits })
  })
  assert.equal(result.ok, false)
  assert.equal(result.error.class, 'construction')
  assert.equal(result.error.code, 'invalid-limit')
})

test('TAB-TBL-02: observer and sole executor channels remain distinct and disposable', () => {
  const table = createDataTable({ columns })
  const observed = []
  const stop = table.subscribeCommands((command) => observed.push(command.type))
  const first = table.attachRequestExecutor(() => undefined)
  const duplicate = table.attachRequestExecutor(() => undefined)
  assert.equal(first.ok, true)
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.error.code, 'duplicate-source-executor')
  const update = table.dispatch({ type: 'request-view' })
  assert.equal(update.ok, true)
  assert.deepEqual(observed, ['request-view'])
  stop()
  first.value()
  assert.equal(table.attachRequestExecutor(() => undefined).ok, true)
})

test('TAB-TBL-03: response envelopes, abandonment, and stale requests are failure-atomic', () => {
  const table = createDataTable({ columns })
  const pending = table.getSnapshot().state.requestState.pendingRequest
  const wrong = resolveClientTabularRequest(source, { ...pending, requestID: pending.requestID + 1 })
  assert.equal(wrong.ok, true)
  const rejected = table.synchronizeView(wrong.value)
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'response-envelope-mismatch')
  assert.equal(table.getSnapshot().state.requestState.pendingRequest, pending)
  assert.equal(table.abandonRequest(pending.requestID + 1).ok, false)
  assert.equal(table.abandonRequest(pending.requestID).ok, true)
  assert.equal(table.getSnapshot().state.requestState.kind, 'idle')
})

test('ISSUE-051: DataTable reconciles selection from the validated removal snapshot exactly once', () => {
  const table = createDataTable({
    columns,
    initialValues: { rowSelection: { kind: 'explicit-rows', rowIDs: ['a'] } },
  })
  const pending = table.getSnapshot().state.requestState.pendingRequest
  const resolved = resolveClientTabularRequest(source, pending)
  assert.equal(resolved.ok, true)
  let reads = 0
  const response = { ...resolved.value }
  Object.defineProperty(response, 'removedRowIDs', {
    enumerable: true,
    get() { reads += 1; return reads === 1 ? [] : ['a'] },
  })
  const synchronized = table.synchronizeView(response)
  assert.equal(synchronized.ok, true)
  assert.equal(reads, 1)
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['a'] })
})

test('TAB-TBL-04: DataTable value commit is application intent without cell cursor or edit authority', () => {
  const table = createDataTable({ columns })
  assert.equal(table.synchronizeView(resolveClientTabularRequest(source, table.getSnapshot().state.requestState.pendingRequest).value).ok, true)
  const commands = []
  table.subscribeCommands((command) => commands.push(command))
  const cell = { rowID: 'a', columnID: 'name' }
  const result = table.dispatch({ type: 'commit-values', changes: [{ cell, value: 'Renamed' }] })
  assert.equal(result.ok, true)
  assert.equal(commands.length, 1)
  assert.equal(commands[0].type, 'request-value-commit')
  assert.equal(commands[0].changes[0].value, 'Renamed')
  assert.equal('cursor' in table.getSnapshot().state, false)
  assert.equal('editState' in table.getSnapshot().state, false)
})

test('TAB-TBL-05: controlled query proposes once and requests only after external synchronization', () => {
  const proposals = []
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const tableResult = tryCreateDataTable({
    columns: [],
    controlled: { query: true },
    initialValues: { query },
    onQueryChange: (next) => proposals.push(next),
  })
  assert.equal(tableResult.ok, true)
  const table = tableResult.value
  const response = resolveClientTabularRequest(source, table.getSnapshot().state.requestState.pendingRequest)
  assert.equal(response.ok, true)
  assert.equal(table.synchronizeView(response.value).ok, true)
  const commands = []
  table.subscribeCommands((command) => commands.push(command.type))
  const next = { ...query, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  const proposed = table.dispatch({ type: 'set-query', query: next })
  assert.equal(proposed.ok, true)
  assert.equal(proposals.length, 1)
  assert.deepEqual(table.getSnapshot().state.query, query)
  assert.deepEqual(commands, [])
  const synchronized = table.syncControlledValues({ query: next })
  assert.equal(synchronized.ok, true)
  assert.equal(table.getSnapshot().state.query.sort[0].id, 'name')
  assert.deepEqual(commands, ['request-view'])
})

test('TAB-TBL-09: unchanged projection reads retain column partitions across domain sizes', () => {
  const filter = Array.prototype.filter
  for (const size of [100, 1_000, 10_000]) {
    const largeColumns = Array.from({ length: size }, (_, index) => ({ id: `c${index}` }))
    const table = createDataTable({ columns: largeColumns, limits: { maxColumns: size } })
    const first = table.getProjection()
    const order = table.getSnapshot().state.columnState.order
    let orderScans = 0
    Array.prototype.filter = function(...args) {
      if (this === order) orderScans += 1
      return filter.apply(this, args)
    }
    try {
      const second = table.getProjection()
      const third = table.getProjection()
      assert.equal(second.columns, first.columns)
      assert.equal(third.columns, first.columns)
      assert.equal(second.rows, first.rows)
      assert.equal(third.rows, first.rows)
    } finally {
      Array.prototype.filter = filter
    }
    assert.equal(orderScans, 0, `${size} unchanged columns rescanned`)
  }

  const table = createDataTable({ columns })
  const initial = table.getProjection()
  const changed = table.dispatch({
    type: 'set-column-state',
    columnState: { order: ['score', 'name'], hidden: [], pinnedStart: ['score'], pinnedEnd: [] },
  })
  assert.equal(changed.ok, true)
  const changedOrder = table.getSnapshot().state.columnState.order
  let rebuildScans = 0
  Array.prototype.filter = function(...args) {
    if (this === changedOrder) rebuildScans += 1
    return filter.apply(this, args)
  }
  try {
    const rebuilt = table.getProjection()
    const retained = table.getProjection()
    assert.notEqual(rebuilt.columns, initial.columns)
    assert.equal(retained.columns, rebuilt.columns)
    assert.deepEqual(rebuilt.columns, { start: ['score'], center: ['name'], end: [] })
  } finally {
    Array.prototype.filter = filter
  }
  assert.equal(rebuildScans, 3)
})

test('TAB-TBL-08: request-basis and projection counters stop at the safe-integer ceiling', () => {
  const maximum = Number.MAX_SAFE_INTEGER
  const query = { sort: [], filters: [{ id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'a', enabled: false }], groups: [], aggregates: [], pivots: [] }
  const model = createTabularModel({ columns })
  const initial = tryCreateTabularState(model)
  assert.equal(initial.ok, true)
  const eventCases = [
    ['queryRevision', { type: 'set-query', query }],
    ['expansionRevision', { type: 'set-expansion', expansion: ['team'] }],
    ['sourceGeneration', { type: 'replace-source' }],
    ['projectionGeneration', {
      type: 'set-column-state',
      columnState: { order: ['score', 'name'], hidden: [], pinnedStart: [], pinnedEnd: [] },
    }],
  ]
  for (const [counter, event] of eventCases) {
    const state = Object.freeze({ ...initial.value, [counter]: maximum })
    const snapshot = Object.freeze({ revision: 0, state })
    const rejected = applyDataTableEvent(model, snapshot, event, 0)
    assert.equal(rejected.ok, false, `${counter} exhaustion was accepted`)
    assert.equal(rejected.error.class, 'resource-rejection')
    assert.equal(rejected.error.code, 'revision-ceiling-reached')
    assert.equal(snapshot.state[counter], maximum)
    assert.equal(snapshot.state.requestRevision, 0)
  }

  for (const [counter, event] of eventCases) {
    const state = Object.freeze({ ...initial.value, [counter]: maximum - 1 })
    const accepted = applyDataTableEvent(model, Object.freeze({ revision: 0, state }), event, 0)
    assert.equal(accepted.ok, true, `${counter} final safe increment was rejected`)
    assert.equal(accepted.value.snapshot.state[counter], maximum)
    assert.equal(Number.isSafeInteger(accepted.value.snapshot.state[counter]), true)
    const request = accepted.value.commands.find((command) => command.type === 'request-view')?.request
    if (request === undefined) continue
    for (const value of [request.requestID, request.sourceGeneration, request.queryRevision, request.expansionRevision]) {
      assert.equal(Number.isSafeInteger(value), true)
    }
    const freshSource = createClientTabularSource({
      records: [{ id: 'a', name: 'Alpha', score: 1 }, { id: 'b', name: 'Beta', score: 2 }],
      columnSchema: { revision: 0, columns, headers: [] },
      getRowID: (record) => record.id,
      getValue: (record, columnID) => record[columnID],
    })
    assert.equal(resolveClientTabularRequest(freshSource, request).ok, true)
  }

  const controlledCases = [
    {
      counter: 'queryRevision',
      model: createTabularModel({ columns, controlled: { query: true }, initialValues: { query } }),
      values: { query: { ...query, filters: [] } },
    },
    {
      counter: 'expansionRevision',
      model: createTabularModel({ columns, controlled: { expansion: true }, initialValues: { expansion: [] } }),
      values: { expansion: ['group'] },
    },
    {
      counter: 'projectionGeneration',
      model: createTabularModel({
        columns,
        controlled: { columnState: true },
        initialValues: { columnState: { order: ['name', 'score'], hidden: [], pinnedStart: [], pinnedEnd: [] } },
      }),
      values: { columnState: { order: ['score', 'name'], hidden: [], pinnedStart: [], pinnedEnd: [] } },
    },
  ]
  for (const { counter, model: controlledModel, values } of controlledCases) {
    const state = tryCreateTabularState(controlledModel)
    assert.equal(state.ok, true)
    const rejected = prepareControlledDataTableState(
      controlledModel,
      Object.freeze({ ...state.value, [counter]: maximum }),
      values,
    )
    assert.equal(rejected.ok, false, `controlled ${counter} exhaustion was accepted`)
    assert.equal(rejected.error.code, 'revision-ceiling-reached')
  }
})

test('ISSUE-073: unsafe page starts reject before request publication and the last safe boundary remains publishable', () => {
  const itemsPerPage = 2
  const lastSafePage = Math.floor(Number.MAX_SAFE_INTEGER / itemsPerPage) + 1
  const unsafePage = lastSafePage + 1
  const unsafeAccess = { kind: 'page', page: unsafePage, itemsPerPage, visibleRowCount: null, pagination: null }

  const constructed = tryCreateDataTable({ columns, initialValues: { accessState: unsafeAccess } })
  assert.equal(constructed.ok, false)
  assert.equal(constructed.error.code, 'invalid-controlled-shape')

  const table = createDataTable({ columns })
  const commands = []
  table.subscribeCommands((command) => commands.push(command))
  const before = table.getSnapshot()
  const rejected = table.dispatch({ type: 'set-access', accessState: unsafeAccess })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-controlled-shape')
  assert.equal(table.getSnapshot(), before)
  assert.deepEqual(commands, [])

  const accepted = table.dispatch({
    type: 'set-access',
    accessState: { kind: 'page', page: lastSafePage, itemsPerPage, visibleRowCount: null, pagination: null },
  })
  assert.equal(accepted.ok, true)
  const request = table.getSnapshot().state.requestState.pendingRequest
  assert.equal(request.access.kind, 'page')
  assert.equal(request.access.page, lastSafePage)
  assert.equal((request.access.page - 1) * request.access.itemsPerPage, Number.MAX_SAFE_INTEGER - 1)
  assert.equal(Number.isSafeInteger((request.access.page - 1) * request.access.itemsPerPage), true)
  assert.equal(commands.length, 1)
  assert.equal(commands[0].type, 'request-view')
})

test('ISSUE-049: committed query changes reset page and window access across ownership modes', () => {
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const next = { ...query, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  const page = { kind: 'page', page: 3, itemsPerPage: 10, visibleRowCount: null, pagination: null }
  const window = {
    kind: 'window',
    window: { revision: 0, requestGeneration: 0, start: 90, size: 10, total: null, pending: null },
  }

  for (const accessState of [page, window]) {
    const uncontrolled = createDataTable({ columns, initialValues: { accessState } })
    const changed = uncontrolled.dispatch({ type: 'set-query', query: next })
    assert.equal(changed.ok, true)
    const request = uncontrolled.getSnapshot().state.requestState.pendingRequest
    assert.equal(request.access.kind, accessState.kind)
    if (request.access.kind === 'page') assert.equal(request.access.page, 1)
    else assert.equal(request.access.start, 0)

    const controlled = createDataTable({
      columns,
      controlled: { query: true },
      initialValues: { query, accessState },
    })
    const before = controlled.getSnapshot()
    const proposed = controlled.dispatch({ type: 'set-query', query: next })
    assert.equal(proposed.ok, true)
    assert.equal(controlled.getSnapshot().state.query, before.state.query)
    assert.deepEqual(controlled.getSnapshot().state.accessState, before.state.accessState)
    assert.equal(controlled.getSnapshot().state.requestState.pendingRequest?.requestID, before.state.requestState.pendingRequest?.requestID)

    const synchronized = controlled.syncControlledValues({ query: next })
    assert.equal(synchronized.ok, true)
    const synchronizedRequest = controlled.getSnapshot().state.requestState.pendingRequest
    assert.equal(synchronizedRequest.access.kind, accessState.kind)
    if (synchronizedRequest.access.kind === 'page') assert.equal(synchronizedRequest.access.page, 1)
    else assert.equal(synchronizedRequest.access.start, 0)
  }
})

test('TAB-TBL-07: command delivery snapshots observers, completes channels, and rolls back failed attachment', () => {
  const rollback = createDataTable({ columns })
  assert.throws(
    () => rollback.attachRequestExecutor(() => { throw new Error('initial executor failed') }),
    /initial executor failed/,
  )
  assert.equal(rollback.attachRequestExecutor(() => undefined).ok, true)

  const table = createDataTable({ columns })
  const delivered = []
  let stopSecond = () => undefined
  table.subscribeCommands(() => {
    delivered.push('first')
    stopSecond()
    table.subscribeCommands(() => delivered.push('late'))
    throw new Error('observer failed')
  })
  stopSecond = table.subscribeCommands(() => delivered.push('second'))
  table.subscribeCommands(() => delivered.push('third'))
  const attached = table.attachRequestExecutor(() => delivered.push('executor'))
  assert.equal(attached.ok, true)
  delivered.length = 0
  const beforeRequestID = table.getSnapshot().state.requestState.pendingRequest.requestID

  assert.throws(() => table.requestView(), /observer failed/)
  assert.deepEqual(delivered, ['first', 'second', 'third', 'executor'])
  assert.equal(table.getSnapshot().state.requestState.pendingRequest.requestID, beforeRequestID + 1)
})

test('DataTable publishes requests before callbacks and preserves the first publication error', () => {
  const trace = []
  const listenerError = new Error('request listener failed')
  const callbackError = new Error('query callback failed')
  const table = createDataTable({
    columns,
    onQueryChange: () => {
      trace.push('callback')
      throw callbackError
    },
  })
  table.subscribeCommands((command) => {
    if (command.type !== 'request-view') return
    trace.push('listener')
    throw listenerError
  })
  assert.equal(table.attachRequestExecutor(() => trace.push('executor')).ok, true)
  trace.length = 0
  const beforeRequestID = table.getSnapshot().state.requestState.pendingRequest.requestID
  const next = {
    sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }],
    filters: [],
    groups: [],
    aggregates: [],
    pivots: [],
  }

  assert.throws(
    () => table.dispatch({ type: 'set-query', query: next }),
    (error) => error === listenerError,
  )
  assert.deepEqual(trace, ['listener', 'executor', 'callback'])
  assert.equal(table.getSnapshot().state.requestState.pendingRequest.requestID, beforeRequestID + 1)
  assert.equal(table.getSnapshot().state.query.sort[0].id, 'name')
})

test('controlled DataTable callbacks preserve synchronous owner revisions and active requests', () => {
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const next = { ...query, sort: [{ id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'last' }] }
  let table
  const created = tryCreateDataTable({
    columns,
    controlled: { query: true },
    initialValues: { query },
    onQueryChange(value) {
      const synchronized = table.syncControlledValues({ query: value })
      assert.equal(synchronized.ok, true)
    },
  })
  assert.equal(created.ok, true)
  table = created.value
  const requests = []
  table.subscribeCommands((command) => {
    if (command.type === 'request-view') requests.push(command.request)
  })

  const outer = table.dispatch({ type: 'set-query', query: next })
  assert.equal(outer.ok, true)
  assert.deepEqual(outer.value.snapshot.state.query, query)
  assert.deepEqual(table.getSnapshot().state.query, next)
  assert.equal(table.getSnapshot().revision, 2)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].requestID, table.getSnapshot().state.requestState.pendingRequest.requestID)
})

test('ISSUE-062: range selection uses the retained visible leaf index instead of rebuilding the view', () => {
  const size = 10_000
  const records = Array.from({ length: size }, (_, index) => ({ id: `row-${index}`, name: `Row ${index}` }))
  const largeSource = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns: [{ id: 'name' }], headers: [] },
    getRowID: (record) => record.id,
    getValue: (record) => record.name,
    limits: { maxScanRecords: size, maxRows: size },
  })
  const table = createDataTable({
    columns: [{ id: 'name' }],
    limits: { maxRows: size },
    initialValues: {
      accessState: { kind: 'page', page: 1, itemsPerPage: size, visibleRowCount: null, pagination: null },
    },
  })
  const pending = table.getSnapshot().state.requestState.pendingRequest
  const response = resolveClientTabularRequest(largeSource, pending)
  assert.equal(response.ok, true)
  assert.equal(table.synchronizeView(response.value).ok, true)
  const acceptedRows = table.getSnapshot().state.acceptedViewState.view.rows
  const filter = Array.prototype.filter
  const indexOf = Array.prototype.indexOf
  let fullViewFilters = 0
  let fullArraySearches = 0
  Array.prototype.filter = function(...args) {
    if (this === acceptedRows) fullViewFilters += 1
    return filter.apply(this, args)
  }
  Array.prototype.indexOf = function(...args) {
    if (this.length === size) fullArraySearches += 1
    return indexOf.apply(this, args)
  }
  try {
    const selected = table.dispatch({
      type: 'set-row-selection-range',
      anchorRowID: `row-${size - 2}`,
      rowID: `row-${size - 1}`,
      selected: true,
    })
    assert.equal(selected.ok, true)
    assert.deepEqual(table.getSnapshot().state.rowSelection.rowIDs, [`row-${size - 2}`, `row-${size - 1}`])
    const stale = table.dispatch({
      type: 'set-row-selection-range', anchorRowID: 'missing', rowID: `row-${size - 1}`, selected: true,
    })
    assert.equal(stale.ok, false)
    assert.equal(stale.error.code, 'invalid-selection-range')
  } finally {
    Array.prototype.filter = filter
    Array.prototype.indexOf = indexOf
  }
  assert.equal(fullViewFilters, 0)
  assert.equal(fullArraySearches, 0)
})

test('TAB-TBL-10: row range events use accepted leaf order and reject stale endpoints', () => {
  const table = createDataTable({ columns })
  const pending = table.getSnapshot().state.requestState.pendingRequest
  const response = resolveClientTabularRequest(source, pending)
  assert.equal(response.ok, true)
  assert.equal(table.synchronizeView(response.value).ok, true)
  assert.equal(table.dispatch({ type: 'toggle-row-selection', rowID: 'a' }).ok, true)
  assert.equal(table.dispatch({
    type: 'set-row-selection-range', anchorRowID: 'a', rowID: 'b', selected: true,
  }).ok, true)
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['a', 'b'] })
  const before = table.getSnapshot()
  const rejected = table.dispatch({
    type: 'set-row-selection-range', anchorRowID: 'missing', rowID: 'b', selected: false,
  })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'invalid-selection-range')
  assert.equal(table.getSnapshot(), before)
})

test('unknown DataTable events reject without advancing or issuing a request', () => {
  const table = createDataTable({ columns })
  const commands = []
  table.subscribeCommands((command) => commands.push(command))
  const before = table.getSnapshot()

  for (const event of [{ type: 'unknown' }, null, 'request-view']) {
    const result = table.dispatch(event)
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'invalid-data-table-event')
    assert.equal(table.getSnapshot(), before)
    assert.deepEqual(commands, [])
  }
})

test('TAB-TBL-06: DataTable events and controlled sync share slice canonicalization failures', () => {
  const valid = {
    query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] },
    rowSelection: { kind: 'explicit-rows', rowIDs: [] },
    columnState: { order: ['name', 'score'], hidden: [], pinnedStart: [], pinnedEnd: [] },
    accessState: { kind: 'page', page: 1, itemsPerPage: 25, visibleRowCount: null, pagination: null },
    expansion: [],
  }
  const cases = [
    ['query', { ...valid.query, sort: [{ id: 'bad', columnID: 'missing', direction: 'ascending', comparator: 'text' }] }, 'set-query', 'invalid-query-descriptor'],
    ['rowSelection', { kind: 'explicit-rows', rowIDs: ['same', 'same'] }, 'set-row-selection', 'duplicate-identity'],
    ['columnState', { ...valid.columnState, order: ['name', 'missing'] }, 'set-column-state', 'invalid-controlled-shape'],
    ['accessState', { ...valid.accessState, page: 0 }, 'set-access', 'invalid-controlled-shape'],
    ['expansion', ['same', 'same'], 'set-expansion', 'duplicate-identity'],
  ]

  for (const [key, invalid, eventType, code] of cases) {
    const uncontrolled = createDataTable({ columns })
    const before = uncontrolled.getSnapshot()
    const event = eventType === 'set-row-selection'
      ? { type: eventType, selection: invalid }
      : eventType === 'set-column-state'
        ? { type: eventType, columnState: invalid }
        : eventType === 'set-access'
          ? { type: eventType, accessState: invalid }
          : eventType === 'set-expansion'
            ? { type: eventType, expansion: invalid }
            : { type: eventType, query: invalid }
    const dispatched = uncontrolled.dispatch(event)
    assert.equal(dispatched.ok, false, `${key} event accepted invalid input`)
    assert.equal(dispatched.error.code, code)
    assert.equal(uncontrolled.getSnapshot(), before)

    const controlled = createDataTable({
      columns,
      controlled: { [key]: true },
      initialValues: { [key]: valid[key] },
    })
    const synchronized = controlled.syncControlledValues({ [key]: invalid })
    assert.equal(synchronized.ok, false, `${key} sync accepted invalid input`)
    assert.equal(synchronized.error.code, code)
  }
})

test('disposed DataTable rejects every mutation and attachment path atomically', () => {
  const table = createDataTable({ columns })
  const pending = table.getSnapshot().state.requestState.pendingRequest
  const response = resolveClientTabularRequest(source, pending)
  assert.equal(response.ok, true)
  const attached = table.attachRequestExecutor(() => undefined)
  assert.equal(attached.ok, true)
  const before = table.getSnapshot()

  table.dispose()
  table.dispose()
  attached.value()

  const failures = [
    table.dispatch({ type: 'request-view' }),
    table.synchronizeView(response.value),
    table.syncControlledValues({}),
    table.requestView(),
    table.abandonRequest(pending.requestID),
    table.attachRequestExecutor(() => assert.fail('disposed executor attached')),
  ]
  for (const result of failures) {
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'controller-disposed')
    assert.equal(table.getSnapshot(), before)
  }
  table.subscribeCommands(() => assert.fail('disposed observer attached'))()
  assert.doesNotThrow(() => table.getProjection())
})

test('a group row opens and closes by what it shows, and the order of the open groups says nothing', () => {
  const group = (id, expanded) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded, cells: { name: id, score: 1 } })
  const leaf = { kind: 'leaf', id: 'r', cells: { name: 'r', score: 1 } }
  const told = [], table = createDataTable({ columns, onExpansionChange: (expansion) => { told.push(expansion) } })
  const pending = () => table.getSnapshot().state.requestState.pendingRequest
  const answer = (rows) => {
    assert.equal(table.synchronizeView(createTabularViewResponse(pending(), { columns, rows, visibleRowCount: rows.length })).ok, true)
  }
  const press = (rowID, open) => table.dispatch({ type: 'set-row-expanded', rowID, ...(open === undefined ? {} : { open }) })
  answer([group('a', false), group('b', false), leaf])
  assert.equal(press('a').ok, true); assert.equal(press('b').ok, true)
  const { requestID } = pending()
  assert.deepEqual(press('a').value.commands, [], 'it is asked for already')
  assert.equal(table.dispatch({ type: 'set-expansion', expansion: ['b', 'a'] }).value.commands.length, 0)
  assert.equal(pending().requestID, requestID)
  assert.deepEqual(told, [['a'], ['a', 'b']])
  answer([group('a', true), group('b', true), leaf])
  assert.equal(press('a').ok, true)
  assert.deepEqual([pending().expansion, told.at(-1)], [['b'], ['b']])
  for (const refused of [press('r'), press('b', 1), press(undefined)]) assert.equal(refused.error?.class, 'transition-rejection')
})
