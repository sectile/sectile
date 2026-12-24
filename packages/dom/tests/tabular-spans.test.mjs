import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createTabularViewResponse } from '@sectile/tabular/source'
import { createDataTable, getDataTableCellAttributes, getDataTableRowAttributes } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridCellAttributes, getTabularGridRootAttributes, getTabularGridRowAttributes } from '../.verification-dist/tabular/data-grid.js'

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

function mount(create, options = {}, data = rows) {
  const window = new Window()
  const { document } = window
  const table = create === createDataTable
  const root = document.createElement(table ? 'table' : 'div')
  document.body.append(root)
  const connection = table
    ? create({ columns, spanPolicies, table: root, ...options })
    : create({ columns, spanPolicies, root, ...options })
  assert.equal(connection.synchronizeView(createTabularViewResponse(pendingOf(connection), { columns, rows: data })).ok, true)
  const cells = new Map()
  for (const { id: rowID } of data) {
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

// Rows a, b and c merge in `group`, row d stands alone.
const grouped = [
  { kind: 'leaf', id: 'a', cells: { group: 'G', name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { group: 'G', name: 'Beta', score: 2 } },
  { kind: 'leaf', id: 'c', cells: { group: 'G', name: 'Gamma', score: 3 } },
  { kind: 'leaf', id: 'd', cells: { group: 'H', name: 'Delta', score: 4 } },
]
const marked = (cells) => ['a', 'b', 'c', 'd'].filter((id) => cells.get(`${id}:group`).parentElement.hasAttribute('data-span-active'))

test('DOM spans DataGrid: the rows of a merged group are marked while the cursor or a selected row is in the group', () => {
  const { connection, cells } = mount(createDataGrid, { selectionMode: 'multiple' }, grouped)
  assert.deepEqual(marked(cells), [], 'a group at rest marks nothing')
  connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'b', columnID: 'name' } })
  assert.deepEqual(marked(cells), ['a', 'b', 'c'], 'the cursor on a covered row marks the owner, the covered rows, and no other row')
  connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'd', columnID: 'name' } })
  assert.deepEqual(marked(cells), [], 'the cursor leaving the group clears it')
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'c' })
  assert.deepEqual(marked(cells), ['a', 'b', 'c'], 'a selected row of the group marks the group')
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'd' })
  assert.deepEqual(marked(cells), ['a', 'b', 'c'], 'a selected row outside the group marks nothing more')
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'c' })
  assert.deepEqual(marked(cells), [], 'deselecting the last selected row of the group clears it')
  connection.disconnect()
})

test('DOM spans DataTable: the rows of a merged group are marked while a row of the group is selected', () => {
  const { connection, cells } = mount(createDataTable, { selectionMode: 'multiple' }, grouped)
  assert.deepEqual(marked(cells), [])
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'b' })
  assert.deepEqual(marked(cells), ['a', 'b', 'c'])
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => cells.get(`${id}:group`).parentElement.hasAttribute('data-selected')), [false, true, false, false], 'a native table row states its selection, which has no aria-selected')
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'd' })
  assert.deepEqual(marked(cells), ['a', 'b', 'c'])
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'b' })
  assert.deepEqual(marked(cells), [])
  connection.disconnect()
})

test('DOM DataGrid: server rendering states the column layout a client writes once it mounts', () => {
  const grid = mount(createDataGrid, { spanSemantics: 'merged' })
  const context = { profile: 'data-grid', snapshot: grid.connection.getSnapshot(), projection: grid.connection.getProjection() }
  const root = getTabularGridRootAttributes(context)
  assert.equal(root['data-column-sizing'], '', 'a grid with columns that share the row states that it is sized')
  assert.equal(root.style.includes('--sectile-columns-size'), false, 'a grid takes the width of its container by itself')
  for (const slot of [0, 1, 2]) assert.match(root.style, new RegExp(`--sectile-column-size-${slot}:max\\(120px, calc\\(120px \\+ \\(100% - 360px\\) \\* 0\\.33333`), 'a column without a size shares the room of the row by its weight')
  assertServerCells(grid, [['a', 'group'], ['a', 'name'], ['b', 'name'], ['b', 'score'], ['c', 'score']])
  grid.connection.disconnect()
})

