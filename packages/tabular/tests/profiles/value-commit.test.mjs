import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { getTabularCellCommit, getTabularCellDisplayState, getTabularCellValue } from '../../.verification-dist/model/model.js'
import { getTabularRangeValues } from '../../.verification-dist/interchange/interchange.js'

const columns = [
  { id: 'name', capabilities: ['edit'] },
  { id: 'score', capabilities: ['edit'], commit: 'optimistic' },
  { id: 'note' },
]
const leaves = (count = 4) => Array.from({ length: count }, (_, index) => ({
  kind: 'leaf', id: `r${index + 1}`, cells: { name: `Name ${index + 1}`, score: index + 1, note: 'n' },
}))
const page = (itemsPerPage) => ({ kind: 'page', page: 1, itemsPerPage, visibleRowCount: null, pagination: null })
const stateOf = (controller) => {
  const snapshot = controller.getSnapshot()
  return (snapshot.tabular ?? snapshot).state
}
const snapshotOf = (controller) => controller.getSnapshot().tabular ?? controller.getSnapshot()

const respondTo = (request, rows, details = {}) => ({
  ...request,
  viewRevision: request.requestID,
  matchingLeafCount: { kind: 'known', value: rows.length },
  visibleRowCount: { kind: 'known', value: rows.length },
  rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] },
  removedRowIDs: details.removedRowIDs ?? [],
})
const unwrapped = (result) => { assert.equal(result.ok, true, JSON.stringify(result)); return result.value }

function respond(controller, rows, details = {}) {
  const request = stateOf(controller).requestState.pendingRequest
  assert.notEqual(request, null)
  return controller.synchronizeView(respondTo(request, rows, details))
}

function load(create = createDataTable, options = {}) {
  const controller = create({ columns, initialValues: { accessState: page(20) }, ...options })
  assert.equal(respond(controller, options.rows ?? leaves()).ok, true)
  return controller
}

const cell = (rowID, columnID = 'name') => ({ rowID, columnID })
const commit = (controller, ...changes) => controller.dispatch({ type: 'commit-values', changes })
const display = (controller, address) => getTabularCellDisplayState(snapshotOf(controller), address)

test('COMMIT-01: commit-values fills the base value and mode and issues one request for the lot', () => {
  const table = load()
  const issued = commit(table, { cell: cell('r1'), value: 'Renamed' }, { cell: cell('r2', 'score'), value: 20 })
  assert.equal(issued.ok, true)
  assert.deepEqual(issued.value.commands, [{
    type: 'request-value-commit',
    requestID: 1,
    scope: 0,
    changes: [
      { cell: cell('r1'), value: 'Renamed', baseValue: 'Name 1', mode: 'pessimistic' },
      { cell: cell('r2', 'score'), value: 20, baseValue: 2, mode: 'optimistic' },
    ],
  }])
  assert.equal(stateOf(table).commitCellCount, 2)
  assert.equal(stateOf(table).commitRevision, 1)
  assert.equal(display(table, cell('r1')), 'saving')
  assert.deepEqual(getTabularCellCommit(snapshotOf(table), cell('r1')), { status: 'pending', requestID: 1, value: 'Renamed', baseValue: 'Name 1', mode: 'pessimistic' })
  assert.equal(display(table, cell('r3')), null)
  table.dispose()
})

test('COMMIT-02: a commit is refused for a column without edit, an unloaded row, a repeated cell or a bad value', () => {
  const table = load()
  const code = (...changes) => commit(table, ...changes).error?.code
  assert.equal(code({ cell: cell('r1', 'note'), value: 'x' }), 'missing-column-capability')
  assert.equal(code({ cell: cell('r1', 'missing'), value: 'x' }), 'invalid-data-table-event')
  assert.equal(code({ cell: cell('missing'), value: 'x' }), 'invalid-edit-target')
  assert.equal(code({ cell: cell('r1'), value: 'a' }, { cell: cell('r1'), value: 'b' }), 'invalid-data-table-event')
  assert.equal(code({ cell: cell('r1'), value: undefined }), 'invalid-edit-value')
  assert.equal(code({ cell: cell('r1'), value: Number.NaN }), 'invalid-edit-value')
  assert.equal(table.dispatch({ type: 'commit-values', changes: [] }).error.code, 'invalid-data-table-event')
  assert.equal(stateOf(table).commitCellCount, 0)
  table.dispose()
})

