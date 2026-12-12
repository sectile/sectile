import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick } = await import('vue')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')

const columns = [{ id: 'name', capabilities: ['edit'] }]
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
