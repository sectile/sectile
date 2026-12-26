import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createTabularViewResponse } from '../../.verification-dist/source/source.js'
import { getTabularLoadStatus, getTabularPageNavigation, getTabularRowOffset, getTabularRowTotal } from '../../.verification-dist/model/model.js'

const columns = [{ id: 'a', capabilities: ['sort', 'filter'] }]
const makeRows = (start, count) => Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${start + index}`, cells: { a: start + index } }))

function pageAccess(page, itemsPerPage = 2) {
  return { kind: 'page', page, itemsPerPage, visibleRowCount: null, pagination: null }
}

function pageTable(options = {}) {
  return createDataTable({ columns, ...options, initialValues: { accessState: pageAccess(1) } })
}

const pending = (table) => table.getSnapshot().state.requestState.pendingRequest

function serveWindow(table, total, rowsFor = (start, count) => makeRows(start, count)) {
  for (let guard = 0; guard < 64; guard += 1) {
    const request = pending(table)
    if (request === null) return
    const access = request.access
    const count = total === undefined ? access.count : Math.max(0, Math.min(access.count, total - access.start))
    const result = table.synchronizeView(createTabularViewResponse(request, {
      columns,
      rows: rowsFor(access.start, count),
      visibleRowCount: total ?? 'unknown',
    }))
    assert.equal(result.ok, true, JSON.stringify(result))
  }
  assert.fail('window loading did not settle')
}

function windowTable(start, size, options = {}) {
  return createDataTable({
    columns,
    windowBlockSize: 10,
    ...options,
    initialValues: { accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start, size, total: null, pending: null } } },
  })
}

const moveWindow = (table, start, size) => table.dispatch({
  type: 'set-access',
  accessState: { kind: 'window', window: { ...table.getSnapshot().state.accessState.window, start, size } },
})

const loadedRanges = (table) => {
  const { view } = table.getSnapshot().state.acceptedViewState
  return view.windowBlocks.map(({ start, count }) => [start, count])
}

test('a list that shrank or grew keeps no rows past its end and asks for those that its last block lacks', () => {
  const table = windowTable(0, 20)
  serveWindow(table, 100)
  moveWindow(table, 80, 20)
  serveWindow(table, 100)
  assert.deepEqual(loadedRanges(table), [[0, 10], [10, 10], [80, 10], [90, 10]])
  // A block that is not full tells the end although the source does not count.
  moveWindow(table, 40, 20)
  const request = pending(table)
  assert.equal(table.synchronizeView(createTabularViewResponse(request, { columns, rows: makeRows(40, 7), visibleRowCount: 'unknown' })).ok, true)
  assert.deepEqual([loadedRanges(table), table.getSnapshot().state.acceptedViewState.view.visibleRowCount.value], [[[0, 10], [10, 10], [40, 7]], 47])

  moveWindow(table, 20, 10)
  serveWindow(table, 60)
  moveWindow(table, 40, 20)
  serveWindow(table, 60)
  assert.deepEqual(loadedRanges(table), [[0, 10], [10, 10], [20, 10], [40, 10], [50, 10]])
  table.dispose()
})

test('page access with an unknown total pages by cursor and reports next-only navigation', () => {
  const table = pageTable()
  try {
    assert.equal(pending(table).access.cursor, null)
    const first = table.synchronizeView(createTabularViewResponse(pending(table), {
      columns, rows: makeRows(0, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: true, nextCursor: 'c2' },
    }))
    assert.equal(first.ok, true, JSON.stringify(first))
    assert.deepEqual(getTabularPageNavigation(table.getSnapshot()), {
      page: 1, itemsPerPage: 2, total: null, firstPage: 1, pageCount: 2, ended: false, hasPrevious: false, hasNext: true,
    })
    const view = table.getSnapshot().state.acceptedViewState.view
    assert.equal(getTabularRowTotal(view), -1)
    assert.equal(getTabularRowOffset(view), 0)

    const next = table.dispatch({ type: 'set-access', accessState: pageAccess(2) })
    assert.equal(next.ok, true)
    assert.deepEqual(pending(table).access, { kind: 'page', page: 2, itemsPerPage: 2, cursor: 'c2' })
    // The cursor of the page after a requested page arrives with that page, so none is offered until then.
    const waiting = getTabularPageNavigation(table.getSnapshot())
    assert.deepEqual([waiting.page, waiting.hasPrevious, waiting.hasNext], [2, true, false])
    const second = table.synchronizeView(createTabularViewResponse(pending(table), {
      columns, rows: makeRows(2, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: false, previousCursor: 'c1' },
    }))
    assert.equal(second.ok, true, JSON.stringify(second))
    const navigation = getTabularPageNavigation(table.getSnapshot())
    assert.equal(navigation.hasNext, false)
    assert.equal(navigation.hasPrevious, true)
    assert.equal(getTabularRowOffset(table.getSnapshot().state.acceptedViewState.view), 2)
  } finally {
    table.dispose()
  }
})

test('a page whose cursor is unknown is rejected instead of guessed', () => {
  const table = pageTable()
  try {
    table.synchronizeView(createTabularViewResponse(pending(table), {
      columns, rows: makeRows(0, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: true, nextCursor: 'c2' },
    }))
    const jump = table.dispatch({ type: 'set-access', accessState: pageAccess(5) })
    assert.equal(jump.ok, false)
    assert.equal(jump.error.code, 'cursor-unavailable')
  } finally {
    table.dispose()
  }
})

test('retained cursors stay within the configured ceiling and drop the farthest page', () => {
  const table = pageTable({ limits: { maxRetainedCursors: 2 } })
  try {
    let result = table.synchronizeView(createTabularViewResponse(pending(table), {
      columns, rows: makeRows(0, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: true, nextCursor: 'c2' },
    }))
    assert.equal(result.ok, true)
    for (let page = 2; page <= 4; page += 1) {
      assert.equal(table.dispatch({ type: 'set-access', accessState: pageAccess(page) }).ok, true)
      result = table.synchronizeView(createTabularViewResponse(pending(table), {
        columns, rows: makeRows(page * 2 - 2, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: true, nextCursor: `c${page + 1}` },
      }))
      assert.equal(result.ok, true, JSON.stringify(result))
    }
    const cursors = table.getSnapshot().state.pageCursors
    assert.ok(cursors.entries.length <= 2, `retained ${cursors.entries.length} cursors`)
    assert.ok(cursors.entries.some((entry) => entry.page >= 4), 'the nearest pages are kept')
    const back = table.dispatch({ type: 'set-access', accessState: pageAccess(1) })
    assert.equal(back.ok, true, 'page 1 never needs a cursor')
  } finally {
    table.dispose()
  }
})

/** Answers the pending request with plain rows, as a server gives them. */
const answer = (table, input) => {
  const result = table.synchronizeView(createTabularViewResponse(pending(table), { columns, ...input }))
  assert.equal(result.ok, true, JSON.stringify(result))
}
const plainRows = (start, count) => Array.from({ length: count }, (_, index) => ({ id: `r${start + index}`, cells: { a: start + index } }))
const accessOf = (table) => table.getSnapshot().state.accessState

test('a page event keeps the total and the page size, and refuses a page the source does not have', () => {
  const table = pageTable()
  try {
    answer(table, { rows: plainRows(0, 2), total: 9 })
    assert.equal(table.dispatch({ type: 'set-page', page: 5 }).ok, true)
    assert.deepEqual(pending(table).access, { kind: 'page', page: 5, itemsPerPage: 2, cursor: null })
    // The query is the same, so its total still stands while the page loads.
    assert.deepEqual(getTabularPageNavigation(table.getSnapshot()), {
      page: 5, itemsPerPage: 2, total: 9, firstPage: 1, pageCount: 5, ended: true, hasPrevious: true, hasNext: false,
    })
    answer(table, { rows: plainRows(8, 1), total: 9 })
    assert.equal(table.dispatch({ type: 'set-page', page: 6 }).error.code, 'invalid-data-table-event')
    assert.equal(table.dispatch({ type: 'set-page', page: 5 }).value.commands.length, 0, 'the page it is on')
  } finally {
    table.dispose()
  }
})

test('another page size keeps the first row in view, or starts over where cursors lead', () => {
  const counted = pageTable()
  const cursors = pageTable()
  try {
    answer(counted, { rows: plainRows(0, 2), total: 20 })
    counted.dispatch({ type: 'set-page', page: 6 })
    answer(counted, { rows: plainRows(10, 2), total: 20 })
    assert.equal(counted.dispatch({ type: 'set-items-per-page', itemsPerPage: 5 }).ok, true)
    assert.deepEqual(pending(counted).access, { kind: 'page', page: 3, itemsPerPage: 5, cursor: null })
    assert.equal(counted.dispatch({ type: 'set-items-per-page', itemsPerPage: 0 }).ok, false)

    answer(cursors, { rows: plainRows(0, 2), nextCursor: 'c2' })
    cursors.dispatch({ type: 'set-page', page: 2 })
    answer(cursors, { rows: plainRows(2, 2), nextCursor: 'c3' })
    assert.equal(cursors.dispatch({ type: 'set-items-per-page', itemsPerPage: 5 }).ok, true)
    assert.deepEqual(pending(cursors).access, { kind: 'page', page: 1, itemsPerPage: 5, cursor: null })
  } finally {
    counted.dispose()
    cursors.dispose()
  }
})

test('a page event needs page access', () => {
  const table = windowTable(0, 10)
  try {
    assert.equal(table.dispatch({ type: 'set-page', page: 2 }).error.code, 'invalid-data-table-event')
  } finally {
    table.dispose()
  }
})

test('a page that is gone gives way to the last one that remains', () => {
  const table = pageTable()
  try {
    answer(table, { rows: plainRows(0, 2), total: 9 })
    table.dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: ['r0', 'r1'] } })
    table.dispatch({ type: 'set-page', page: 5 })
    answer(table, { rows: [], total: 3, removedRowIDs: ['r1'] })
    assert.deepEqual(pending(table).access, { kind: 'page', page: 2, itemsPerPage: 2, cursor: null })
    const { state } = table.getSnapshot()
    assert.equal(state.acceptedViewState.view.access.page, 1, 'the rows on the screen stay until the answer')
    assert.deepEqual(state.rowSelection.rowIDs, ['r0'], 'a removed row leaves the selection')
    answer(table, { rows: plainRows(2, 1), total: 3 })
    assert.equal(accessOf(table).pagination.page, 2)

    // A source without a total says it with an empty page that nothing follows.
    table.dispatch({ type: 'replace-source' })
    answer(table, { rows: plainRows(0, 2), nextCursor: 'c2' })
    table.dispatch({ type: 'set-page', page: 2 })
    answer(table, { rows: [], nextCursor: null })
    assert.equal(pending(table).access.page, 1)
    answer(table, { rows: [] })
    assert.equal(pending(table), null)
    assert.equal(getTabularLoadStatus(table.getSnapshot()), 'empty-no-data')
  } finally {
    table.dispose()
  }
})

test('an owner that controls the access is told the page that remains', () => {
  const told = []
  const table = createDataTable({
    columns, controlled: { accessState: true }, initialValues: { accessState: pageAccess(5) }, onAccessStateChange: (next) => told.push(next.page),
  })
  try {
    answer(table, { rows: [], total: 3 })
    assert.deepEqual(told, [2])
    assert.equal(pending(table), null)
    assert.equal(table.syncControlledValues({ accessState: pageAccess(2) }).ok, true)
    assert.equal(pending(table).access.page, 2)
    answer(table, { rows: plainRows(2, 1), total: 3 })
    assert.equal(getTabularPageNavigation(table.getSnapshot()).page, 2)
  } finally {
    table.dispose()
  }
})

test('a plain answer says what its fields say, and leaves to the table what it does not say', () => {
  const page = (number) => ({ protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, columnSchemaRevision: 0,
    access: { kind: 'page', page: number, itemsPerPage: 2, cursor: null } })
  const read = (request, input) => {
    const { matchingLeafCount, visibleRowCount, pageInfo } = createTabularViewResponse(request, { columns, rows: plainRows(0, 2), ...input })
    return [matchingLeafCount.value ?? 'unknown', visibleRowCount.value ?? 'unknown', pageInfo]
  }
  assert.deepEqual(read(page(1), {}), ['unknown', 'unknown', undefined])
  assert.deepEqual(read(page(3), {}), ['unknown', 'unknown', undefined])
  // A window has no page before it that could have told more, so its rows from the start are the whole table.
  const window = { ...page(1), access: { kind: 'window', start: 0, count: 5 } }
  assert.deepEqual(read(window, {}), [2, 2, undefined])
  // The rows of one answer never count the rows that match, neither of a flat table nor below a closed group.
  assert.deepEqual(read(window, { visibleRowCount: 100 }), ['unknown', 100, undefined])
  const closed = [{ kind: 'group', id: 'g', parentGroupID: null, depth: 0, expanded: false, cells: { a: 'G' } }]
  assert.deepEqual(read(window, { rows: closed }), ['unknown', 1, undefined])
  assert.deepEqual(read(window, { rows: [{ ...closed[0], expanded: true }, ...makeRows(0, 2)] }), [2, 3, undefined])
  assert.deepEqual(read(page(1), { total: 7 }), [7, 7, undefined])
  assert.deepEqual(read(page(1), { nextCursor: 'b' }), ['unknown', 'unknown', { hasNextPage: true, nextCursor: 'b' }])
  assert.deepEqual(read(page(2), { nextCursor: null, total: 4 }), [4, 4, { hasNextPage: false, nextCursor: null }])
  assert.deepEqual(read(page(1), { hasNextPage: true }), ['unknown', 'unknown', { hasNextPage: true }])
  assert.deepEqual(read(page(1), { previousCursor: null, total: 7 }), [7, 7, { hasNextPage: true, previousCursor: null }])

  const nested = [{ id: 'a' }, { id: 'address.city' }, { id: 'b' }]
  const { rows } = createTabularViewResponse(page(1), { columns: nested, rows: [{ id: 'r', cells: { a: undefined, address: { city: 'Seoul' }, extra: 1 } }] })
  assert.deepEqual(rows, [{ kind: 'leaf', id: 'r', cells: { a: null, address: { city: 'Seoul' }, extra: 1, b: null } }])
})

test('windows append aligned blocks, project gaps and bound the retained rows', () => {
  const table = windowTable(5, 10, { limits: { maxRetainedWindowRows: 30 } })
  try {
    serveWindow(table, 100)
    let view = table.getSnapshot().state.acceptedViewState.view
    assert.deepEqual(view.windowBlocks, [{ start: 0, count: 10 }, { start: 10, count: 10 }])
    assert.equal(view.rows.length, 20)
    assert.equal(getTabularRowTotal(view), 100)
    assert.equal(table.getSnapshot().state.accessState.window.total, 100)

    assert.equal(moveWindow(table, 60, 10).ok, true)
    serveWindow(table, 100)
    view = table.getSnapshot().state.acceptedViewState.view
    assert.ok(view.rows.length <= 30, `retained ${view.rows.length} rows`)
    assert.ok(view.windowBlocks.some((block) => block.start === 60))
    const gaps = table.getProjection().rows.filter((row) => row.kind === 'gap')
    assert.ok(gaps.length > 0)
    // The projection stands for every row of the source: retained rows plus the rows each gap covers.
    assert.equal(gaps.reduce((sum, gap) => sum + gap.count, 0) + view.rows.length, 100)
  } finally {
    table.dispose()
  }
})

test('a short block fixes the total and the viewport is clamped to it', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, undefined, (start, count) => makeRows(start, start === 0 ? count : 0))
    assert.equal(moveWindow(table, 10, 10).ok, true)
    serveWindow(table, undefined, (start, count) => makeRows(start, start === 10 ? 4 : count))
    const view = table.getSnapshot().state.acceptedViewState.view
    assert.equal(getTabularRowTotal(view), 14)
    const window = table.getSnapshot().state.accessState.window
    assert.equal(window.total, 14)
    assert.ok(window.start + window.size <= 14)
  } finally {
    table.dispose()
  }
})

test('an empty source settles without a chain of empty block requests', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, 0)
    assert.equal(pending(table), null)
    assert.equal(getTabularRowTotal(table.getSnapshot().state.acceptedViewState.view), 0)
  } finally {
    table.dispose()
  }
})

test('a changed query discards retained blocks and loads the viewport again', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, 40)
    assert.equal(moveWindow(table, 10, 10).ok, true)
    serveWindow(table, 40)
    assert.equal(table.getSnapshot().state.acceptedViewState.view.windowBlocks.length, 2)
    const filter = { id: 'f', scope: 'column', columnID: 'a', predicate: 'equals', value: 1 }
    const changed = table.dispatch({ type: 'set-query', query: { sort: [], filters: [filter], groups: [], aggregates: [], pivots: [] } })
    assert.equal(changed.ok, true, JSON.stringify(changed))
    assert.equal(pending(table).access.start, 0)
    serveWindow(table, 12)
    assert.deepEqual(table.getSnapshot().state.acceptedViewState.view.windowBlocks, [{ start: 0, count: 10 }])
  } finally {
    table.dispose()
  }
})

test('a removed row that is retained drops the other blocks, whose positions shifted', () => {
  const table = windowTable(0, 20)
  try {
    serveWindow(table, 100)
    assert.deepEqual(table.getSnapshot().state.acceptedViewState.view.windowBlocks, [{ start: 0, count: 10 }, { start: 10, count: 10 }])
    assert.equal(moveWindow(table, 20, 10).ok, true)
    const request = pending(table)
    assert.equal(request.access.start, 20)
    const result = table.synchronizeView({
      ...createTabularViewResponse(request, { columns, rows: makeRows(20, 10), visibleRowCount: 99 }),
      removedRowIDs: ['r3'],
    })
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.deepEqual(table.getSnapshot().state.acceptedViewState.view.windowBlocks, [{ start: 20, count: 10 }])
  } finally {
    table.dispose()
  }
})

test('a block that repeats retained rows after a server-side shift drops the retained blocks and recovers', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, 100)
    assert.deepEqual(table.getSnapshot().state.acceptedViewState.view.windowBlocks, [{ start: 0, count: 10 }])
    assert.equal(moveWindow(table, 10, 10).ok, true)
    const request = pending(table)
    assert.equal(request.access.start, 10)
    // A row was inserted before the window, so the block starts with the row the retained block ended on.
    const result = table.synchronizeView(createTabularViewResponse(request, { columns, rows: makeRows(9, 10), visibleRowCount: 101 }))
    assert.equal(result.ok, true, JSON.stringify(result))
    const view = table.getSnapshot().state.acceptedViewState.view
    assert.deepEqual(view.windowBlocks, [{ start: 10, count: 10 }])
    assert.deepEqual(view.rows.map((row) => row.id), makeRows(9, 10).map((row) => row.id))
  } finally {
    table.dispose()
  }
})

test('a failed append settles when the viewport returns to retained blocks', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, 100)
    assert.equal(moveWindow(table, 10, 10).ok, true)
    const failed = table.failRequest(pending(table).requestID, { error: new Error('offline') })
    assert.equal(failed.ok, true, JSON.stringify(failed))
    assert.equal(getTabularLoadStatus(table.getSnapshot()), 'error-refetch')
    assert.equal(moveWindow(table, 0, 10).ok, true)
    assert.equal(pending(table), null)
    assert.equal(table.getSnapshot().state.requestState.kind, 'ready')
    assert.equal(getTabularLoadStatus(table.getSnapshot()), 'ready')
    // Scrolling to the missing block again still requests it.
    assert.equal(moveWindow(table, 10, 10).ok, true)
    assert.equal(pending(table).access.start, 10)
  } finally {
    table.dispose()
  }
})

test('a block that repeats a row inside itself is still rejected', () => {
  const table = windowTable(0, 10)
  try {
    serveWindow(table, 100)
    assert.equal(moveWindow(table, 10, 10).ok, true)
    const request = pending(table)
    const rows = makeRows(10, 10)
    rows[4] = rows[3]
    const result = table.synchronizeView(createTabularViewResponse(request, { columns, rows, visibleRowCount: 100 }))
    assert.equal(result.ok, false)
  } finally {
    table.dispose()
  }
})

test('sorting keeps an all-matching selection while filtering clears it', () => {
  const table = createDataTable({ columns })
  try {
    const request = pending(table)
    assert.equal(table.synchronizeView(createTabularViewResponse(request, { columns, rows: makeRows(0, 2), visibleRowCount: 2 })).ok, true)
    const before = table.getSnapshot().state
    assert.equal(table.dispatch({ type: 'select-all-matching' }).ok, true)
    const selection = table.getSnapshot().state.rowSelection
    assert.equal(selection.kind, 'all-matching')
    assert.equal(selection.matchRevision, before.matchRevision)

    assert.equal(table.dispatch({ type: 'set-query', query: { sort: [{ id: 's', columnID: 'a', direction: 'descending', comparator: 'value' }], filters: [], groups: [], aggregates: [], pivots: [] } }).ok, true)
    const afterSort = table.getSnapshot().state
    assert.equal(afterSort.queryRevision, before.queryRevision + 1)
    assert.equal(afterSort.matchRevision, before.matchRevision)
    assert.equal(afterSort.rowSelection.kind, 'all-matching')

    const filter = { id: 'f', scope: 'column', columnID: 'a', predicate: 'equals', value: 1 }
    assert.equal(table.dispatch({ type: 'set-query', query: { sort: [], filters: [filter], groups: [], aggregates: [], pivots: [] } }).ok, true)
    const afterFilter = table.getSnapshot().state
    assert.equal(afterFilter.matchRevision, before.matchRevision + 1)
    assert.equal(afterFilter.rowSelection.kind, 'explicit-rows')
  } finally {
    table.dispose()
  }
})