test('COMMIT-03: resolve saves the cell and a failure keeps the error and announces it', () => {
  const table = load()
  commit(table, { cell: cell('r1'), value: 'A' })
  commit(table, { cell: cell('r2'), value: 'B' })
  assert.equal(table.dispatch({ type: 'resolve-value-commit', requestID: 1 }).ok, true)
  assert.equal(display(table, cell('r1')), 'saved')
  const failure = new Error('rejected')
  const failed = table.dispatch({ type: 'fail-value-commit', requestID: 2, error: failure })
  assert.equal(failed.ok, true)
  assert.deepEqual(failed.value.commands, [{ type: 'announce-commit-failure', cell: cell('r2'), count: 1 }])
  assert.equal(display(table, cell('r2')), 'save-failed')
  assert.equal(getTabularCellCommit(snapshotOf(table), cell('r2')).error, failure)
  assert.equal(table.dispatch({ type: 'resolve-value-commit', requestID: 2 }).error.code, 'stale-request', 'an answered commit cannot be answered twice')
  assert.equal(table.dispatch({ type: 'fail-value-commit', requestID: 99, error: failure }).error.code, 'stale-request')
  table.dispose()
})

test('COMMIT-04: a partial failure fails the named cells and saves the others', () => {
  const table = load()
  commit(table, { cell: cell('r1'), value: 'A' }, { cell: cell('r2'), value: 'B' }, { cell: cell('r3'), value: 'C' })
  const rejected = table.dispatch({ type: 'fail-value-commit', requestID: 1, error: 'no', cells: [cell('r2'), cell('r3')] })
  assert.equal(rejected.ok, true)
  assert.deepEqual(rejected.value.commands, [{ type: 'announce-commit-failure', cell: cell('r2'), count: 2 }])
  assert.deepEqual(['r1', 'r2', 'r3'].map((id) => display(table, cell(id))), ['saved', 'save-failed', 'save-failed'])
  assert.equal(commit(table, { cell: cell('r4'), value: 'D' }).ok, true)
  assert.equal(table.dispatch({ type: 'fail-value-commit', requestID: 2, error: 'no', cells: [cell('r1')] }).error.code, 'invalid-data-table-event')
  for (const cells of [null, 'r4', [null]]) {
    assert.equal(table.dispatch({ type: 'fail-value-commit', requestID: 2, error: 'no', cells }).error.code, 'invalid-data-table-event')
  }
  table.dispose()
})

test('COMMIT-05: the display state keeps its precedence over the host cell status', () => {
  const table = load()
  const status = (value, error) => table.dispatch({ type: 'set-cell-status', cell: cell('r1'), status: value, error })
  status('error', 'host')
  assert.equal(display(table, cell('r1')), 'error')
  commit(table, { cell: cell('r1'), value: 'A' })
  assert.equal(display(table, cell('r1')), 'saving')
  table.dispatch({ type: 'resolve-value-commit', requestID: 1 })
  assert.equal(display(table, cell('r1')), 'error', 'saved never hides a host status')
  status('loading')
  assert.equal(display(table, cell('r1')), 'loading')
  table.dispatch({ type: 'clear-cell-status', cell: cell('r1') })
  assert.equal(display(table, cell('r1')), 'saved')
  commit(table, { cell: cell('r1'), value: 'B' })
  status('loading')
  assert.equal(display(table, cell('r1')), 'saving', 'saving speaks over loading')
  table.dispatch({ type: 'fail-value-commit', requestID: 2, error: 'x' })
  assert.equal(display(table, cell('r1')), 'save-failed')
  table.dispatch({ type: 'clear-value-commit', cell: cell('r1') })
  assert.equal(display(table, cell('r1')), 'loading')
  table.dispose()
})

test('COMMIT-06: an optimistic value overlays the rows while pending and a failure restores the exact accepted rows', () => {
  const table = load()
  const accepted = stateOf(table).acceptedViewState.view.rows
  assert.equal(table.getProjection().rows, accepted)
  commit(table, { cell: cell('r2', 'score'), value: 99 }, { cell: cell('r2'), value: 'Pessimistic' })
  const overlaid = table.getProjection().rows
  assert.notEqual(overlaid, accepted)
  assert.equal(table.getProjection().rows, overlaid, 'the overlay is cached for the same commits')
  assert.deepEqual(overlaid[1].cells, { name: 'Name 2', score: 99, note: 'n' })
  assert.equal(overlaid[0], accepted[0], 'a row without a commit keeps its identity')
  assert.equal(accepted[1].cells.score, 2, 'the accepted view is untouched')
  table.dispatch({ type: 'fail-value-commit', requestID: 1, error: 'x' })
  assert.equal(table.getProjection().rows, accepted, 'rollback is the accepted rows themselves')
  commit(table, { cell: cell('r3', 'score'), value: 5 })
  table.dispatch({ type: 'resolve-value-commit', requestID: 2 })
  assert.equal(table.getProjection().rows, accepted, 'a saved value is the host\'s to show')
  table.dispose()
})

