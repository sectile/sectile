import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { getTabularCellDisplayState, getTabularCellStatus, getTabularGroupStatuses } from '../../.verification-dist/model/model.js'
import { createTabularViewResponse } from '../../.verification-dist/source/source.js'

const columns = [{ id: 'name' }, { id: 'score' }]
const rows = [
  { kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { name: 'Beta', score: 2 } },
  { kind: 'leaf', id: 'c', cells: { name: 'Gamma', score: 3 } },
]

const pendingOf = (table) => (table.getSnapshot().tabular ?? table.getSnapshot()).state.requestState.pendingRequest
const stateOf = (table) => (table.getSnapshot().tabular ?? table.getSnapshot()).state
const answer = (table, answered = rows, extra = {}) => table.synchronizeView(createTabularViewResponse(pendingOf(table), { columns, rows: answered, ...extra }))
const cell = (rowID, columnID = 'score') => ({ rowID, columnID })
const loaded = (limits) => {
  const table = createDataTable({ columns, ...(limits === undefined ? {} : { limits }) })
  assert.equal(answer(table).ok, true)
  return table
}

test('CELL-01: a status is set, replaced and cleared per cell and read by row then column', () => {
  const table = loaded()
  const snapshot = () => table.getSnapshot()
  assert.equal(stateOf(table).cellStatuses.count, 0)
  assert.equal(getTabularCellStatus(snapshot(), cell('a')), null)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'loading' }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 1)
  assert.deepEqual(getTabularCellStatus(snapshot(), cell('a')), { status: 'loading' })
  assert.equal(getTabularCellDisplayState(snapshot(), cell('a')), 'loading')
  assert.equal(getTabularCellDisplayState(snapshot(), cell('a', 'name')), null)
  assert.equal(getTabularCellDisplayState(snapshot(), cell('b')), null)
  const failure = new Error('timed out')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: failure }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 1, 'replacing keeps one entry')
  assert.equal(getTabularCellStatus(snapshot(), cell('a')).error, failure)
  assert.equal(getTabularCellDisplayState(snapshot(), cell('a')), 'error')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'loading', error: failure }).ok, true)
  assert.equal('error' in getTabularCellStatus(snapshot(), cell('a')), false, 'loading carries no error')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a', 'name'), status: 'loading' }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 2)
  assert.equal(table.dispatch({ type: 'clear-cell-status', cell: cell('a') }).ok, true)
  assert.equal(getTabularCellStatus(snapshot(), cell('a')), null)
  assert.equal(stateOf(table).cellStatuses.count, 1)
  assert.equal(table.dispatch({ type: 'clear-cell-status', cell: cell('a', 'name') }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 0)
  assert.equal(stateOf(table).cellStatuses.rows.size, 0, 'an emptied row leaves no entry map behind')
  table.dispose()
})

test('CELL-02: an unchanged status keeps the state identity and unrelated rows keep their entry maps', () => {
  const table = loaded()
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'loading' }).ok, true)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('b'), status: 'loading' }).ok, true)
  const before = stateOf(table).cellStatuses
  const unchanged = table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'loading' })
  assert.equal(unchanged.ok, true)
  assert.equal(stateOf(table).cellStatuses, before)
  assert.equal(table.dispatch({ type: 'clear-cell-status', cell: cell('c') }).ok, true)
  assert.equal(stateOf(table).cellStatuses, before, 'clearing a cell without a status changes nothing')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'x' }).ok, true)
  const after = stateOf(table).cellStatuses
  assert.notEqual(after, before)
  assert.equal(after.rows.get('b'), before.rows.get('b'), 'the other row shares its entry map')
  assert.notEqual(after.rows.get('a'), before.rows.get('a'))
  table.dispose()
})

test('CELL-03: the ceiling rejects a new cell and leaves updates, clears and the state alone', () => {
  const table = loaded({ maxCellStatuses: 3 })
  for (const rowID of ['a', 'b']) assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell(rowID), status: 'loading' }).ok, true)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('b', 'name'), status: 'loading' }).ok, true)
  const full = stateOf(table).cellStatuses
  assert.equal(full.count, 3)
  const rejected = table.dispatch({ type: 'set-cell-status', cell: cell('c'), status: 'loading' })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'cell-status-ceiling-exceeded')
  assert.deepEqual({ actual: rejected.error.details.actual, ceiling: rejected.error.details.ceiling }, { actual: 4, ceiling: 3 })
  assert.equal(stateOf(table).cellStatuses, full, 'a rejected event changes nothing')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'late' }).ok, true, 'replacing at the ceiling needs no room')
  assert.equal(table.dispatch({ type: 'clear-cell-status', cell: cell('b', 'name') }).ok, true)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('c'), status: 'loading' }).ok, true, 'a cleared cell frees its place')
  assert.equal(stateOf(table).cellStatuses.count, 3)
  table.dispose()
})

