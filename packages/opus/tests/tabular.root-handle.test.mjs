import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/root-handle' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver, HTMLTableCellElement: window.HTMLTableCellElement,
  HTMLTableElement: window.HTMLTableElement, HTMLTableRowElement: window.HTMLTableRowElement,
  HTMLTableSectionElement: window.HTMLTableSectionElement, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, isReactive, ref } = await import('vue')
const { createDataGridComponents, createDataTableComponents, createDataTreeGridComponents, useDataGrid, useDataTable, useDataTreeGrid } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const columns = [{ id: 'name' }]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha' } }, { kind: 'leaf', id: 'b', cells: { name: 'Beta' } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

/** Mounts a styled Root of a profile and returns what a template ref on it reaches. */
async function mountRoot(t, { use, create, grid }) {
  const handle = ref(null)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    setup() {
      const controller = use({ source: response })
      assert.equal(controller.synchronizeView(response(controller.requestState.value.pendingRequest)).ok, true)
      const parts = create(controller)
      return () => h(parts.Provider, null, () => h(parts.Root, { 'aria-label': 'People', ref: handle }, () => h(parts.Body, null, {
        default: () => rows.map(row => h(parts.Row, { key: row.id, rowID: row.id }, () => h(parts.Cell, { rowID: row.id, column: 'name' }, () => row.cells.name))),
      })))
    },
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { handle, container, grid }
}

test('a styled DataGrid Root hands a template ref the cursor methods of the Root it styles', async t => {
  const { handle, container } = await mountRoot(t, { use: useDataGrid, create: createDataGridComponents })
  assert.equal(typeof handle.value.focusCurrent, 'function')
  assert.equal(typeof handle.value.requestRevealCell, 'function')
  assert.equal(handle.value.requestRevealRow, undefined, 'only the tree grid reveals rows')
  assert.equal(typeof handle.value.refresh, 'function')
  assert.ok(handle.value.controller, 'the controller is reachable')
  handle.value.focusCurrent()
  await settle()
  assert.equal(document.activeElement, container.querySelector('[data-part="cell"][data-current]'), 'focus lands on the cursor cell')
})

test('a styled Root hands a template ref exactly what the Vue Root of its profile exposes', async t => {
  const raw = {
    table: await import('@sectile/vue/data-table'), grid: await import('@sectile/vue/data-grid'), tree: await import('@sectile/vue/data-tree-grid'),
  }
  const styled = {
    table: [useDataTable, createDataTableComponents, 'useDataTable', 'createDataTableComponents'],
    grid: [useDataGrid, createDataGridComponents, 'useDataGrid', 'createDataGridComponents'],
    tree: [useDataTreeGrid, createDataTreeGridComponents, 'useDataTreeGrid', 'createDataTreeGridComponents'],
  }
  const names = handle => Object.keys(handle.value).sort()
  for (const [profile, [use, create, useName, createName]] of Object.entries(styled)) {
    const own = await mountRoot(t, { use, create })
    const vue = await mountRoot(t, { use: raw[profile][useName], create: raw[profile][createName] })
    assert.ok(names(vue.handle).length >= 2)
    assert.deepEqual(names(own.handle), names(vue.handle), `${profile} Root`)
  }
})

test('a deep ref keeps the handle of a styled Root raw, as it keeps the handle of the Vue Root', async t => {
  const vue = await import('@sectile/vue/data-grid')
  const own = await mountRoot(t, { use: useDataGrid, create: createDataGridComponents })
  const raw = await mountRoot(t, { use: vue.useDataGrid, create: vue.createDataGridComponents })
  assert.equal(isReactive(raw.handle.value), false)
  assert.equal(isReactive(own.handle.value), false)
})

test('a styled DataTreeGrid Root also reveals a row, and a styled DataTable Root has no cursor to focus', async t => {
  const tree = await mountRoot(t, { use: useDataTreeGrid, create: createDataTreeGridComponents })
  assert.equal(typeof tree.handle.value.focusCurrent, 'function')
  assert.equal(typeof tree.handle.value.requestRevealRow, 'function')
  const table = await mountRoot(t, { use: useDataTable, create: createDataTableComponents })
  assert.equal(table.handle.value.focusCurrent, undefined)
  assert.equal(typeof table.handle.value.refresh, 'function')
})