test('COMMIT-07: saved records give way oldest first and pending cells alone can exceed the ceiling', () => {
  const table = load(createDataTable, { limits: { maxCommitCells: 3 } })
  commit(table, { cell: cell('r1'), value: 'A' }, { cell: cell('r2'), value: 'B' })
  table.dispatch({ type: 'resolve-value-commit', requestID: 1 })
  commit(table, { cell: cell('r3'), value: 'C' })
  assert.equal(stateOf(table).commitCellCount, 3)
  table.dispatch({ type: 'resolve-value-commit', requestID: 2 })
  assert.equal(commit(table, { cell: cell('r4'), value: 'D' }).ok, true, 'the oldest saved record makes room')
  assert.equal(stateOf(table).commitCellCount, 2)
  assert.equal(display(table, cell('r1')), null)
  assert.equal(display(table, cell('r2')), null)
  assert.equal(display(table, cell('r3')), 'saved')
  assert.equal(display(table, cell('r4')), 'saving')
  commit(table, { cell: cell('r1'), value: 'E' })
  const rejected = commit(table, { cell: cell('r2'), value: 'F' }, { cell: cell('r2', 'score'), value: 1 })
  assert.equal(rejected.error.code, 'commit-ceiling-exceeded')
  assert.deepEqual(rejected.error.details, { actual: 4, ceiling: 3 }, 'the saved record is released first and the pending cells still do not fit')
  assert.equal(stateOf(table).commitCellCount, 3, 'a rejected request leaves the state as it was')
  table.dispose()
})

test('COMMIT-08: a newer commit supersedes the cell and a record with no live cell goes', () => {
  const table = load()
  commit(table, { cell: cell('r1'), value: 'A' })
  table.dispatch({ type: 'fail-value-commit', requestID: 1, error: 'x' })
  assert.equal(stateOf(table).commitCellCount, 1)
  commit(table, { cell: cell('r1'), value: 'B' })
  assert.equal(stateOf(table).commitCellCount, 1, 'the failed record had nothing else to show')
  assert.equal(stateOf(table).commits.records.has(1), false)
  commit(table, { cell: cell('r1'), value: 'C' })
  assert.equal(stateOf(table).commitCellCount, 2, 'a pending record stays until the host answers it')
  assert.equal(getTabularCellCommit(snapshotOf(table), cell('r1')).value, 'C')
  table.dispatch({ type: 'resolve-value-commit', requestID: 2 })
  assert.equal(stateOf(table).commitCellCount, 1)
  assert.equal(display(table, cell('r1')), 'saving')
  table.dispose()
})

test('COMMIT-10: a revert to the accepted value is a change while a commit of the cell is pending or saved', () => {
  for (const create of [createDataTable, createDataGrid, createDataTreeGrid]) {
    const table = load(create)
    assert.equal(commit(table, { cell: cell('r1'), value: 'A' }).value.commands.length, 1)
    // The accepted value is 'Name 1'; while 'A' is pending, writing it back is a request of its own.
    const revert = commit(table, { cell: cell('r1'), value: 'Name 1' })
    assert.equal(revert.ok, true)
    assert.deepEqual(revert.value.commands.map((command) => command.changes), [[{ cell: cell('r1'), value: 'Name 1', baseValue: 'Name 1', mode: 'pessimistic' }]])
    assert.equal(getTabularCellCommit(snapshotOf(table), cell('r1')).value, 'Name 1')
    // The same value as the pending commit asks for nothing, and a saved commit holds its value as well.
    assert.equal(commit(table, { cell: cell('r1'), value: 'Name 1' }).value.commands.length, 0)
    table.dispatch({ type: 'resolve-value-commit', requestID: 2 })
    assert.equal(commit(table, { cell: cell('r1'), value: 'Name 1' }).value.commands.length, 0)
    assert.equal(commit(table, { cell: cell('r1'), value: 'B' }).value.commands.length, 1)
    table.dispatch({ type: 'resolve-value-commit', requestID: 3 })
    assert.equal(commit(table, { cell: cell('r1'), value: 'Name 1' }).value.commands.length, 1, 'a saved value is held until the source shows it')
    // A failed commit wrote nothing, so the accepted value stays what the cell holds.
    table.dispatch({ type: 'fail-value-commit', requestID: 4, error: 'x' })
    assert.equal(commit(table, { cell: cell('r1'), value: 'Name 1' }).value.commands.length, 0)
    table.dispose()
  }
})