test('CELL-04: authoritative removal prunes, paging and replacement keep or clear, and a stale generation is refused', () => {
  const table = loaded()
  for (const rowID of ['a', 'b', 'c']) assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell(rowID), status: 'loading' }).ok, true)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a', 'name'), status: 'loading' }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 4)
  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, [rows[2]]).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 4, 'rows leaving the view keep their status')
  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, [rows[2]], { removedRowIDs: ['a', 'zz'] }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 2, 'removal prunes every cell of the row, even beyond the view')
  assert.deepEqual([...stateOf(table).cellStatuses.rows.keys()], ['b', 'c'])
  const generation = stateOf(table).sourceGeneration
  const stale = table.dispatch({ type: 'set-cell-status', cell: cell('b'), status: 'error', sourceGeneration: generation + 1 })
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'stale-source-generation')
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('b'), status: 'error', sourceGeneration: generation }).ok, true)
  assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 0, 'a source replacement starts the map over')
  const late = table.dispatch({ type: 'clear-cell-status', cell: cell('b'), sourceGeneration: generation })
  assert.equal(late.ok, false, 'an answer to the replaced source is refused')
  assert.equal(late.error.code, 'stale-source-generation')
  table.dispose()
})

test('CELL-05: malformed events are rejected before the state changes', () => {
  const table = loaded()
  const before = stateOf(table).cellStatuses
  for (const event of [
    { type: 'set-cell-status', cell: cell('a'), status: 'saved' },
    { type: 'set-cell-status', cell: cell('', 'score'), status: 'loading' },
    { type: 'set-cell-status', cell: null, status: 'loading' },
    { type: 'set-cell-status', cell: cell('a', 'x'.repeat(2_000)), status: 'loading' },
    { type: 'clear-cell-status', cell: { rowID: 'a' } },
    { type: 'request-cell-reload', cell: undefined },
  ]) assert.equal(table.dispatch(event).ok, false, JSON.stringify(event))
  assert.equal(stateOf(table).cellStatuses, before)
  table.dispose()
})

test('CELL-06: a reload request emits one command for the host and keeps the status', () => {
  for (const create of [() => createDataTable({ columns }), () => createDataGrid({ columns }), () => createDataTreeGrid({ columns })]) {
    const table = create()
    assert.equal(answer(table).ok, true)
    const commands = []
    table.subscribeCommands((command) => { if (command.type === 'request-cell-reload') commands.push(command) })
    assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'boom' }).ok, true)
    const update = table.dispatch({ type: 'request-cell-reload', cell: cell('a') })
    assert.equal(update.ok, true)
    assert.deepEqual(commands, [{ type: 'request-cell-reload', cell: cell('a'), sourceGeneration: 0 }])
    assert.deepEqual(update.value.commands, commands)
    assert.equal(getTabularCellDisplayState(table.getSnapshot().tabular ?? table.getSnapshot(), cell('a')), 'error', 'the host decides when the retry ends')
    assert.equal(table.dispatch({ type: 'request-cell-reload', cell: cell('') }).ok, false)
    assert.equal(commands.length, 1)
    table.dispose()
  }
})

test('CELL-07: an empty map is never consulted and a populated one costs a row lookup before any column lookup', () => {
  const lookups = []
  const counting = (rows) => {
    const map = new Map(rows)
    const get = map.get.bind(map)
    map.get = (key) => { lookups.push(key); return get(key) }
    return map
  }
  const noCommits = { commitCellCount: 0 }
  const empty = { state: { ...noCommits, cellStatuses: { count: 0, rows: counting([]) } } }
  for (let index = 0; index < 100; index += 1) assert.equal(getTabularCellDisplayState(empty, cell(`r${index}`)), null)
  assert.deepEqual(lookups, [], 'no lookup while the map is empty')
  const inner = counting([['score', { status: 'loading' }]])
  const populated = { state: { ...noCommits, cellStatuses: { count: 1, rows: counting([['a', inner]]) } } }
  lookups.length = 0
  assert.equal(getTabularCellDisplayState(populated, cell('b')), null)
  assert.deepEqual(lookups, ['b'], 'a row without statuses ends at one lookup')
  lookups.length = 0
  assert.equal(getTabularCellDisplayState(populated, cell('a')), 'loading')
  assert.deepEqual(lookups, ['a', 'score'])
})

