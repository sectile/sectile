import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createTabularViewResponse } from '@sectile/tabular/source'
import {
  createDataTable,
  getDataTableCellAttributes,
  getDataTableDisclosureAttributes,
  getDataTableRowAttributes,
  getTabularCellErrorElementID,
} from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridCellAttributes } from '../.verification-dist/tabular/data-grid.js'
import { createDataTreeGrid } from '../.verification-dist/tabular/data-tree-grid.js'

const columns = [{ id: 'name', label: 'Name' }, { id: 'score', label: 'Score' }]
const rows = [
  { kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { name: 'Beta', score: 2 } },
]
const pendingOf = (connection) => (connection.getSnapshot().tabular ?? connection.getSnapshot()).state.requestState.pendingRequest
const answer = (connection, answered = rows, answeredColumns = columns) => connection.synchronizeView(createTabularViewResponse(pendingOf(connection), { columns: answeredColumns, rows: answered }))
const cell = (rowID, columnID = 'score') => ({ rowID, columnID })
const statusOf = (element) => [element.getAttribute('data-state'), element.getAttribute('aria-busy'), element.getAttribute('aria-describedby')]
const groupOf = (element) => [element.getAttribute('data-state'), element.getAttribute('aria-busy')]

function mount(create, commands = []) {
  const window = new Window()
  const { document } = window
  const root = document.createElement(create === createDataTable ? 'table' : 'div')
  document.body.append(root)
  const onCommand = (command) => commands.push(command)
  const connection = create === createDataTable ? create({ columns, table: root, onCommand }) : create({ columns, root, onCommand })
  assert.equal(answer(connection).ok, true)
  const cells = new Map()
  for (const rowID of ['a', 'b']) {
    const row = document.createElement(create === createDataTable ? 'tr' : 'div')
    root.append(row)
    assert.equal(connection.registerRow(row, { rowID }).ok, true)
    for (const columnID of ['name', 'score']) {
      const element = document.createElement(create === createDataTable ? 'td' : 'div')
      row.append(element)
      const id = getTabularCellErrorElementID(cell(rowID, columnID))
      assert.equal(connection.registerCell(element, { cell: cell(rowID, columnID), errorDescriptionID: id }).ok, true)
      cells.set(`${rowID}:${columnID}`, element)
    }
  }
  return { connection, cells, document }
}

for (const create of [createDataTable, createDataGrid, createDataTreeGrid]) {
  const name = create === createDataTable ? 'DataTable' : create === createDataGrid ? 'DataGrid' : 'DataTreeGrid'

  test(`DOM cell status ${name}: a cell shows loading, then its error with a description link, and returns to none`, () => {
    const { connection, cells } = mount(create)
    const target = cells.get('a:score')
    const expected = getTabularCellErrorElementID(cell('a'))
    assert.deepEqual(statusOf(target), [null, null, null], 'nothing is shown while no status exists')

    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a'), status: 'loading' }), true)
    assert.deepEqual(statusOf(target), ['loading', 'true', null])
    assert.deepEqual(statusOf(cells.get('a:name')), [null, null, null], 'a sibling cell is untouched')
    assert.deepEqual(statusOf(cells.get('b:score')), [null, null, null], 'another row is untouched')

    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'offline' }), true)
    assert.deepEqual(statusOf(target), ['error', null, expected])

    assert.equal(connection.handleEvent({ type: 'clear-cell-status', cell: cell('a') }), true)
    assert.deepEqual(statusOf(target), [null, null, null])
    connection.disconnect()
  })

  test(`DOM cell status ${name}: a reload request reaches the host and a source replacement clears every cell`, () => {
    const commands = []
    const { connection, cells } = mount(create, commands)
    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('b'), status: 'error', error: 'x' }), true)
    assert.equal(connection.handleEvent({ type: 'request-cell-reload', cell: cell('b') }), true)
    const reload = commands.filter((command) => command.type === 'request-cell-reload')
    assert.equal(reload.length, 1)
    assert.deepEqual(reload[0].cell, cell('b'))
    assert.equal(typeof reload[0].sourceGeneration, 'number')
    assert.equal(statusOf(cells.get('b:score'))[0], 'error', 'a reload request leaves the status to the host')

    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a', 'name'), status: 'loading' }), true)
    assert.equal(connection.handleEvent({ type: 'replace-source' }), true)
    for (const element of cells.values()) assert.deepEqual(statusOf(element), [null, null, null])
    connection.disconnect()
  })

  test(`DOM cell status ${name}: the server-rendered attributes match the connection`, () => {
    const { connection, cells } = mount(create)
    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'x' }), true)
    const id = getTabularCellErrorElementID(cell('a'))
    const attributesOf = (errorDescriptionID) => create === createDataTable
      ? getDataTableCellAttributes(connection.getSnapshot(), { cell: cell('a'), errorDescriptionID })
      : getTabularGridCellAttributes(
        { profile: create === createDataGrid ? 'data-grid' : 'data-tree-grid', snapshot: connection.getSnapshot(), projection: connection.getProjection() },
        { cell: cell('a'), errorDescriptionID },
      )
    const rendered = attributesOf(id)
    assert.deepEqual(
      [rendered['data-state'], rendered['aria-busy'], rendered['aria-describedby']],
      statusOf(cells.get('a:score')).map((value) => value ?? undefined),
    )
    assert.equal(attributesOf(undefined)['aria-describedby'], undefined, 'without a description id there is no link')
    connection.disconnect()
  })

  test(`DOM cell status ${name}: after disconnect later statuses touch no element`, () => {
    const { connection, cells } = mount(create)
    const target = cells.get('a:score')
    connection.disconnect()
    assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a'), status: 'loading' }), false)
    assert.equal(target.hasAttribute('data-state'), false)
  })
}

