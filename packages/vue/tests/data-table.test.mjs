import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import {
  useDataTable,
  createDataTableComponents,
  useDataTableContext,
  useColumnFilter,
} from '../.verification-dist/tabular/data-table.js'

const columns = [{ id: 'name', label: 'Name', capabilities: ['sort', 'edit'] }]
const source = async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })

test('Vue DataTable returns one stable, exact component namespace per controller', () => {
  const controller = useDataTable({ source })
  const first = createDataTableComponents(controller)
  const second = createDataTableComponents(controller)
  assert.equal(first, second)
  assert.deepEqual(Object.keys(first).sort(), [
    'Body', 'BulkSelectionControl', 'Caption', 'Cell', 'ColumnHeader',
    'ColumnResizeHandle', 'DetailCell', 'DetailDisclosure', 'DetailRow', 'Disclosure', 'Editor', 'FilterControl', 'Header',
    'HeaderRow', 'Provider', 'Root', 'Row', 'SelectionControl', 'SortTrigger',
  ])
})

test('Vue DataTable renders the detail row as a spanning table row and counts it in aria-rowcount', async () => {
  const wide = [{ id: 'name', label: 'Name' }, { id: 'age', label: 'Age' }]
  let controller
  const app = createSSRApp({ setup() {
    controller = useDataTable({ source, defaultDetailExpansion: ['r2'] })
    const DataTable = createDataTableComponents(controller)
    const request = controller.requestState.value.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 2 }, visibleRowCount: { kind: 'known', value: 2 }, rows: [{ kind: 'leaf', id: 'r1', cells: { name: 'Ada', age: 1 } }, { kind: 'leaf', id: 'r2', cells: { name: 'Bo', age: 2 } }], columnSchema: { revision: request.columnSchemaRevision, columns: wide, headers: [] }, removedRowIDs: [] }).ok, true)
    return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, null, { default: () => h(DataTable.Body, null, {
      default: ({ row }) => [h(DataTable.DetailDisclosure, null, () => 'Toggle'), h(DataTable.Cell, { column: 'name' }, () => row.cells.name)],
      detail: ({ row }) => `Detail of ${row.id}`,
    }) }) })
  } })
  const html = await renderToString(app)
  // One header row, two rows and the detail; the detail takes the position after its row.
  assert.match(html, /<table[^>]*aria-rowcount="4"/)
  assert.match(html, /<tr[^>]*aria-rowindex="4"[^>]*data-part="detail-row"[^>]*>/)
  assert.match(html, /<td colspan="2"[^>]*data-part="detail"[^>]*>/)
  assert.match(html, /Detail of r2/)
  assert.doesNotMatch(html, /Detail of r1/)
})

test('Vue DataTable rejects controlled and default detail expansion together', () => {
  assert.throws(() => useDataTable({ source, detailExpansion: { value: [] }, defaultDetailExpansion: [] }), /mutually exclusive/)
})

test('Vue DataTable renders one native table tree and propagates controller context', async () => {
  let injected
  const Probe = { setup() { injected = useDataTableContext(); return () => null } }
  let controller
  const app = createSSRApp({
    setup() {
      controller = useDataTable({ source })
      const DataTable = createDataTableComponents(controller)
      accept(controller, [{ kind: 'leaf', id: 'r1', cells: { name: 'Ada' } }])
      return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, null, { default: () => [h(DataTable.Caption, null, () => 'Users'), h(DataTable.Header, null, () => h(DataTable.HeaderRow, null, () => h(DataTable.ColumnHeader, { column: 'name' }, () => 'Name'))), h(DataTable.Body, null, { default: ({ row }) => h(DataTable.Cell, { column: 'name' }, () => row.cells.name) }), h(Probe)] }) })
    },
  })
  const html = await renderToString(app)
  assert.match(html, /<table/)
  assert.match(html, /<caption[^>]*>Users/)
  assert.match(html, /<thead/)
  assert.match(html, /<tbody/)
  assert.doesNotMatch(html, /data-depth=/)
  assert.match(html, /data-row-id="r1"/)
  assert.match(html, />Ada</)
  assert.equal(injected.controller, controller)
  assert.equal('connection' in injected, false)
})

function accept(controller, rows) {
  const request = controller.requestState.value.pendingRequest
  assert.notEqual(request, null)
  const result = controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows, columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
  assert.equal(result.ok, true)
}

test('Vue DataTable rejects missing providers and invalid asChild composition', async () => {
  await assert.rejects(() => renderToString(createSSRApp({ setup() { const controller = useDataTable({ source }); const DataTable = createDataTableComponents(controller); return () => h(DataTable.Root) } })), /matching Provider/)
  const app = createSSRApp({ setup() { const controller = useDataTable({ source }); const DataTable = createDataTableComponents(controller); return () => h(DataTable.Provider, null, { default: () => h(DataTable.Root, { asChild: true }, { default: () => [h('table'), h('table')] }) }) } })
  app.config.warnHandler = () => {}
  await assert.rejects(() => renderToString(app), /requires exactly one element child/)
})

