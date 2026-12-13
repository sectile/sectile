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

test('page access with an unknown total pages by cursor and reports next-only navigation', () => {
  const table = pageTable()
  try {
    assert.equal(pending(table).access.cursor, null)
    const first = table.synchronizeView(createTabularViewResponse(pending(table), {
      columns, rows: makeRows(0, 2), visibleRowCount: 'unknown', pageInfo: { hasNextPage: true, nextCursor: 'c2' },
    }))
    assert.equal(first.ok, true, JSON.stringify(first))
    assert.deepEqual(getTabularPageNavigation(table.getSnapshot()), {
      page: 1, itemsPerPage: 2, total: null, pageCount: null, hasPrevious: false, hasNext: true,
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
