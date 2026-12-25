import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createTabularViewResponse } from '../../.verification-dist/source/source.js'
import { getTabularLoadStatus, getTabularPageNavigation } from '../../.verification-dist/model/model.js'

const columns = [{ id: 'a', capabilities: ['sort', 'filter'] }]
const pageAccess = (page, itemsPerPage = 2) => ({ kind: 'page', page, itemsPerPage, visibleRowCount: null, pagination: null })
const pending = (table) => table.getSnapshot().state.requestState.pendingRequest
const stateOf = (table) => table.getSnapshot().state
const navigationOf = (table) => getTabularPageNavigation(table.getSnapshot())
const EMPTY_QUERY = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
const sortBy =(direction) => ({ type: 'set-sort', sort: [{ id: 'a', columnID: 'a', direction, comparator: 'number' }] })
const rowsOf = (ids) => ids.map((id) => ({ id, cells: { a: 0 } }))

function answer(table, details) {
  const result = table.synchronizeView(createTabularViewResponse(pending(table), { columns, ...details }))
  assert.equal(result.ok, true, JSON.stringify(result))
  return result.value
}

/** How a server tells of the other pages. */
const SERVERS = {
  counted: ({ total }) => ({ total }),
  // The total comes with the first page only, as an API does whose count is slow.
  countedOnce: ({ page, total }) => page === 1 ? { total } : {},
  cursor: ({ page, more }) => ({ nextCursor: more ? `after-${page}` : null }),
  link: ({ more }) => ({ hasNextPage: more }),
}

/** A server that holds `length` rows, whose order the sort turns around, and its owner that holds what the table does not. */
function connect(kind, owned) {
  const server = { length: 11, told: null }
  const held = {
    ...(owned.accessState ? { accessState: pageAccess(1) } : {}),
    ...(owned.query ? { query: EMPTY_QUERY } : {}),
    ...(owned.expansion ? { expansion: [] } : {}),
  }
  let changed = false
  const hold = (key) => (value) => { held[key] = value; changed = true }
  const table = createDataTable({
    columns, controlled: owned,
    initialValues: { accessState: pageAccess(1), ...held },
    ...(owned.accessState ? { onAccessStateChange: hold('accessState') } : {}),
    ...(owned.query ? { onQueryChange: hold('query') } : {}),
    ...(owned.expansion ? { onExpansionChange: hold('expansion') } : {}),
  })
  const idsAt = ({ page, itemsPerPage }, descending) => {
    const ids = Array.from({ length: server.length }, (_, index) => `r${index}`)
    return (descending ? ids.reverse() : ids).slice((page - 1) * itemsPerPage, page * itemsPerPage)
  }
  const isDescending = () => stateOf(table).query.sort[0]?.direction === 'descending'
  return {
    table, server, held, idsAt, isDescending,
    /** An owner that renders passes on every value it holds, whichever changed. */
    render() {
      for (let guard = 0; changed; guard += 1) {
        assert.ok(guard < 8, 'the owner and the table settle')
        changed = false
        const synced = table.syncControlledValues({ ...held })
        assert.equal(synced.ok, true, JSON.stringify(synced))
      }
    },
    respond() {
      const { access } = pending(table)
      if (kind === 'cursor' && access.page > 1) assert.equal(access.cursor, `after-${access.page - 1}`)
      const more = access.page * access.itemsPerPage < server.length
      if (access.page === 1 || kind === 'counted') server.told = server.length
      answer(table, { rows: rowsOf(idsAt(access, isDescending())), ...SERVERS[kind]({ page: access.page, total: server.length, more }) })
    },
  }
}

function random(seed) {
  let value = seed
  return (bound) => {
    value = (Math.imul(value, 1103515245) + 12345) & 0x7fffffff
    return (value >> 8) % bound
  }
}

const OWNERS = [{}, { accessState: true }, { query: true }, { accessState: true, query: true }, { accessState: true, expansion: true }]