test('Vue useColumnFilter reads and writes one filter descriptor, and onQueryChange names the reason', () => {
  const changes = []
  const controller = useDataTable({ source, onQueryChange: (query, details) => changes.push([query.filters.length, query.sort.length, details.reason]) })
  const filterColumns = [{ id: 'name', capabilities: ['sort', 'filter'] }]
  const request = controller.requestState.value.pendingRequest
  assert.equal(controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns: filterColumns, headers: [] }, removedRowIDs: [] }).ok, true)

  const name = useColumnFilter(controller, { id: 'name-contains', columnID: 'name', predicate: 'contains' })
  assert.equal(name.value, null)
  name.value = 'ada'
  assert.equal(name.value, 'ada')
  assert.deepEqual(controller.getSnapshot().state.query.filters, [
    { id: 'name-contains', scope: 'column', columnID: 'name', predicate: 'contains', value: 'ada', enabled: true },
  ])
  name.value = null
  assert.equal(name.value, null)
  assert.deepEqual(controller.getSnapshot().state.query.filters, [])
  name.value = null
  assert.equal(changes.length, 2, 'removing an absent filter changes nothing')

  const column = useColumnFilter(controller, { columnID: 'name', predicate: 'contains' })
  assert.equal(column.value, null)
  name.value = 'ada'
  assert.equal(column.value, 'ada', 'without an id it stands for the filter the column has')
  column.value = 'eve'
  assert.deepEqual(controller.getSnapshot().state.query.filters.map(({ id, value }) => [id, value]), [['name-contains', 'eve']])
  column.value = null
  assert.deepEqual(controller.getSnapshot().state.query.filters, [])
  column.value = 'bob'
  assert.deepEqual(controller.getSnapshot().state.query.filters.map(({ id }) => id), ['name'], 'a new one takes the id of the column')
  column.value = null
  changes.length = 2

  const search = useColumnFilter(controller, { id: 'search', predicate: 'search' })
  search.value = { text: 'ada', columnIDs: ['name'] }
  assert.equal(controller.getSnapshot().state.query.filters[0].scope, 'global')

  assert.equal(controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' }).ok, true)
  assert.deepEqual(changes.map(([, , reason]) => reason), ['filter', 'filter', 'search', 'sort'])
})

test('Vue Use*Options sortRuleLimit bounds the rules a sort gesture appends on every profile', async () => {
  const { useDataGrid } = await import('../.verification-dist/tabular/data-grid.js')
  const { useDataTreeGrid } = await import('../.verification-dist/tabular/data-tree-grid.js')
  const sortColumns = ['a', 'b', 'c'].map((id) => ({ id, capabilities: ['sort'] }))
  for (const use of [useDataTable, useDataGrid, useDataTreeGrid]) {
    const controller = use({ source, sortRuleLimit: 2 })
    const request = controller.requestState.value.pendingRequest
    assert.equal(controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns: sortColumns, headers: [] }, removedRowIDs: [] }).ok, true)
    controller.dispatch({ type: 'toggle-column-sort', columnID: 'a', mode: 'replace' })
    controller.dispatch({ type: 'toggle-column-sort', columnID: 'b', mode: 'append' })
    controller.dispatch({ type: 'toggle-column-sort', columnID: 'c', mode: 'append' })
    const state = controller.getSnapshot().state ?? controller.getSnapshot().tabular.state
    assert.deepEqual(state.query.sort.map((rule) => rule.columnID), ['a', 'c'], 'the latest gesture wins over the lowest-priority rule')
  }
})

test('Vue DataTable SortTrigger has no comparator prop and FilterControl forwards its conversion props', async () => {
  const controller = useDataTable({ source })
  const DataTable = createDataTableComponents(controller)
  assert.equal('comparator' in DataTable.SortTrigger.props, false)
  for (const prop of ['parse', 'format', 'debounce']) assert.equal(prop in DataTable.FilterControl.props, true)
})

test('Vue DataTable rejects controlled/default ownership conflicts atomically', () => {
  assert.throws(() => useDataTable({ source, query: { value: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] } }, defaultQuery: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] } }), /mutually exclusive/)
})

test('Vue DataTable resolves the nearest nested Provider', async () => {
  let nearest; let inner
  const Probe = { setup() { nearest = useDataTableContext().controller; return () => null } }
  const app = createSSRApp({ setup() { const outer = useDataTable({ source }); inner = useDataTable({ source }); const OuterTable = createDataTableComponents(outer); const InnerTable = createDataTableComponents(inner); return () => h(OuterTable.Provider, null, { default: () => h(InnerTable.Provider, null, { default: () => h(InnerTable.Root, null, () => h(Probe)) }) }) } })
  await renderToString(app); assert.equal(nearest, inner)
})