test('a saved commit speaks for the cell only until the source answers with a later value', () => {
  const table = load()
  const refresh = (name) => {
    assert.equal(table.dispatch({ type: 'request-view' }).ok, true)
    assert.equal(respond(table, [{ kind: 'leaf', id: 'r1', cells: { name, score: 1, note: 'n' } }]).ok, true)
  }
  const [{ requestID }] = commit(table, { cell: cell('r1'), value: 'two' }).value.commands
  assert.equal(table.dispatch({ type: 'resolve-value-commit', requestID }).ok, true)
  refresh('two')
  refresh('three')
  assert.deepEqual(commit(table, { cell: cell('r1'), value: 'two' }).value.commands.map(({ changes }) => changes[0].baseValue), ['three'])
  // A stated base value is told as it is, an empty one included.
  assert.deepEqual(commit(table, { cell: cell('r1'), value: 'four', baseValue: null }).value.commands.map(({ changes }) => changes[0].baseValue), [null])
  table.dispose()
})

test('a committed value is a copy, and equal values of any shape ask for nothing', () => {
  const table = load()
  const tags = ['a']
  assert.equal(commit(table, { cell: cell('r1'), value: { tags } }).value.commands.length, 1)
  tags.push('b')
  assert.deepEqual(getTabularCellCommit(snapshotOf(table), cell('r1')).value, { tags: ['a'] })
  assert.equal(commit(table, { cell: cell('r1'), value: { tags: ['a'] } }).value.commands.length, 0)
  assert.equal(commit(table, { cell: cell('r1'), value: { tags } }).value.commands.length, 1)
  const cyclic = {}
  cyclic.self = cyclic
  for (const value of [cyclic, new Date(0), { at: Number.NaN }, { f: () => 1 }]) {
    assert.equal(commit(table, { cell: cell('r1'), value }).error?.code, 'invalid-edit-value')
    assert.equal(commit(table, { cell: cell('r1'), value: 'x', baseValue: value }).error?.code, 'invalid-edit-value')
  }
  table.dispose()
})

test('COMMIT-09: authoritative removal prunes commits and a replaced source clears them and cancels the pending', () => {
  const table = load()
  commit(table, { cell: cell('r1'), value: 'A' })
  commit(table, { cell: cell('r2'), value: 'B' })
  table.dispatch({ type: 'resolve-value-commit', requestID: 1 })
  table.requestView()
  assert.equal(respond(table, leaves().filter((row) => row.id !== 'r1'), { removedRowIDs: ['r1'] }).ok, true)
  assert.equal(stateOf(table).commitCellCount, 1, 'the saved record of the removed row is gone')
  assert.equal(display(table, cell('r2')), 'saving', 'a view that merely changes keeps pending work')
  commit(table, { cell: cell('r3'), value: 'C' })
  const replaced = table.dispatch({ type: 'replace-source' })
  assert.equal(replaced.ok, true)
  assert.deepEqual(replaced.value.commands.filter(({ type }) => type === 'cancel-value-commits'), [{ type: 'cancel-value-commits', requestIDs: [2, 3] }])
  assert.equal(stateOf(table).commitCellCount, 0)
  assert.equal(stateOf(table).commits.records.size, 0)
  assert.equal(table.dispatch({ type: 'resolve-value-commit', requestID: 2 }).error.code, 'stale-request', 'a late answer from the old source is stale')
  assert.equal(respond(table, leaves()).ok, true)
  commit(table, { cell: cell('r1'), value: 'N' })
  assert.equal(stateOf(table).commitRevision, 4, 'request IDs keep counting across a source replacement')
  table.dispose()
})

function loadGrid(create = createDataGrid, options = {}) {
  const grid = load(create, options)
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: cell('r1') }).ok, true)
  return grid
}
const editOf = (grid) => grid.getSnapshot().edit

