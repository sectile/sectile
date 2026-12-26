import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')
const { useDataGrid } = await import('../.verification-dist/tabular/data-grid.js')
const { useDataTreeGrid } = await import('../.verification-dist/tabular/data-tree-grid.js')

const columns = [{ id: 'name', capabilities: ['edit', 'sort'] }]
const response = (request, name = 'Ada') => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: 1, access: request.access, matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows: [{ kind: 'leaf', id: 'r1', cells: { name } }], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const waitFor = async (read, expected) => { for (let index = 0; index < 20; index += 1) { if (read() === expected) return; await new Promise((resolve) => setTimeout(resolve, 0)) } assert.equal(read(), expected) }

test('a rejected source response retires its request before a later retry', async () => {
  let table
  const host = document.createElement('div')
  const app = createApp({ setup() {
    table = useDataTable({ source: request => ({ ...response(request), requestID: request.requestID + 10 }) })
    return () => h('div')
  } })
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'error-initial')
    assert.equal(table.error.value.code, 'response-envelope-mismatch')
    assert.equal(table.requestState.value.pendingRequest, null)
    assert.equal(table.requestState.value.kind, 'failed')
    table.cancel()
    assert.equal(table.requestState.value.pendingRequest, null)
    table.replaceResolver(request => response(request))
    await waitFor(() => table.status.value, 'ready')
    assert.equal(table.error.value, null)
    assert.equal(table.requestState.value.pendingRequest, null)
  } finally { app.unmount() }
})

test('an unreadable response row settles through the normal source error path', async () => {
  let table
  const app = createApp({ setup() {
    table = useDataTable({ source: request => {
      const view = response(request)
      Object.defineProperty(view.rows, 0, { get: () => { throw new Error('Unreadable row') } })
      return view
    } })
    return () => h('div')
  } })
  app.mount(document.createElement('div'))
  try {
    await waitFor(() => table.status.value, 'error-initial')
    assert.equal(table.error.value.code, 'response-envelope-mismatch')
    assert.equal(table.requestState.value.pendingRequest, null)
  } finally { app.unmount() }
})

test('Vue Tabular source is owned by the controller and starts only after mount', async () => {
  let calls = 0; let source
  const app = createApp({ setup() { source = useDataTable({ source: async (request) => { calls += 1; return response(request) } }); const DataTable = createDataTableComponents(source); return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root) }) } })
  const host = document.createElement('div'); document.body.append(host)
  assert.equal(calls, 0)
  app.mount(host); await nextTick(); await waitFor(() => source.status.value, 'ready')
  assert.equal(calls, 1); assert.equal(source.status.value, 'ready'); assert.equal(source.error.value, null)
  app.unmount(); host.remove()
})

