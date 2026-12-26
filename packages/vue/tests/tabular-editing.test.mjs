import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, FocusEvent: browserWindow.FocusEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick, ref } = await import('vue')
const { useDataGrid, createDataGridComponents } = await import('../.verification-dist/tabular/data-grid.js')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')

const columns = [
  { id: 'name', capabilities: ['edit'] },
  { id: 'score', capabilities: ['edit'], commit: 'optimistic' },
]
const response = (request, rows) => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows, columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const leaves = () => [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } }, { kind: 'leaf', id: 'b', cells: { name: 'Beta', score: 2 } }]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (read, expected) => { for (let index = 0; index < 60; index += 1) { if (read() === expected) return; await sleep(0) } assert.equal(read(), expected) }
const key = (init) => new browserWindow.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })

function mountGrid(options) {
  let grid
  let slot
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ setup() {
    grid = useDataGrid({ source: (request) => response(request, leaves()), ...options })
    const DataGrid = createDataGridComponents(grid)
    return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, null, { default: () => h(DataGrid.Body, null, {
      default: ({ row }) => [
        h(DataGrid.Cell, { column: 'name' }, { default: () => [
          row.cells.name,
          h(DataGrid.Editor, { column: 'name', asChild: true }, { default: (state) => { if (row.id === 'a') slot = state; return h('input', { type: 'text' }) } }),
          h(DataGrid.EditorError, { column: 'name' }, { default: ({ editError }) => String(editError?.message ?? editError ?? '') }),
        ] }),
        h(DataGrid.Cell, { column: 'score' }, { default: ({ cellState, cellError }) => [String(row.cells.score), cellState === null ? '' : `|${cellState}|${cellError?.message ?? ''}`] }),
      ],
    }) }) })
  } })
  app.mount(host)
  return { grid: () => grid, slot: () => slot, host, dispose: () => { app.unmount(); host.remove() } }
}

test('a Vue grid editor commits through the source, shows the failure, and its slot settles the edit', async () => {
  const written = []
  let failNext = true
  const { grid, slot, host, dispose } = mountGrid({
    commitValue: async (request) => {
      written.push(request.changes.map((change) => [change.cell.columnID, change.value]))
      if (failNext) { failNext = false; throw new Error('rejected') }
    },
    onCommitError: () => {},
  })
  try {
    await waitFor(() => grid().status.value, 'ready')
    await nextTick()
    const cell = host.querySelector('[data-row-id="a"] [data-column-id="name"]')
    const input = cell.querySelector('input')
    assert.ok(input, 'the editor renders inside the cell')
    cell.focus()
    cell.dispatchEvent(key({ key: 'Enter' }))
    await nextTick()
    assert.equal(grid().snapshot.value.edit.kind, 'editing')
    assert.equal(typeof slot().commit, 'function')
    assert.equal(typeof slot().cancel, 'function')

    input.value = 'Alpha 2'
    input.dispatchEvent(new browserWindow.Event('input', { bubbles: true }))
    assert.equal(slot().commit(), true, 'the slot commits as Enter does')
    await waitFor(() => written.length, 1)
    assert.deepEqual(written[0], [['name', 'Alpha 2']])
    await nextTick()
    await sleep(5)
    await nextTick()
    // A rejected commit returns to editing with the source's reason on the editor and the error part.
    assert.equal(grid().snapshot.value.edit.kind, 'editing')
    const message = host.querySelector('[data-part="editor-error"]')
    assert.equal(message.hidden, false)
    assert.equal(message.textContent, 'rejected')
    assert.equal(slot().editError.message, 'rejected')
    assert.equal(input.getAttribute('aria-errormessage'), message.id)

    assert.equal(slot().cancel(), true)
    await nextTick()
    assert.equal(grid().snapshot.value.edit.kind, 'navigation')
    assert.equal(host.querySelector('[data-row-id="a"] [data-column-id="name"]').textContent.startsWith('Alpha'), true)
  } finally { dispose() }
})

