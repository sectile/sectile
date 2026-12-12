import { createApp, h } from 'vue'
import { createTabularCSVExportAdapter } from '@sectile/tabular/interchange'
import { useDataGrid, createDataGridComponents, exportDataGrid } from '../../.verification-dist/tabular/data-grid.js'

// A grid with a cell range and the clipboard bound, plus controls that export it and report what each gesture did.
const columns = [
  { id: 'name', label: 'Name', capabilities: ['edit'] },
  { id: 'qty', label: 'Qty', capabilities: ['edit'] },
  { id: 'note', label: 'Note', capabilities: ['edit'] },
]
const records = [
  { id: 'r1', cells: { name: 'Alpha', qty: 1, note: 'first' } },
  { id: 'r2', cells: { name: '=SUM(A1)', qty: 2, note: 'formula, "quoted"' } },
  { id: 'r3', cells: { name: 'Gamma', qty: 3, note: 'third' } },
  { id: 'r4', cells: { name: 'Delta', qty: 4, note: 'fourth' } },
]
const respond = (request) => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: records.length }, visibleRowCount: { kind: 'known', value: records.length },
  rows: records.map((record) => ({ kind: 'leaf', id: record.id, cells: { ...record.cells } })),
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

const style = document.createElement('style')
style.textContent = `
  body { font: 14px system-ui, sans-serif; margin: 16px }
  [data-part="header-row"], [data-part="row"] { display: flex }
  [data-part="cell"], [data-part="column-header"] { box-sizing: border-box; width: 150px; padding: 6px 8px; border: 1px solid #bbb; margin: -1px 0 0 -1px }
  [data-part="cell"]:focus { outline: 2px solid #06c; outline-offset: -2px }
  [data-part="cell"][data-in-range] { background: #cfe3ff }
  pre { background: #f4f4f4; padding: 8px; min-height: 2em }`
document.head.append(style)

const log = { copies: [], pastes: [], errors: [], ranges: [], exports: [] }
globalThis.__interchange = log
const out = (id) => document.getElementById(id)
const show = () => { out('log').textContent = JSON.stringify({ copies: log.copies, pastes: log.pastes, errors: log.errors.map(String), range: log.ranges.at(-1) ?? null }, null, 1) }

let controller
const app = createApp({
  setup() {
    controller = useDataGrid({
      cellSelection: true,
      selectionMode: 'none',
      source: respond,
      commitValue: async (request) => { log.commits = [...(log.commits ?? []), request.changes.map((change) => [change.cell.rowID, change.cell.columnID, change.value])] },
      onCellRangeChange: (range) => { log.ranges.push(range); show() },
    })
    globalThis.__controller = controller
    const DataGrid = createDataGridComponents(controller)
    const clipboard = {
      onCopy: (result) => { log.copies.push(result); show() },
      onPaste: (result) => { log.pastes.push(result); show() },
      onError: (failure) => { log.errors.push(`${failure.phase}: ${failure.error?.code ?? failure.error?.message ?? failure.error}`); show() },
    }
    return () => h(DataGrid.Provider, null, { default: () => h(DataGrid.Root, { 'aria-label': 'Orders', clipboard }, { default: () => [
      h(DataGrid.Header, null, { default: () => h(DataGrid.HeaderRow, null, { default: () => columns.map((column) => h(DataGrid.ColumnHeader, { key: column.id, column: column.id }, () => column.label)) }) }),
      h(DataGrid.Body, null, { default: ({ row }) => columns.map((column) => h(DataGrid.Cell, { key: column.id, column: column.id }, () => String(row.cells[column.id]))) }),
    ] }) })
  },
})

const host = document.getElementById('grid-host')
app.mount(host)

async function runExport(scope) {
  const result = await exportDataGrid(controller, createTabularCSVExportAdapter(), { scope })
  log.exports.push(result.ok ? result.value.text : String(result.error?.code))
  out('csv').textContent = result.ok ? result.value.text : `failed: ${result.error?.code}`
  return result
}
out('export-view').addEventListener('click', () => { void runExport('view') })
out('export-all').addEventListener('click', () => { void runExport('all-matching') })
globalThis.__ready = true
