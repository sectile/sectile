import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  TabularCheckboxEditor, TabularDateEditor, TabularNumberEditor, TabularSelectEditor, TabularTextEditor,
  createDataGridComponents, createDataTreeGridComponents, useDataGrid, useDataTreeGrid,
} from '@sectile/opus'

const columns = [
  { id: 'name', capabilities: ['edit'] },
  { id: 'score', capabilities: ['edit'] },
  { id: 'due', capabilities: ['edit'] },
  { id: 'status', capabilities: ['edit'] },
  { id: 'done', capabilities: ['edit'] },
]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1, due: '2026-01-02', status: 'open', done: false } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

function render(use, create, editor, props) {
  return renderToString(createSSRApp({
    setup() {
      const grid = use({ source: response })
      const pending = grid.getSnapshot().tabular.state.requestState.pendingRequest
      assert.equal(grid.synchronizeView(response(pending)).ok, true)
      const Grid = create(grid)
      return () => h(Grid.Provider, null, () => h(Grid.Root, { 'aria-label': 'Tasks' }, () => h(Grid.Body, null, {
        default: () => h(Grid.Cell, { column: props.column, rowID: 'a' }, () => h(editor, props)),
      })))
    },
  }))
}

test('the Opus editors render their native control and the error part inside a grid cell', async () => {
  const html = await render(useDataGrid, createDataGridComponents, TabularTextEditor, { column: 'name', 'aria-label': 'Name' })
  assert.match(html, /<input[^>]*class="opus-tabular-editor"[^>]*type="text"/)
  assert.match(html, /data-part="editor-error"/)

  const number = await render(useDataGrid, createDataGridComponents, TabularNumberEditor, { column: 'score', min: 0, max: 10 })
  // Numbers and dates are text-like inputs that Sectile parses, never the browser's spinner or calendar.
  assert.match(number, /<input[^>]*class="opus-tabular-editor opus-tabular-editor--number"[^>]*type="text"[^>]*inputmode="decimal"/)
  assert.doesNotMatch(number, /type="number"/)

  const date = await render(useDataGrid, createDataGridComponents, TabularDateEditor, { column: 'due' })
  assert.match(date, /<input[^>]*class="opus-tabular-editor opus-tabular-editor--date"[^>]*type="text"/)
  assert.match(date, /class="[^"]*opus-tabular-editor__picker/)
  assert.doesNotMatch(date, /type="date"/)

  const select = await render(useDataGrid, createDataGridComponents, TabularSelectEditor, { column: 'status', options: [{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }] })
  assert.match(select, /<select[^>]*class="opus-tabular-editor opus-tabular-editor--select"/)
  assert.match(select, /<option value="open"[^>]*>\s*Open\s*<\/option>/)

  const checkbox = await render(useDataTreeGrid, createDataTreeGridComponents, TabularCheckboxEditor, { column: 'done' })
  assert.match(checkbox, /<input[^>]*type="checkbox"/)
})

test('a grid editor is not a tab stop, because the grid cursor moves focus into it', async () => {
  const text = await render(useDataGrid, createDataGridComponents, TabularTextEditor, { column: 'name', 'aria-label': 'Name' })
  assert.match(text, /<input[^>]*class="opus-tabular-editor"[^>]*tabindex="-1"/)
  const checkbox = await render(useDataTreeGrid, createDataTreeGridComponents, TabularCheckboxEditor, { column: 'done' })
  assert.match(checkbox, /<input[^>]*type="checkbox"[^>]*tabindex="-1"/)
})

test('an Opus editor outside a grid Provider reports its misuse', async () => {
  await assert.rejects(renderToString(createSSRApp({ render: () => h(TabularTextEditor, { column: 'name' }) })), /must be used inside a DataTable, DataGrid or DataTreeGrid Provider/)
})
