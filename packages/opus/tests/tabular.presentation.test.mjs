import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  DataGrid, DataTable, TabularColumnMenu, TabularCopyButton, TabularExportMenu, TabularFilterPopover, TabularFilterSummary,
  createDataGridComponents, createDataTableComponents, createDataTreeGridComponents, createTableData, useDataGrid, useDataTable, useDataTreeGrid,
} from '@sectile/opus'

const data = createTableData({
  columns: [
    { id: 'name', label: 'Name', pin: 'start' },
    { id: 'team', label: 'Team', filterOptions: [{ value: 'a', label: 'A' }] },
    { id: 'score', label: 'Score', type: 'number' },
    { id: 'note', label: 'Note', sortable: false, overflow: 'ellipsis' },
  ],
  rows: [{ id: 'r1', cells: { name: 'Ann', team: 'a', score: 3, note: 'x' } }],
})

const columns = [{ id: 'name', capabilities: ['sort', 'filter'] }, { id: 'score', capabilities: ['sort', 'filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

function withTable(events, render) {
  return renderToString(createSSRApp({
    setup() {
      const table = useDataTable({ source: response })
      const pending = table.getSnapshot().state.requestState.pendingRequest
      assert.equal(table.synchronizeView(response(pending)).ok, true)
      for (const event of events) table.dispatch(event)
      return () => render(table)
    },
  }))
}

const filter = (id, columnID, predicate, value) => ({ type: 'set-filter', filter: { id, scope: 'column', columnID, predicate, value } })
const sorts = (...rules) => ({ type: 'set-sort', sort: rules.map(([columnID, direction, comparator = 'text']) => ({ id: columnID, columnID, direction, comparator })) })

test('local data renders sort, filter and menu actions on each header and projects the layout attributes', async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(DataTable, {
      data, label: 'People', filterPopover: TabularFilterPopover, columnMenu: TabularColumnMenu, exportMenu: TabularExportMenu, selectionMode: 'multiple',
      lines: 'grid', density: 'compact', striped: true, framed: false,
    }),
  }))
  assert.match(html, /data-opus-tabular-lines="grid"/)
  assert.match(html, /<div[^>]*data-part="root"[^>]*data-opus-density="compact"|data-opus-density="compact"[^>]*data-part="root"/)
  assert.match(html, /data-opus-tabular-striped/)
  assert.match(html, /data-opus-tabular-framed="false"/)
  assert.match(html, /aria-label="Sort by Name"/)
  assert.match(html, /aria-label="Filter Team"/)
  assert.match(html, /aria-label="Name column options"/)
  assert.doesNotMatch(html, /aria-label="Sort by Note"/, 'a column with sortable false has no sort button')
  assert.match(html, /data-part="bulk-selection-control"/, 'a multiple selection mode has a bulk control')
  assert.match(html, /opus-tabular-export/)
})

test('the layout attributes stay off the root at their defaults', async () => {
  const html = await renderToString(createSSRApp({ render: () => h(DataTable, { data, label: 'People' }) }))
  assert.doesNotMatch(html, /data-opus-(tabular-(lines|striped|framed)|density)/)
})

test('a single selection draws radios and a multiple selection draws checkboxes, in a table and in a grid', async () => {
  const controls = async (component, selectionMode) => {
    const html = await renderToString(createSSRApp({ render: () => h(component, { data, label: 'People', selectionMode }) }))
    return Array.from(html.matchAll(/<input[^>]*data-part="(?:row-)?selection-control"[^>]*>/g), match => /type="(\w+)"/.exec(match[0])?.[1])
  }
  for (const component of [DataTable, DataGrid]) {
    assert.deepEqual(await controls(component, 'single'), ['radio'])
    assert.deepEqual(await controls(component, 'multiple'), ['checkbox'])
  }
})

test('a grid of local data has a copy button only when it is given one', async () => {
  const plain = await renderToString(createSSRApp({ render: () => h(DataGrid, { data, label: 'People' }) }))
  assert.doesNotMatch(plain, /opus-tabular-copy/)
  const copyable = await renderToString(createSSRApp({ render: () => h(DataGrid, { data, label: 'People', copyButton: TabularCopyButton }) }))
  assert.match(copyable, /class="opus-tabular-copy"/)
  assert.match(copyable, /role="status"/)
})

test('the active filter summary lists each filter with a remove button and one clear button', async () => {
  const html = await withTable(
    [filter('name', 'name', 'contains', 'al'), filter('score', 'score', 'between', { min: 1, max: 5 })],
    table => h(TabularFilterSummary, { controller: table, labels: { name: 'Name', score: 'Score' } }),
  )
  assert.match(html, /<ul class="opus-tabular-filter-summary" aria-label="Active filters">/)
  assert.match(html, /aria-label="Name: al, remove filter"/)
  assert.match(html, /Name: al/)
  assert.match(html, /Score: 1 to 5|Score: 1[^<]*5/)
  assert.match(html, /Clear all filters/)
  // A chip each, the unseen button of the filters that do not fit, and the clear button.
  assert.equal((html.match(/<li /g) ?? []).length, 4)
})

test('the summary renders nothing without an active filter', async () => {
  const html = await withTable([], table => h(TabularFilterSummary, { controller: table }))
  assert.doesNotMatch(html, /opus-tabular-filter-summary/)
})