for (const kind of Object.keys(SERVERS)) {
  test(`a table shows the rows that a ${kind} server has for its page, whoever holds the page and the query`, () => {
    for (const owned of OWNERS) {
      for (let seed = 1; seed <= 60; seed += 1) {
        const pick = random(seed)
        const connection = connect(kind, owned)
        const { table, server } = connection
        const log = []
        const label = () => `${JSON.stringify(owned)} seed ${seed}: ${log.join(' > ')}`
        const settle = () => {
          connection.render()
          for (let guard = 0; pending(table) !== null; guard += 1) {
            // Rows that left the list take a page back to the pages that remain, one by one where only cursors lead.
            assert.ok(guard < 12, `requests settle, ${label()}`)
            connection.respond()
            connection.render()
          }
        }
        const check = () => {
          const { accessState, acceptedViewState, requestState } = stateOf(table)
          assert.deepEqual([requestState.kind, acceptedViewState.kind], ['ready', 'current'], label())
          assert.deepEqual(acceptedViewState.view.rows.map((row) => row.id), connection.idsAt(accessState, connection.isDescending()), label())
          assert.equal(acceptedViewState.view.access.page, accessState.page, label())
          if (owned.accessState) assert.deepEqual([connection.held.accessState.page, connection.held.accessState.itemsPerPage], [accessState.page, accessState.itemsPerPage], label())
          const pages = navigationOf(table)
          assert.ok(accessState.page >= pages.firstPage && accessState.page <= pages.pageCount, label())
          // What the server told of this list stays known on every page of it.
          if (kind.startsWith('counted') && server.told === server.length) assert.equal(pages.total, server.length, label())
        }
        settle()
        check()
        for (let step = 0; step < 14; step += 1) {
          const pages = navigationOf(table)
          const action = pick(8)
          if (action < 3) {
            const page = pages.firstPage + pick(pages.pageCount - pages.firstPage + 1)
            log.push(`page ${page}`)
            // A cursor of a page in between may be unknown until that page answers.
            const moved = table.dispatch({ type: 'set-page', page })
            assert.ok(moved.ok || moved.error.code === 'cursor-unavailable', label())
          } else if (action === 3) {
            const itemsPerPage = 1 + pick(4)
            log.push(`size ${itemsPerPage}`)
            assert.equal(table.dispatch({ type: 'set-items-per-page', itemsPerPage }).ok, true, label())
          } else if (action === 4) {
            log.push('sort')
            assert.equal(table.dispatch(sortBy(connection.isDescending() ? 'ascending' : 'descending')).ok, true, label())
          } else if (action === 5) {
            server.length = pick(14)
            server.told = null
            log.push(`length ${server.length}, reload`)
            assert.equal(table.requestView().ok, true, label())
          } else if (action === 6) {
            const page = pages.firstPage + pick(pages.pageCount - pages.firstPage + 1)
            const before = stateOf(table)
            if (page === before.accessState.page || !table.dispatch({ type: 'set-page', page }).ok) continue
            log.push(`page ${page}, cancel`)
            connection.render()
            const former = before.accessState.page
            assert.equal(table.abandonRequest(pending(table).requestID).ok, true, label())
            connection.render()
            if (pending(table) === null) {
              assert.equal(stateOf(table).accessState.page, former, label())
              // The page that was given up can be asked for again.
              assert.equal(table.dispatch({ type: 'set-page', page }).ok, true, label())
              connection.render()
              assert.equal(pending(table)?.access.page, page, label())
            }
          } else {
            log.push('replace')
            assert.equal(table.dispatch({ type: 'replace-source' }).ok, true, label())
          }
          settle()
          check()
        }
        table.dispose()
      }
    }
  })
}

/** How a server of ranges tells where its rows end. */
const RANGES = {
  counted: ({ length }) => ({ total: length }),
  // A range that is not full is all that tells the end.
  silent: () => ({ visibleRowCount: 'unknown' }),
  link: ({ end, length }) => ({ visibleRowCount: 'unknown', hasNextPage: end < length }),
}
const windowAccess = (window, start, size) => ({ kind: 'window', window: { ...window, start, size } })
const FIRST_WINDOW = { revision: 0, requestGeneration: 0, start: 0, size: 6, total: null, pending: null }