test('CELL-08: pruning visits only the removed rows and a ceiling of statuses stays bounded in size', () => {
  const table = createDataTable({ columns, limits: { maxCellStatuses: 1_024 } })
  const many = Array.from({ length: 1_024 }, (_, index) => ({ kind: 'leaf', id: `row-${index}`, cells: { name: `n${index}`, score: index } }))
  assert.equal(answer(table, many.slice(0, 25), { visibleRowCount: 1_024 }).ok, true)
  for (const row of many) assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell(row.id), status: 'loading' }).ok, true)
  assert.equal(stateOf(table).cellStatuses.count, 1_024)
  assert.equal(table.dispatch({ type: 'set-cell-status', cell: cell('extra'), status: 'loading' }).error.code, 'cell-status-ceiling-exceeded')
  const kept = stateOf(table).cellStatuses.rows
  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, many.slice(0, 25), { visibleRowCount: 1_024, removedRowIDs: ['row-30', 'row-1000'] }).ok, true)
  const pruned = stateOf(table).cellStatuses
  assert.equal(pruned.count, 1_022)
  assert.equal(pruned.rows.get('row-4'), kept.get('row-4'), 'surviving rows share their entry maps')
  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, many.slice(0, 25), { visibleRowCount: 1_024 }).ok, true)
  assert.equal(stateOf(table).cellStatuses, pruned, 'a response that removes nothing leaves the map as it was')
  table.dispose()
})

test('GROUP-01: a group is loading while a pending request expands it and failed groups stay expanded with an error', () => {
  const treeColumns = [{ id: 'name' }]
  const group = (expanded) => ({ kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded, cells: { name: 'Group' } })
  const other = { kind: 'group', id: 'g2', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'Other' } }
  const child = { kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }
  const tree = createDataTreeGrid({ columns: treeColumns })
  const reply = (answered) => tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: answered }))
  const statuses = () => getTabularGroupStatuses(tree.getSnapshot().tabular)
  assert.equal(statuses(), null, 'nothing is loading before a view exists')
  assert.equal(reply([group(false), other]).ok, true)
  assert.equal(statuses(), null)
  assert.equal(tree.dispatch({ type: 'set-expansion', expansion: ['g1'] }).ok, true)
  assert.deepEqual([...statuses()], [['g1', 'loading']], 'expanded in the request, collapsed in the accepted view')
  assert.equal(statuses(), statuses(), 'one map per request state')
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: new Error('children unavailable') }).ok, true)
  const failed = stateOf(tree).requestState
  assert.equal(failed.kind, 'failed')
  assert.deepEqual(failed.failedGroups, ['g1'])
  assert.deepEqual(stateOf(tree).expansion, ['g1'], 'the failed group is not collapsed')
  assert.deepEqual([...statuses()], [['g1', 'error']])
  assert.equal(tree.requestView().ok, true, 'retry is the same request-view')
  assert.deepEqual([...statuses()], [['g1', 'loading']])
  assert.equal(reply([group(true), child, other]).ok, true)
  assert.equal(statuses(), null, 'the accepted view now shows the group expanded')
  assert.equal(tree.requestView().ok, true)
  assert.equal(statuses(), null, 'a refresh of an expanded group is not a group load')
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: 'x' }).ok, true)
  assert.deepEqual(stateOf(tree).requestState.failedGroups, [], 'nothing was waiting for children')
  assert.equal(statuses(), null)
  tree.dispose()
})

test('GROUP-02: failed groups are bounded by the rows of the view and a group list names only the groups whose state differs', () => {
  const treeColumns = [{ id: 'name' }]
  const groups = Array.from({ length: 20 }, (_, index) => ({ kind: 'group', id: `g${index}`, parentGroupID: null, depth: 0, expanded: index % 2 === 0, cells: { name: `G${index}` } }))
  const tree = createDataTreeGrid({ columns: treeColumns, initialValues: { expansion: groups.filter((group) => group.expanded).map((group) => group.id) } })
  assert.equal(tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: groups })).ok, true)
  assert.equal(tree.dispatch({ type: 'set-expansion', expansion: groups.map((group) => group.id) }).ok, true)
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: 'x' }).ok, true)
  const failed = stateOf(tree).requestState.failedGroups
  assert.deepEqual(failed, groups.filter((group) => !group.expanded).map((group) => group.id), 'only groups the view shows collapsed, in view order')
  assert.ok(failed.length <= groups.length, 'bounded by the rows of the view')
  assert.equal(tree.requestView().ok, true)
  assert.equal(tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: groups.map((group) => ({ ...group, expanded: true })) })).ok, true)
  assert.equal(tree.dispatch({ type: 'set-expansion', expansion: [] }).ok, true)
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: 'x' }).ok, true)
  assert.deepEqual(stateOf(tree).expansion, [])
  assert.deepEqual(stateOf(tree).requestState.failedGroups, groups.map((group) => group.id), 'a failed collapse names groups the request expansion no longer holds')
  tree.dispose()
})

