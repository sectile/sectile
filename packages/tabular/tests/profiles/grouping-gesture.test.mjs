import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataTreeGrid } from '../../.verification-dist/profiles/data-tree-grid.js'
import { createTabularAggregations, createTabularComparators, createTabularGroupings, createTabularPredicates } from '../../.verification-dist/policies.js'
import { createClientTabularSource, resolveClientTabularRequest } from '../../.verification-dist/source/source.js'

const records = [
  { id: 'r1', region: 'east', team: 'a', amount: 10, due: '2026-01-05' },
  { id: 'r2', region: 'east', team: 'b', amount: 20, due: '2026-01-02' },
  { id: 'r3', region: 'west', team: 'a', amount: 5, due: '2026-02-01' },
  { id: 'r4', region: 'west', team: 'a', amount: 7, due: '2026-02-03' },
  { id: 'r5', region: 'east', team: 'a', amount: 1, due: '2026-01-09' },
]
const columns = [
  { id: 'region', capabilities: ['group'] },
  { id: 'team', capabilities: ['group'], groupPolicy: 'equals' },
  { id: 'amount', capabilities: ['aggregate'] },
  { id: 'due', capabilities: ['aggregate'] },
]
const policies = {
  comparators: createTabularComparators(),
  predicates: createTabularPredicates(),
  grouping: createTabularGroupings(),
  aggregation: createTabularAggregations(),
}
const page = { kind: 'page', page: 1, itemsPerPage: 50, visibleRowCount: null, pagination: null }

function sourceFor() {
  return createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies,
  })
}

function treeGrid(options = {}) {
  const controller = createDataTreeGrid({ columns, initialValues: { accessState: page }, ...options })
  const source = sourceFor()
  const settle = () => {
    const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
    if (request === null) return
    const response = resolveClientTabularRequest(source, request)
    assert.equal(response.ok, true, JSON.stringify(response))
    assert.equal(controller.synchronizeView(response.value).ok, true)
  }
  settle()
  return { controller, settle }
}

const sums = [{ id: 'sum-amount', columnID: 'amount', policy: 'sum' }]

test('GRP-01: toggle-column-group groups by the column, nests a second one, and ungroups on the next gesture', () => {
  const { controller, settle } = treeGrid()
  const dispatch = (event) => { const result = controller.dispatch(event); assert.equal(result.ok, true, JSON.stringify(result)); settle() }
  dispatch({ type: 'toggle-column-group', columnID: 'region' })
  assert.deepEqual(controller.getSnapshot().tabular.state.query.groups, [{ id: 'region', columnID: 'region', policy: 'equals' }])
  assert.deepEqual(controller.getProjection().rows.map((row) => row.row.kind), ['group', 'group'])
  dispatch({ type: 'toggle-column-group', columnID: 'team' })
  assert.deepEqual(controller.getSnapshot().tabular.state.query.groups.map((group) => group.columnID), ['region', 'team'])
  dispatch({ type: 'toggle-column-group', columnID: 'region' })
  assert.deepEqual(controller.getSnapshot().tabular.state.query.groups.map((group) => group.columnID), ['team'])
  dispatch({ type: 'toggle-column-group', columnID: 'team' })
  assert.deepEqual(controller.getSnapshot().tabular.state.query.groups, [])
  assert.deepEqual(controller.getProjection().rows.map((row) => row.row.kind), ['leaf', 'leaf', 'leaf', 'leaf', 'leaf'])
  controller.dispose()
})

test('GRP-02: the gesture reports the group reason, advances the match revision and honors the capability', () => {
  const reasons = []
  const { controller } = treeGrid({ onQueryChange: (_query, details) => reasons.push(details.reason) })
  const before = controller.getSnapshot().tabular.state
  assert.equal(controller.dispatch({ type: 'toggle-column-group', columnID: 'region' }).ok, true)
  const after = controller.getSnapshot().tabular.state
  assert.deepEqual(reasons, ['group'])
  assert.equal(after.matchRevision, before.matchRevision + 1)
  assert.equal(after.requestState.kind, 'pending')
  const denied = controller.dispatch({ type: 'toggle-column-group', columnID: 'amount' })
  assert.equal(denied.ok, false)
  assert.equal(denied.error.code, 'missing-column-capability')
  const unknown = controller.dispatch({ type: 'toggle-column-group', columnID: 'nope' })
  assert.equal(unknown.ok, false)
  controller.dispose()
})