test('DOM group status: a group row is loading while its children are requested and fails with an error to retry', () => {
  const window = new Window()
  const { document } = window
  const root = document.createElement('div')
  document.body.append(root)
  const treeColumns = [{ id: 'name' }]
  const connection = createDataTreeGrid({ columns: treeColumns, root })
  const group = { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'Group' } }
  assert.equal(answer(connection, [group], treeColumns).ok, true)
  const row = document.createElement('div')
  root.append(row)
  assert.equal(connection.registerRow(row, { rowID: 'g1' }).ok, true)
  assert.equal(row.hasAttribute('data-state'), false)

  assert.equal(connection.handleEvent({ type: 'set-expansion', expansion: ['g1'] }), true)
  assert.deepEqual(groupOf(row), ['loading', 'true'])
  assert.equal(connection.failRequest(pendingOf(connection).requestID, { error: 'unavailable' }).ok, true)
  assert.deepEqual(groupOf(row), ['error', null])
  assert.equal(connection.requestView().ok, true)
  assert.deepEqual(groupOf(row), ['loading', 'true'], 'the retry is the same request-view')
  assert.equal(answer(connection, [{ ...group, expanded: true }, { kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }], treeColumns).ok, true)
  assert.equal(row.hasAttribute('data-state'), false)
  connection.disconnect()
})

const treeRows = (expanded) => [
  { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded, cells: { name: 'Group' } },
  ...(expanded ? [{ kind: 'leaf', id: 'l1', cells: { name: 'Leaf' } }] : []),
]

test('DOM group status DataTreeGrid: a collapse the source fails leaves the row and its disclosure open, with an error that the disclosure retries', () => {
  const window = new Window()
  const { document } = window
  const root = document.createElement('div')
  document.body.append(root)
  const treeColumns = [{ id: 'name' }]
  const connection = createDataTreeGrid({ columns: treeColumns, root })
  assert.equal(answer(connection, treeRows(false), treeColumns).ok, true)
  const row = document.createElement('div')
  const disclosure = document.createElement('button')
  row.append(disclosure)
  root.append(row)
  assert.equal(connection.registerRow(row, { rowID: 'g1' }).ok, true)
  connection.bindRowDisclosure(disclosure, { rowID: 'g1' })
  const shown = () => [row.getAttribute('aria-expanded'), disclosure.getAttribute('aria-expanded')]
  const expansion = () => [...connection.getSnapshot().tabular.state.expansion]

  disclosure.click()
  assert.deepEqual(shown(), ['false', 'false'], 'the request is pending and the view still shows the group collapsed')
  assert.equal(answer(connection, treeRows(true), treeColumns).ok, true)
  assert.deepEqual(shown(), ['true', 'true'])

  disclosure.click()
  assert.deepEqual(expansion(), [])
  assert.deepEqual(shown(), ['true', 'true'], 'the pending collapse leaves both on the accepted view')
  assert.deepEqual(groupOf(row), ['loading', 'true'])
  assert.equal(connection.failRequest(pendingOf(connection).requestID, { error: 'unavailable' }).ok, true)
  assert.deepEqual(shown(), ['true', 'true'], 'the failed collapse keeps the last good view in both')
  assert.deepEqual(groupOf(row), ['error', null])

  const cursorCell = document.createElement('div')
  row.append(cursorCell)
  assert.equal(connection.registerCell(cursorCell, { cell: { rowID: 'g1', columnID: 'name' } }).ok, true)
  assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'g1', columnID: 'name' } }), true)
  const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  cursorCell.dispatchEvent(enter)
  assert.equal(enter.defaultPrevented, true)
  assert.deepEqual(expansion(), [], 'Enter toggles what the row shows, so an open row collapses again')
  assert.deepEqual(groupOf(row), ['loading', 'true'])
  assert.equal(connection.failRequest(pendingOf(connection).requestID, { error: 'unavailable' }).ok, true)

  disclosure.click()
  assert.deepEqual(expansion(), [], 'the disclosure that reads open collapses again')
  assert.notEqual(pendingOf(connection), null)
  assert.deepEqual(groupOf(row), ['loading', 'true'])
  assert.equal(answer(connection, treeRows(false), treeColumns).ok, true)
  assert.deepEqual(shown(), ['false', 'false'])
  assert.deepEqual(groupOf(row), [null, null])
  connection.disconnect()
})

