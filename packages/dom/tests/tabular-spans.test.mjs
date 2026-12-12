import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createTabularViewResponse } from '@sectile/tabular/source'
import { createDataTable, getDataTableCellAttributes } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridCellAttributes } from '../.verification-dist/tabular/data-grid.js'

const columns = [
  { id: 'group', rowSpan: { kind: 'equal-adjacent' } },
  { id: 'name', colSpan: { kind: 'policy', policy: 'wide' } },
  { id: 'score' },
]
const spanPolicies = { colSpan: { wide: (row) => (row.id === 'b' ? 2 : 1) } }
const rows = [
  { kind: 'leaf', id: 'a', cells: { group: 'G', name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { group: 'G', name: 'Beta', score: 2 } },
  { kind: 'leaf', id: 'c', cells: { group: 'H', name: 'Gamma', score: 3 } },
]
const ids = ['group', 'name', 'score']
const pendingOf = (connection) => (connection.getSnapshot().tabular ?? connection.getSnapshot()).state.requestState.pendingRequest

function mount(create, options = {}) {
  const window = new Window()
  const { document } = window
  const table = create === createDataTable
  const root = document.createElement(table ? 'table' : 'div')
  document.body.append(root)
  const connection = table
    ? create({ columns, spanPolicies, table: root, ...options })
    : create({ columns, spanPolicies, root, ...options })
  assert.equal(connection.synchronizeView(createTabularViewResponse(pendingOf(connection), { columns, rows })).ok, true)
  const cells = new Map()
  for (const rowID of ['a', 'b', 'c']) {
    const row = document.createElement(table ? 'tr' : 'div')
    root.append(row)
    assert.equal(connection.registerRow(row, { rowID }).ok, true)
    for (const columnID of ids) {
      const element = document.createElement(table ? 'td' : 'div')
      row.append(element)
      assert.equal(connection.registerCell(element, { cell: { rowID, columnID } }).ok, true)
      cells.set(`${rowID}:${columnID}`, element)
    }
  }
  return { connection, cells }
}

const attributes = (element, names) => names.map((name) => element.getAttribute(name))

test('DOM spans DataTable: a merged cell takes native colspan and rowspan and a covered cell leaves the layout', () => {
  const { connection, cells } = mount(createDataTable)
  assert.deepEqual(attributes(cells.get('a:group'), ['rowspan', 'colspan', 'hidden']), ['2', null, null])
  assert.deepEqual(attributes(cells.get('b:group'), ['rowspan', 'colspan', 'hidden']), [null, null, ''])
  assert.deepEqual(attributes(cells.get('b:name'), ['rowspan', 'colspan', 'hidden']), [null, '2', null])
  assert.deepEqual(attributes(cells.get('b:score'), ['rowspan', 'colspan', 'hidden']), [null, null, ''])
  assert.deepEqual(attributes(cells.get('c:group'), ['rowspan', 'colspan', 'hidden']), [null, null, null])
  assert.equal(cells.get('b:name').style.getPropertyValue('inline-size').startsWith('calc('), true, 'a column-spanned cell is as wide as its columns')
  const server = getDataTableCellAttributes(connection.getSnapshot(), { cell: { rowID: 'b', columnID: 'name' }, spans: connection.getProjection().spans })
  assert.deepEqual([server['colspan'], server['rowspan'], server['hidden']], ['2', undefined, undefined])
  connection.disconnect()
})

test('DOM spans DataGrid: visual semantics keeps every cell and draws the span from data attributes', () => {
  const { connection, cells } = mount(createDataGrid)
  const names = ['aria-rowindex', 'aria-colindex', 'aria-rowspan', 'aria-colspan', 'data-row-span', 'data-column-span', 'data-covered', 'aria-readonly']
  // The column header row takes aria-rowindex 1.
  assert.deepEqual(attributes(cells.get('a:group'), names), ['2', '1', null, null, '2', null, null, 'true'])
  assert.deepEqual(attributes(cells.get('b:group'), names), ['3', '1', null, null, null, null, 'row', 'true'])
  assert.deepEqual(attributes(cells.get('b:name'), names).slice(0, 7), ['3', '2', null, null, null, '2', null])
  assert.deepEqual(attributes(cells.get('b:score'), names).slice(0, 7), ['3', '3', null, null, null, null, 'column'])
  assert.equal(cells.get('b:score').getAttribute('tabindex'), '-1', 'a covered cell is never a Tab stop')
  connection.disconnect()
})

test('DOM spans DataGrid: merged semantics states the span with ARIA on the owner and the cursor rests on the owner', () => {
  const { connection, cells } = mount(createDataGrid, { spanSemantics: 'merged' })
  assert.deepEqual(attributes(cells.get('a:group'), ['aria-rowspan', 'aria-colspan']), ['2', null])
  assert.deepEqual(attributes(cells.get('b:name'), ['aria-rowspan', 'aria-colspan']), [null, '2'])
  assert.deepEqual(attributes(cells.get('b:score'), ['aria-rowindex', 'aria-colindex', 'data-covered']), ['3', '3', 'column'])
  assert.equal(cells.get('b:name').style.getPropertyValue('margin-inline-start').startsWith('calc('), true, 'the cell after an omitted row-covered cell skips its room')
  assert.equal(cells.get('a:name').style.getPropertyValue('margin-inline-start'), '', 'the owner row has nothing to skip')
  assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'b', columnID: 'score' } }) !== undefined, true)
  const snapshot = connection.getSnapshot()
  assert.deepEqual(snapshot.cursor.current, { rowID: 'b', columnID: 'name' })
  const owner = getTabularGridCellAttributes({ profile: 'data-grid', snapshot, projection: connection.getProjection() }, { cell: { rowID: 'b', columnID: 'name' } })
  assert.equal(owner['tabindex'], 0)
  assert.equal(owner['aria-colspan'], '2')
  connection.disconnect()
})

test('DOM spans: a grid without a span declaration writes no span attribute', () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const plain = [{ id: 'a' }, { id: 'b' }]
  const connection = createDataGrid({ columns: plain, root })
  assert.equal(connection.synchronizeView(createTabularViewResponse(pendingOf(connection), { columns: plain, rows: [{ kind: 'leaf', id: 'r', cells: { a: 1, b: 2 } }] })).ok, true)
  const element = window.document.createElement('div')
  root.append(element)
  assert.equal(connection.registerCell(element, { cell: { rowID: 'r', columnID: 'a' } }).ok, true)
  for (const name of ['aria-rowspan', 'aria-colspan', 'data-row-span', 'data-column-span', 'data-covered']) assert.equal(element.hasAttribute(name), false)
  connection.disconnect()
})