test('GRP-03: the column groupPolicy names the descriptor policy, and a table takes the gesture too', () => {
  const custom = [{ id: 'region', capabilities: ['group'], groupPolicy: 'by-initial' }]
  const table = createDataTable({ columns: custom, initialValues: { accessState: page } })
  assert.equal(table.dispatch({ type: 'toggle-column-group', columnID: 'region' }).ok, true)
  assert.deepEqual(table.getSnapshot().state.query.groups, [{ id: 'region', columnID: 'region', policy: 'by-initial' }])
  table.dispose()
})

test('GRP-04: built-in grouping gives every group a path ID, so the same value under two parents is two groups', () => {
  const response = resolveClientTabularRequest(sourceFor(), {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 1,
    query: {
      sort: [],
      filters: [],
      groups: [{ id: 'region', columnID: 'region', policy: 'equals' }, { id: 'team', columnID: 'team', policy: 'equals' }],
      aggregates: [],
      pivots: [],
    },
    expansion: ['group/region=east', 'group/region=west'],
    access: { kind: 'page', page: 1, itemsPerPage: 50, cursor: null },
    columnSchemaRevision: 0,
  })
  assert.equal(response.ok, true, JSON.stringify(response))
  assert.deepEqual(response.value.rows.map((row) => row.id), [
    'group/region=east', 'group/region=east/team=a', 'group/region=east/team=b',
    'group/region=west', 'group/region=west/team=a',
  ])
  assert.deepEqual(response.value.rows.map((row) => row.parentGroupID), [null, 'group/region=east', 'group/region=east', null, 'group/region=west'])
  assert.equal(new Set(response.value.rows.map((row) => row.id)).size, 5)
})

test('GRP-05: aggregates fill the group row cells and agree with the data at every level', () => {
  const aggregates = [
    { id: 'sum', columnID: 'amount', policy: 'sum' },
    { id: 'first', columnID: 'due', policy: 'min' },
  ]
  const response = resolveClientTabularRequest(sourceFor(), {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 1,
    query: {
      sort: [],
      filters: [],
      groups: [{ id: 'region', columnID: 'region', policy: 'equals' }, { id: 'team', columnID: 'team', policy: 'equals' }],
      aggregates,
      pivots: [],
    },
    expansion: ['group/region=east'],
    access: { kind: 'page', page: 1, itemsPerPage: 50, cursor: null },
    columnSchemaRevision: 0,
  })
  assert.equal(response.ok, true, JSON.stringify(response))
  const byID = new Map(response.value.rows.map((row) => [row.id, row]))
  assert.deepEqual(byID.get('group/region=east').cells, { region: 'east', team: null, amount: 31, due: '2026-01-02' })
  assert.deepEqual(byID.get('group/region=west').cells, { region: 'west', team: null, amount: 12, due: '2026-02-01' })
  assert.equal(byID.get('group/region=east/team=a').cells.amount, 11)
  assert.equal(byID.get('group/region=east/team=b').cells.amount, 20)
  const total = [...byID.values()].filter((row) => row.depth === 0).reduce((sum, row) => sum + row.cells.amount, 0)
  assert.equal(total, records.reduce((sum, record) => sum + record.amount, 0))
})

test('GRP-06: built-in aggregations skip non-numbers and return null when nothing is numeric', () => {
  const { sum, average, min, max, count } = createTabularAggregations()
  const rows = [{ v: 4 }, { v: 'x' }, { v: null }, { v: 8 }]
  const get = (row) => row.v
  const descriptor = { id: 'a', columnID: 'v', policy: 'sum' }
  assert.equal(sum(rows, descriptor, get), 12)
  assert.equal(average(rows, descriptor, get), 6)
  assert.equal(min(rows, descriptor, get), 4)
  assert.equal(max(rows, descriptor, get), 8)
  assert.equal(count(rows, descriptor, get), 4)
  const none = [{ v: 'x' }, { v: null }]
  assert.equal(sum(none, descriptor, get), null)
  assert.equal(average(none, descriptor, get), null)
  assert.equal(min([], descriptor, get), null)
  assert.equal(max([{ v: '2026-03-01' }, { v: '2026-01-01' }], descriptor, get), '2026-03-01')
})

test('GRP-07: a group row is never a leaf: it takes no detail and keeps its aggregates visible when collapsed', () => {
  const { controller, settle } = treeGrid({ initialValues: { accessState: page, query: { groups: [{ id: 'region', columnID: 'region', policy: 'equals' }], aggregates: sums } } })
  settle()
  const rows = controller.getProjection().rows
  assert.deepEqual(rows.map((row) => [row.rowID, row.row.cells.amount]), [['group/region=east', 31], ['group/region=west', 12]])
  assert.equal(controller.dispatch({ type: 'set-row-detail-expanded', rowID: 'group/region=east', open: true }).ok, false)
  controller.dispose()
})