test('DOM group status DataTable: a collapse the source fails leaves the group row and its disclosure open, with an error that the disclosure retries', () => {
  const window = new Window()
  const { document } = window
  const table = document.createElement('table')
  document.body.append(table)
  const treeColumns = [{ id: 'name' }]
  const connection = createDataTable({ columns: treeColumns, table })
  assert.equal(answer(connection, treeRows(false), treeColumns).ok, true)
  const row = document.createElement('tr')
  const disclosure = document.createElement('button')
  row.append(disclosure)
  table.append(row)
  assert.equal(connection.registerRow(row, { rowID: 'g1' }).ok, true)
  connection.bindDisclosure(disclosure, { rowID: 'g1' })
  const shown = () => [row.getAttribute('aria-expanded'), disclosure.getAttribute('aria-expanded')]
  const attributes = () => [getDataTableRowAttributes(connection.getSnapshot(), { rowID: 'g1' })['aria-expanded'], getDataTableDisclosureAttributes(connection.getSnapshot(), { rowID: 'g1' })['aria-expanded']]

  disclosure.click()
  assert.deepEqual(shown(), ['false', 'false'])
  assert.deepEqual(attributes(), ['false', 'false'])
  assert.equal(answer(connection, treeRows(true), treeColumns).ok, true)
  disclosure.click()
  assert.deepEqual(connection.getSnapshot().state.expansion, [])
  assert.deepEqual(shown(), ['true', 'true'])
  assert.deepEqual(attributes(), ['true', 'true'])
  assert.equal(connection.failRequest(pendingOf(connection).requestID, { error: 'unavailable' }).ok, true)
  assert.deepEqual(shown(), ['true', 'true'])
  assert.deepEqual(attributes(), ['true', 'true'])
  assert.deepEqual(groupOf(row), ['error', null])

  disclosure.click()
  assert.notEqual(pendingOf(connection), null)
  assert.equal(answer(connection, treeRows(false), treeColumns).ok, true)
  assert.deepEqual(shown(), ['false', 'false'])
  connection.disconnect()
})

test('DOM group status: the table row attributes carry the same state for server rendering', () => {
  const window = new Window()
  const { document } = window
  const table = document.createElement('table')
  document.body.append(table)
  const treeColumns = [{ id: 'name' }]
  const connection = createDataTable({ columns: treeColumns, table })
  const group = { kind: 'group', id: 'g1', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'Group' } }
  assert.equal(answer(connection, [group], treeColumns).ok, true)
  assert.equal(connection.handleEvent({ type: 'set-expansion', expansion: ['g1'] }), true)
  const attributes = getDataTableRowAttributes(connection.getSnapshot(), { rowID: 'g1' })
  assert.deepEqual([attributes['data-state'], attributes['aria-busy']], ['loading', 'true'])
  connection.disconnect()
})

test('DOM group status DataTable: a second press before the answer asks for nothing new, and a disconnected table keeps no row count', () => {
  const { document } = new Window()
  const table = document.createElement('table')
  document.body.append(table)
  const treeColumns = [{ id: 'name' }], told = []
  const connection = createDataTable({ columns: treeColumns, table, onExpansionChange: (expansion) => { told.push(expansion) } })
  const group = (id) => ({ kind: 'group', id, parentGroupID: null, depth: 0, expanded: false, cells: { name: id } })
  assert.equal(answer(connection, [group('a'), group('b')], treeColumns).ok, true)
  const press = Object.fromEntries(['a', 'b'].map((rowID) => {
    const row = document.createElement('tr'), disclosure = document.createElement('button')
    row.append(disclosure); table.append(row)
    assert.equal(connection.registerRow(row, { rowID }).ok, true)
    connection.bindDisclosure(disclosure, { rowID })
    return [rowID, () => disclosure.click()]
  }))
  press.a(); press.b()
  const { requestID } = pendingOf(connection)
  press.a()
  assert.equal(pendingOf(connection).requestID, requestID, 'the request that is awaited opens it already')
  assert.deepEqual(told, [['a'], ['a', 'b']])
  assert.equal(table.getAttribute('aria-rowcount') !== null, true)
  connection.disconnect()
  assert.equal(table.getAttribute('aria-rowcount'), null)
})