for (const kind of Object.keys(RANGES)) {
  test(`a window shows the rows that a ${kind} server has for its range, also after the list shrank`, () => {
    for (const controlled of [false, true]) {
      for (let seed = 1; seed <= 150; seed += 1) {
        const pick = random(seed)
        let length = 23
        let held = windowAccess(FIRST_WINDOW, 0, 6)
        let changed = false
        const table = createDataTable({
          columns, windowBlockSize: 5, limits: { maxRetainedWindowRows: 20 }, controlled: controlled ? { accessState: true } : {}, initialValues: { accessState: held },
          ...(controlled ? { onAccessStateChange: (next) => { held = next; changed = true } } : {}),
        })
        const log = []
        const label = () => `controlled ${controlled} seed ${seed}: ${log.join(' > ')}`
        const isDescending = () => stateOf(table).query.sort[0]?.direction === 'descending'
        const idAt = (position) => `r${isDescending() ? length - 1 - position : position}`
        const render = () => {
          for (let guard = 0; changed; guard += 1) {
            assert.ok(guard < 8, label())
            changed = false
            assert.equal(table.syncControlledValues({ accessState: held }).ok, true, label())
          }
        }
        const settle = () => {
          render()
          for (let guard = 0; pending(table) !== null; guard += 1) {
            assert.ok(guard < 12, `requests settle, ${label()}`)
            const { start, count } = pending(table).access
            const end = Math.max(start, Math.min(length, start + count))
            answer(table, { rows: rowsOf(Array.from({ length: end - start }, (_, index) => idAt(start + index))), ...RANGES[kind]({ end, length }) })
            render()
          }
        }
        const check = () => {
          const { accessState: { window }, acceptedViewState, requestState } = stateOf(table)
          assert.deepEqual([requestState.kind, acceptedViewState.kind], ['ready', 'current'], label())
          if (window.total !== null) assert.equal(window.total, length, label())
          assert.ok(length === 0 ? window.start === 0 : window.start < length || window.size === 0, `${window.start} of ${length}, ${label()}`)
          const shown = new Map()
          let position = 0
          for (const row of table.getProjection().rows) {
            if (row.kind === 'gap') position = row.count === null ? position : row.start + row.count
            else shown.set(position++, row.id)
          }
          for (let at = window.start; at < Math.min(length, window.start + window.size); at += 1) assert.equal(shown.get(at), idAt(at), `row ${at}, ${label()}`)
        }
        settle()
        check()
        for (let step = 0; step < 14; step += 1) {
          const action = pick(6)
          const { window } = stateOf(table).accessState
          if (action < 3) {
            const start = pick((window.total ?? 30) + 1)
            const size = Math.min(pick(9), window.total === null ? 9 : window.total - start)
            log.push(`${start}+${size}`)
            assert.equal(table.dispatch({ type: 'set-access', accessState: windowAccess(window, start, size) }).ok, true, label())
          } else if (action === 3) {
            length = pick(30)
            log.push(`length ${length}, reload`)
            assert.equal(table.requestView().ok, true, label())
          } else if (action === 4) {
            log.push('sort')
            assert.equal(table.dispatch(sortBy(isDescending() ? 'ascending' : 'descending')).ok, true, label())
          } else {
            log.push('reload, cancel, reload')
            table.requestView()
            const { requestID } = pending(table)
            assert.equal(table.abandonRequest(requestID).ok, true, label())
            assert.equal(table.requestView().ok, true, label())
          }
          settle()
          check()
        }
        table.dispose()
      }
    }
  })
}

test('a grouped window past the end of the rows goes back to rows that remain', () => {
  const groups = { ...EMPTY_QUERY, groups: [{ id: 'a', columnID: 'a', policy: 'equals' }] }
  for (const total of [4, undefined]) {
    const table = createDataTable({ columns: [{ id: 'a', capabilities: ['group'] }], initialValues: { accessState: windowAccess(FIRST_WINDOW, 8, 3), query: groups } })
    try {
      answer(table, { rows: [], ...(total === undefined ? { visibleRowCount: 'unknown' } : { visibleRowCount: total }) })
      const { access } = pending(table)
      assert.deepEqual([access.start, access.count], total === undefined ? [0, 3] : [1, 3])
      const rows = Array.from({ length: 3 }, (_, index) => ({ kind: 'group', id: `g${index}`, parentGroupID: null, depth: 0, expanded: false, cells: { a: index } }))
      answer(table, { columns: [{ id: 'a', capabilities: ['group'] }], rows, visibleRowCount: 4 })
      assert.equal(pending(table), null)
      assert.equal(stateOf(table).accessState.window.total, 4)
      // A total told once holds for the next window, and an opened group or a reload makes it unknown.
      const totals = () => [stateOf(table).accessState.window.total, stateOf(table).acceptedViewState.view.visibleRowCount.value]
      const next = (start) => table.dispatch({ type: 'set-access', accessState: windowAccess(stateOf(table).accessState.window, start, 3) })
      const again = () => answer(table, { columns: [{ id: 'a', capabilities: ['group'] }], rows, visibleRowCount: 'unknown' })
      next(total === undefined ? 1 : 0)
      again()
      assert.deepEqual(totals(), [4, 4])
      for (const event of [{ type: 'set-expansion', expansion: ['g0'] }, { type: 'request-view' }]) {
        table.dispatch(event)
        again()
        assert.deepEqual(totals(), [null, undefined], event.type)
      }
    } finally {
      table.dispose()
    }
  }
})

