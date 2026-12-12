import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { useDataGrid, createDataGridComponents } from '../.verification-dist/tabular/data-grid.js'

const columns = [{ id: 'name', capabilities: ['edit'] }]
const source = async (request) => ({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 0 }, rows: [], columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })

test('Vue DataGrid exposes only the bound grid component namespace', () => {
  const components = createDataGridComponents(useDataGrid({ source }))
  assert.deepEqual(Object.keys(components).sort(), [
    'Body', 'BulkSelectionControl', 'Cell', 'ColumnHeader', 'ColumnResizeHandle',
    'DetailCell', 'DetailDisclosure', 'DetailRow',
    'Editor', 'EditorError', 'FilterControl', 'Header', 'HeaderRow', 'Provider', 'Root', 'Row',
    'RowSelectionControl', 'SortTrigger',
  ])
})

test('Vue DataGrid renders an open detail row with ARIA indexes, a disclosure and a spanning cell', async () => {
  const app = createSSRApp({ setup() {
    const controller = useDataGrid({ source, defaultDetailExpansion: ['r1'] })
    const DataGrid = createDataGridComponents(controller)
    accept(controller, [{ kind: 'leaf', id: 'r1', cells: { name: 'Ada' } }, { kind: 'leaf', id: 'r2', cells: { name: 'Bo' } }])
    return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, null, { default: () => h(DataGrid.Body, null, {
      default: ({ row }) => [h(DataGrid.DetailDisclosure, null, () => 'Toggle'), h(DataGrid.Cell, { column: 'name' }, () => row.cells.name)],
      detail: ({ row }) => h('p', null, `Detail of ${row.id}`),
    }) }) })
  } })
  const html = await renderToString(app)
  assert.match(html, /aria-rowcount="4"/)
  assert.match(html, /data-part="detail-row"[^>]*>/)
  assert.match(html, /Detail of r1/)
  assert.doesNotMatch(html, /Detail of r2/)
  // The disclosure of the open row is expanded and controls the detail row; the other is collapsed.
  assert.match(html, /aria-expanded="true"/)
  assert.match(html, /aria-expanded="false"/)
  const detail = /<div[^>]*data-part="detail-row"[^>]*>/.exec(html)?.[0] ?? ''
  const id = /id="([^"]+)"/.exec(detail)?.[1]
  assert.ok(id)
  assert.match(html, new RegExp(`aria-controls="${id}"`))
  assert.match(detail, /aria-rowindex="3"/)
  assert.doesNotMatch(detail, /aria-expanded/)
})

test('Vue DataGrid owns ARIA grid composition without a repeated controller prop', async () => {
  const app = createSSRApp({ setup() { const controller = useDataGrid({ source }); const DataGrid = createDataGridComponents(controller); accept(controller, [{ kind: 'leaf', id: 'r1', cells: { name: 'Ada' } }]); return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, null, { default: () => [h(DataGrid.Header, null, () => h(DataGrid.HeaderRow, null, () => h(DataGrid.ColumnHeader, { column: 'name' }, () => 'Name'))), h(DataGrid.Body, null, { default: ({ row }) => h(DataGrid.Cell, { column: 'name' }, () => row.cells.name) })] }) }) } })
  const html = await renderToString(app)
  assert.match(html, /role="grid"/)
  assert.match(html, /role="rowgroup"/)
  assert.match(html, /role="columnheader"/)
  assert.match(html, /role="gridcell"/)
  assert.match(html, /data-row-id="r1"/)
})

function accept(controller, rows) {
  const request = controller.requestState.value.pendingRequest
  assert.notEqual(request, null)
  const result = controller.synchronizeView({ ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: rows.length }, visibleRowCount: { kind: 'known', value: rows.length }, rows, columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [] })
  assert.equal(result.ok, true)
}

test('Vue DataGrid rejects a hierarchical initial view', () => {
  const request = { protocolVersion: 1, requestID: 1, sourceGeneration: 0, queryRevision: 0, expansionRevision: 0, query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }, expansion: [], access: { kind: 'page', page: 1, itemsPerPage: 25 }, columnSchemaRevision: 0 }
  const initialView = { ...request, viewRevision: 1, matchingLeafCount: { kind: 'known', value: 0 }, visibleRowCount: { kind: 'known', value: 1 }, rows: [{ kind: 'group', id: 'g', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'Group' } }], columnSchema: { revision: 0, columns, headers: [] }, removedRowIDs: [] }
  assert.throws(() => useDataGrid({ source, initialView }), /flat leaf-row views/)
})
