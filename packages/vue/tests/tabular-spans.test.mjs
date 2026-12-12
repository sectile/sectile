import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, { window: browserWindow, document: browserWindow.document, Node: browserWindow.Node, Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLTableElement: browserWindow.HTMLTableElement, HTMLTableCellElement: browserWindow.HTMLTableCellElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, MouseEvent: browserWindow.MouseEvent, KeyboardEvent: browserWindow.KeyboardEvent, AbortController: browserWindow.AbortController, MutationObserver: browserWindow.MutationObserver, ResizeObserver: browserWindow.ResizeObserver })
const { createApp, h, nextTick } = await import('vue')
const { useDataTable, createDataTableComponents } = await import('../.verification-dist/tabular/data-table.js')
const { useDataGrid, createDataGridComponents } = await import('../.verification-dist/tabular/data-grid.js')

const columns = [
  { id: 'group', rowSpan: { kind: 'equal-adjacent' } },
  { id: 'name', colSpan: { kind: 'policy', policy: 'wide' } },
  { id: 'score' },
]
const spanPolicies = { colSpan: { wide: (row) => (row.id === 'b' ? 2 : 1) } }
const response = (request, rows) => ({ protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision, expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows, columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
const leaves = [
  { kind: 'leaf', id: 'a', cells: { group: 'G', name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { group: 'G', name: 'Beta', score: 2 } },
  { kind: 'leaf', id: 'c', cells: { group: 'H', name: 'Gamma', score: 3 } },
]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const waitFor = async (read, expected) => { for (let index = 0; index < 40; index += 1) { if (read() === expected) return; await sleep(0) } assert.equal(read(), expected) }

function mount(use, create, options, Table) {
  const host = document.createElement('div')
  document.body.append(host)
  let controller
  const seen = new Map()
  const app = createApp({ setup() {
    controller = use({ source: (request) => response(request, leaves), spanPolicies, ...options })
    const Parts = create(controller)
    return () => h(Parts.Provider, null, { default: () => h(Parts.Root, null, { default: () => h(Parts.Body, null, {
      default: ({ row }) => ['group', 'name', 'score'].map((column) => h(Parts.Cell, { column }, {
        default: ({ span, covered }) => {
          seen.set(`${row.id}:${column}`, { span, covered })
          return String(row.cells[column])
        },
      })),
    }) }) })
  } })
  app.mount(host)
  return { host, controller: () => controller, seen, unmount: () => { app.unmount(); host.remove() }, Table }
}

const cellOf = (host, rowID, columnID) => host.querySelector(`[data-row-id="${rowID}"][data-column-id="${columnID}"]`)

test('Vue spans DataTable: a covered cell renders nothing and the owner takes native spans', async () => {
  const mounted = mount(useDataTable, createDataTableComponents, {}, 'table')
  try {
    await waitFor(() => mounted.controller().status.value, 'ready')
    await nextTick()
    const { host } = mounted
    assert.equal(cellOf(host, 'a', 'group').getAttribute('rowspan'), '2')
    assert.equal(cellOf(host, 'b', 'group'), null, 'covered by the row span')
    assert.equal(cellOf(host, 'b', 'name').getAttribute('colspan'), '2')
    assert.equal(cellOf(host, 'b', 'score'), null, 'covered by the column span')
    assert.equal(cellOf(host, 'c', 'group').hasAttribute('rowspan'), false)
    assert.deepEqual(mounted.seen.get('a:group').span, { rows: 2, columns: 1 })
    assert.equal(mounted.seen.get('a:group').covered, false)
    assert.equal(mounted.seen.has('b:group'), false, 'an omitted cell never runs its slot')
    assert.deepEqual(mounted.seen.get('b:name').span, { rows: 1, columns: 2 })
    assert.equal(mounted.seen.get('c:score').span, null)
  } finally { mounted.unmount() }
})

test('Vue spans DataGrid: visual semantics keeps covered cells and merged semantics omits them', async () => {
  const visual = mount(useDataGrid, createDataGridComponents, {})
  try {
    await waitFor(() => visual.controller().status.value, 'ready')
    await nextTick()
    const covered = cellOf(visual.host, 'b', 'group')
    assert.notEqual(covered, null, 'a visual merge keeps the cell in the accessibility tree')
    assert.equal(covered.getAttribute('data-covered'), 'row')
    assert.equal(cellOf(visual.host, 'a', 'group').getAttribute('data-row-span'), '2')
    assert.equal(cellOf(visual.host, 'a', 'group').hasAttribute('aria-rowspan'), false)
    assert.equal(visual.seen.get('b:group').covered, true)
  } finally { visual.unmount() }

  const merged = mount(useDataGrid, createDataGridComponents, { spanSemantics: 'merged' })
  try {
    await waitFor(() => merged.controller().status.value, 'ready')
    await nextTick()
    assert.equal(cellOf(merged.host, 'b', 'group'), null)
    assert.equal(cellOf(merged.host, 'b', 'score'), null)
    assert.equal(cellOf(merged.host, 'a', 'group').getAttribute('aria-rowspan'), '2')
    assert.equal(cellOf(merged.host, 'b', 'name').getAttribute('aria-colspan'), '2')
  } finally { merged.unmount() }
})