test('EDIT-01: begin-edit captures the accepted value, the entry and a draft', () => {
  const grid = loadGrid()
  assert.equal(grid.dispatch({ type: 'begin-edit' }).ok, true)
  assert.deepEqual(editOf(grid), { kind: 'editing', cell: cell('r1'), entry: 'preserve', baseValue: 'Name 1', draft: 'Name 1', error: null, conflict: null })
  grid.dispatch({ type: 'cancel-edit', reason: 'escape' })
  assert.equal(grid.dispatch({ type: 'begin-edit', entry: 'replace', draft: 'Q' }).ok, true)
  assert.deepEqual(editOf(grid), { kind: 'editing', cell: cell('r1'), entry: 'replace', baseValue: 'Name 1', draft: 'Q', error: null, conflict: null })
  grid.dispatch({ type: 'cancel-edit', reason: 'escape' })
  grid.dispatch({ type: 'begin-edit', entry: 'replace' })
  assert.equal(editOf(grid).draft, '', 'Backspace and Delete start from nothing')
  assert.equal(grid.dispatch({ type: 'begin-edit', entry: 'sideways' }).error.code, 'invalid-edit-target')
  assert.equal(grid.dispatch({ type: 'begin-edit', draft: undefined, entry: 'replace' }).ok, true)
  grid.dispose()
})

test('EDIT-02: the draft follows the editor and an error clears when the person types again', () => {
  const grid = loadGrid()
  grid.dispatch({ type: 'begin-edit' })
  assert.equal(grid.dispatch({ type: 'set-edit-draft', draft: 'Na' }).ok, true)
  assert.equal(editOf(grid).draft, 'Na')
  const parseError = { code: 'invalid-edit-value', message: 'Not a name' }
  assert.equal(grid.dispatch({ type: 'set-edit-error', error: parseError }).ok, true)
  assert.equal(editOf(grid).error, parseError)
  const before = editOf(grid)
  grid.dispatch({ type: 'set-edit-error', error: parseError })
  assert.equal(editOf(grid), before, 'the same error changes nothing')
  grid.dispatch({ type: 'set-edit-draft', draft: 'Nam' })
  assert.equal(editOf(grid).error, null)
  assert.equal(grid.dispatch({ type: 'set-edit-draft', draft: undefined }).error.code, 'invalid-edit-value')
  grid.dispatch({ type: 'cancel-edit', reason: 'escape' })
  assert.equal(grid.dispatch({ type: 'set-edit-draft', draft: 'x' }).error.code, 'invalid-edit-target')
  grid.dispose()
})

test('EDIT-03: committing releases navigation at once and a pending cell cannot be edited again', () => {
  const grid = loadGrid()
  grid.dispatch({ type: 'begin-edit' })
  const committed = grid.dispatch({ type: 'commit-edit', value: 'Renamed' })
  assert.equal(committed.ok, true)
  assert.deepEqual(editOf(grid), { kind: 'navigation' })
  assert.equal(committed.value.commands[0].type, 'request-value-commit')
  assert.equal(grid.dispatch({ type: 'move-cell', direction: 'down' }).ok, true, 'navigation is not held by the commit')
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r2'))
  const again = grid.dispatch({ type: 'begin-edit', cell: cell('r1') })
  assert.equal(again.error.code, 'edit-commit-pending')
  grid.dispatch({ type: 'resolve-value-commit', requestID: 1 })
  assert.equal(display(grid, cell('r1')), 'saved')
  assert.equal(grid.dispatch({ type: 'begin-edit', cell: cell('r1') }).ok, true)
  assert.equal(display(grid, cell('r1')), null, 'editing a saved cell ends its marker')
  grid.dispose()
})

test('EDIT-04: an unchanged value commits nothing and a changed one carries its base value', () => {
  const grid = loadGrid()
  grid.dispatch({ type: 'begin-edit' })
  const unchanged = grid.dispatch({ type: 'commit-edit', value: 'Name 1' })
  assert.equal(unchanged.ok, true)
  assert.deepEqual(unchanged.value.commands, [{ type: 'cancel-edit', cell: cell('r1'), reason: 'application' }])
  assert.equal(stateOf(grid).commitCellCount, 0)
  grid.dispatch({ type: 'begin-edit' })
  const changed = grid.dispatch({ type: 'commit-edit', value: 'Other' })
  assert.deepEqual(changed.value.commands[0].changes, [{ cell: cell('r1'), value: 'Other', baseValue: 'Name 1', mode: 'pessimistic' }])
  grid.dispose()
})

