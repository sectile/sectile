import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick } = await import('vue')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')

const columns = [{ id: 'name', capabilities: ['filter'] }]
const response = (request, names = ['Ada']) => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: names.length }, visibleRowCount: { kind: 'known', value: names.length }, rows: names.map((name) => ({ kind: 'leaf', id: name, cells: { name } })), columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (read, expected) => { for (let index = 0; index < 40; index += 1) { if (read() === expected) return; await sleep(0) } assert.equal(read(), expected) }

function mount(options, rootProps = {}) {
  let table
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ setup() {
    table = useDataTable(options)
    const DataTable = createDataTableComponents(table)
    return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, rootProps, { default: () => [
      h(DataTable.Header, null, { default: () => h(DataTable.HeaderRow, null, { default: () => h(DataTable.ColumnHeader, { column: 'name' }, () => 'Name') }) }),
      h(DataTable.Body, null, {
        default: ({ row }) => h(DataTable.Cell, { column: 'name' }, () => row.cells.name),
        loading: ({ status }) => h('tr', { 'data-notice': 'loading', 'data-notice-status': status }),
        empty: ({ status }) => h('tr', { 'data-notice': 'empty', 'data-notice-status': status }),
        error: ({ error, retryable, retry, status }) => h('tr', { 'data-notice': 'error', 'data-notice-status': status, 'data-retryable': String(retryable) }, h('td', null, h('button', { type: 'button', onClick: retry }, String(error?.message ?? error)))),
      }),
    ] }) })
  } })
  app.mount(host)
  const root = () => host.querySelector('[data-scope="data-table"][data-part="root"]')
  const body = () => host.querySelector('[data-part="body"]')
  const notices = () => [...host.querySelectorAll('[data-notice]')].map((element) => element.getAttribute('data-notice'))
  return { table: () => table, host, root, body, notices, unmount() { app.unmount(); host.remove() } }
}

test('Body renders loading, empty, error and retry in place of rows, and rows stay while a refetch fails', async () => {
  let mode = 'pending'
  let release
  const { table, root, body, notices, unmount } = mount({
    source: (request) => {
      if (mode === 'pending') return new Promise((resolve) => { release = () => resolve(response(request, [])) })
      if (mode === 'fail') throw new Error('offline')
      return response(request, mode === 'empty' ? [] : ['Ada', 'Bo'])
    },
  })
  try {
    await nextTick(); await sleep(0)
    assert.equal(root().getAttribute('data-state'), 'loading-initial')
    assert.equal(root().getAttribute('aria-busy'), 'true')
    assert.deepEqual(notices(), ['loading'])
    const loading = body().querySelector('[data-notice]')
    assert.equal(loading.getAttribute('data-notice-status'), 'loading-initial')

    release()
    await waitFor(() => table().status.value, 'empty-no-data')
    await nextTick()
    assert.deepEqual(notices(), ['empty'])
    const empty = body().querySelector('[data-notice]')
    assert.equal(empty.getAttribute('data-notice-status'), 'empty-no-data')
    // Vue leaves the children of static markup without elements while it hydrates, and fails when the content of
    // another slot is patched into them, so the content of a slot is never updated into the content of another.
    assert.notEqual(empty, loading, 'each notice stands in an element of its own')
    assert.equal(root().getAttribute('data-state'), 'empty-no-data')
    assert.equal(root().hasAttribute('aria-busy'), false)

    mode = 'fail'
    table().reload()
    await waitFor(() => table().status.value, 'error-refetch')
    await nextTick()
    assert.deepEqual(notices(), ['error'], 'no rows: the notice stands in for them')
    assert.notEqual(body().querySelector('[data-notice]'), empty)
    assert.equal(body().querySelector('[data-retryable]').getAttribute('data-retryable'), 'true')
    assert.equal(root().getAttribute('data-state'), 'error-refetch')

    mode = 'rows'
    body().querySelector('button').click()
    await waitFor(() => table().status.value, 'ready')
    await nextTick()
    assert.deepEqual(notices(), [])
    assert.equal(body().querySelectorAll('[data-part="row"]').length, 2)

    mode = 'fail'
    table().reload()
    await waitFor(() => table().status.value, 'error-refetch')
    await nextTick()
    assert.deepEqual(notices(), ['error'])
    assert.equal(body().firstElementChild.getAttribute('data-notice'), 'error', 'the notice leads the kept rows')
    assert.equal(body().querySelectorAll('[data-part="row"]').length, 2, 'the last accepted rows stay')
    assert.equal(table().acceptedViewState.value.kind, 'stale')
  } finally { unmount() }
})

test('Body tells a filter that matched nothing from a source with no data', async () => {
  const { table, body, unmount } = mount({ source: (request) => response(request, request.query.filters.length ? [] : ['Ada']) })
  try {
    await waitFor(() => table().status.value, 'ready')
    table().dispatch({ type: 'set-filter', filter: { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'zz' } })
    await waitFor(() => table().status.value, 'empty-no-matches')
    await nextTick()
    assert.equal(body().querySelector('[data-notice]').getAttribute('data-notice-status'), 'empty-no-matches')
  } finally { unmount() }
})

test('timeoutMs fails a request that does not settle and the failure is retryable', async () => {
  const errors = []
  const statuses = []
  const { table, unmount } = mount({
    timeoutMs: 20,
    source: () => new Promise(() => {}),
    onSourceError: (error) => errors.push(error.name),
    onSourceStatusChange: (status) => statuses.push(status),
  })
  try {
    await waitFor(() => table().status.value, 'error-initial')
    assert.deepEqual(errors, ['TimeoutError'])
    assert.equal(table().requestState.value.retryable, true)
    assert.deepEqual(statuses, ['error-initial'], 'only changes are reported, not the status the table started in')
  } finally { unmount() }
})

test('the root keeps a live region only when given announce and the words come from the host', async () => {
  const { table, host, unmount } = mount({ source: (request) => response(request, ['Ada', 'Bo']) }, {
    announce: ({ status, matchingLeafCount }) => status === 'ready' ? `rows:${matchingLeafCount.value}` : null,
  })
  try {
    const region = host.querySelector('[data-part="live-region"]')
    assert.equal(region.getAttribute('role'), 'status')
    await waitFor(() => table().status.value, 'ready')
    await sleep(600)
    assert.equal(region.textContent, 'rows:2')
  } finally { unmount() }
  assert.equal(host.querySelector('[data-part="live-region"]'), null)

  const plain = mount({ source: (request) => response(request) })
  try {
    await waitFor(() => plain.table().status.value, 'ready')
    assert.equal(plain.host.querySelector('[data-part="live-region"]'), null)
  } finally { plain.unmount() }
})
