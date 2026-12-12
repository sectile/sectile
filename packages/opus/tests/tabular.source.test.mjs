import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  DataGrid, DataTable, createTableData, createDataTableComponents, createDataGridComponents, createDataTreeGridComponents,
  createInitialTabularView, createTabularSource, useDataTable, useDataGrid, useDataTreeGrid,
  TabularGroupPath, createClientTabularResolver, createTabularAggregations, createTabularGroupings,
} from '@sectile/opus'

const request = {
  protocolVersion: 1,
  requestID: 3,
  queryRevision: 2,
  sourceGeneration: 1,
  expansionRevision: 4,
  columnSchemaRevision: 5,
  access: { kind: 'page', page: 1, itemsPerPage: 4 },
}
const columns = [{ id: 'name' }]
const rows = [
  { kind: 'group', id: 'team', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'Team' } },
  { kind: 'leaf', id: 'person', parentGroupID: 'team', depth: 1, cells: { name: 'Ada' } },
]
const context = { signal: new AbortController().signal }

test('a synchronous source preserves request identity and counts group and leaf rows correctly', () => {
  const source = createTabularSource({ columns, source: { read: () => ({ rows }) } })
  assert.deepEqual(source(request, context), {
    protocolVersion: 1,
    requestID: 3,
    queryRevision: 2,
    sourceGeneration: 1,
    expansionRevision: 4,
    viewRevision: 3,
    access: { kind: 'page', page: 1, itemsPerPage: 4 },
    rows,
    columnSchema: { revision: 5, columns, headers: [] },
    matchingLeafCount: { kind: 'known', value: 1 },
    visibleRowCount: { kind: 'known', value: 2 },
    removedRowIDs: [],
  })
})

test('an asynchronous source forwards requests and supports counts larger than the loaded page', async () => {
  const source = createTabularSource({
    columns,
    source: {
      async read(input, { signal }) {
        assert.equal(input, request)
        assert.equal(signal, context.signal)
        return { rows, matchingLeafCount: 'unknown', visibleRowCount: 16, removedRowIDs: ['former'] }
      },
    },
  })
  const result = await source(request, context)
  assert.deepEqual(result.matchingLeafCount, { kind: 'unknown' })
  assert.deepEqual(result.visibleRowCount, { kind: 'known', value: 16 })
  assert.deepEqual(result.removedRowIDs, ['former'])
})

test('local tables and grids render the first page and custom cells on the server', async () => {
  const data = createTableData({
    columns: [{ id: 'name', label: 'Name' }],
    rows: [
      { id: 'ada', cells: { name: 'Ada' } },
      { id: 'grace', cells: { name: 'Grace' } },
    ],
  })
  for (const component of [DataTable, DataGrid]) {
    const app = createSSRApp({
      render: () => h(component, { data, label: 'People', pageSize: 1 }, {
        cell: ({ value }) => h('strong', value),
      }),
    })
    const html = await renderToString(app)
    assert.match(html, /<strong>Ada<\/strong>/)
    assert.doesNotMatch(html, /Grace/)
  }
})