test('EDIT-05: focusing another cell settles the edit as stated and keep leaves it open', () => {
  const grid = loadGrid()
  grid.dispatch({ type: 'begin-edit' })
  grid.dispatch({ type: 'set-edit-draft', draft: 'Typed' })
  const kept = grid.dispatch({ type: 'focus-cell', cell: cell('r2'), settle: { kind: 'keep' } })
  assert.equal(kept.ok, true)
  assert.equal(editOf(grid).kind, 'editing')
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r1'))
  const settled = grid.dispatch({ type: 'focus-cell', cell: cell('r2'), settle: { kind: 'commit', value: 'Typed' } })
  assert.equal(settled.ok, true)
  assert.deepEqual(grid.getSnapshot().cursor.current, cell('r2'))
  assert.equal(editOf(grid).kind, 'navigation')
  assert.equal(display(grid, cell('r1')), 'saving')
  grid.dispatch({ type: 'begin-edit' })
  const canceled = grid.dispatch({ type: 'focus-cell', cell: cell('r3') })
  assert.deepEqual(canceled.value.commands, [{ type: 'cancel-edit', cell: cell('r2'), reason: 'focus-transfer' }])
  assert.equal(grid.dispatch({ type: 'focus-cell', cell: cell('r1'), settle: { kind: 'commit', value: undefined } }).ok, true, 'no edit is open, so nothing settles')
  grid.dispose()
})

test('EDIT-06: a failed commit puts the person back in the editor when the cursor is still on the cell', () => {
  for (const create of [createDataGrid, createDataTreeGrid]) {
    const grid = loadGrid(create)
    grid.dispatch({ type: 'begin-edit' })
    grid.dispatch({ type: 'commit-edit', value: 'Renamed' })
    const failure = new Error('server said no')
    const failed = grid.dispatch({ type: 'fail-value-commit', requestID: 1, error: failure })
    assert.equal(failed.ok, true)
    assert.deepEqual(editOf(grid), { kind: 'editing', cell: cell('r1'), entry: 'preserve', baseValue: 'Name 1', draft: 'Renamed', error: failure, conflict: null })
    assert.equal(display(grid, cell('r1')), null, 'the editor shows the failure, so the marker is cleared')
    grid.dispatch({ type: 'cancel-edit', reason: 'escape' })
    grid.dispatch({ type: 'begin-edit' })
    grid.dispatch({ type: 'commit-edit', value: 'Elsewhere' })
    grid.dispatch({ type: 'move-cell', direction: 'down' })
    grid.dispatch({ type: 'fail-value-commit', requestID: 2, error: failure })
    assert.equal(editOf(grid).kind, 'navigation', 'with the cursor elsewhere the marker stays')
    assert.equal(display(grid, cell('r1')), 'save-failed')
    grid.dispose()
  }
})

test('EDIT-07: a source change under an edit signals a conflict and keeps the draft', () => {
  const grid = loadGrid()
  grid.dispatch({ type: 'begin-edit' })
  grid.dispatch({ type: 'set-edit-draft', draft: 'Mine' })
  grid.requestView()
  const changed = leaves()
  changed[0] = { ...changed[0], cells: { ...changed[0].cells, name: 'Theirs' } }
  assert.equal(respond(grid, changed).ok, true)
  assert.deepEqual(editOf(grid).conflict, { sourceValue: 'Theirs' })
  assert.equal(editOf(grid).draft, 'Mine')
  assert.equal(editOf(grid).baseValue, 'Name 1')
  grid.requestView()
  assert.equal(respond(grid, leaves()).ok, true)
  assert.equal(editOf(grid).conflict, null, 'the source returning to the base value clears the signal')
  grid.requestView()
  respond(grid, changed)
  const committed = grid.dispatch({ type: 'commit-edit', value: 'Mine' })
  assert.equal(committed.value.commands[0].changes[0].baseValue, 'Name 1', 'the commit carries the value the edit began from')
  grid.dispose()
})