test('a secondary sort names its place for assistive technology and shows the priority', async () => {
  const html = await withTable([sorts(['name', 'ascending'], ['score', 'descending', 'number'])], table => {
    const T = createDataTableComponents(table)
    return h(T.Provider, null, () => h(T.Root, { 'aria-label': 'Rows' }, () => h(T.Header, null, () => h(T.HeaderRow, null, () => [
      h(T.ColumnHeader, { column: 'name' }, () => h(T.SortTrigger, { column: 'name' })),
      h(T.ColumnHeader, { column: 'score' }, () => h(T.SortTrigger, { column: 'score' })),
    ]))))
  })
  assert.match(html, /1st sort, ascending/)
  assert.match(html, /2nd sort, descending/)
  assert.match(html, /opus-tabular-column-action__priority[^>]*>1</)
  assert.match(html, /opus-tabular-column-action__priority[^>]*>2</)
  assert.equal((html.match(/aria-describedby="/g) ?? []).length >= 2, true)
})

test('a single sort shows no priority', async () => {
  const html = await withTable([sorts(['name', 'ascending'])], table => {
    const T = createDataTableComponents(table)
    return h(T.Provider, null, () => h(T.Root, { 'aria-label': 'Rows' }, () => h(T.Header, null, () => h(T.HeaderRow, null, () =>
      h(T.ColumnHeader, { column: 'name' }, () => h(T.SortTrigger, { column: 'name' }))))))
  })
  assert.doesNotMatch(html, /opus-tabular-column-action__priority/)
  assert.doesNotMatch(html, /sort, ascending/)
})

test('the filter popover takes a controller and a column, and its trigger shows when the filter is active', async () => {
  const idle = await withTable([], table => h(TabularFilterPopover, { label: 'Filter name', controller: table, column: 'name' }))
  assert.match(idle, /aria-label="Filter name"/)
  assert.doesNotMatch(idle, /data-active/)
  const active = await withTable([filter('name', 'name', 'contains', 'al')], table => h(TabularFilterPopover, { label: 'Filter name', controller: table, column: 'name' }))
  assert.match(active, /data-active="true"/)
})

test('the export menu renders a trigger and the copy button renders its live region', async () => {
  const menu = await renderToString(createSSRApp({ render: () => h(TabularExportMenu, { exporter: async () => ({ ok: false }) }) }))
  assert.match(menu, /aria-haspopup="menu"/)
  const copy = await renderToString(createSSRApp({
    setup() {
      const grid = useDataGrid({ source: response })
      return () => h(TabularCopyButton, { controller: grid })
    },
  }))
  assert.match(copy, /class="opus-tabular-copy"/)
  assert.match(copy, /<span class="opus-tabular-copy__outcome" role="status">/)
})

/** The Opus attributes of each element of a part, in document order, as `name=value` lists. */
function presentation(html, part) {
  return Array.from(html.matchAll(new RegExp(`<[a-z]+ [^>]*data-part="${part}"[^>]*>`, 'g')), ([tag]) =>
    Array.from(tag.matchAll(/(data-opus-(?:tabular-[a-z]+|tree-column|density))(?:="([^"]*)")?/g), ([, name, value]) => `${name}=${value ?? ''}`))
}

const vueSuites = {
  DataTable: (await import('@sectile/vue/data-table')).createDataTableComponents,
  DataGrid: (await import('@sectile/vue/data-grid')).createDataGridComponents,
  DataTreeGrid: (await import('@sectile/vue/data-tree-grid')).createDataTreeGridComponents,
}

for (const [name, use, create] of [
  ['DataTable', useDataTable, createDataTableComponents],
  ['DataGrid', useDataGrid, createDataGridComponents],
  ['DataTreeGrid', useDataTreeGrid, createDataTreeGridComponents],
]) {
  test(`${name} projects its root props and keeps headers and cells the parts themselves, which carry the presentation attributes`, async () => {
    const cellAttributes = [
      { 'data-opus-tabular-align': 'end', 'data-opus-tabular-numeric': '', 'data-opus-tabular-overflow': 'wrap' },
      { 'data-opus-tabular-align': 'center', 'data-opus-tabular-primary': '', 'data-opus-tree-column': '' },
    ]
    const html = await renderToString(createSSRApp({
      setup() {
        const controller = use({ source: response })
        assert.equal(controller.synchronizeView(response(controller.requestState.value.pendingRequest)).ok, true)
        const T = create(controller)
        // A table renders thousands of headers and cells, so Opus puts no component of its own around one.
        const parts = vueSuites[name](controller)
        assert.equal(T.Cell, parts.Cell)
        assert.equal(T.ColumnHeader, parts.ColumnHeader)
        return () => h(T.Provider, null, () => h(T.Root, { 'aria-label': 'Rows', lines: 'grid', framed: false, density: 'compact', striped: true, overflow: 'wrap' }, () => [
          h(T.Header, null, () => h(T.HeaderRow, null, () => cellAttributes.map((attributes, index) => h(T.ColumnHeader, { key: index, column: index ? 'score' : 'name', ...attributes })))),
          h(T.Body, null, { default: ({ row }) => cellAttributes.map((attributes, index) => h(T.Cell, { key: index, column: index ? 'score' : 'name', ...attributes }, () => row.cells.name)) }),
        ]))
      },
    }))
    const expected = cellAttributes.map(attributes => Object.entries(attributes).map(([key, value]) => `${key}=${value}`))
    assert.deepEqual(presentation(html, 'column-header'), expected)
    assert.deepEqual(presentation(html, 'cell'), expected)
    assert.deepEqual(presentation(html, 'root')[0]?.sort(), [
      'data-opus-density=compact', 'data-opus-tabular-framed=false', 'data-opus-tabular-lines=grid', 'data-opus-tabular-overflow=wrap', 'data-opus-tabular-striped=',
    ])
    assert.doesNotMatch(html, / (lines|framed|density|striped|overflow)=/, 'the root props do not reach the element as attributes of their own')
  })
}