test('GROUP-03: a collapse the source fails keeps the group expanded with an error and a retry, as a failed expand does', () => {
  const treeColumns = [{ id: 'name', capabilities: ['group'] }]
  const group = (id, expanded) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded, cells: { name: id } })
  const child = { kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }
  const tree = createDataTreeGrid({ columns: treeColumns, initialValues: { expansion: ['g1', 'g2'] } })
  const reply = (answered) => tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: answered }))
  const statuses = () => getTabularGroupStatuses(tree.getSnapshot().tabular)
  assert.equal(reply([group('g1', true), child, group('g2', true)]).ok, true)
  assert.equal(statuses(), null)
  assert.equal(tree.dispatch({ type: 'set-expansion', expansion: ['g2'] }).ok, true)
  assert.deepEqual([...statuses()], [['g1', 'loading']], 'collapsed in the request, expanded in the accepted view')
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: new Error('collapse refused') }).ok, true)
  assert.deepEqual(stateOf(tree).requestState.failedGroups, ['g1'])
  assert.deepEqual([...statuses()], [['g1', 'error']])
  assert.equal(tree.requestView().ok, true, 'retry is the same request-view')
  assert.deepEqual([...statuses()], [['g1', 'loading']])
  assert.equal(reply([group('g1', false), group('g2', true)]).ok, true)
  assert.equal(statuses(), null, 'the accepted view now shows the group collapsed')
  tree.dispose()
})

test('GROUP-03b: a cursor row toggle without a stated state toggles what the view shows, so a failed collapse is retried', () => {
  const treeColumns = [{ id: 'name', capabilities: ['group'] }]
  const group = (id, expanded) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded, cells: { name: id } })
  const child = { kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }
  const tree = createDataTreeGrid({ columns: treeColumns, initialValues: { expansion: ['g1', 'g2'] } })
  const reply = (answered) => tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: answered }))
  assert.equal(reply([group('g1', true), child, group('g2', true)]).ok, true)
  assert.equal(tree.dispatch({ type: 'focus-cell', cell: cell('g1', 'name') }).ok, true)
  assert.equal(tree.dispatch({ type: 'set-expansion', expansion: ['g2'] }).ok, true)
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: new Error('collapse refused') }).ok, true)
  assert.deepEqual([...stateOf(tree).expansion], ['g2'], 'the request left the group collapsed while the view shows it open')
  assert.equal(tree.dispatch({ type: 'set-cursor-row-expanded' }).ok, true)
  assert.deepEqual([...stateOf(tree).expansion], ['g2'], 'the toggle collapses the group the view shows open')
  assert.deepEqual([...getTabularGroupStatuses(tree.getSnapshot().tabular)], [['g1', 'loading']])
  tree.dispose()
})

test('GROUP-04: a request that changes the grouping does not mark the groups of the old grouping', () => {
  const treeColumns = [{ id: 'name', capabilities: ['group'] }, { id: 'team', capabilities: ['group'] }]
  const group = (id) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded: true, cells: { name: id, team: null } })
  const tree = createDataTreeGrid({ columns: treeColumns, initialValues: { expansion: ['g1'] } })
  assert.equal(tree.synchronizeView(createTabularViewResponse(pendingOf(tree), { columns: treeColumns, rows: [group('g1')] })).ok, true)
  assert.equal(tree.dispatch({ type: 'toggle-column-group', columnID: 'team' }).ok, true)
  assert.equal(pendingOf(tree).queryRevision !== stateOf(tree).acceptedViewState.view.queryRevision, true)
  assert.equal(getTabularGroupStatuses(tree.getSnapshot().tabular), null, 'the old groups are replaced, not collapsed')
  assert.equal(tree.failRequest(pendingOf(tree).requestID, { error: 'x' }).ok, true)
  assert.deepEqual(stateOf(tree).requestState.failedGroups, [])
  tree.dispose()
})