test('the styled tree grid projects a remote group aggregate through Sectile', async () => {
  const html = await renderToString(createSSRApp({
    setup() {
      const tree = useDataTreeGrid({ defaultRowSelection: { kind: 'explicit-rows', rowIDs: ['outside', 'inside'] } })
      const Grid = createDataTreeGridComponents(tree)
      const { sourceGeneration, matchRevision, rowSelectionRevision } = tree.getSnapshot().tabular.state
      const membershipRevision = 1
      tree.dispatch({ type: 'sync-group-membership-revision', sourceGeneration, matchRevision, membershipRevision })
      const target = { kind: 'group-leaves', groupID: 'team' }
      const groupSelection = {
        scope: { groupID: target.groupID, sourceGeneration, matchRevision, rowSelectionRevision, membershipRevision },
        totalLeafCount: 2,
        selectedLeafCount: 1,
      }
      return () => h(Grid.Provider, null, () => h(Grid.Root, null, () => [
        h(Grid.BulkSelectionControl, { id: 'current-group', target, groupSelection }),
        h(Grid.BulkSelectionControl, { id: 'pending-group', target, groupSelection: null }),
      ]))
    },
  }))

  const control = id => html.match(new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>`))?.[0]
  assert.match(control('current-group'), /aria-checked="mixed"/)
  assert.match(control('pending-group'), /aria-disabled="true"/)
})

test("table and grid parts cannot operate on another controller's provider", async () => {
  for (const [create, use] of [
    [createDataTableComponents, useDataTable], [createDataGridComponents, useDataGrid], [createDataTreeGridComponents, useDataTreeGrid],
  ]) {
    const warnings = []
    async function render(mismatched) {
      const app = createSSRApp({
        setup() {
          const controller = use({})
          const owner = create(controller)
          const other = create(use({}))
          assert.equal(create(controller), owner)
          const child = mismatched ? other : owner
          return () => h(owner.Provider, null, () => h(owner.Root, null, () => h(child.Header, null, () => 'Header')))
        },
      })
      app.config.warnHandler = message => warnings.push(message)
      return renderToString(app)
    }
    assert.match(await render(false), /Header/)
    assert.deepEqual(warnings, [])
    await assert.rejects(render(true), /Header requires its matching Data(?:Table|Grid|TreeGrid)\.Provider/)
    assert.ok(warnings.length > 0)
    assert.ok(warnings.every(message => message.startsWith('Unhandled error during execution of setup function')))
  }
})

test('a source result is a promise only by a callable then', async () => {
  const synchronous = createTabularSource({ columns, source: { read: () => ({ rows, then: 'not a function' }) } })(request, context)
  assert.equal(typeof synchronous.then, 'undefined')
  assert.equal(synchronous.rows, rows)
  const promised = createTabularSource({ columns, source: { read: () => Promise.resolve({ rows }) } })(request, context)
  assert.equal(typeof promised.then, 'function')
  assert.equal((await promised).rows, rows)
})

test('the styled body shows loading and empty rows and the root projects the status on the server', async () => {
  const render = async (view) => renderToString(createSSRApp({
    setup() {
      const table = useDataTable({
        source: () => new Promise(() => {}),
        defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 4, visibleRowCount: null, pagination: null },
        ...(view === undefined ? {} : { initialView: view }),
      })
      const Table = createDataTableComponents(table)
      return () => h(Table.Provider, null, () => h(Table.Root, { 'aria-label': 'People' }, () => [
        h(Table.Header, null, () => h(Table.HeaderRow, null, () => h(Table.ColumnHeader, { column: 'name' }, () => 'Name'))),
        h(Table.Body, null, { default: ({ row }) => h(Table.Cell, { column: 'name' }, () => row.cells.name) }),
      ]))
    },
  }))

  const loading = await render()
  assert.match(loading, /data-state="loading-initial"/)
  assert.match(loading, /aria-busy="true"/)
  assert.match(loading, /data-opus-tabular-status="loading"[^>]*><td[^>]*colspan="1000"[^>]*><div[^>]*>Loading…/)

  const empty = await render(createInitialTabularView({
    access: request.access, schema: { columns }, result: { rows: [] },
  }))
  assert.match(empty, /data-state="empty-no-data"/)
  assert.doesNotMatch(empty, /aria-busy/)
  assert.match(empty, /data-opus-tabular-status="empty-no-data"[^>]*><td[^>]*><div[^>]*>No data\./)
})

test('the client resolver groups and sums in Tabular and the group path lists the grouped columns', async () => {
  const sales = [
    { id: 'a', region: 'east', amount: 5 },
    { id: 'b', region: 'east', amount: 7 },
    { id: 'c', region: 'west', amount: 3 },
  ]
  const resolve = createClientTabularResolver({
    records: sales,
    columnSchema: { revision: 0, headers: [], columns: [{ id: 'region', capabilities: ['group'] }, { id: 'amount', capabilities: ['aggregate'] }] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: { grouping: createTabularGroupings(), aggregation: createTabularAggregations() },
  })
  // The first view of a new controller carries the schema its default query needs; it must come before later generations.
  const first = resolve.initialView({
    access: { kind: 'page', page: 1, itemsPerPage: 10, cursor: null },
    query: { sort: [], filters: [], pivots: [], groups: [{ id: 'region', columnID: 'region', policy: 'equals' }], aggregates: [] },
  })
  assert.deepEqual(first.rows.map((row) => row.id), ['group/region=east', 'group/region=west'])
  assert.deepEqual(first.columnSchema.columns.map((column) => column.id), ['region', 'amount'])
  const response = resolve({
    ...request,
    query: {
      sort: [], filters: [], pivots: [],
      groups: [{ id: 'region', columnID: 'region', policy: 'equals' }],
      aggregates: [{ id: 'sum', columnID: 'amount', policy: 'sum' }],
    },
    expansion: [],
    access: { kind: 'page', page: 1, itemsPerPage: 10 },
  })
  assert.equal(response.viewRevision, request.requestID)
  assert.deepEqual(response.rows.map((row) => [row.id, row.cells.amount]), [['group/region=east', 12], ['group/region=west', 3]])

  const html = await renderToString(createSSRApp({
    render: () => h(TabularGroupPath, { groups: [{ columnID: 'region' }], controller: { dispatch() {} }, labels: { region: 'Region' } }),
  }))
  assert.match(html, /<ol[^>]*class="opus-tabular-group-path"/)
  assert.match(html, /Region/)
})