/** Compares the size and margins of a cell in server markup with those its connection has written; pins are the connection's alone. */
function assertServerCells(grid, addresses) {
  const context = { profile: 'data-grid', snapshot: grid.connection.getSnapshot(), projection: grid.connection.getProjection() }
  for (const [rowID, columnID] of addresses) {
    const client = grid.cells.get(`${rowID}:${columnID}`).style
    const written = ['inline-size', 'margin-inline-start', 'margin-inline-end']
      .map((property) => [property, client.getPropertyValue(property)]).filter(([, value]) => value !== '').map(([property, value]) => `${property}:${value};`).join('')
    assert.equal(getTabularGridCellAttributes(context, { cell: { rowID, columnID } }).style, written, `${rowID}:${columnID} takes the layout the connection writes`)
  }
}

test('DOM DataGrid: a cell pinned to the end after a merged one takes the free room, the same in server markup', () => {
  const grid = mount(createDataGrid, { spanSemantics: 'merged' }, grouped)
  // The columns stand as score, group, name: the merged group is right before the pinned name.
  grid.connection.handleEvent({ type: 'move-column', columnID: 'score', target: 'start' })
  grid.connection.handleEvent({ type: 'pin-column', columnID: 'name', region: 'end' })
  assert.deepEqual(grid.connection.getProjection().columns, { start: [], center: ['score', 'group'], end: ['name'] })
  const margins = (address) => ['margin-inline-start', 'margin-inline-end'].map((property) => grid.cells.get(address).style.getPropertyValue(property))
  assert.equal(grid.cells.get('c:name').getAttribute('data-pinned'), 'end')
  assert.deepEqual(margins('a:name'), ['', ''], 'the row that owns the merged cell leaves nothing out')
  assert.deepEqual(margins('c:name'), ['auto', 'max(0px, 100% - (var(--sectile-column-size-2) + var(--sectile-column-size-0) + var(--sectile-column-size-1)))'])
  assertServerCells(grid, [['a', 'score'], ['a', 'group'], ['a', 'name'], ['c', 'score'], ['c', 'name'], ['d', 'name']])
  grid.connection.disconnect()
})

test('DOM spans: server rendering and hydration state the same group marker', () => {
  const grid = mount(createDataGrid, { selectionMode: 'multiple' }, grouped)
  grid.connection.handleEvent({ type: 'toggle-row-selection', rowID: 'b' })
  const context = { profile: 'data-grid', snapshot: grid.connection.getSnapshot(), projection: grid.connection.getProjection() }
  assert.deepEqual(['a', 'b', 'c', 'd'].map((rowID) => getTabularGridRowAttributes(context, { rowID })['data-span-active']), ['', '', '', undefined])
  assert.deepEqual(marked(grid.cells), ['a', 'b', 'c'], 'the connection writes what the attributes state')
  const table = mount(createDataTable, { selectionMode: 'multiple' }, grouped)
  table.connection.handleEvent({ type: 'toggle-row-selection', rowID: 'c' })
  const snapshot = table.connection.getSnapshot()
  const spans = table.connection.getProjection().spans
  assert.deepEqual(['a', 'b', 'c', 'd'].map((rowID) => getDataTableRowAttributes(snapshot, { rowID, spans })['data-span-active']), ['', '', '', undefined])
  assert.equal(getDataTableRowAttributes(snapshot, { rowID: 'a' })['data-span-active'], undefined, 'without the merged cells no row is in a group')
  assert.deepEqual(marked(table.cells), ['a', 'b', 'c'])
  grid.connection.disconnect()
  table.connection.disconnect()
})