test('a grouped page that is the whole table counts its rows, and the matching ones unless a closed group hides some', () => {
  const groups = { ...EMPTY_QUERY, groups: [{ id: 'a', columnID: 'a', policy: 'equals' }] }
  const group = (id, expanded) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded, cells: { a: 0 } })
  const leaf = { kind: 'leaf', id: 'r0', parentGroupID: 'g0', depth: 1, cells: { a: 0 } }
  for (const [rows, visible, matching] of [[[group('g0', true), leaf], 2, 1], [[group('g0', true), leaf, group('g1', false)], 3, undefined]]) {
    const table = createDataTable({ columns: [{ id: 'a', capabilities: ['group'] }], initialValues: { accessState: pageAccess(1, 4), query: groups, expansion: ['g0'] } })
    try {
      const { view } = answer(table, { columns: [{ id: 'a', capabilities: ['group'] }], rows }).state.acceptedViewState
      assert.deepEqual([view.visibleRowCount.value, view.matchingLeafCount.value], [visible, matching])
    } finally {
      table.dispose()
    }
  }
})

test('a total that came with the first page still counts the pages after it', () => {
  const table = createDataTable({ columns, initialValues: { accessState: pageAccess(1) } })
  try {
    answer(table, { rows: rowsOf(['a', 'b']), total: 7 })
    table.dispatch({ type: 'set-page', page: 2 })
    const { state } = answer(table, { rows: rowsOf(['c', 'd']) })
    const { page, total, pageCount, ended, hasNext } = navigationOf(table)
    assert.deepEqual([page, total, pageCount, ended, hasNext], [2, 7, 4, true, true])
    const { view } = state.acceptedViewState
    assert.deepEqual([view.visibleRowCount, view.matchingLeafCount], [{ kind: 'known', value: 7 }, { kind: 'known', value: 7 }])
    // Another query has another total, so rows alone are a whole table again.
    table.dispatch(sortBy('descending'))
    answer(table, { rows: rowsOf(['g', 'f']) })
    assert.deepEqual([navigationOf(table).total, navigationOf(table).pageCount], [2, 1])
  } finally {
    table.dispose()
  }
})

test('a page move that is canceled goes back to the page on the screen, and a canceled reload stays a reload', () => {
  const table = createDataTable({ columns, initialValues: { accessState: pageAccess(1) } })
  try {
    answer(table, { rows: rowsOf(['a', 'b']), total: 9 })
    for (const event of [{ type: 'set-page', page: 3 }, { type: 'set-items-per-page', itemsPerPage: 5 }]) {
      table.dispatch(event)
      const { state } = table.abandonRequest(pending(table).requestID).value
      assert.deepEqual([state.accessState.page, state.accessState.itemsPerPage, state.requestState.kind, state.acceptedViewState.kind], [1, 2, 'ready', 'current'])
      assert.equal(getTabularLoadStatus(table.getSnapshot()), 'ready')
      assert.equal(table.dispatch(event).value.commands.length, 1, 'the same move asks again')
      table.abandonRequest(pending(table).requestID)
    }
    // A host that only hands the table to another request keeps the page that was asked for.
    table.dispatch({ type: 'set-page', page: 3 })
    assert.equal(table.abandonRequest(pending(table).requestID, { goBack: false }).value.state.accessState.page, 3)
    assert.equal(table.requestView().value.state.requestState.pendingRequest.access.page, 3)
    answer(table, { rows: rowsOf(['e', 'f']), total: 9 })

    table.requestView()
    assert.deepEqual(['idle', 'stale'], (({ state }) => [state.requestState.kind, state.acceptedViewState.kind])(table.abandonRequest(pending(table).requestID).value))
    // The rows on the screen answer another query, so its page means nothing to this one.
    table.dispatch(sortBy('descending'))
    const { state } = table.abandonRequest(pending(table).requestID).value
    assert.deepEqual([state.accessState.page, state.query.sort.length, state.acceptedViewState.kind], [1, 1, 'stale'])
  } finally {
    table.dispose()
  }
})