test('EDIT-09: a column id that names a path is read, edited, copied and laid over where the path leads', () => {
  const nested = ['address.city', 'items[0].price'].map((id) => ({ id, capabilities: ['edit'], commit: 'optimistic', rowSpan: { kind: 'equal-adjacent' } }))
  const rows = ['Seoul', 'Daegu'].map((city, index) => ({ kind: 'leaf', id: `r${index + 1}`, cells: { address: { city, zip: index }, items: [{ price: 1 }] } }))
  const grid = createDataGrid({ columns: nested, cellSelection: true, initialValues: { accessState: page(20) } })
  const request = stateOf(grid).requestState.pendingRequest
  assert.equal(grid.synchronizeView({ ...respondTo(request, rows), columnSchema: { revision: request.columnSchemaRevision, columns: nested, headers: [] } }).ok, true)

  const city = cell('r1', 'address.city')
  grid.dispatch({ type: 'focus-cell', cell: city })
  assert.equal(grid.getProjection().spans.count, 1, 'equal prices merge')
  grid.dispatch({ type: 'begin-edit' })
  assert.deepEqual([editOf(grid).baseValue, editOf(grid).draft], ['Seoul', 'Seoul'])
  assert.deepEqual(grid.dispatch({ type: 'commit-edit', value: 'Seoul' }).value.commands.map(({ type }) => type), ['cancel-edit'], 'the same value commits nothing')

  assert.equal(commit(grid, { cell: city, value: 'Busan' }).ok, true)
  assert.equal(commit(grid, { cell: cell('r2', 'items[0].price'), value: 9 }).ok, true)
  assert.deepEqual(unwrapped(getTabularRangeValues(grid.getProjection(), { anchor: city, focus: cell('r2', 'items[0].price') })).values, [['Busan', 1], ['Daegu', 9]])
  assert.deepEqual(rows[0].cells.address, { city: 'Seoul', zip: 0 }, 'the accepted row stays as it is')
  assert.equal(getTabularCellValue(rows[0].cells, 'address.street'), null)
  assert.equal(getTabularCellValue({ 'address.city': 'own', address: { city: 'path' } }, 'address.city'), 'own')
  grid.dispose()
})

test('EDIT-08: controlled edits normalize a partial shape and report every keystroke', () => {
  const proposals = []
  const grid = createDataGrid({
    columns,
    initialValues: { accessState: page(20), edit: { kind: 'navigation' } },
    controlled: { edit: true },
    onEditStateChange: (state) => proposals.push(state),
  })
  respond(grid, leaves())
  grid.dispatch({ type: 'focus-cell', cell: cell('r1') })
  grid.dispatch({ type: 'begin-edit' })
  assert.equal(proposals.at(-1).kind, 'editing')
  assert.equal(grid.syncControlledValues({ edit: { kind: 'editing', cell: cell('r1'), baseValue: 'Name 1' } }).ok, true)
  assert.deepEqual(editOf(grid), { kind: 'editing', cell: cell('r1'), entry: 'preserve', baseValue: 'Name 1', draft: 'Name 1', error: null, conflict: null })
  grid.dispatch({ type: 'set-edit-draft', draft: 'N' })
  assert.equal(proposals.at(-1).draft, 'N')
  assert.equal(editOf(grid).draft, 'Name 1', 'the owner decides when the draft lands')
  assert.equal(grid.syncControlledValues({ edit: { kind: 'editing', cell: cell('r1'), entry: 'sideways' } }).error.code, 'invalid-controlled-shape')
  grid.dispose()
})

test('EDIT-09: an owner that answers inside a callback finds the grid in the state that its other callbacks tell', () => {
  const told = []
  const grid = createDataGrid({
    columns, controlled: { accessState: true }, initialValues: { accessState: { ...page(20), page: 2 } },
    onAccessStateChange: (accessState) => { grid.syncControlledValues({ accessState }) },
    onCursorChange: ({ current }) => told.push(['cursor', current, grid.getSnapshot().cursor.current]),
    onEditStateChange: ({ kind }) => told.push(['edit', kind, editOf(grid).kind]),
  })
  respond(grid, leaves())
  grid.dispatch({ type: 'focus-cell', cell: cell('r1') })
  grid.dispatch({ type: 'begin-edit' })
  told.length = 0
  const ended = []
  grid.subscribeCommands(({ type }) => { if (type === 'cancel-edit') ended.push(type) })
  assert.equal(grid.dispatch({ type: 'replace-source' }).ok, true)
  assert.deepEqual(told, [['cursor', null, null], ['edit', 'navigation', 'navigation']])
  respond(grid, leaves())
  assert.deepEqual([ended, editOf(grid).kind], [['cancel-edit'], 'navigation'])
  grid.dispose()
})
