import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { getTabularLoadStatus } from '../../.verification-dist/model/model.js'
import { createTabularViewResponse } from '../../.verification-dist/source/source.js'

const columns = [{ id: 'name', capabilities: ['filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha' } }, { kind: 'leaf', id: 'b', cells: { name: 'Beta' } }]

const statusOf = (table) => getTabularLoadStatus(table.getSnapshot())
const pendingOf = (table) => table.getSnapshot().state.requestState.pendingRequest
const answer = (table, answered = rows, extra = {}) => table.synchronizeView(createTabularViewResponse(pendingOf(table), { columns, rows: answered, ...extra }))

function observe(table) {
  const announcements = []
  const stop = table.subscribeCommands((command) => { if (command.type === 'announce-load') announcements.push(command) })
  return { announcements, stop }
}

test('LOAD-01: the status follows the request and the accepted view', () => {
  const table = createDataTable({ columns })
  assert.equal(statusOf(table), 'loading-initial')
  assert.equal(answer(table).ok, true)
  assert.equal(statusOf(table), 'ready')
  assert.equal(table.requestView().ok, true)
  assert.equal(statusOf(table), 'refetching')
  assert.equal(table.getSnapshot().state.acceptedViewState.kind, 'stale')
  assert.equal(table.abandonRequest(pendingOf(table).requestID).ok, true)
  assert.equal(statusOf(table), 'stale')
  assert.equal(table.getSnapshot().state.acceptedViewState.kind, 'stale')
  table.dispose()
})

test('LOAD-02: an empty view is no-data without an enabled filter and no-matches with one', () => {
  const table = createDataTable({ columns })
  assert.equal(answer(table, []).ok, true)
  assert.equal(statusOf(table), 'empty-no-data')
  const search = { id: 'q', scope: 'global', predicate: 'search', value: { text: '   ' } }
  assert.equal(table.dispatch({ type: 'set-filter', filter: search }).ok, true)
  assert.equal(answer(table, []).ok, true)
  assert.equal(statusOf(table), 'empty-no-data', 'a blank search is not a filter')
  const column = { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'zz' }
  assert.equal(table.dispatch({ type: 'set-filter', filter: column }).ok, true)
  assert.equal(answer(table, []).ok, true)
  assert.equal(statusOf(table), 'empty-no-matches')
  assert.equal(table.dispatch({ type: 'remove-filter', id: 'name' }).ok, true)
  assert.equal(answer(table, []).ok, true)
  assert.equal(statusOf(table), 'empty-no-data')
  table.dispose()
})

test('LOAD-03: a known matching count decides emptiness over the loaded rows', () => {
  const table = createDataTable({ columns })
  assert.equal(answer(table, [], { matchingLeafCount: 5 }).ok, true)
  assert.equal(statusOf(table), 'ready', 'an empty page of a non-empty result is not empty')
  table.dispose()
})

test('LOAD-04: failures keep the accepted view and name the initial or refetch case', () => {
  const table = createDataTable({ columns })
  const first = pendingOf(table)
  assert.equal(table.failRequest(first.requestID + 1, { error: new Error('x') }).error.code, 'stale-request')
  assert.equal(statusOf(table), 'loading-initial')
  const cause = new Error('down')
  assert.equal(table.failRequest(first.requestID, { error: cause }).ok, true)
  assert.equal(statusOf(table), 'error-initial')
  const failed = table.getSnapshot().state.requestState
  assert.equal(failed.kind, 'failed')
  assert.equal(failed.error, cause)
  assert.equal(failed.retryable, true)
  assert.equal(failed.pendingRequest, null)
  assert.equal(failed.failedRequest.requestID, first.requestID)
  assert.equal(table.failRequest(first.requestID, { error: cause }).error.code, 'stale-request')

  assert.equal(table.requestView().ok, true)
  assert.equal(statusOf(table), 'loading-initial', 'retry reissues under a new request')
  assert.equal(answer(table).ok, true)
  assert.equal(table.requestView().ok, true)
  assert.equal(table.failRequest(pendingOf(table).requestID, { error: cause, retryable: false }).ok, true)
  assert.equal(statusOf(table), 'error-refetch')
  assert.equal(table.getSnapshot().state.requestState.retryable, false)
  assert.equal(table.getSnapshot().state.acceptedViewState.kind, 'stale')
  assert.equal(table.getSnapshot().state.acceptedViewState.view.rows.length, 2)
  table.dispose()
})

test('LOAD-05: a settled load is announced once per distinct outcome and every failure is announced', () => {
  const table = createDataTable({ columns })
  const { announcements, stop } = observe(table)
  assert.equal(answer(table).ok, true)
  assert.deepEqual(announcements.map(({ status, matchingLeafCount, loadedRowCount }) => [status, matchingLeafCount, loadedRowCount]),
    [['ready', { kind: 'known', value: 2 }, 2]])

  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table).ok, true)
  assert.equal(announcements.length, 1, 'the same status and count are not announced again')

  assert.equal(table.requestView().ok, true)
  assert.equal(table.failRequest(pendingOf(table).requestID, { error: new Error('x') }).ok, true)
  assert.equal(table.requestView().ok, true)
  assert.equal(table.failRequest(pendingOf(table).requestID, { error: new Error('x') }).ok, true)
  assert.deepEqual(announcements.slice(1).map(({ status }) => status), ['error-refetch', 'error-refetch'])

  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table).ok, true)
  assert.equal(announcements.length, 4, 'recovering to the same view after a failure announces the ready view')

  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, rows.slice(0, 1)).ok, true)
  assert.equal(announcements.at(-1).matchingLeafCount.value, 1)
  stop()
  table.dispose()
})