test('an owner that holds the page is asked to go back when a move is canceled', () => {
  const told = []
  const table = createDataTable({ columns, controlled: { accessState: true }, initialValues: { accessState: pageAccess(1) }, onAccessStateChange: (next) => told.push(next.page) })
  try {
    answer(table, { rows: rowsOf(['a', 'b']), total: 9 })
    table.syncControlledValues({ accessState: pageAccess(4) })
    assert.equal(table.abandonRequest(pending(table).requestID).ok, true)
    assert.deepEqual(told, [1])
    assert.equal(stateOf(table).accessState.page, 4, 'the owner decides')
    table.syncControlledValues({ accessState: pageAccess(1) })
    answer(table, { rows: rowsOf(['a', 'b']), total: 9 })
    assert.equal(getTabularLoadStatus(table.getSnapshot()), 'ready')
  } finally {
    table.dispose()
  }
})

test('an owner that passes the same page and expansion in new objects asks for nothing', () => {
  const table = createDataTable({
    columns, controlled: { accessState: true, expansion: true, rowSelection: true },
    initialValues: { accessState: pageAccess(2), expansion: ['g'], rowSelection: { kind: 'explicit-rows', rowIDs: [] } },
  })
  try {
    answer(table, { rows: rowsOf(['c', 'd']), total: 9 })
    const { requestRevision, expansionRevision } = stateOf(table)
    const synced = table.syncControlledValues({ accessState: pageAccess(2), expansion: ['g'], rowSelection: { kind: 'explicit-rows', rowIDs: ['c'] } })
    assert.deepEqual([synced.value.state.requestRevision, synced.value.state.expansionRevision, synced.value.state.requestState.kind], [requestRevision, expansionRevision, 'ready'])
    assert.deepEqual(synced.value.state.rowSelection.rowIDs, ['c'])
    // The owner never knew the total, and the pager keeps it.
    assert.equal(navigationOf(table).total, 9)
    assert.equal(table.syncControlledValues({ accessState: pageAccess(3), expansion: ['g'], rowSelection: { kind: 'explicit-rows', rowIDs: ['c'] } }).value.state.requestState.kind, 'pending')
  } finally {
    table.dispose()
  }
})

test('a replaced source is asked for the first page, also where an owner holds the expansion or the query', () => {
  for (const owned of [{}, { expansion: true }, { query: true }, { expansion: true, query: true }]) {
    const table = createDataTable({ columns, controlled: owned, initialValues: { accessState: pageAccess(1), expansion: ['g'], query: EMPTY_QUERY } })
    try {
      answer(table, { rows: rowsOf(['a', 'b']), nextCursor: 'c2' })
      table.dispatch({ type: 'set-page', page: 2 })
      answer(table, { rows: rowsOf(['c', 'd']), nextCursor: 'c3' })
      const { commands } = table.dispatch({ type: 'replace-source' }).value
      assert.deepEqual(commands.filter(({ type }) => type === 'request-view').map(({ request }) => request.access), [{ kind: 'page', page: 1, itemsPerPage: 2, cursor: null }], JSON.stringify(owned))
      assert.deepEqual(stateOf(table).expansion, owned.expansion ? ['g'] : [])
    } finally {
      table.dispose()
    }
  }
})

test('a query that an owner holds starts at the first page when it arrives, and not before', () => {
  const told = []
  const table = createDataTable({ columns, controlled: { query: true }, initialValues: { accessState: pageAccess(1), query: EMPTY_QUERY }, onQueryChange: (query) => told.push(query) })
  try {
    answer(table, { rows: rowsOf(['a', 'b']), total: 9 })
    table.dispatch({ type: 'set-page', page: 4 })
    answer(table, { rows: rowsOf(['g', 'h']), total: 9 })
    table.dispatch(sortBy('descending'))
    assert.deepEqual([stateOf(table).accessState.page, stateOf(table).requestState.kind, navigationOf(table).total], [4, 'ready', 9], 'the owner has not answered')
    table.syncControlledValues({ query: told[0] })
    assert.deepEqual([pending(table).access.page, navigationOf(table).total], [1, null])
  } finally {
    table.dispose()
  }
})