test('a function written in the template is read anew at every render and takes nothing from an open editor', async () => {
  const written = []
  const suffix = ref('!')
  const host = document.createElement('div')
  document.body.append(host)
  let grid
  const app = createApp({ setup() {
    grid = useDataGrid({ source: (request) => response(request, leaves()), commitValue: async (request) => { written.push(request.changes[0].value) } })
    const DataGrid = createDataGridComponents(grid)
    return () => { const end = suffix.value; return h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, null, { default: () => h(DataGrid.Body, null, {
      default: ({ row }) => h(DataGrid.Cell, { column: 'name' }, { default: () => h(DataGrid.Editor, {
        column: 'name', asChild: true, parseValue: (value) => ({ ok: true, value: `${value}${end}` }),
      }, { default: () => h('input', { type: 'text' }) }) }),
    }) }) }) }
  } })
  app.mount(host)
  try {
    await waitFor(() => grid.status.value, 'ready')
    await nextTick()
    const cell = host.querySelector('[data-row-id="a"] [data-column-id="name"]')
    const input = cell.querySelector('input')
    const press = async (target, name) => { target.dispatchEvent(key({ key: name })); await nextTick(); await sleep(0) }
    const type = async (value) => { input.value = value; input.dispatchEvent(new browserWindow.Event('input', { bubbles: true })); await nextTick() }
    cell.focus()
    await press(cell, 'Enter')
    await type('typed')
    suffix.value = '?'
    await nextTick()
    assert.deepEqual([grid.snapshot.value.edit.kind, input.value], ['editing', 'typed'], 'a render leaves the edit open')
    await press(input, 'Escape')
    assert.equal(grid.snapshot.value.edit.kind, 'navigation')
    await press(cell, 'Enter')
    assert.equal(input.value, 'Alpha', 'the text that was cancelled is gone')
    await type('Beta')
    await press(input, 'Enter')
    await waitFor(() => written.length, 1)
    assert.deepEqual(written, ['Beta?'], 'the latest function reads the text')
  } finally { app.unmount(); host.remove() }
})

test('a Vue grid shows an optimistic value while the commit is pending and the exact accepted value after it fails', async () => {
  let release
  const { grid, host, dispose } = mountGrid({
    commitValue: () => new Promise((_, reject) => { release = () => reject(new Error('conflict')) }),
    onCommitError: () => {},
  })
  try {
    await waitFor(() => grid().status.value, 'ready')
    await nextTick()
    const score = () => host.querySelector('[data-row-id="b"] [data-column-id="score"]').textContent
    assert.equal(score(), '2')
    assert.equal(grid().dispatch({ type: 'commit-values', changes: [{ cell: { rowID: 'b', columnID: 'score' }, value: 9 }] }).ok, true)
    await waitFor(() => typeof release, 'function')
    await nextTick()
    assert.equal(score(), '9|saving|', 'the optimistic value is on screen while the request is pending')
    release()
    await waitFor(() => score(), '2|save-failed|conflict')
  } finally { dispose() }
})

test('a Vue table commits values through the source and keeps the accepted value until the request is saved', async () => {
  const written = []
  let resolve
  const host = document.createElement('div')
  document.body.append(host)
  let table
  const app = createApp({ setup() {
    table = useDataTable({
      source: (request) => response(request, leaves()),
      commitValue: (request) => new Promise((done) => { written.push(request.changes.length); resolve = done }),
    })
    const DataTable = createDataTableComponents(table)
    return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, null, { default: () => h(DataTable.Body, null, {
      default: ({ row }) => [h(DataTable.Cell, { column: 'name' }, { default: ({ cellState }) => `${row.cells.name}${cellState === null ? '' : `|${cellState}`}` })],
    }) }) })
  } })
  app.mount(host)
  try {
    await waitFor(() => table.status.value, 'ready')
    await nextTick()
    const name = () => host.querySelector('[data-row-id="a"] [data-column-id="name"]').textContent
    assert.equal(table.dispatch({ type: 'commit-values', changes: [{ cell: { rowID: 'a', columnID: 'name' }, value: 'Alpha 2' }] }).ok, true)
    await waitFor(() => written.length, 1)
    await nextTick()
    assert.equal(name(), 'Alpha|saving', 'a pessimistic commit keeps the accepted value while it saves')
    resolve()
    await waitFor(() => name(), 'Alpha|saved')
  } finally { app.unmount(); host.remove() }
})