test('LOAD-12: a reset advances the source generation and keeps counting requests, so late answers are refused', () => {
  const table = createDataTable({ columns })
  const stale = pendingOf(table)
  assert.notEqual(stale, null)
  const generation = table.getSnapshot().state.sourceGeneration
  const requestRevision = table.getSnapshot().state.requestRevision
  assert.equal(table.dispatch({ type: 'reset' }).ok, true)
  const state = table.getSnapshot().state
  assert.ok(state.sourceGeneration > generation, 'the generation moves on')
  assert.ok(state.requestRevision > requestRevision, 'request IDs are never reused')
  assert.equal(table.synchronizeView(createTabularViewResponse(stale, { columns, rows })).ok, false, 'a response to a pre-reset request is refused')
  const status = table.dispatch({ type: 'set-cell-status', cell: { rowID: 'a', columnID: 'name' }, status: 'loading', sourceGeneration: generation })
  assert.equal(status.ok, false, 'a cell status from before the reset is stale')
  assert.equal(status.error.code, 'stale-source-generation')
  table.dispose()
})

test('LOAD-06: replacing the source announces the new first view again', () => {
  const table = createDataTable({ columns })
  const { announcements, stop } = observe(table)
  assert.equal(answer(table).ok, true)
  assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
  assert.equal(statusOf(table), 'loading-initial')
  assert.equal(answer(table).ok, true)
  assert.equal(announcements.length, 2)
  stop()
  table.dispose()
})

test('LOAD-07: the unknown matching count announces each growth of the loaded rows', () => {
  const table = createDataTable({ columns })
  const { announcements, stop } = observe(table)
  const unknown = { matchingLeafCount: 'unknown' }
  assert.equal(answer(table, rows.slice(0, 1), unknown).ok, true)
  assert.equal(table.requestView().ok, true)
  assert.equal(answer(table, rows, unknown).ok, true)
  assert.deepEqual(announcements.map(({ loadedRowCount }) => loadedRowCount), [1, 2])
  stop()
  table.dispose()
})

test('LOAD-10: a table whose columns come from the source recovers after a replaced source fails', () => {
  const table = createDataTable({ columns: [] })
  assert.equal(answer(table).ok, true)
  assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
  assert.equal(statusOf(table), 'loading-initial')
  assert.equal(table.failRequest(pendingOf(table).requestID, { error: new Error('x') }).ok, true)
  assert.equal(statusOf(table), 'error-initial')
  assert.equal(table.requestView().ok, true)
  const recovered = answer(table)
  assert.equal(recovered.ok, true, recovered.ok ? '' : recovered.error.message)
  assert.equal(statusOf(table), 'ready')
  table.dispose()
})

test('LOAD-11: a replaced source keeps the user column state of the columns it still has', () => {
  const sourceColumns = [{ id: 'name' }, { id: 'team' }, { id: 'score' }]
  const table = createDataTable({ columns: [] })
  const respond = () => table.synchronizeView(createTabularViewResponse(pendingOf(table), { columns: sourceColumns, rows: [] }))
  assert.equal(respond().ok, true)
  const state = { order: ['score', 'name', 'team'], hidden: ['team'], pinnedStart: ['score'], pinnedEnd: [] }
  assert.equal(table.dispatch({ type: 'set-column-state', columnState: state }).ok, true)
  assert.equal(table.dispatch({ type: 'replace-source' }).ok, true)
  assert.equal(respond().ok, true)
  assert.deepEqual(table.getSnapshot().state.columnState, state)
  table.dispose()
})

test('LOAD-08: a disposed controller refuses to fail a request', () => {
  const table = createDataTable({ columns })
  const requestID = pendingOf(table).requestID
  table.dispose()
  assert.equal(table.failRequest(requestID, { error: new Error('x') }).error.code, 'controller-disposed')
})

test('LOAD-09: the Grid profiles share the request outcome', () => {
  const grid = createDataGrid({ columns })
  const { announcements, stop } = observe(grid)
  const pending = grid.getSnapshot().tabular.state.requestState.pendingRequest
  assert.equal(grid.failRequest(pending.requestID, { error: new Error('x') }).ok, true)
  assert.equal(getTabularLoadStatus(grid.getSnapshot().tabular), 'error-initial')
  assert.equal(grid.failRequest(pending.requestID, { error: new Error('x') }).error.code, 'stale-request')
  assert.deepEqual(announcements.map(({ status }) => status), ['error-initial'])
  stop()
  grid.dispose()
})