for (const [kind, name] of [['data-table', 'DataTable'], ['data-grid', 'DataGrid'], ['data-tree-grid', 'DataTreeGrid']]) {
  const schema = { columns: [{ id: 'name', capabilities: ['sort', 'filter'] }, { id: 'channel', capabilities: ['filter'] }], headers: [] }
  const query = { sort: [], groups: [], aggregates: [], pivots: [], filters: [{ id: 'channel', scope: 'column', columnID: 'channel', predicate: 'equals', value: 'email', enabled: true }] }
  const answer = request => ({ ...response(request), rows: [{ kind: 'leaf', id: 'r1', cells: { name: 'Ada', channel: 'email' } }], columnSchema: { revision: request.columnSchemaRevision, ...schema } })

  test(`${name} starts with a query and a column state for the columns its source names, and reads once`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`), requests = []
    const source = Object.assign(async (request) => { requests.push(request); return answer(request) }, { columnSchema: schema })
    let controller
    const component = { setup() {
      controller = api[`use${name}`]({ source, query: shallowRef(query), defaultColumnState: { order: ['channel', 'name'], hidden: [], pinnedStart: [], pinnedEnd: [] } })
      const Members = api[`create${name}Components`](controller)
      return () => h(Members.Provider, null, { default: () => h(Members.Root, null, { default: ({ columnState }) => [
        h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () => columnState.order.map(column => h(Members.ColumnHeader, { key: column, column }, () => column)) }) }),
        h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, () => row.cells.name), loading: () => 'Loading', empty: () => 'Empty' }),
      ] }) })
    } }
    const html = await renderToString(createSSRApp(component))
    assert.equal(requests.length, 0)
    const host = document.createElement('div'); host.innerHTML = html; document.body.append(host)
    const text = host.textContent, warnings = [], app = createSSRApp(component)
    app.config.warnHandler = message => warnings.push(message)
    try {
      app.mount(host)
      assert.equal(host.textContent, text)
      assert.match(text, /channelname.*Loading/)
      await waitFor(() => controller.status.value, 'ready'); await nextTick()
      assert.deepEqual(warnings, [])
      assert.equal(requests.length, 1); assert.deepEqual(requests[0].query.filters.map(filter => [filter.columnID, filter.value]), [['channel', 'email']])
      assert.deepEqual([...host.querySelectorAll('[data-part="column-header"]')].map(header => header.textContent), ['channel', 'name'])
      assert.match(host.textContent, /Ada/)
    } finally { app.unmount(); host.remove() }
  })

  test(`${name} takes an initial view for its first answer and its columns, also without rows`, async () => {
    const api = await import(`../.verification-dist/tabular/${kind}.js`)
    let calls = 0, controller
    const initial = { protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, viewRevision: 1,
      access: { kind: 'page', page: 1, itemsPerPage: 25, cursor: null }, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 },
      rows: [], columnSchema: { revision: 0, ...schema }, removedRowIDs: [] }
    const app = createApp({ setup() {
      controller = api[`use${name}`]({ initialView: initial, defaultQuery: query, source: Object.assign(request => { calls += 1; return answer(request) }, { columnSchema: { columns, headers: [] } }) })
      return () => h('div')
    } })
    app.mount(document.createElement('div'))
    try {
      await new Promise(resolve => setTimeout(resolve, 0))
      assert.equal(calls, 0); assert.equal(controller.status.value, 'empty-no-matches')
    } finally { app.unmount() }
  })
}

test('Vue Tabular source cancellation during setup abandons the queued initial request', async () => {
  let calls = 0; let source; let setupRequestKind; let setupPending
  const app = createApp({ setup() {
    source = useDataTable({ source: async (request) => { calls += 1; return response(request) } })
    source.cancel()
    setupRequestKind = source.requestState.value.kind
    setupPending = source.requestState.value.pendingRequest
    const DataTable = createDataTableComponents(source)
    return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root) })
  } })
  const host = document.createElement('div'); document.body.append(host); app.mount(host)
  await nextTick(); await Promise.resolve(); await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(setupRequestKind, 'idle'); assert.equal(setupPending, null)
  assert.equal(calls, 0); assert.equal(source.status.value, 'not-loaded'); assert.equal(source.requestState.value.pendingRequest, null)
  source.reload(); await waitFor(() => source.status.value, 'ready')
  assert.equal(calls, 1)
  app.unmount(); host.remove()
})

test('ISSUE-171: canceled scheduled resolver work never invokes a replacement resolver', async () => {
  for (const operation of ['cancel', 'replaceResolver', 'dispose']) {
    let source
    let oldCalls = 0
    let newCalls = 0
    const app = createApp({ setup() {
      source = useDataTable({ source: (request) => { oldCalls += 1; return response(request) } })
      return () => h('div')
    } })
    const host = document.createElement('div')
    document.body.append(host)
    app.mount(host)
    if (operation === 'replaceResolver') source.replaceResolver((request) => {
      newCalls += 1
      return response(request, 'new')
    })
    else source[operation]()
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(oldCalls, 0, operation)
    assert.equal(newCalls, operation === 'replaceResolver' ? 1 : 0, operation)
    if (operation === 'replaceResolver') assert.equal(source.status.value, 'ready')
    else if (operation === 'cancel') assert.equal(source.status.value, 'not-loaded')
    app.unmount()
    host.remove()
  }
})

test('Vue Tabular source cancels stale work and exposes resolver errors without rendering policy', async () => {
  let release; let source; let controller
  const app = createApp({ setup() { controller = useDataTable({ source: (request, { signal }) => new Promise((resolve) => { release = () => resolve(response(request, signal.aborted ? 'stale' : 'late')) }) }); source = controller; const DataTable = createDataTableComponents(controller); return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root) }) } })
  const host = document.createElement('div'); document.body.append(host); app.mount(host); await nextTick(); await Promise.resolve()
  source.replaceResolver(async () => { throw new Error('offline') })
  release?.(); await waitFor(() => source.status.value, 'error-initial'); await nextTick()
  assert.equal(source.status.value, 'error-initial'); assert.match(String(source.error.value), /offline/); assert.equal(controller.acceptedViewState.value.kind, 'none')
  source.cancel(); assert.equal(source.status.value, 'error-initial', 'canceling with nothing pending leaves the failure')
  app.unmount(); host.remove()
})

test('Vue pagination follows cursor pages while the total is unknown', async () => {
  let table
  const pages = new Map([[1, ['a', 'b']], [2, ['c', 'd']]])
  const app = createApp({ setup() {
    table = useDataTable({
      defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 2, visibleRowCount: null, pagination: null },
      source: (request) => {
        const names = pages.get(request.access.page)
        return {
          ...response(request), access: request.access, viewRevision: request.requestID,
          matchingLeafCount: { kind: 'unknown' }, visibleRowCount: { kind: 'unknown' },
          rows: names.map((name) => ({ kind: 'leaf', id: name, cells: { name } })),
          pageInfo: request.access.page === 1 ? { hasNextPage: true, nextCursor: 'two' } : { hasNextPage: false, previousCursor: 'one' },
        }
      },
    })
    return () => h('div')
  } })
  app.mount(document.createElement('div'))
  try {
    await waitFor(() => table.status.value, 'ready')
    assert.deepEqual(table.pagination.value, { page: 1, itemsPerPage: 2, total: null, firstPage: 1, pageCount: 2, ended: false, hasPrevious: false, hasNext: true })
    assert.equal(table.dispatch({ type: 'set-access', accessState: { kind: 'page', page: 2, itemsPerPage: 2, visibleRowCount: null, pagination: null } }).ok, true)
    await waitFor(() => table.pagination.value?.page === 2 && table.status.value === 'ready', true)
    assert.equal(table.pagination.value.hasNext, false)
    assert.equal(table.pagination.value.hasPrevious, true)
  } finally { app.unmount() }
})

test('a query is asked for once the owner of the page keeps or changes its page', async () => {
  for (const create of [useDataTable, useDataGrid, useDataTreeGrid]) {
    const asked = []
    const page = (number) => ({ kind: 'page', page: number, itemsPerPage: 2, visibleRowCount: null, pagination: null })
    const accessState = shallowRef(page(1))
    let table
    const app = createApp({ setup() {
      table = create({
        accessState,
        onAccessStateChange: (value) => { if (accessState.value.page !== 1) accessState.value = value },
        source: (request) => {
          asked.push([request.access.page, request.query.sort.length])
          return {
            ...response(request), access: request.access, viewRevision: request.requestID,
            matchingLeafCount: { kind: 'known', value: 6 }, visibleRowCount: { kind: 'known', value: 6 },
            rows: ['a', 'b'].map((name) => ({ kind: 'leaf', id: `${name}${request.access.page}`, cells: { name } })),
          }
        },
      })
      return () => h('div')
    } })
    app.mount(document.createElement('div'))
    try {
      await waitFor(() => table.status.value, 'ready')
      const none = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
      const sortBy = (direction) => table.dispatch({ type: 'set-query', query: { ...none, sort: [{ id: 'name', columnID: 'name', comparator: 'text', direction }] } })
      assert.equal(sortBy('ascending').ok, true)
      await waitFor(() => asked.length, 2)
      await waitFor(() => table.status.value, 'ready')
      accessState.value = page(3)
      await waitFor(() => asked.length, 3)
      await waitFor(() => table.status.value, 'ready')
      assert.equal(sortBy('descending').ok, true)
      await waitFor(() => asked.length, 4)
      await waitFor(() => table.status.value, 'ready')
      assert.deepEqual(asked, [[1, 0], [1, 1], [3, 1], [1, 1]])
    } finally { app.unmount() }
  }
})

test('a gap spans the columns that show, and the root calls the handler it has now', async () => {
  const three = ['name', 'size', 'kind'].map((id) => ({ id, capabilities: ['sort'] }))
  const heard = [], handler = shallowRef((command) => { heard.push(['first', command.type]) })
  let table
  const app = createApp({ setup() {
    table = useDataTable({
      windowBlockSize: 5,
      defaultAccessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 5, total: null, pending: null } },
      source: (request) => ({
        ...response(request), access: request.access, columnSchema: { revision: request.columnSchemaRevision, columns: three, headers: [] },
        matchingLeafCount: { kind: 'known', value: 40 }, visibleRowCount: { kind: 'known', value: 40 },
        rows: Array.from({ length: Math.min(request.access.count, 40 - request.access.start) }, (_, index) => ({ kind: 'leaf', id: `r${request.access.start + index}`, cells: { name: 'Row', size: '1', kind: 'a' } })),
        viewRevision: request.requestID,
      }),
    })
    const Members = createDataTableComponents(table)
    return () => h(Members.Provider, null, { default: () => h(Members.Root, { onCommand: handler.value }, { default: () => [
      h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, () => row.cells.name) }),
    ] }) })
  } })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'ready')
    const span = () => host.querySelector('[data-part="gap"] td').getAttribute('colspan')
    assert.equal(span(), '3')
    assert.equal(table.dispatch({ type: 'set-column-state', columnState: { ...table.snapshot.value.state.columnState, hidden: ['size', 'kind'] } }).ok, true)
    await nextTick()
    assert.equal(span(), '1')
    heard.length = 0
    handler.value = (command) => { heard.push(['second', command.type]) }
    await nextTick()
    assert.equal(table.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' }).ok, true)
    assert.ok(heard.length > 0 && heard.every(([who]) => who === 'second'), JSON.stringify(heard))
  } finally { app.unmount(); host.remove() }
})

test('Vue Body renders one aria-hidden gap row for each unloaded range of a window', async () => {
  let table
  const app = createApp({ setup() {
    table = useDataTable({
      windowBlockSize: 5,
      defaultAccessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 5, total: null, pending: null } },
      source: (request) => {
        const total = 40
        const count = Math.max(0, Math.min(request.access.count, total - request.access.start))
        return {
          ...response(request), access: request.access,
          matchingLeafCount: { kind: 'known', value: total }, visibleRowCount: { kind: 'known', value: total },
          rows: Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${request.access.start + index}`, cells: { name: `Row ${request.access.start + index}` } })),
          viewRevision: request.requestID,
        }
      },
    })
    const Members = createDataTableComponents(table)
    return () => h(Members.Provider, null, { default: () => h(Members.Root, null, { default: () => [
      h(Members.Header, null, { default: () => h(Members.HeaderRow, null, { default: () => h(Members.ColumnHeader, { column: 'name' }, () => 'Name') }) }),
      h(Members.Body, null, { default: ({ row }) => h(Members.Cell, { column: 'name' }, () => row.cells.name), gap: ({ count }) => `${count} more` }),
    ] }) })
  } })
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'ready')
    assert.equal(host.querySelectorAll('[data-part="gap"]').length, 1, 'rows 5..39 are not loaded yet')
    assert.equal(table.dispatch({ type: 'set-access', accessState: { kind: 'window', window: { ...table.snapshot.value.state.accessState.window, start: 30, size: 5 } } }).ok, true)
    // An appended block keeps the view current, so the status stays ready; wait for the block itself.
    await waitFor(() => host.querySelectorAll('[data-part="gap"]').length, 2)
    const gaps =[...host.querySelectorAll('[data-part="gap"]')]
    assert.deepEqual(gaps.map((gap) => [gap.getAttribute('data-start'), gap.getAttribute('data-count')]), [['5', '25'], ['35', '5']])
    assert.equal(gaps.every((gap) => gap.getAttribute('aria-hidden') === 'true'), true)
    assert.equal(gaps[0].textContent, '25 more')
    // One header row plus 40 source rows; r30 follows the header and the 30 rows before it, gaps included.
    assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-rowcount'), '41')
    assert.equal(host.querySelector('[data-row-id="r30"]').getAttribute('aria-rowindex'), '32')
  } finally { app.unmount(); host.remove() }
})
