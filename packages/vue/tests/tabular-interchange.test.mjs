import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, FocusEvent: browserWindow.FocusEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick } = await import('vue')
const { useDataGrid, createDataGridComponents, exportDataGrid } = await import('../.verification-dist/tabular/data-grid.js')
const { createTabularCSVExportAdapter } = await import('@sectile/tabular/interchange')

const columns = [
  { id: 'name', label: 'Name', capabilities: ['edit'] },
  { id: 'score', label: 'Score', capabilities: ['edit'] },
]
const leaves = () => [
  { kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { name: '=Beta', score: 2 } },
  { kind: 'leaf', id: 'c', cells: { name: 'Gamma', score: 3 } },
]
const pageOf = ({ access: { kind, page, itemsPerPage } }, rows) => (kind === 'page' ? rows.slice((page - 1) * itemsPerPage, page * itemsPerPage) : rows)
const response = (request, rows) => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows: pageOf(request, rows), columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (read, expected) => { for (let index = 0; index < 60; index += 1) { if (read() === expected) return; await sleep(0) } assert.equal(read(), expected) }
const key = (init) => new browserWindow.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })

function mount(options = {}, rootProps = {}) {
  let grid
  const requests = []
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ setup() {
    grid = useDataGrid({ source: (request) => { requests.push(request); return response(request, leaves()) }, ...options })
    const DataGrid = createDataGridComponents(grid)
    return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, rootProps, { default: () => h(DataGrid.Body, null, {
      default: ({ row }) => [
        h(DataGrid.Cell, { column: 'name' }, { default: () => String(row.cells.name) }),
        h(DataGrid.Cell, { column: 'score' }, { default: () => String(row.cells.score) }),
      ],
    }) }) })
  } })
  app.mount(host)
  return { grid: () => grid, requests, host, dispose: () => { app.unmount(); host.remove() } }
}

function paste(text) {
  const event = new browserWindow.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: (type) => (type === 'text/plain' ? text : ''), setData() {} } })
  document.dispatchEvent(event)
  return event
}

test('a Vue grid with cellSelection extends a range with Shift+Arrow and reports it through onCellRangeChange', async () => {
  const seen = []
  const { grid, host, dispose } = mount({ cellSelection: true, selectionMode: 'none', onCellRangeChange: (range) => seen.push(range) })
  try {
    await waitFor(() => grid().status.value, 'ready')
    await nextTick()
    const first = host.querySelector('[data-row-id="a"][data-column-id="name"]')
    first.focus()
    first.dispatchEvent(key({ key: 'ArrowDown', shiftKey: true }))
    first.dispatchEvent(key({ key: 'ArrowRight', shiftKey: true }))
    await nextTick()
    assert.deepEqual(seen.at(-1), { anchor: { rowID: 'a', columnID: 'name' }, focus: { rowID: 'b', columnID: 'score' } })
    assert.deepEqual([...host.querySelectorAll('[data-in-range]')].map((cell) => `${cell.getAttribute('data-row-id')}/${cell.getAttribute('data-column-id')}`).sort(), ['a/name', 'a/score', 'b/name', 'b/score'])
    first.dispatchEvent(key({ key: 'ArrowRight' }))
    assert.equal(seen.at(-1), null)
  } finally { dispose() }
})

test('a Vue grid root binds the clipboard from its prop and pastes through commitValue as one request', async () => {
  const written = []
  const pasted = []
  const { grid, host, dispose } = mount(
    { cellSelection: true, commitValue: async (request) => { written.push(request.changes.map((change) => [change.cell.rowID, change.cell.columnID, change.value])) } },
    { clipboard: { onPaste: (result) => pasted.push(result) } },
  )
  try {
    await waitFor(() => grid().status.value, 'ready')
    await nextTick()
    const cell = host.querySelector('[data-row-id="b"][data-column-id="name"]')
    cell.focus()
    const event = paste('x\t10\ny\t20\nz\t30')
    assert.equal(event.defaultPrevented, true)
    await waitFor(() => written.length, 1)
    assert.deepEqual(written[0], [['b', 'name', 'x'], ['b', 'score', '10'], ['c', 'name', 'y'], ['c', 'score', '20']])
    assert.deepEqual(pasted, [{ changed: 4, skipped: 0, clipped: 2 }])
  } finally { dispose() }
  const outside = paste('ignored')
  assert.equal(outside.defaultPrevented, false, 'an unmounted grid listens to nothing')
})

test('a Vue grid without a clipboard prop leaves paste to the page', async () => {
  const { grid, host, dispose } = mount({ cellSelection: true })
  try {
    await waitFor(() => grid().status.value, 'ready')
    await nextTick()
    host.querySelector('[data-row-id="a"][data-column-id="name"]').focus()
    assert.equal(paste('x').defaultPrevented, false)
  } finally { dispose() }
})

test('exportDataGrid streams the view, the selection and all matching rows through the grid source', async () => {
  const { grid, requests, dispose } = mount()
  try {
    await waitFor(() => grid().status.value, 'ready')
    const view = await exportDataGrid(grid(), createTabularCSVExportAdapter())
    assert.equal(view.ok, true, JSON.stringify(view))
    assert.equal(view.value.text, 'Name,Score\r\nAlpha,1\r\n"\'=Beta",2\r\nGamma,3\r\n')
    const before = requests.length
    const all = await exportDataGrid(grid(), createTabularCSVExportAdapter({ header: false }), { scope: 'all-matching', chunkSize: 2, columns: ['score'] })
    assert.equal(all.value.rowCount, 3)
    assert.equal(all.value.text, '1\r\n2\r\n3\r\n')
    assert.deepEqual(requests.slice(before).map(({ access }) => [access.kind, access.page, access.itemsPerPage]), [['page', 1, 2], ['page', 2, 2]],
      'a grid of pages reads the export as pages, which its source answers')
    const selected = grid().dispatch({ type: 'set-row-selection', selection: { kind: 'explicit-rows', rowIDs: ['c', 'a'] } })
    assert.equal(selected.ok, true)
    const picked = await exportDataGrid(grid(), createTabularCSVExportAdapter({ header: false }), { scope: 'selection', columns: ['name'] })
    assert.equal(picked.value.text, 'Gamma\r\nAlpha\r\n')
    const replaced = []
    grid().replaceResolver((request) => { replaced.push(request); return response(request, leaves().slice(0, 1)) })
    await waitFor(() => grid().status.value, 'ready')
    const shown = replaced.length
    const after = await exportDataGrid(grid(), createTabularCSVExportAdapter({ header: false }), { scope: 'all-matching', columns: ['name'] })
    assert.equal(after.value.text, 'Alpha\r\n', 'a replaced resolver answers the export too')
    assert.equal(replaced.length > shown, true)
  } finally { dispose() }
})
