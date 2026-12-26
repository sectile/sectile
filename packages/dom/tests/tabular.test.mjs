import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { Window } from 'happy-dom'
import { createClientTabularSource, resolveClientTabularRequest } from '@sectile/tabular/source'
import { createDataTreeGridVirtualAdapter } from '@sectile/tabular/virtual'
import { createDataTable, getDataTableCellAttributes, getDataTableHeaderCellAttributes } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridCellAttributes, getTabularGridColumnHeaderAttributes, getTabularGridRootAttributes, tryCreateDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { createDataTreeGrid } from '../.verification-dist/tabular/data-tree-grid.js'
import manifest from '../package.json' with { type: 'json' }

const columns = [
  { id: 'name', label: 'Name', capabilities: ['sort', 'filter', 'group', 'edit'], headerNodeID: 'header:name' },
  { id: 'score', label: 'Score', capabilities: ['sort'], headerNodeID: 'header:score' },
]

function clientResponse(controller, records = [
  { id: 'r1', name: 'Alpha', score: 1 },
  { id: 'r2', name: 'Beta', score: 2 },
], columnSchema = { revision: 0, columns, headers: [] }) {
  const source = createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const request = controller.getSnapshot().state?.requestState.pendingRequest
    ?? controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  const response = resolveClientTabularRequest(source, request)
  assert.equal(response.ok, true)
  return response.value
}

function treeResponse(controller, rows = [
  { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A', score: 1 } },
  { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
], viewRevision = 1) {
  const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  return {
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision,
    access: request.access,
    matchingLeafCount: { kind: 'known', value: rows.filter((row) => row.kind === 'leaf').length },
    visibleRowCount: { kind: 'known', value: rows.length },
    rows,
    columnSchema: { revision: 0, columns, headers: [] },
    removedRowIDs: [],
  }
}

function shiftClick(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, shiftKey: true }))
}

test('DOM tabular header ids stay unique per table when each connection has its own id prefix', () => {
  const window = new Window()
  const document = window.document
  const tables = ['first', 'second'].map((idPrefix) => {
    const table = document.createElement('table')
    document.body.append(table)
    const connection = createDataTable({ columns, table, idPrefix })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const header = document.createElement('th')
    const row = document.createElement('tr')
    const cell = document.createElement('td')
    row.append(cell)
    table.append(header, row)
    connection.setHeaderCellAttributes(header, { columnID: 'name' })
    assert.equal(connection.registerRow(row, { rowID: 'r1' }).ok, true)
    assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
    const snapshot = connection.getSnapshot()
    assert.equal(getDataTableHeaderCellAttributes(snapshot, { columnID: 'name', idPrefix }).id, header.id)
    assert.equal(getDataTableCellAttributes(snapshot, { cell: { rowID: 'r1', columnID: 'name' }, idPrefix }).headers, header.id)
    return { connection, header, cell }
  })
  assert.deepEqual(tables.map(({ header }) => header.id), ['first-header-s%3Aheader%3Aname', 'second-header-s%3Aheader%3Aname'])
  assert.deepEqual(tables.map(({ header, cell }) => cell.getAttribute('headers') === header.id), [true, true])

  const root = document.createElement('div')
  document.body.append(root)
  const grid = createDataGrid({ columns, root, idPrefix: 'third' })
  assert.equal(grid.synchronizeView(clientResponse(grid.controller)).ok, true)
  const columnHeader = document.createElement('div')
  root.append(columnHeader)
  grid.setColumnHeaderAttributes(columnHeader, { columnID: 'name' })
  assert.equal(columnHeader.id, 'third-header-s%3Aheader%3Aname')
  const context = { profile: 'data-grid', snapshot: grid.getSnapshot(), projection: grid.getProjection() }
  assert.equal(getTabularGridColumnHeaderAttributes(context, { columnID: 'name', idPrefix: 'third' }).id, columnHeader.id)

  for (const { connection } of tables) connection.disconnect()
  grid.disconnect()
})

test('DOM DataTable preserves native structure, form output, and disposable registration', () => {
  const window = new Window()
  const document = window.document
  const form = document.createElement('form')
  const table = document.createElement('table')
  form.append(table)
  document.body.append(form)
  const commands = []
  const connection = createDataTable({ columns, table, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)

  const header = document.createElement('th')
  connection.setHeaderCellAttributes(header, { columnID: 'name' })
  assert.equal(header.id, 'sectile-tabular-header-s%3Aheader%3Aname')
  assert.equal(header.getAttribute('data-header-node-id'), 'header:name')

  const row = document.createElement('tr')
  const cell = document.createElement('td')
  row.append(cell)
  table.append(row)
  assert.equal(connection.registerRow(row, { rowID: 'r1' }).ok, true)
  const registered = connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } })
  assert.equal(registered.ok, true)
  assert.equal(table.hasAttribute('role'), false)
  assert.equal(cell.getAttribute('headers'), 'sectile-tabular-header-s%3Aheader%3Aname')

  const selection = document.createElement('input')
  const styledSelection = document.createElement('button')
  const bulkSelection = document.createElement('button')
  row.append(selection)
  row.append(styledSelection)
  row.append(bulkSelection)
  const unbind = connection.bindSelectionControl(selection, { rowID: 'r1' })
  const unbindStyled = connection.bindSelectionControl(styledSelection, { rowID: 'r2' })
  const unbindBulk = connection.bindBulkSelectionControl(bulkSelection, { target: { kind: 'all-matching' } })
  assert.equal(styledSelection.getAttribute('role'), 'checkbox')
  assert.equal(styledSelection.getAttribute('aria-checked'), 'false')
  styledSelection.click()
  assert.equal(styledSelection.getAttribute('aria-checked'), 'true')
  styledSelection.click()
  assert.equal(styledSelection.getAttribute('aria-checked'), 'false')
  assert.equal(bulkSelection.getAttribute('role'), 'checkbox')
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'false')
  assert.equal(bulkSelection.getAttribute('data-state'), 'unchecked')
  selection.click()
  assert.deepEqual(connection.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'mixed')
  assert.equal(bulkSelection.getAttribute('data-state'), 'indeterminate')
  assert.equal(selection.hasAttribute('name'), false, 'row selection is not form data')
  bulkSelection.click()
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'true')
  assert.equal(bulkSelection.getAttribute('data-state'), 'checked')
  bulkSelection.click()
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'false')
  assert.equal(bulkSelection.getAttribute('data-state'), 'unchecked')
  assert.deepEqual(connection.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: [] })

  const stale = connection.registerCell(document.createElement('td'), {
    cell: { rowID: 'r1', columnID: 'name' },
    expectedProjectionGeneration: connection.getProjection().generation + 1,
  })
  assert.equal(stale.ok, false)
  assert.equal(stale.error.code, 'stale-revision')
  registered.value()
  registered.value()
  unbind()
  unbind()
  unbindStyled()
  unbindStyled()
  unbindBulk()
  unbindBulk()
  connection.disconnect()
  connection.disconnect()
  assert.equal(table.hasAttribute('data-scope'), false)
  assert.equal(commands.some((command) => command.type === 'request-view'), false)
})

test('DOM group selection controls share a pending request but disable and show busy only by their own state', () => {
  const window = new Window()
  const document = window.document
  const table = document.createElement('table')
  document.body.append(table)
  const commands = []
  const connection = createDataTable({ columns, table, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const state = () => connection.getSnapshot().state
  assert.equal(connection.handleEvent({ type: 'sync-group-membership-revision', sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision, membershipRevision: 1 }), true)
  const aggregate = (groupID, totalLeafCount) => ({ totalLeafCount, selectedLeafCount: 0, scope: {
    groupID, sourceGeneration: state().sourceGeneration, matchRevision: state().matchRevision,
    membershipRevision: state().groupSelection.membershipRevision, rowSelectionRevision: state().rowSelectionRevision,
  } })
  const make = (tag, groupID, totalLeafCount) => {
    const element = document.createElement(tag)
    table.append(element)
    connection.bindBulkSelectionControl(element, { target: { kind: 'group-leaves', groupID }, groupSelection: () => aggregate(groupID, totalLeafCount) })
    return element
  }
  const pressed = make('input', 'a', 2)
  const sibling = make('input', 'b', 2)
  const empty = make('input', 'c', 0)
  const custom = make('div', 'd', 2)
  const emptyCustom = make('div', 'e', 0)
  const flags = (element) => [element.disabled, element.getAttribute('aria-disabled'), element.getAttribute('aria-busy')]
  assert.deepEqual([pressed, sibling, empty].map(flags), [[false, 'false', null], [false, 'false', null], [true, 'true', null]])
  pressed.click()
  assert.equal(commands.filter((command) => command.type === 'request-bulk-selection').length, 1)
  assert.deepEqual([pressed, sibling, empty].map(flags), [[false, 'true', 'true'], [false, 'true', null], [true, 'true', null]],
    'the pressed group is busy, every group refuses a gesture, and only a group with no leaves stays natively disabled')
  assert.deepEqual([custom, emptyCustom].map((element) => [element.tabIndex, element.getAttribute('aria-disabled'), element.getAttribute('aria-busy')]),
    [[0, 'true', null], [-1, 'true', null]], 'a role checkbox element stays in the tab order unless its own state disables it')
  sibling.click()
  assert.equal(commands.filter((command) => command.type === 'request-bulk-selection').length, 1, 'a blocked group starts nothing')
  connection.disconnect()
})

test('DOM DataTable retains one projected-row index across registration refresh and cell registration', () => {
  for (const size of [100, 500, 1_000]) {
    const window = new Window()
    const document = window.document
    const table = document.createElement('table')
    const projectionColumns = [{ id: 'value' }]
    const records = Array.from({ length: size }, (_, index) => ({ id: `r${index}`, value: index }))
    const connection = createDataTable({
      columns: projectionColumns,
      table,
      windowBlockSize: size,
      initialValues: {
        accessState: {
          kind: 'window',
          window: { revision: 0, requestGeneration: 0, start: 0, size, total: null, pending: null },
        },
      },
    })
    const response = clientResponse(connection.controller, records, {
      revision: 0, columns: projectionColumns, headers: [],
    })
    assert.equal(connection.synchronizeView(response).ok, true)
    const projectedRows = connection.getProjection().rows
    assert.equal(projectedRows.length, size)

    const originalFind = Array.prototype.find
    const originalSet = Map.prototype.set
    let projectedRowPredicates = 0
    let projectedRowIndexWrites = 0
    Array.prototype.find = function(predicate, thisArg) {
      if (this !== projectedRows) return originalFind.call(this, predicate, thisArg)
      return originalFind.call(this, (value, index, array) => {
        projectedRowPredicates += 1
        return predicate.call(thisArg, value, index, array)
      })
    }
    Map.prototype.set = function(key, value) {
      if (Array.isArray(value) && value.length === 3 && value[0]?.id === key && typeof value[1] === 'number') {
        projectedRowIndexWrites += 1
      }
      return originalSet.call(this, key, value)
    }
    try {
      const elements = []
      for (let index = 0; index < size; index += 1) {
        const row = document.createElement('tr')
        const cell = document.createElement('td')
        elements.push({ row, cell })
        assert.equal(connection.registerRow(row, { rowID: `r${index}` }).ok, true)
      }
      connection.refresh()
      for (let index = 0; index < size; index += 1) {
        assert.equal(connection.registerCell(elements[index].cell, { cell: { rowID: `r${index}`, columnID: 'value' } }).ok, true)
      }
    } finally {
      Array.prototype.find = originalFind
      Map.prototype.set = originalSet
    }
    assert.equal(projectedRowPredicates, 0, `projected row scan at size ${size}`)
    assert.equal(projectedRowIndexWrites, size, `row index writes at size ${size}`)

    assert.equal(connection.requestView().ok, true)
    const replacement = clientResponse(connection.controller, [{ id: 'replacement', value: 1 }], {
      revision: 0, columns: projectionColumns, headers: [],
    })
    let replacementIndexWrites = 0
    Map.prototype.set = function(key, value) {
      if (Array.isArray(value) && value.length === 3 && value[0]?.id === key && typeof value[1] === 'number') {
        replacementIndexWrites += 1
      }
      return originalSet.call(this, key, value)
    }
    try {
      assert.equal(connection.synchronizeView({ ...replacement, viewRevision: 2 }).ok, true)
    } finally {
      Map.prototype.set = originalSet
    }
    assert.equal(replacementIndexWrites, 1)
    const stale = connection.registerRow(document.createElement('tr'), { rowID: 'r0' })
    assert.equal(stale.ok, false)
    assert.equal(stale.error.code, 'profile-view-mismatch')
    assert.equal(connection.registerRow(document.createElement('tr'), { rowID: 'replacement' }).ok, true)
    connection.disconnect()
  }
})

test('DOM DataTable retains one column and header projection across cell registration and refresh', () => {
  for (const size of [25, 100, 200]) {
    const window = new Window()
    const document = window.document
    const table = document.createElement('table')
    const projectionColumns = Array.from({ length: size }, (_, index) => ({ id: `c${index}`, headerNodeID: `h${index}` }))
    const record = Object.fromEntries([['id', 'r0'], ...projectionColumns.map((column, index) => [column.id, index])])
    const connection = createDataTable({ columns: projectionColumns, table })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller, [record], {
      revision: 0, columns: projectionColumns, headers: [],
    })).ok, true)
    const cells = projectionColumns.map(() => document.createElement('td'))
    const filter = Array.prototype.filter
    const set = Map.prototype.set
    const initialOrder = connection.getSnapshot().state.columnState.order
    let rawColumnFilterInputs = 0
    let columnIndexWrites = 0
    let headerMetricWrites = 0
    Array.prototype.filter = function(...args) {
      if (this === initialOrder) rawColumnFilterInputs += this.length
      return filter.apply(this, args)
    }
    Map.prototype.set = function(key, value) {
      if (typeof key === 'string' && key.startsWith('c') && typeof value === 'number') columnIndexWrites += 1
      if (value !== null && typeof value === 'object' && 'headerNodeID' in value && 'columnIndex' in value && 'colSpan' in value) headerMetricWrites += 1
      return set.call(this, key, value)
    }
    try {
      for (let index = 0; index < size; index += 1) {
        assert.equal(connection.registerCell(cells[index], { cell: { rowID: 'r0', columnID: `c${index}` } }).ok, true)
      }
      assert.equal(rawColumnFilterInputs, 0, `registration rescanned semantic column order at size ${size}`)
      assert.equal(columnIndexWrites, size, `registration rebuilt column index at size ${size}`)
      assert.equal(headerMetricWrites, size * 2, `registration rebuilt header metrics at size ${size}`)
      connection.refresh()
      for (let index = 0; index < size; index += 1) {
        const header = document.createElement('th')
        connection.setHeaderCellAttributes(header, { columnID: `c${index}` })
        assert.equal(header.id, `sectile-tabular-header-s%3Ah${index}`)
      }
      assert.equal(rawColumnFilterInputs, 0, `stable projection rescanned semantic column order at size ${size}`)
      assert.equal(columnIndexWrites, size, `stable projection rebuilt column index at size ${size}`)
      assert.equal(headerMetricWrites, size * 2, `stable projection rebuilt header metrics at size ${size}`)
    } finally {
      Array.prototype.filter = filter
      Map.prototype.set = set
    }

    assert.equal(connection.requestView().ok, true)
    const equivalentColumns = projectionColumns.map((column) => ({ ...column }))
    const equivalentResponse = clientResponse(connection.controller, [record], {
      revision: 0, columns: equivalentColumns, headers: [],
    })
    let equivalentHeaderMetricWrites = 0
    Map.prototype.set = function(key, value) {
      if (value !== null && typeof value === 'object' && 'headerNodeID' in value && 'columnIndex' in value && 'colSpan' in value) equivalentHeaderMetricWrites += 1
      return set.call(this, key, value)
    }
    try {
      assert.equal(connection.synchronizeView({ ...equivalentResponse, viewRevision: 2 }).ok, true)
    } finally {
      Map.prototype.set = set
    }
    assert.equal(equivalentHeaderMetricWrites, 0, `row-only view replacement rebuilt DOM header metrics at size ${size}`)

    const reversed = projectionColumns.map((column) => column.id).reverse()
    assert.equal(connection.controller.dispatch({
      type: 'set-column-state',
      columnState: { order: reversed, hidden: [], pinnedStart: [], pinnedEnd: [] },
    }).ok, true)
    connection.getProjection()
    const changedOrder = connection.getSnapshot().state.columnState.order
    let invalidationFilterInputs = 0
    let invalidationIndexWrites = 0
    let invalidationHeaderMetricWrites = 0
    Array.prototype.filter = function(...args) {
      if (this === changedOrder) invalidationFilterInputs += this.length
      return filter.apply(this, args)
    }
    Map.prototype.set = function(key, value) {
      if (typeof key === 'string' && key.startsWith('c') && typeof value === 'number') invalidationIndexWrites += 1
      if (value !== null && typeof value === 'object' && 'headerNodeID' in value && 'columnIndex' in value && 'colSpan' in value) invalidationHeaderMetricWrites += 1
      return set.call(this, key, value)
    }
    try {
      connection.refresh()
      assert.equal(invalidationFilterInputs, 0, `DOM column change rescanned semantic order at size ${size}`)
      assert.equal(invalidationIndexWrites, size, `column change did not rebuild index exactly once at size ${size}`)
      assert.equal(invalidationHeaderMetricWrites, size * 2, `column change did not rebuild header metrics exactly once at size ${size}`)
      connection.refresh()
      assert.equal(invalidationFilterInputs, 0, `stable refresh rescanned semantic order after invalidation at size ${size}`)
      assert.equal(invalidationIndexWrites, size, `stable refresh rebuilt index after invalidation at size ${size}`)
      assert.equal(invalidationHeaderMetricWrites, size * 2, `stable refresh rebuilt header metrics after invalidation at size ${size}`)
    } finally {
      Array.prototype.filter = filter
      Map.prototype.set = set
    }

    assert.equal(connection.requestView().ok, true)
    const replacementColumns = projectionColumns.map((column, index) => ({ ...column, headerNodeID: `next-h${index}` }))
    const replacementResponse = clientResponse(connection.controller, [record], {
      revision: 1, columns: replacementColumns, headers: [],
    })
    let schemaReplacementHeaderMetricWrites = 0
    Map.prototype.set = function(key, value) {
      if (value !== null && typeof value === 'object' && 'headerNodeID' in value && 'columnIndex' in value && 'colSpan' in value) schemaReplacementHeaderMetricWrites += 1
      return set.call(this, key, value)
    }
    try {
      assert.equal(connection.synchronizeView({ ...replacementResponse, viewRevision: 3 }).ok, true)
    } finally {
      Map.prototype.set = set
    }
    assert.equal(schemaReplacementHeaderMetricWrites, size * 2, `schema replacement did not rebuild DOM header metrics exactly once at size ${size}`)
    assert.equal(cells[0].getAttribute('headers'), 'sectile-tabular-header-s%3Anext-h0')
    connection.disconnect()
  }
})

test('DOM DataTable header metrics follow contiguous projected intervals after legal reorder hide and pin', () => {
  const window = new Window()
  const document = window.document
  const table = document.createElement('table')
  document.body.append(table)
  const groupedColumns = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const headers = [
    { kind: 'group', id: 'group:ab', children: [
      { kind: 'column', id: 'header:a', columnID: 'a' },
      { kind: 'column', id: 'header:b', columnID: 'b' },
    ] },
    { kind: 'column', id: 'header:c', columnID: 'c' },
  ]
  const connection = createDataTable({ columns: groupedColumns, headers, table })
  const response = clientResponse(connection.controller, [
    { id: 'r1', a: 1, b: 2, c: 3 },
  ], { revision: 0, columns: groupedColumns, headers })
  assert.equal(connection.synchronizeView(response).ok, true)

  const reordered = connection.controller.dispatch({
    type: 'set-column-state',
    columnState: { order: ['b', 'a', 'c'], hidden: [], pinnedStart: [], pinnedEnd: [] },
  })
  assert.equal(reordered.ok, true)
  const group = document.createElement('th')
  const leafB = document.createElement('th')
  connection.setHeaderCellAttributes(group, { headerNodeID: 'group:ab' })
  connection.setHeaderCellAttributes(leafB, { columnID: 'b' })
  assert.equal(group.colSpan, 2)
  assert.equal(leafB.id, 'sectile-tabular-header-s%3Aheader%3Ab')

  const projected = connection.controller.dispatch({
    type: 'set-column-state',
    columnState: { order: ['b', 'a', 'c'], hidden: ['a'], pinnedStart: ['b'], pinnedEnd: [] },
  })
  assert.equal(projected.ok, true)
  const projectedGroup = document.createElement('th')
  const projectedC = document.createElement('th')
  connection.setHeaderCellAttributes(projectedGroup, { headerNodeID: 'group:ab' })
  connection.setHeaderCellAttributes(projectedC, { columnID: 'c' })
  assert.equal(projectedGroup.colSpan, 1)
  assert.equal(projectedC.id, 'sectile-tabular-header-s%3Aheader%3Ac')
  connection.disconnect()
})

test('DOM Tabular row checkbox reverts when Tabular refuses the selection', () => {
  const records = [{ id: 'r1', name: 'Alpha', score: 1 }, { id: 'r2', name: 'Beta', score: 2 }]
  const window = new Window()
  const mount = (connection, bind) => {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller, records)).ok, true)
    return records.map((record) => {
      const input = window.document.createElement('input')
      input.type = 'checkbox'
      bind(input, { rowID: record.id })
      return input
    })
  }
  const table = createDataTable({ columns, table: window.document.createElement('table'), limits: { maxSelectionIDs: 1 } })
  const tableInputs = mount(table, (input, options) => table.bindSelectionControl(input, options))
  tableInputs[0].click()
  assert.equal(tableInputs[0].checked, true)
  tableInputs[1].click()
  assert.equal(tableInputs[1].checked, false, 'a refused selection puts the native value back')
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  table.disconnect()

  const grid = createDataGrid({ columns, root: window.document.createElement('div'), limits: { maxSelectionIDs: 1 } })
  const gridInputs = mount(grid, (input, options) => grid.bindRowSelectionControl(input, options))
  gridInputs[0].click()
  assert.equal(gridInputs[0].checked, true)
  gridInputs[1].click()
  assert.equal(gridInputs[1].checked, false, 'a refused selection puts the native value back')
  assert.deepEqual(grid.getSnapshot().tabular.state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  grid.disconnect()
})

test('DOM Tabular checkbox controls select and clear visible leaf ranges from one anchor', () => {
  const records = [
    { id: 'r1', name: 'Alpha', score: 1 },
    { id: 'r2', name: 'Beta', score: 2 },
    { id: 'r3', name: 'Gamma', score: 3 },
    { id: 'r4', name: 'Delta', score: 4 },
  ]

  const tableWindow = new Window()
  const table = createDataTable({ columns, table: tableWindow.document.createElement('table') })
  assert.equal(table.synchronizeView(clientResponse(table.controller, records)).ok, true)
  const tableControls = records.map((record) => {
    const element = tableWindow.document.createElement('button')
    table.bindSelectionControl(element, { rowID: record.id })
    return element
  })
  tableControls[0].click()
  shiftClick(tableWindow, tableControls[3])
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1', 'r2', 'r3', 'r4'] })
  tableControls[1].click()
  shiftClick(tableWindow, tableControls[3])
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  assert.equal(table.requestView().ok, true)
  const reordered = clientResponse(table.controller, [...records].reverse())
  assert.equal(table.synchronizeView({ ...reordered, viewRevision: 2 }).ok, true)
  // The anchor lives in Tabular state and survives the reload, because its row is still projected; r2 was cleared last.
  assert.deepEqual(table.getSnapshot().state.selectionAnchor, { rowID: 'r2', sourceGeneration: 0, queryRevision: 0 })
  shiftClick(tableWindow, tableControls[2])
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  tableControls[2].click()
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1', 'r3'] })
  const shiftSpace = new tableWindow.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true, shiftKey: true })
  tableControls[1].dispatchEvent(shiftSpace)
  assert.equal(shiftSpace.defaultPrevented, true)
  assert.deepEqual([...table.getSnapshot().state.rowSelection.rowIDs].sort(), ['r1', 'r2', 'r3'])
  table.disconnect()

  const gridWindow = new Window()
  const grid = createDataGrid({ columns, root: gridWindow.document.createElement('div') })
  assert.equal(grid.synchronizeView(clientResponse(grid.controller, records)).ok, true)
  const gridControls = records.map((record) => {
    const element = gridWindow.document.createElement('button')
    grid.bindRowSelectionControl(element, { rowID: record.id })
    return element
  })
  gridControls[0].click()
  shiftClick(gridWindow, gridControls[3])
  assert.deepEqual(grid.getSnapshot().tabular.state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1', 'r2', 'r3', 'r4'] })
  grid.disconnect()

  const treeWindow = new Window()
  const treeRows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
    { kind: 'leaf', id: 'r2', cells: { name: 'Beta', score: 2 } },
    { kind: 'leaf', id: 'r3', cells: { name: 'Gamma', score: 3 } },
  ]
  const tree = createDataTreeGrid({ columns, root: treeWindow.document.createElement('div') })
  assert.equal(tree.synchronizeView(treeResponse(tree.controller, treeRows)).ok, true)
  const firstLeaf = treeWindow.document.createElement('button')
  const lastLeaf = treeWindow.document.createElement('button')
  tree.bindRowSelectionControl(firstLeaf, { rowID: 'r1' })
  tree.bindRowSelectionControl(lastLeaf, { rowID: 'r3' })
  firstLeaf.click()
  shiftClick(treeWindow, lastLeaf)
  assert.deepEqual(tree.getSnapshot().tabular.state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1', 'r2', 'r3'] })
  tree.disconnect()
})

test('DOM DataTable row controls of a single-row selection are radios and those of a multiple selection are checkboxes', () => {
  const window = new Window()
  const roles = (selectionMode) => {
    const table = createDataTable({ columns, table: window.document.createElement('table'), selectionMode })
    assert.equal(table.synchronizeView(clientResponse(table.controller)).ok, true)
    const input = window.document.createElement('input')
    const generic = window.document.createElement('div')
    table.bindSelectionControl(input, { rowID: 'r1' })
    table.bindSelectionControl(generic, { rowID: 'r2' })
    table.handleEvent({ type: 'toggle-row-selection', rowID: 'r1' })
    return { type: input.type, checked: input.checked, role: generic.getAttribute('role'), aria: generic.getAttribute('aria-checked') }
  }
  assert.deepEqual(roles('single'), { type: 'radio', checked: true, role: 'radio', aria: 'false' })
  assert.deepEqual(roles('multiple'), { type: 'checkbox', checked: true, role: 'checkbox', aria: 'false' })
})

test('DOM Tabular names the radios of each table after the table so two tables never share a native radio group', () => {
  const window = new Window()
  const radios = (create, bind, options) => {
    const connection = create({ columns, ...options })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const inputs = ['r1', 'r2'].map(rowID => {
      const input = window.document.createElement('input')
      window.document.body.append(input)
      connection[bind](input, { rowID })
      return input
    })
    return { connection, inputs }
  }
  const first = radios(createDataTable, 'bindSelectionControl', { table: window.document.createElement('table'), selectionMode: 'single' })
  const second = radios(createDataTable, 'bindSelectionControl', { table: window.document.createElement('table'), selectionMode: 'single' })
  const grid = radios(createDataGrid, 'bindRowSelectionControl', { root: window.document.createElement('div'), selectionMode: 'single' })
  const names = [first, second, grid].map(({ inputs }) => inputs.map(input => input.name))
  for (const [one, two] of names) assert.equal(one, two, 'the radios of one table are one group')
  assert.equal(new Set(names.map(([name]) => name)).size, 3, 'each table has a group of its own')
  assert.notEqual(names[0][0], '')
  // Choosing in one table leaves the other table's checked radio checked, as the browser groups by name.
  first.connection.handleEvent({ type: 'toggle-row-selection', rowID: 'r1' })
  second.connection.handleEvent({ type: 'toggle-row-selection', rowID: 'r2' })
  assert.deepEqual([first.inputs[0].checked, second.inputs[1].checked], [true, true])

  const multiple = radios(createDataTable, 'bindSelectionControl', { table: window.document.createElement('table'), selectionMode: 'multiple' })
  assert.deepEqual(multiple.inputs.map(input => input.name), ['', ''], 'a checkbox keeps the name its host gives it')
  for (const { connection } of [first, second, grid, multiple]) connection.disconnect()
})

test('DOM Tabular generic checkbox controls own Space while native controls keep one activation path', () => {
  const window = new Window()
  const table = createDataTable({ columns, table: window.document.createElement('table') })
  assert.equal(table.synchronizeView(clientResponse(table.controller)).ok, true)
  const generic = window.document.createElement('div')
  table.bindSelectionControl(generic, { rowID: 'r1' })
  assert.equal(generic.tabIndex, 0)
  const space = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
  generic.dispatchEvent(space)
  assert.equal(space.defaultPrevented, true)
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })

  const native = window.document.createElement('button')
  table.bindSelectionControl(native, { rowID: 'r2' })
  const nativeSpace = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
  native.dispatchEvent(nativeSpace)
  assert.equal(nativeSpace.defaultPrevented, false)
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
  native.click()
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: ['r1', 'r2'] })

  const bulk = window.document.createElement('div')
  table.bindBulkSelectionControl(bulk, { target: { kind: 'all-matching' } })
  assert.equal(bulk.tabIndex, 0)
  bulk.dispatchEvent(new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
  assert.deepEqual(table.getSnapshot().state.rowSelection, { kind: 'explicit-rows', rowIDs: [] })
  table.disconnect()
})

test('DOM tabular grids preserve query and nested native-control focus ownership', async () => {
  for (const create of [createDataGrid, createDataTreeGrid]) {
    const window = new Window(), document = window.document
    const root = document.createElement('div'), outside = document.createElement('input'), inside = document.createElement('input')
    document.body.append(outside, root); root.append(inside)
    const connection = create({ columns, root })
    try {
      assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
      const cells = ['r1', 'r2'].map(rowID => {
        const cell = document.createElement('div'); root.append(cell)
        assert.equal(connection.registerCell(cell, { cell: { rowID, columnID: 'name' } }).ok, true)
        return cell
      })
      for (const [index, input] of [outside, inside].entries()) {
        connection.bindFilterControl(input, { scope: 'global', id: 'search', predicate: 'contains', debounce: 0 })
        input.focus(); input.value = `search${index}`
        input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
        await Promise.resolve()
        assert.equal(document.activeElement === input, true, 'query dispatch retains the actual input, not the grid cursor')
        assert.equal(connection.synchronizeView(treeResponse(connection.controller, [
          { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
          { kind: 'leaf', id: 'r2', cells: { name: 'Beta', score: 2 } },
        ], index + 2)).ok, true)
        await Promise.resolve()
        assert.equal(document.activeElement === input, true, 'accepted source publication retains query focus')
      }
      const selection = document.createElement('input'); cells[0].append(selection)
      connection.bindRowSelectionControl(selection, { rowID: 'r1' })
      selection.focus(); await Promise.resolve()
      assert.equal(document.activeElement === selection, true, JSON.stringify({
        criterion: 'cursor publication retains native descendant focus', profile: create === createDataGrid ? 'grid' : 'treegrid',
        activeTag: document.activeElement?.tagName, activeRole: document.activeElement?.getAttribute('role'),
        activeIsCell: cells.includes(document.activeElement), connected: selection.isConnected, disabled: selection.disabled,
      }))
      const space = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
      selection.dispatchEvent(space)
      assert.equal(space.defaultPrevented, false, 'the native checkbox owns its Space activation')
      selection.click(); await Promise.resolve()
      assert.equal(document.activeElement === selection, true, 'accepted row selection retains native focus')
      assert.deepEqual(connection.getProjection().rowSelection, { kind: 'explicit-rows', rowIDs: ['r1'] })
      assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'name' } }), true)
      connection.focusCurrent(); await Promise.resolve()
      assert.equal(document.activeElement === cells[0], true, 'explicit grid focus still takes effect')
      cells[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      await Promise.resolve()
      assert.equal(document.activeElement === cells[1], true, 'owned keyboard navigation still restores its target')
    } finally { connection.disconnect(); await window.happyDOM.close() }
  }
})

test('DOM DataGrid projects ARIA, emits one reveal, restores focus, and tears down listeners', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  root.tabIndex = 0
  document.body.append(root)
  const commands = []
  const connection = createDataGrid({ columns, root, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)

  const header = document.createElement('div')
  connection.setColumnHeaderAttributes(header, { columnID: 'name' })
  assert.equal(header.id, 'sectile-tabular-header-s%3Aheader%3Aname')
  assert.equal(header.getAttribute('aria-colindex'), '1')

  const first = document.createElement('div')
  root.append(first)
  assert.equal(connection.registerCell(first, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  first.focus()
  assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r1', columnID: 'name' })
  root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
  assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r2', columnID: 'name' })
  const reveals = commands.filter((command) => command.type === 'request-reveal-cell')
  assert.equal(reveals.length, 1)
  connection.focusCurrent()
  assert.equal(commands.filter((command) => command.type === 'request-reveal-cell').length, 1)

  const second = document.createElement('div')
  root.append(second)
  assert.equal(connection.registerCell(second, {
    cell: { rowID: 'r2', columnID: 'name' },
    expectedProjectionGeneration: connection.getProjection().generation,
  }).ok, true)
  await Promise.resolve()
  assert.equal(document.activeElement, second)
  assert.equal(root.getAttribute('role'), 'grid')
  assert.equal(second.getAttribute('role'), 'gridcell')
  assert.equal(second.tabIndex, 0)
  assert.equal(connection.requestRevealCell({ rowID: 'r1', columnID: 'name' }, connection.getProjection().generation - 1), false)

  const writes = []
  for (const [element, id] of [[first, 'r1'], [second, 'r2']]) {
    const set = element.setAttribute.bind(element)
    element.setAttribute = (key, value) => { writes.push([id, key]); set(key, value) }
  }
  assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'name' } }), true)
  assert.equal(first.tabIndex, 0)
  assert.equal(second.tabIndex, -1)
  assert.deepEqual(writes.filter(([, key]) => key !== 'tabindex' && key !== 'data-current'), [])
  // The marker moves with the tab stop and never needs focus.
  assert.equal(first.hasAttribute('data-current'), true)
  assert.equal(second.hasAttribute('data-current'), false)
  writes.length = 0
  assert.equal(connection.handleEvent({ type: 'toggle-row-selection', rowID: 'r1' }), true)
  assert.deepEqual(writes, [['r1', 'aria-selected']])
  assert.equal(connection.handleEvent({ type: 'toggle-row-selection', rowID: 'r1' }), true)

  const bulkSelection = document.createElement('button')
  const styledSelection = document.createElement('button')
  root.append(styledSelection)
  root.append(bulkSelection)
  connection.bindRowSelectionControl(styledSelection, { rowID: 'r1' })
  assert.equal(styledSelection.getAttribute('role'), 'checkbox')
  assert.equal(styledSelection.getAttribute('aria-checked'), 'false')
  styledSelection.click()
  assert.equal(styledSelection.getAttribute('aria-checked'), 'true')
  styledSelection.click()
  assert.equal(styledSelection.getAttribute('aria-checked'), 'false')
  connection.bindBulkSelectionControl(bulkSelection, { target: { kind: 'all-matching' } })
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'false')
  connection.handleEvent({ type: 'toggle-row-selection', rowID: 'r1' })
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'mixed')
  bulkSelection.click()
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'true')
  bulkSelection.click()
  assert.equal(bulkSelection.getAttribute('aria-checked'), 'false')

  const revision = connection.getSnapshot().revision
  connection.disconnect()
  root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
  assert.equal(connection.getSnapshot().revision, revision)
  assert.equal(root.hasAttribute('role'), false)
})

test('DOM DataGrid makes the first available cell its one Tab stop until a cell becomes current', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    // Registered out of visual order, with the first projected cell disabled.
    const cells = {}
    for (const [rowID, columnID, disabled] of [['r2', 'name'], ['r1', 'score'], ['r1', 'name', true]]) {
      const element = document.createElement('div')
      root.append(element)
      assert.equal(connection.registerCell(element, { cell: { rowID, columnID }, disabled }).ok, true)
      cells[`${rowID}:${columnID}`] = element
    }
    await Promise.resolve()
    assert.equal(connection.getProjection().cursor.current, null)
    assert.equal(root.getAttribute('tabindex'), '-1')
    assert.deepEqual(Object.entries(cells).map(([key, cell]) => [key, cell.getAttribute('tabindex')]),
      [['r2:name', '-1'], ['r1:score', '0'], ['r1:name', '-1']])

    // The root still forwards focus it receives, such as a pointer press on its padding, to that cell.
    root.focus()
    await Promise.resolve()
    assert.equal(document.activeElement, cells['r1:score'])
    assert.deepEqual(connection.getProjection().cursor.current, { rowID: 'r1', columnID: 'score' })
    assert.equal(root.getAttribute('tabindex'), '-1')
    assert.equal(cells['r1:score'].getAttribute('tabindex'), '0')

    // A pointer focus on the root returns to the current cell instead of staying there.
    cells['r2:name'].focus()
    root.focus()
    await Promise.resolve()
    assert.equal(document.activeElement, cells['r2:name'])
  } finally {
    connection.disconnect()
    assert.equal(root.hasAttribute('tabindex'), false)
    await window.happyDOM.close()
  }
})

// The element a Tab (or Shift+Tab) press focuses from `from`: the next element in document order that is a Tab stop,
// with the focus events a browser fires, so a root that forwards its focus is followed to where it sends it.
function pressTab(document, from, backwards = false) {
  const stops = [...document.querySelectorAll('*')].filter((element) => {
    const tabindex = element.getAttribute('tabindex')
    return tabindex === null ? element.tagName === 'BUTTON' : Number(tabindex) >= 0
  })
  const index = stops.indexOf(from)
  const next = stops[backwards ? index - 1 : index + 1]
  if (next !== undefined) next.focus()
  return next === undefined ? null : document.activeElement
}

for (const [name, create, response, cellAddresses, firstCell] of [
  ['DataGrid', createDataGrid, clientResponse, [['r2', 'name'], ['r1', 'score'], ['r1', 'name', true]], 'r1:score'],
  ['DataTreeGrid', createDataTreeGrid, treeResponse, [['r1', 'score'], ['group:a', 'name'], ['group:a', 'score']], 'group:a:name'],
]) {
  test(`DOM ${name} reaches every control before its cells by forward Tab and keeps one Tab stop for the cells`, async () => {
    const window = new Window()
    const document = window.document
    const before = document.createElement('button')
    const root = document.createElement('div')
    const sort = document.createElement('button')
    const notice = document.createElement('div')
    const retry = document.createElement('button')
    notice.append(retry)
    root.append(sort, notice)
    const after = document.createElement('button')
    document.body.append(before, root, after)
    const connection = create({ columns, root })
    try {
      assert.equal(connection.synchronizeView(response(connection.controller)).ok, true)
      const cells = {}
      for (const [rowID, columnID, disabled] of cellAddresses) {
        const element = document.createElement('div')
        root.append(element)
        assert.equal(connection.registerCell(element, { cell: { rowID, columnID }, disabled }).ok, true)
        cells[`${rowID}:${columnID}`] = element
      }
      await Promise.resolve()
      assert.equal(connection.getProjection().cursor.current, null)
      // One Tab stop for the cells, and it is not the root: the root would forward focus past the controls before the cells.
      assert.equal(root.getAttribute('tabindex'), '-1')
      assert.deepEqual(Object.entries(cells).filter(([, cell]) => cell.getAttribute('tabindex') === '0').map(([key]) => key), [firstCell])

      before.focus()
      const forward = [pressTab(document, before)]
      while (forward.length < 6 && forward.at(-1) !== null && forward.at(-1) !== after) forward.push(pressTab(document, forward.at(-1)))
      assert.deepEqual(forward, [sort, retry, cells[firstCell], after], 'forward Tab visits the controls in document order, then the cells, then leaves')
      const backward = [pressTab(document, after, true)]
      while (backward.length < 6 && backward.at(-1) !== before) backward.push(pressTab(document, backward.at(-1), true))
      assert.deepEqual(backward, [cells[firstCell], retry, sort, before], 'Shift+Tab visits the same stops in reverse')
      // The cell that took focus is the current cell, and the Tab stop stays on it.
      assert.deepEqual(connection.getProjection().cursor.current, { rowID: firstCell.split(':').slice(0, -1).join(':'), columnID: firstCell.split(':').at(-1) })
      assert.deepEqual(Object.entries(cells).filter(([, cell]) => cell.getAttribute('tabindex') === '0').map(([key]) => key), [firstCell])
      assert.equal(root.getAttribute('tabindex'), '-1')
    } finally {
      connection.disconnect()
      await window.happyDOM.close()
    }
  })
}

test('DOM DataGrid stays the single Tab stop on its root while it has no cell to enter', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  const sort = document.createElement('button')
  root.append(sort)
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    await Promise.resolve()
    assert.equal(root.getAttribute('tabindex'), '0', 'a grid without cells keeps its root focusable, and focus on it stays there')
    root.focus()
    assert.equal(document.activeElement, root)
    assert.equal(pressTab(document, root), sort, 'forward Tab from the root reaches the control inside it')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

const tabStops = (cells) => Object.entries(cells).filter(([, cell]) => cell.getAttribute('tabindex') === '0').map(([key]) => key)

for (const [name, create, response, profile, first] of [
  ['DataGrid', createDataGrid, clientResponse, 'data-grid', { rowID: 'r1', columnID: 'name' }],
  ['DataTreeGrid', createDataTreeGrid, treeResponse, 'data-tree-grid', { rowID: 'group:a', columnID: 'name' }],
]) {
  test(`DOM ${name} server attributes name the same single Tab stop its connection projects`, async () => {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    document.body.append(root)
    const connection = create({ columns, root })
    try {
      const context = () => ({ profile, snapshot: connection.getSnapshot(), projection: connection.getProjection() })
      assert.equal(getTabularGridRootAttributes(context())['tabindex'], 0, 'a grid without rows keeps the root as its stop')
      assert.equal(connection.synchronizeView(response(connection.controller)).ok, true)
      const addresses = connection.getProjection().rows.flatMap((row) => row.cells)
      assert.ok(addresses.length >= 2)
      const stops = (disabled = undefined) => addresses.filter((cell) => getTabularGridCellAttributes(context(), { cell, disabled: disabled?.(cell) })['tabindex'] === 0)
      // Server rendering has no cursor: the root yields to exactly one cell, the first of the first row.
      assert.equal(getTabularGridRootAttributes(context())['tabindex'], -1)
      assert.deepEqual(stops(), [first])
      assert.deepEqual(stops((cell) => cell.rowID === first.rowID && cell.columnID === first.columnID), [], 'a disabled entry cell claims no stop; the connection picks the next one')
      // Hydration: registering the cells changes none of those attributes.
      const cells = {}
      for (const cell of addresses) {
        const element = document.createElement('div')
        root.append(element)
        assert.equal(connection.registerCell(element, { cell }).ok, true)
        cells[`${cell.rowID}:${cell.columnID}`] = element
      }
      await Promise.resolve()
      assert.deepEqual(tabStops(cells), [`${first.rowID}:${first.columnID}`])
      assert.equal(root.getAttribute('tabindex'), '-1')
      assert.equal(root.getAttribute('tabindex'), String(getTabularGridRootAttributes(context())['tabindex']))
      // A current cell takes the stop from the entry cell in the server attributes too.
      const other = addresses.find((cell) => cell.rowID !== first.rowID || cell.columnID !== first.columnID)
      assert.equal(connection.handleEvent({ type: 'focus-cell', cell: other }), true)
      assert.deepEqual(stops(), [other])
      await Promise.resolve()
      assert.deepEqual(tabStops(cells), [`${other.rowID}:${other.columnID}`])
    } finally {
      connection.disconnect()
      await window.happyDOM.close()
    }
  })
}

test('DOM DataGrid keeps exactly one Tab stop while cells leave, return, refresh and become disabled', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root, controlled: { cursor: true, edit: true }, initialValues: { cursor: { current: null }, edit: { kind: 'navigation' } } })
  const cursor = (current) => assert.equal(connection.syncControlledValues({ cursor: { current }, edit: { kind: 'navigation' } }).ok, true)
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const cells = {}, releases = {}, options = {}
    for (const [rowID, columnID] of [['r1', 'name'], ['r1', 'score'], ['r2', 'name'], ['r2', 'score']]) {
      const element = document.createElement('div')
      root.append(element)
      options[`${rowID}:${columnID}`] = { cell: { rowID, columnID } }
      const result = connection.registerCell(element, options[`${rowID}:${columnID}`])
      assert.equal(result.ok, true)
      cells[`${rowID}:${columnID}`] = element
      releases[`${rowID}:${columnID}`] = result.value
    }
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])

    // The entry cell leaves: the next cell in order is the stop.
    releases['r1:name']()
    delete cells['r1:name']
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])

    // A projection refresh writes every cell's tab index again.
    connection.refresh(true)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')

    // A cell becomes current and takes the stop; when the cursor returns to null the entry cell comes back.
    cursor({ rowID: 'r2', columnID: 'name' })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:name'])
    cursor(null)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])

    // A cursor that points at a cell that is not mounted leaves the grid without a stop unless an entry cell stands in.
    cursor({ rowID: 'r2', columnID: 'score' })
    releases['r2:score']()
    delete cells['r2:score']
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')

    // A host that disables the entry cell through `setCellAttributes` moves the stop without registering it again.
    connection.setCellAttributes(cells['r1:score'], { ...options['r1:score'], disabled: true })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:name'])
    connection.setCellAttributes(cells['r1:score'], { ...options['r1:score'], disabled: false })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

for (const [name, create, response, profile, first] of [
  ['DataGrid', createDataGrid, clientResponse, 'data-grid', { rowID: 'r1', columnID: 'name' }],
  ['DataTreeGrid', createDataTreeGrid, treeResponse, 'data-tree-grid', { rowID: 'group:a', columnID: 'name' }],
]) {
  test(`DOM ${name} makes the first cell its host's isCellDisabled leaves enabled the Tab stop, in attributes and in the connection`, async () => {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    document.body.append(root)
    const blocked = (cell) => cell.rowID === first.rowID && cell.columnID === first.columnID
    const connection = create({ columns, root, isCellDisabled: blocked })
    try {
      assert.equal(connection.synchronizeView(response(connection.controller)).ok, true)
      const context = () => ({ profile, snapshot: connection.getSnapshot(), projection: connection.getProjection() })
      const addresses = connection.getProjection().rows.flatMap((row) => row.cells)
      const stops = addresses.filter((cell) => getTabularGridCellAttributes(context(), { cell })['tabindex'] === 0)
      // The cursor cannot enter the first cell, so it is not the stop; exactly one cell it can enter is.
      assert.equal(stops.length, 1)
      assert.equal(blocked(stops[0]), false)
      assert.equal(getTabularGridRootAttributes(context())['tabindex'], -1)
      const cells = {}
      for (const cell of addresses) {
        const element = document.createElement('div')
        root.append(element)
        assert.equal(connection.registerCell(element, { cell }).ok, true)
        cells[`${cell.rowID}:${cell.columnID}`] = element
      }
      await Promise.resolve()
      assert.deepEqual(tabStops(cells), [`${stops[0].rowID}:${stops[0].columnID}`], 'the connection agrees with the attributes')
      // The stop is a cell the cursor accepts, and the one it refuses is not.
      assert.equal(connection.handleEvent({ type: 'focus-cell', cell: first }), false)
      assert.equal(connection.getProjection().cursor.current, null)
      assert.equal(connection.handleEvent({ type: 'focus-cell', cell: stops[0] }), true)
    } finally {
      connection.disconnect()
      await window.happyDOM.close()
    }
  })

  test(`DOM ${name} keeps the root as the stop when its host's isCellDisabled leaves no cell enabled`, async () => {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    document.body.append(root)
    const connection = create({ columns, root, isCellDisabled: () => true })
    try {
      assert.equal(connection.synchronizeView(response(connection.controller)).ok, true)
      const context = () => ({ profile, snapshot: connection.getSnapshot(), projection: connection.getProjection() })
      const addresses = connection.getProjection().rows.flatMap((row) => row.cells)
      assert.ok(addresses.length > 0)
      assert.deepEqual(addresses.filter((cell) => getTabularGridCellAttributes(context(), { cell })['tabindex'] === 0), [])
      assert.equal(getTabularGridRootAttributes(context())['tabindex'], 0)
      const cells = {}
      for (const cell of addresses) {
        const element = document.createElement('div')
        root.append(element)
        assert.equal(connection.registerCell(element, { cell }).ok, true)
        cells[`${cell.rowID}:${cell.columnID}`] = element
      }
      await Promise.resolve()
      assert.deepEqual(tabStops(cells), [])
      assert.equal(root.getAttribute('tabindex'), '0')
    } finally {
      connection.disconnect()
      await window.happyDOM.close()
    }
  })
}

function mountedGrid(document, root, connection, addresses) {
  const cells = {}, releases = {}
  for (const [rowID, columnID] of addresses) {
    const element = document.createElement('div')
    root.append(element)
    const result = connection.registerCell(element, { cell: { rowID, columnID } })
    assert.equal(result.ok, true)
    cells[`${rowID}:${columnID}`] = element
    releases[`${rowID}:${columnID}`] = result.value
  }
  return { cells, releases }
}
const allAddresses = [['r1', 'name'], ['r1', 'score'], ['r2', 'name'], ['r2', 'score']]

test('DOM DataGrid stands in only a cell the cursor accepts when the entry cell is not mounted and the host disables a column', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root, isCellDisabled: ({ columnID }) => columnID === 'name' })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    // The window starts at r2: the entry cell, r1:score, has no element, and r2:name is the first cell in order that does.
    const { cells } = mountedGrid(document, root, connection, [['r2', 'name'], ['r2', 'score']])
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'], 'the stand-in is a cell `focus-cell` takes, not the first cell in order')
    assert.equal(root.getAttribute('tabindex'), '-1')
    assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'name' } }), false)
    // A pointer or script focus on the root lands on the same cell.
    root.focus()
    await Promise.resolve()
    assert.equal(document.activeElement, cells['r2:score'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid keeps exactly one Tab stop when the host predicate changes its answers and the grid refreshes', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  let blocked = null
  const connection = createDataGrid({ columns, root, isCellDisabled: ({ rowID, columnID }) => blocked === `${rowID}:${columnID}` })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells } = mountedGrid(document, root, connection, allAddresses)
    // The host's answer changes after the cells wrote their attributes and before the first entry pass. The grid
    // keeps the answer it has until it refreshes, so the stop never doubles.
    blocked = 'r1:name'
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    connection.setCellAttributes(cells['r2:score'], { cell: { rowID: 'r2', columnID: 'score' } })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    // A forced refresh asks again, and the old entry gives its stop up.
    connection.refresh()
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')
    blocked = null
    connection.refresh()
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid asks the host predicate for the cells before its entry once per rows array and forced refresh, not per registration burst', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  let asked = 0
  const blocked = new Set(['r1:name', 'r1:score'])
  const connection = createDataGrid({ columns, root, isCellDisabled: ({ rowID, columnID }) => { asked += 1; return blocked.has(`${rowID}:${columnID}`) } })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const context = () => ({ profile: 'data-grid', snapshot: connection.getSnapshot(), projection: connection.getProjection() })
    const addresses = connection.getProjection().rows.flatMap((row) => row.cells)
    // The grid's own attributes asked once at the first view: two disabled cells and the first enabled one. Every
    // cell's attributes read that same answer.
    assert.equal(asked, 3)
    for (const cell of addresses) getTabularGridCellAttributes(context(), { cell })
    getTabularGridRootAttributes(context())
    assert.equal(asked, 3)
    const { cells, releases } = mountedGrid(document, root, connection, allAddresses)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:name'])
    // Registration bursts, removals and attribute changes leave the answer alone.
    const settled = asked
    for (let round = 0; round < 5; round += 1) {
      releases['r2:score']()
      const element = document.createElement('div')
      root.append(element)
      releases['r2:score'] = connection.registerCell(element, { cell: { rowID: 'r2', columnID: 'score' } }).value
      connection.setCellAttributes(element, { cell: { rowID: 'r2', columnID: 'score' }, disabled: round % 2 === 0 })
      await Promise.resolve()
    }
    assert.equal(asked, settled, 'no host predicate call per burst')
    // A forced refresh is the boundary that asks again: the same three cells.
    connection.refresh()
    await Promise.resolve()
    assert.equal(asked - settled, 3)
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid makes the root the Tab stop when the cursor is on an unmounted cell and no registered cell can stand in', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const cells = {}
    for (const [rowID, columnID] of [['r1', 'name'], ['r1', 'score']]) {
      const element = document.createElement('div')
      root.append(element)
      assert.equal(connection.registerCell(element, { cell: { rowID, columnID }, disabled: true }).ok, true)
      cells[`${rowID}:${columnID}`] = element
    }
    assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'score' } }), true)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), [])
    assert.equal(root.getAttribute('tabindex'), '0', 'the grid keeps a stop instead of none')
    // The cursor cell arrives: it is the stop and the root gives it up, so the controls before the cells stay reachable.
    const element = document.createElement('div')
    root.append(element)
    assert.equal(connection.registerCell(element, { cell: { rowID: 'r2', columnID: 'score' } }).ok, true)
    cells['r2:score'] = element
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid hands the stop between the root and a cell as cells leave and come back', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells, releases } = mountedGrid(document, root, connection, [['r1', 'name']])
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    assert.equal(root.getAttribute('tabindex'), '-1')
    // The only cell leaves: the root is the stop; it comes back: the cell takes the stop from the root.
    releases['r1:name']()
    await Promise.resolve()
    assert.equal(root.getAttribute('tabindex'), '0')
    assert.equal(cells['r1:name'].getAttribute('tabindex'), '-1')
    const again = mountedGrid(document, root, connection, [['r1', 'name']])
    await Promise.resolve()
    assert.deepEqual(tabStops(again.cells), ['r1:name'])
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid keeps one Tab stop when a forced refresh finds a stand-in as the stop', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root, isCellDisabled: ({ columnID }) => columnID === 'name' })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells } = mountedGrid(document, root, connection, [['r2', 'name'], ['r2', 'score']])
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'])
    connection.refresh()
    assert.deepEqual(tabStops(cells), ['r2:score'], 'the refresh keeps the stand-in without waiting')
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid keeps one Tab stop when the stop element is registered again under another key before the pass', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells, releases } = mountedGrid(document, root, connection, allAddresses)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    // The stop element leaves its cell and is bound to another one in the same burst.
    const element = cells['r1:name']
    releases['r1:name']()
    delete cells['r1:name']
    releases['r2:score']()
    delete cells['r2:score']
    assert.equal(connection.registerCell(element, { cell: { rowID: 'r2', columnID: 'score' } }).ok, true)
    cells['r2:score'] = element
    await Promise.resolve()
    // The entry cell has no element, so the first registered cell stands in; the moved element is not a second stop.
    assert.deepEqual(tabStops(cells), ['r1:score'])
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid writes nothing after it is disconnected with a pass pending', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const { cells } = mountedGrid(document, root, connection, allAddresses)
  connection.disconnect()
  await Promise.resolve()
  assert.equal(root.hasAttribute('tabindex'), false)
  assert.deepEqual(tabStops(cells), [])
  await window.happyDOM.close()
})

test('DOM DataGrid keeps its stop when a click lands on a cell the cursor refuses', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root, isCellDisabled: ({ rowID, columnID }) => rowID === 'r2' && columnID === 'name' })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells } = mountedGrid(document, root, connection, allAddresses)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    cells['r2:name'].dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }))
    cells['r2:name'].dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    cells['r2:name'].focus()
    await Promise.resolve()
    assert.equal(connection.getProjection().cursor.current, null, 'the cursor refused it')
    assert.deepEqual(tabStops(cells), ['r1:name'])
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid keeps one Tab stop when the cursor leaves an unmounted cell for a mounted one (a virtualized window)', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells, releases } = mountedGrid(document, root, connection, allAddresses)
    await Promise.resolve()
    assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'score' } }), true)
    // The window moves away from the cell that holds the cursor: the entry cell stands in as the stop.
    releases['r2:score']()
    delete cells['r2:score']
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    // A cell of the window becomes current: it is the stop, and the entry cell gives it up.
    assert.equal(connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'name' } }), true)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:name'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid keeps one Tab stop when a controlled cursor moves from a mounted cell to one that is not mounted', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root, controlled: { cursor: true, edit: true }, initialValues: { cursor: { current: null }, edit: { kind: 'navigation' } } })
  const cursor = (current) => assert.equal(connection.syncControlledValues({ cursor: { current }, edit: { kind: 'navigation' } }).ok, true)
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells } = mountedGrid(document, root, connection, allAddresses.filter(([rowID, columnID]) => `${rowID}:${columnID}` !== 'r2:score'))
    cursor({ rowID: 'r2', columnID: 'name' })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:name'])
    cursor({ rowID: 'r2', columnID: 'score' })
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'], 'the entry cell stands in for the cursor cell that has no element')
    assert.equal(root.getAttribute('tabindex'), '-1')
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid moves its entry cell with a reordered row set and a reordered column', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    const { cells } = mountedGrid(document, root, connection, allAddresses)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:name'])
    assert.equal(connection.handleEvent({ type: 'move-column', columnID: 'score', target: 'start' }), true)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r1:score'], 'the first column changed')
    // The source answers a reload with the rows in another order.
    const reload = connection.requestView()
    assert.equal(reload.ok, true, JSON.stringify(reload.error))
    const answered = connection.synchronizeView({ ...clientResponse(connection.controller, [{ id: 'r2', name: 'Beta', score: 2 }, { id: 'r1', name: 'Alpha', score: 1 }]), viewRevision: 2 })
    assert.equal(answered.ok, true, JSON.stringify(answered.error))
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'], 'the first row changed')
    connection.refresh(true)
    await Promise.resolve()
    assert.deepEqual(tabStops(cells), ['r2:score'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid with rows but no cell it can enter keeps the root as its Tab stop', async () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({ columns, root })
  try {
    assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
    await Promise.resolve()
    assert.equal(root.getAttribute('tabindex'), '0', 'rows without registered cells')
    const cells = {}
    for (const [rowID, columnID] of [['r1', 'name'], ['r1', 'score']]) {
      const element = document.createElement('div')
      root.append(element)
      assert.equal(connection.registerCell(element, { cell: { rowID, columnID }, disabled: true }).ok, true)
      cells[`${rowID}:${columnID}`] = element
    }
    await Promise.resolve()
    assert.equal(root.getAttribute('tabindex'), '0', 'every registered cell is disabled')
    assert.deepEqual(tabStops(cells), [])
    connection.setCellAttributes(cells['r1:score'], { cell: { rowID: 'r1', columnID: 'score' }, disabled: false })
    await Promise.resolve()
    assert.equal(root.getAttribute('tabindex'), '-1')
    assert.deepEqual(tabStops(cells), ['r1:score'])
  } finally {
    connection.disconnect()
    await window.happyDOM.close()
  }
})

test('DOM DataGrid retains indexed row and column projection across dense cell registration and refresh', () => {
  for (const [rowCount, columnCount] of [[10, 20], [20, 40], [40, 80]]) {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    const projectionColumns = Array.from({ length: columnCount }, (_, index) => ({
      id: `c${index}`,
      capabilities: index % 2 === 0 ? ['edit'] : [],
    }))
    const records = Array.from({ length: rowCount }, (_, rowIndex) => Object.fromEntries([
      ['id', `r${rowIndex}`],
      ...projectionColumns.map((column, columnIndex) => [column.id, rowIndex * columnCount + columnIndex]),
    ]))
    const connection = createDataGrid({
      columns: projectionColumns,
      root,
      initialValues: {
        accessState: {
          kind: 'window',
          window: { revision: 0, requestGeneration: 0, start: 0, size: rowCount, total: null, pending: null },
        },
      },
    })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller, records, {
      revision: 0, columns: projectionColumns, headers: [],
    })).ok, true)

    const projection = connection.getProjection()
    const accepted = connection.getSnapshot().tabular.state.acceptedViewState
    assert.notEqual(accepted.kind, 'none')
    const schemaColumns = accepted.view.columnSchema.columns
    const rowCellDomains = new Set(projection.rows.map((row) => row.cells))
    const columnPartitions = new Set([projection.columns.start, projection.columns.center, projection.columns.end])
    const some = Array.prototype.some
    const find = Array.prototype.find
    const findIndex = Array.prototype.findIndex
    const filter = Array.prototype.filter
    const indexOf = Array.prototype.indexOf
    const iterator = Array.prototype[Symbol.iterator]
    let rowDomainScans = 0
    let cellDomainScans = 0
    let schemaDomainScans = 0
    let columnDomainScans = 0
    let columnDomainIterations = 0
    const classify = (receiver) => {
      if (receiver === projection.rows) rowDomainScans += 1
      else if (rowCellDomains.has(receiver)) cellDomainScans += 1
      else if (receiver === schemaColumns) schemaDomainScans += 1
    }
    Array.prototype.some = function(...args) { classify(this); return some.apply(this, args) }
    Array.prototype.find = function(...args) { classify(this); return find.apply(this, args) }
    Array.prototype.findIndex = function(...args) { classify(this); return findIndex.apply(this, args) }
    Array.prototype.filter = function(...args) { classify(this); return filter.apply(this, args) }
    Array.prototype.indexOf = function(...args) {
      if (columnPartitions.has(this)) columnDomainScans += 1
      return indexOf.apply(this, args)
    }
    Array.prototype[Symbol.iterator] = function(...args) {
      if (columnPartitions.has(this)) columnDomainIterations += 1
      return iterator.apply(this, args)
    }
    const cells = []
    try {
      for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
        for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
          const element = document.createElement('div')
          cells.push(element)
          assert.equal(connection.registerCell(element, {
            cell: { rowID: `r${rowIndex}`, columnID: `c${columnIndex}` },
          }).ok, true)
        }
      }
      connection.refresh()
    } finally {
      Array.prototype.some = some
      Array.prototype.find = find
      Array.prototype.findIndex = findIndex
      Array.prototype.filter = filter
      Array.prototype.indexOf = indexOf
      Array.prototype[Symbol.iterator] = iterator
    }
    assert.equal(rowDomainScans, 0, `row domain rescanned at ${rowCount}x${columnCount}`)
    assert.equal(cellDomainScans, 0, `row cell domain rescanned at ${rowCount}x${columnCount}`)
    assert.equal(schemaDomainScans, 0, `schema domain rescanned at ${rowCount}x${columnCount}`)
    assert.equal(columnDomainScans, 0, `column domain searched at ${rowCount}x${columnCount}`)
    assert.equal(columnDomainIterations, 0, `column partitions recopied at ${rowCount}x${columnCount}`)
    const last = cells.at(-1)
    // The one header row comes first, so the last of rowCount body rows is row rowCount + 1.
    assert.equal(last.getAttribute('aria-rowindex'), String(rowCount + 1))
    assert.equal(last.getAttribute('aria-colindex'), String(columnCount))
    assert.equal(last.getAttribute('aria-readonly'), String((columnCount - 1) % 2 !== 0))
    connection.disconnect()
  }
})

test('DOM Tabular Grid resolves cell event targets by ancestry without registry scans', () => {
  for (const size of [1_000, 10_000]) {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    document.body.append(root)
    const projectionColumns = Array.from({ length: size }, (_, index) => ({ id: `c${index}` }))
    const record = Object.fromEntries([['id', 'r0'], ...projectionColumns.map((column, index) => [column.id, index])])
    const connection = createDataGrid({ columns: projectionColumns, root })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller, [record], {
      revision: 0, columns: projectionColumns, headers: [],
    })).ok, true)

    const cells = []
    const fragment = document.createDocumentFragment()
    let releaseLast
    for (let index = 0; index < size; index += 1) {
      const cell = document.createElement('div')
      cells.push(cell)
      fragment.append(cell)
      const registered = connection.registerCell(cell, { cell: { rowID: 'r0', columnID: `c${index}` } })
      assert.equal(registered.ok, true)
      if (index === size - 1) releaseLast = registered.value
    }
    root.append(fragment)
    const lastCell = cells.at(-1)
    const target = document.createElement('input')
    lastCell.append(target)

    const contains = cells.map((cell) => cell.contains)
    let containsCalls = 0
    for (let index = 0; index < cells.length; index += 1) {
      cells[index].contains = function(...args) {
        containsCalls += 1
        return contains[index].apply(this, args)
      }
    }
    try {
      target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
      assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r0', columnID: `c${size - 1}` })
      for (let iteration = 0; iteration < 20; iteration += 1) {
        target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
      }
      target.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }))
      lastCell.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    } finally {
      for (let index = 0; index < cells.length; index += 1) cells[index].contains = contains[index]
    }
    assert.equal(containsCalls, 0, `registered-cell contains scan at ${size} cells`)

    assert.equal(typeof releaseLast, 'function')
    releaseLast()
    cells[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r0', columnID: 'c0' })
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r0', columnID: 'c0' })

    const replacement = document.createElement('div')
    const replacementTarget = document.createElement('button')
    replacement.append(replacementTarget)
    root.append(replacement)
    const registeredReplacement = connection.registerCell(replacement, { cell: { rowID: 'r0', columnID: `c${size - 1}` } })
    assert.equal(registeredReplacement.ok, true)
    replacementTarget.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    assert.deepEqual(connection.getSnapshot().cursor.current, { rowID: 'r0', columnID: `c${size - 1}` })
    connection.disconnect()
  }

  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const tree = createDataTreeGrid({ columns, root })
  assert.equal(tree.synchronizeView(treeResponse(tree.controller)).ok, true)
  const cell = document.createElement('div')
  const target = document.createElement('button')
  cell.append(target)
  root.append(cell)
  assert.equal(tree.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  let containsCalls = 0
  const contains = cell.contains
  cell.contains = function(...args) { containsCalls += 1; return contains.apply(this, args) }
  target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
  assert.deepEqual(tree.getSnapshot().cursor.current, { rowID: 'r1', columnID: 'name' })
  assert.equal(containsCalls, 0)
  tree.disconnect()
})

test('ISSUE-157: DOM DataTreeGrid preserves canonical context cell membership through Virtual composition', () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const commands = []
  const tree = createDataTreeGrid({
    columns,
    root,
    onCommand: (command) => commands.push(command),
    initialValues: {
      query: {
        sort: [], filters: [],
        groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }],
        aggregates: [], pivots: [],
      },
      accessState: {
        kind: 'window',
        window: { revision: 0, requestGeneration: 0, start: 1, size: 1, total: null, pending: null },
      },
    },
  })
  const rows = [
    { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: true, contextOnly: true, cells: { name: 'A', score: 3 } },
    { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1 } },
  ]
  assert.equal(tree.synchronizeView(treeResponse(tree.controller, rows)).ok, true)
  const projection = tree.getProjection()
  assert.deepEqual(projection.rows.map(({ rowID, cells }) => [rowID, cells.length]), [['group:a', 0], ['r1', 2]])

  const contextCell = { rowID: 'group:a', columnID: 'name' }
  const leafCell = { rowID: 'r1', columnID: 'name' }
  const projectedCellArrays = new Set(projection.rows.map((row) => row.cells))
  const originals = Object.fromEntries(['find', 'findIndex', 'some', 'includes'].map((name) => [name, Array.prototype[name]]))
  let rowCellScans = 0
  for (const name of Object.keys(originals)) {
    Array.prototype[name] = function(...args) {
      if (projectedCellArrays.has(this)) rowCellScans += 1
      return originals[name].apply(this, args)
    }
  }
  let releaseLeaf
  try {
    const phantom = document.createElement('div')
    root.append(phantom)
    const rejected = tree.registerCell(phantom, { cell: contextCell })
    assert.equal(rejected.ok, false)
    assert.equal(rejected.error.code, 'profile-view-mismatch')
    assert.equal(phantom.hasAttribute('role'), false)
    assert.equal(phantom.hasAttribute('data-row-id'), false)
    assert.equal(tree.requestRevealCell(contextCell), false)

    const leaf = document.createElement('div')
    root.append(leaf)
    const registered = tree.registerCell(leaf, { cell: leafCell })
    assert.equal(registered.ok, true)
    releaseLeaf = registered.value
    assert.equal(leaf.getAttribute('role'), 'gridcell')
    assert.equal(tree.requestRevealCell(leafCell), true)
    assert.equal(commands.some((command) => command.type === 'request-reveal-cell' && command.cell.rowID === 'r1'), true)
  } finally {
    for (const [name, method] of Object.entries(originals)) Array.prototype[name] = method
  }
  assert.equal(rowCellScans, 0)
  releaseLeaf?.()

  const virtual = createDataTreeGridVirtualAdapter({
    projection,
    rowExtents: { kind: 'uniform', extent: { kind: 'exact', value: 24 } },
    columnExtents: { kind: 'uniform', extent: { kind: 'exact', value: 80 } },
  })
  const queried = virtual.rowStrategy.tryQuery(virtual.state.rows, { viewport: { x: 0, y: 0, width: 160, height: 48 } })
  assert.equal(queried.ok, true)
  // The context row is laid out as a row, but it holds no cell to locate or to register.
  assert.equal(virtual.locateCell(contextCell), null)
  assert.notEqual(virtual.locateCell(leafCell), null)
  for (const placement of queried.value.placements) {
    for (const columnID of ['name', 'score']) {
      const located = virtual.locateCell({ rowID: placement.id, columnID })
      if (placement.id === 'group:a') {
        assert.equal(located, null)
        continue
      }
      assert.notEqual(located, null)
      const element = document.createElement('div')
      root.append(element)
      const registered = tree.registerCell(element, { cell: located.cell })
      assert.equal(registered.ok, true)
      registered.value()
    }
  }
  assert.equal(tree.registerCell(document.createElement('div'), { cell: contextCell }).ok, false)
  tree.disconnect()
})

test('DOM DataGrid lookup invalidation rebuilds only changed projection domains', () => {
  const rowCount = 12
  const columnCount = 12
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  const projectionColumns = Array.from({ length: columnCount }, (_, index) => ({ id: `c${index}`, capabilities: ['edit'] }))
  const records = Array.from({ length: rowCount }, (_, rowIndex) => Object.fromEntries([
    ['id', `r${rowIndex}`],
    ...projectionColumns.map((column, columnIndex) => [column.id, rowIndex * columnCount + columnIndex]),
  ]))
  const connection = createDataGrid({
    columns: projectionColumns,
    root,
    initialValues: {
      accessState: {
        kind: 'window',
        window: { revision: 0, requestGeneration: 0, start: 0, size: rowCount, total: null, pending: null },
      },
    },
  })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller, records, {
    revision: 0, columns: projectionColumns, headers: [],
  })).ok, true)
  const first = document.createElement('div')
  assert.equal(connection.registerCell(first, { cell: { rowID: 'r0', columnID: 'c0' } }).ok, true)

  assert.equal(connection.controller.requestView().ok, true)
  const rowOnlyResponse = clientResponse(connection.controller, records.map((record) => ({ ...record })), {
    revision: 0, columns: projectionColumns.map((column) => ({ ...column })), headers: [],
  })
  assert.equal(connection.controller.synchronizeView({ ...rowOnlyResponse, viewRevision: 2 }).ok, true)
  connection.getProjection()
  const set = Map.prototype.set
  let rowWrites = 0
  let columnWrites = 0
  Map.prototype.set = function(key, value) {
    if (Array.isArray(value) && value.length === 5 && value[0]?.rowID === key) rowWrites += 1
    if (typeof key === 'string' && key.startsWith('c') && typeof value === 'number') columnWrites += 1
    return set.call(this, key, value)
  }
  try {
    connection.refresh()
    connection.refresh()
  } finally {
    Map.prototype.set = set
  }
  assert.equal(rowWrites, rowCount, 'row-only view replacement should rebuild row lookup exactly once')
  assert.equal(columnWrites, 0, 'row-only view replacement should retain the equivalent column index')

  const reversed = projectionColumns.map((column) => column.id).reverse()
  assert.equal(connection.controller.dispatch({
    type: 'set-column-state',
    columnState: { order: reversed, hidden: [], pinnedStart: [], pinnedEnd: [] },
  }).ok, true)
  connection.getProjection()
  rowWrites = 0
  columnWrites = 0
  Map.prototype.set = function(key, value) {
    if (Array.isArray(value) && value.length === 5 && value[0]?.rowID === key) rowWrites += 1
    if (typeof key === 'string' && key.startsWith('c') && typeof value === 'number') columnWrites += 1
    return set.call(this, key, value)
  }
  try {
    connection.refresh()
    connection.refresh()
  } finally {
    Map.prototype.set = set
  }
  assert.equal(rowWrites, rowCount, 'column reorder should refresh row projections exactly once')
  assert.equal(columnWrites, columnCount, 'column reorder should rebuild the column index exactly once')
  assert.equal(first.getAttribute('aria-colindex'), String(columnCount))

  assert.equal(connection.controller.dispatch({
    type: 'set-column-state',
    columnState: { order: reversed, hidden: ['c0'], pinnedStart: [], pinnedEnd: [] },
  }).ok, true)
  connection.refresh()
  const hidden = connection.registerCell(document.createElement('div'), { cell: { rowID: 'r0', columnID: 'c0' } })
  assert.equal(hidden.ok, false)
  assert.equal(hidden.error.code, 'profile-view-mismatch')
  assert.equal(connection.requestRevealCell({ rowID: 'r0', columnID: 'c0' }), false)
  assert.equal(first.hasAttribute('aria-colindex'), false)

  assert.equal(connection.requestView().ok, true)
  const readonlyColumns = projectionColumns.map((column) => ({ ...column, capabilities: [] }))
  const schemaResponse = clientResponse(connection.controller, records, { revision: 1, columns: readonlyColumns, headers: [] })
  assert.equal(connection.synchronizeView({ ...schemaResponse, viewRevision: 3 }).ok, true)
  const editable = document.createElement('div')
  assert.equal(connection.registerCell(editable, { cell: { rowID: 'r0', columnID: 'c1' } }).ok, true)
  assert.equal(editable.getAttribute('aria-readonly'), 'true')
  connection.disconnect()
})

test('DOM DataTreeGrid retains sibling metadata across row registration and refresh', () => {
  for (const size of [100, 500, 1_000]) {
    const window = new Window()
    const document = window.document
    const root = document.createElement('div')
    const rows = Array.from({ length: size }, (_, index) => ({
      kind: 'leaf', id: `r${index}`, cells: { name: `Row ${index}`, score: index },
    }))
    const connection = createDataTreeGrid({
      columns,
      root,
      windowBlockSize: size,
      initialValues: {
        accessState: {
          kind: 'window',
          window: { revision: 0, requestGeneration: 0, start: 0, size, total: null, pending: null },
        },
      },
    })
    assert.equal(connection.synchronizeView(treeResponse(connection.controller, rows)).ok, true)
    const projection = connection.getProjection()
    const filter = Array.prototype.filter
    const findIndex = Array.prototype.findIndex
    const some = Array.prototype.some
    let rowDomainScans = 0
    const count = (receiver) => { if (receiver === projection.rows) rowDomainScans += 1 }
    Array.prototype.filter = function(...args) { count(this); return filter.apply(this, args) }
    Array.prototype.findIndex = function(...args) { count(this); return findIndex.apply(this, args) }
    Array.prototype.some = function(...args) { count(this); return some.apply(this, args) }
    const elements = []
    try {
      for (let index = 0; index < size; index += 1) {
        const element = document.createElement('div')
        elements.push(element)
        assert.equal(connection.registerRow(element, { rowID: `r${index}` }).ok, true)
      }
      connection.refresh()
    } finally {
      Array.prototype.filter = filter
      Array.prototype.findIndex = findIndex
      Array.prototype.some = some
    }
    assert.equal(rowDomainScans, 0, `tree row domain rescanned at ${size} siblings`)
    assert.equal(elements[0].getAttribute('aria-setsize'), String(size))
    assert.equal(elements[0].getAttribute('aria-posinset'), '1')
    assert.equal(elements.at(-1).getAttribute('aria-posinset'), String(size))

    assert.equal(connection.controller.requestView().ok, true)
    assert.equal(connection.controller.synchronizeView(treeResponse(connection.controller, rows.map((row) => ({ ...row })), 2)).ok, true)
    connection.getProjection()
    const set = Map.prototype.set
    let rowLookupWrites = 0
    Map.prototype.set = function(key, value) {
      if (Array.isArray(value) && value.length === 5 && value[0]?.rowID === key) rowLookupWrites += 1
      return set.call(this, key, value)
    }
    try {
      connection.refresh()
      connection.refresh()
    } finally {
      Map.prototype.set = set
    }
    assert.equal(rowLookupWrites, size, `tree hierarchy lookup should rebuild exactly once at ${size} siblings`)
    connection.disconnect()
  }
})

test('DOM DataTreeGrid projects hierarchy, disclosure, row reveal, and invalid-part failures', () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const commands = []
  const connection = createDataTreeGrid({ columns, root, initialValues: { expansion: ['group:a'] }, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(treeResponse(connection.controller)).ok, true)

  const groupRow = document.createElement('div')
  root.append(groupRow)
  assert.equal(connection.registerRow(groupRow, { rowID: 'group:a' }).ok, true)
  assert.equal(root.getAttribute('role'), 'treegrid')
  assert.equal(groupRow.getAttribute('aria-level'), '1')
  assert.equal(groupRow.getAttribute('aria-expanded'), 'true')

  const disclosure = document.createElement('button')
  groupRow.append(disclosure)
  connection.bindRowDisclosure(disclosure, { rowID: 'group:a' })
  assert.equal(disclosure.getAttribute('aria-expanded'), 'true', 'the disclosure reads what the row shows')
  disclosure.click()
  assert.deepEqual(connection.getSnapshot().tabular.state.expansion, [])
  assert.equal(commands.some((command) => command.type === 'request-view'), true)
  assert.equal(connection.requestRevealRow('r1'), true)
  assert.equal(commands.at(-1).type, 'request-reveal-row')
  assert.equal(commands.at(-1).expectedProjectionGeneration, connection.getProjection().generation)

  const missing = connection.registerRow(document.createElement('div'), { rowID: 'missing' })
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'profile-view-mismatch')
  connection.disconnect()
  assert.equal(root.hasAttribute('role'), false)
})

test('DOM Tabular column sizes preserve controlled ownership and validate host input', () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const tracked = new Map(['pointermove', 'pointerup', 'pointercancel'].map(type => [type, new Set()]))
  const add = window.addEventListener, remove = window.removeEventListener
  window.addEventListener = function(type, listener, options) {
    tracked.get(type)?.add(listener); return add.call(this, type, listener, options)
  }
  window.removeEventListener = function(type, listener, options) {
    tracked.get(type)?.delete(listener); return remove.call(this, type, listener, options)
  }
  const listeners = () => [...tracked.values()].reduce((total, entries) => total + entries.size, 0)
  const invalid = tryCreateDataGrid({ columns, root, defaultColumnSizes: { name: 0 } })
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'invalid-column-definition')

  const proposals = []
  const sized = columns.map((column) => column.id === 'name' ? { ...column, minSize: 50, maxSize: 150 } : column)
  const connection = createDataGrid({
    columns: sized,
    root,
    columnSizes: { name: 100 },
    onColumnSizesChange: (state) => proposals.push(state),
  })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller, undefined, { revision: 0, columns: sized, headers: [] })).ok, true)
  const handle = window.document.createElement('div')
  root.append(handle)
  const release = connection.bindColumnResizeHandle(handle, { columnID: 'name', step: 12 })
  assert.equal(handle.getAttribute('aria-valuemin'), '50')
  assert.equal(handle.getAttribute('aria-valuemax'), '150')
  assert.equal(handle.getAttribute('aria-valuenow'), '100')
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(connection.getColumnSizeState().values.name, 100)
  assert.equal(proposals.at(-1).values.name, 112)
  assert.equal(handle.getAttribute('aria-valuenow'), '100')
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, clientX: 10, bubbles: true }))
  assert.equal(window.document.activeElement, handle, 'pointer activation gives keyboard resizing the same native target')
  assert.equal(listeners(), 3)
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 30 }))
  window.dispatchEvent(new window.PointerEvent('pointerup'))
  assert.equal(listeners(), 0)
  assert.equal(proposals.at(-1).values.name, 120)
  assert.equal(handle.getAttribute('aria-valuenow'), '100')
  assert.equal(connection.syncControlledValues({ columnSizes: { name: 120 } }).ok, true)
  assert.equal(connection.getColumnSizeState().values.name, 120)
  assert.equal(handle.getAttribute('aria-valuenow'), '120')
  assert.equal(connection.syncControlledValues({ columnSizes: { name: 149 } }).ok, true)
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(proposals.at(-1).values.name, 150)
  assert.equal(connection.syncControlledValues({ columnSizes: { name: 51 } }).ok, true)
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
  assert.equal(proposals.at(-1).values.name, 50)
  assert.equal(connection.syncControlledValues({ columnSizes: { name: 120 } }).ok, true)
  for (let pointerId = 1; pointerId <= 16; pointerId++) {
    const before = proposals.length
    handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, clientX: 10, pointerId }))
    assert.equal(listeners(), 3)
    window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 30, pointerId: pointerId + 100 }))
    window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: pointerId + 100 }))
    assert.equal(proposals.length, before, 'another pointer cannot move or end the active resize')
    assert.equal(listeners(), 3)
    window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 30, pointerId }))
    assert.equal(proposals.length, before + 1)
    window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId }))
    assert.equal(listeners(), 0)
    window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 40, pointerId }))
    assert.equal(proposals.length, before + 1, 'completed sessions cannot emit stale changes')
  }
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 30 }))
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 31 }))
  assert.equal(listeners(), 3)
  window.dispatchEvent(new window.PointerEvent('pointercancel', { pointerId: 31 }))
  assert.equal(listeners(), 3, 'a second pointer neither takes the drag over nor ends it')
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 30 }))
  assert.equal(listeners(), 3, 'a new gesture of the same pointer replaces the one whose end never came')
  window.dispatchEvent(new window.PointerEvent('pointercancel', { pointerId: 30 }))
  assert.equal(listeners(), 0)
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 40 }))
  release()
  assert.equal(listeners(), 0, 'retiring the handle ends an active drag')
  const retired = proposals.length
  window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 80, pointerId: 40 }))
  assert.equal(proposals.length, retired)
  connection.bindColumnResizeHandle(handle, { columnID: 'name' })
  handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 50 }))
  connection.disconnect()
  assert.equal(listeners(), 0, 'disconnect ends an active drag')
  window.addEventListener = add; window.removeEventListener = remove
})

test('DOM Tabular resize cannot acquire window listeners after synchronous focus retirement', () => {
  for (const retirement of ['handle', 'connection']) {
    const window = new Window(), root = window.document.createElement('div'), handle = window.document.createElement('button')
    window.document.body.append(root); root.append(handle)
    let acquired = 0
    const add = window.addEventListener
    window.addEventListener = function(type, listener, options) {
      if (['pointermove', 'pointerup', 'pointercancel'].includes(type)) acquired++
      return add.call(this, type, listener, options)
    }
    const proposals = [], connection = createDataGrid({ root, columns, onColumnSizesChange: value => proposals.push(value) })
    const release = connection.bindColumnResizeHandle(handle, { columnID: 'name' })
    handle.addEventListener('focus', () => { if (retirement === 'handle') release(); else connection.disconnect() }, { once: true })
    handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 10 }))
    assert.equal(acquired, 0)
    window.dispatchEvent(new window.PointerEvent('pointermove', { pointerId: 1, clientX: 30 }))
    assert.equal(proposals.length, 0)
    connection.disconnect(); root.remove(); window.addEventListener = add
  }
})

const boundedColumns = columns.map((column) => column.id === 'name' ? { ...column, minSize: 50, maxSize: 300 } : column)

for (const [name, create] of [['DataTable', createDataTable]]) {
  test(`DOM ${name} automatic resize samples its leaf allocation at activation, not per move`, () => {
    const window = new Window(), table = name === 'DataTable'
    const root = window.document.createElement(table ? 'table' : 'div')
    const header = window.document.createElement(table ? 'th' : 'div')
    const handle = window.document.createElement('button')
    if (table) {
      const head = window.document.createElement('thead'), row = window.document.createElement('tr')
      root.append(head); head.append(row); row.append(header)
    } else root.append(header)
    header.append(handle); window.document.body.append(root)
    let width = 180, measurements = 0
    header.getBoundingClientRect = () => { measurements++; return new window.DOMRect(0, 0, width, 32) }
    const proposals = []
    const connection = create({ columns: boundedColumns, ...(table ? { table: root } : { root }), columnSizes: {}, onColumnSizesChange: value => proposals.push(value) })
    assert.equal(connection.synchronizeView(clientResponse(connection.controller, undefined, { revision: 0, columns: boundedColumns, headers: [] })).ok, true)
    if (table) connection.setHeaderCellAttributes(header, { columnID: 'name' })
    else connection.setColumnHeaderAttributes(header, { columnID: 'name' })
    const release = connection.bindColumnResizeHandle(handle, { columnID: 'name' })
    try {
      assert.equal(handle.getAttribute('aria-valuenow'), '180')
      const initial = measurements
      handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      assert.equal(proposals.at(-1).values.name, 188, 'first right action grows the allocated column, not the minimum')
      assert.equal(measurements, initial + 1)
      assert.equal(handle.getAttribute('aria-valuenow'), '180', 'refusal retains the actual allocation')
      handle.dispatchEvent(new window.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 10 }))
      const started = measurements
      for (let index = 0; index < 5; index++) {
        window.dispatchEvent(new window.PointerEvent('pointermove', { pointerId: 1, clientX: 20 + index }))
        assert.equal(proposals.at(-1).values.name, 190 + index)
      }
      assert.equal(measurements, started, 'drag samples one starting allocation; move/refresh adds no layout reads')
      window.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: 1 }))
      assert.equal(connection.syncControlledValues({ columnSizes: { name: 220 } }).ok, true)
      const explicit = measurements
      handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      assert.equal(proposals.at(-1).values.name, 228)
      assert.equal(measurements, explicit, 'explicit owner sizes bypass measurement')
      width = 0
      assert.equal(connection.syncControlledValues({ columnSizes: {} }).ok, true)
      assert.equal(handle.getAttribute('aria-valuenow'), '50')
      const unavailable = measurements
      assert.equal(connection.syncControlledValues({ columnSizes: {} }).ok, true)
      assert.equal(measurements, unavailable, 'unavailable geometry also has one cached fallback between activations')
      width = 210
      handle.dispatchEvent(new window.FocusEvent('focus'))
      assert.equal(handle.getAttribute('aria-valuenow'), '210')
      width = 240
      handle.dispatchEvent(new window.FocusEvent('focus'))
      assert.equal(handle.getAttribute('aria-valuenow'), '240', 'new activation refreshes an automatic allocation')
      header.setAttribute('aria-colspan', '2')
      const grouped = measurements
      handle.dispatchEvent(new window.FocusEvent('focus'))
      assert.equal(handle.getAttribute('aria-valuenow'), '50')
      assert.equal(measurements, grouped, 'a spanning group is not one column allocation')
      release(); header.removeAttribute('aria-colspan')
      handle.dispatchEvent(new window.FocusEvent('focus'))
      assert.equal(measurements, grouped, 'retired handles no longer measure on focus')
    } finally { release(); connection.disconnect(); root.remove() }
  })
}

test('DOM DataTable native editor emits parsed commit intent and suppresses IME commits', () => {
  const window = new Window()
  const table = window.document.createElement('table')
  const commands = []
  const connection = createDataTable({ columns, table, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const editor = window.document.createElement('input')
  table.append(editor)
  const unbind = connection.bindEditor(editor, {
    cell: { rowID: 'r1', columnID: 'name' },
    commitOn: 'change',
    parseValue: (value) => value === 'invalid'
      ? { ok: false, error: { class: 'transition-rejection', code: 'profile-view-mismatch', message: 'Rejected editor value.' } }
      : { ok: true, value: Number(value) },
  })

  editor.value = '12'
  editor.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles: true }))
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }))
  assert.equal(commands.some((command) => command.type === 'request-value-commit'), false)
  editor.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true }))
  editor.value = 'invalid'
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(editor.getAttribute('aria-invalid'), 'true')
  assert.equal(commands.some((command) => command.type === 'request-value-commit'), false)
  editor.value = '12'
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.deepEqual(commands.at(-1), {
    type: 'request-value-commit',
    requestID: 1,
    scope: 0,
    changes: [{ cell: { rowID: 'r1', columnID: 'name' }, value: 12, baseValue: 'Alpha', mode: 'pessimistic' }],
  })
  unbind()
  unbind()
  connection.disconnect()
})

for (const commitOnChange of [false, true]) test(`DOM DataGrid editor coordinates begin, validation, IME, commit, and teardown (change=${commitOnChange})`, async () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const commands = []
  const connection = createDataGrid({ columns, root, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const cell = window.document.createElement('div')
  const editor = window.document.createElement('input')
  editor.setAttribute('aria-label', 'Edit member name')
  cell.append(editor)
  root.append(cell)
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  const unbind = connection.bindEditor(editor, {
    cell: { rowID: 'r1', columnID: 'name' },
    commitOn: commitOnChange ? 'change' : 'settle',
    blur: 'keep',
    parseValue: (value) => value.length === 0
      ? { ok: false, error: { class: 'transition-rejection', code: 'profile-view-mismatch', message: 'Value is required.' } }
      : { ok: true, value },
  })
  assert.equal(editor.getAttribute('aria-label'), 'Edit member name')
  cell.focus()
  root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'F2', bubbles: true }))
  await Promise.resolve()
  assert.equal(connection.getSnapshot().edit.kind, 'editing')
  assert.equal(window.document.activeElement, editor)
  assert.equal(commands.some((command) => command.type === 'begin-edit'), true)

  editor.value = 'IME'
  editor.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles: true }))
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, isComposing: true }))
  assert.equal(connection.getSnapshot().edit.kind, 'editing')
  editor.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true }))
  editor.value = ''
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  assert.equal(editor.getAttribute('aria-invalid'), 'true')
  assert.equal(connection.getSnapshot().edit.kind, 'editing')
  editor.value = 'Gamma'
  editor.dispatchEvent(new window.Event('input', { bubbles: true }))
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(connection.getSnapshot().edit.kind, commitOnChange ? 'navigation' : 'editing')
  if (!commitOnChange) editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await Promise.resolve()
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(commands.at(-1).type, 'request-value-commit')
  assert.deepEqual(commands.at(-1).changes, [{ cell: { rowID: 'r1', columnID: 'name' }, value: 'Gamma', baseValue: 'Alpha', mode: 'pessimistic' }])
  const commits = commands.filter(command => command.type === 'request-value-commit').length
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(commands.filter(command => command.type === 'request-value-commit').length, commits, 'late change on an idle editor cannot commit again')
  assert.equal(connection.handleEvent({ type: 'begin-edit', cell: { rowID: 'r2', columnID: 'name' } }), true)
  editor.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(commands.filter(command => command.type === 'request-value-commit').length, commits, 'change from another editor cannot commit the active cell')
  assert.deepEqual(connection.getSnapshot().edit.cell, { rowID: 'r2', columnID: 'name' })

  const count = commands.length
  unbind()
  connection.disconnect()
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  assert.equal(commands.length, count)
})

test('DOM grid emits removed-cell cancellation before moving focus', async () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const timeline = []
  const connection = createDataGrid({ columns, root, onCommand: (command) => timeline.push(command.type) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const first = window.document.createElement('div')
  const second = window.document.createElement('div')
  const editor = window.document.createElement('input')
  first.append(editor)
  root.append(first, second)
  assert.equal(connection.registerCell(first, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  assert.equal(connection.registerCell(second, { cell: { rowID: 'r2', columnID: 'name' } }).ok, true)
  connection.bindEditor(editor, { cell: { rowID: 'r1', columnID: 'name' } })
  second.addEventListener('focus', () => timeline.push('focus-fallback'))
  first.focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  timeline.length = 0
  assert.equal(connection.requestView().ok, true)
  const response = clientResponse(connection.controller, [{ id: 'r2', name: 'Beta', score: 2 }])
  const synchronized = connection.synchronizeView({ ...response, viewRevision: 2, removedRowIDs: ['r1'] })
  assert.equal(synchronized.ok, true, JSON.stringify(synchronized))
  assert.deepEqual(connection.getSnapshot().edit, { kind: 'navigation' })
  await Promise.resolve()
  assert.ok(timeline.indexOf('cancel-edit') >= 0)
  assert.ok(timeline.indexOf('focus-fallback') > timeline.indexOf('cancel-edit'))
  connection.disconnect()
})

test('DOM grid editors take focus from cell controls, restore canceled drafts and cancel on blur', async () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const commands = []
  const connection = createDataGrid({ columns, root, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(clientResponse(connection.controller)).ok, true)
  const cell = window.document.createElement('div')
  const trigger = window.document.createElement('button')
  const editor = window.document.createElement('input')
  const outside = window.document.createElement('button')
  editor.value = 'Alpha'
  cell.append(trigger, editor)
  root.append(cell)
  window.document.body.append(outside)
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  connection.bindEditor(editor, { cell: { rowID: 'r1', columnID: 'name' }, blur: 'cancel' })
  // An edit begun from a button inside the cell moves focus to the editor.
  trigger.focus()
  connection.handleEvent({ type: 'begin-edit', cell: { rowID: 'r1', columnID: 'name' } })
  await Promise.resolve()
  assert.equal(window.document.activeElement, editor)
  editor.value = 'Draft'
  editor.setAttribute('aria-invalid', 'true')
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(editor.value, 'Alpha')
  assert.equal(editor.hasAttribute('aria-invalid'), false)
  // Focus leaving the grid cancels the edit and restores the draft.
  connection.handleEvent({ type: 'begin-edit', cell: { rowID: 'r1', columnID: 'name' } })
  await Promise.resolve()
  editor.value = 'Other'
  outside.focus()
  await Promise.resolve()
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(commands.at(-1).reason, 'focus-transfer')
  assert.equal(editor.value, 'Alpha')
  // Some browsers do not focus a clicked button; the click still moves focus to the editor.
  trigger.addEventListener('click', () => connection.handleEvent({ type: 'begin-edit', cell: { rowID: 'r1', columnID: 'name' } }))
  outside.focus()
  trigger.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))
  await Promise.resolve()
  assert.equal(window.document.activeElement, editor)
  connection.disconnect()
})

test('DOM DataTreeGrid uses the shared explicit editor contract', async () => {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const commands = []
  const connection = createDataTreeGrid({ columns, root, onCommand: (command) => commands.push(command) })
  assert.equal(connection.synchronizeView(treeResponse(connection.controller)).ok, true)
  const cell = window.document.createElement('div')
  const editor = window.document.createElement('input')
  cell.append(editor)
  root.append(cell)
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } }).ok, true)
  connection.bindEditor(editor, { cell: { rowID: 'r1', columnID: 'name' } })
  cell.focus()
  root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await Promise.resolve()
  assert.equal(connection.getSnapshot().edit.kind, 'editing')
  editor.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(commands.at(-1).reason, 'escape')
  connection.disconnect()
})

function windowBlockResponse(controller, total) {
  const request = controller.getSnapshot().tabular.state.requestState.pendingRequest
  assert.notEqual(request, null)
  const first = request.access.start
  const count = total === undefined ? request.access.count : Math.max(0, Math.min(request.access.count, total - first))
  const rows = Array.from({ length: count }, (_, index) => ({ kind: 'leaf', id: `r${first + index}`, cells: { name: `Row ${first + index}`, score: first + index } }))
  return {
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision: request.requestID,
    access: request.access,
    matchingLeafCount: total === undefined ? { kind: 'unknown' } : { kind: 'known', value: total },
    visibleRowCount: total === undefined ? { kind: 'unknown' } : { kind: 'known', value: total },
    rows,
    columnSchema: { revision: 0, columns, headers: [] },
    removedRowIDs: [],
  }
}

test('DOM DataGrid indexes rows after the header and across unloaded window ranges', () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({
    columns,
    root,
    windowBlockSize: 10,
    initialValues: { accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 5, total: null, pending: null } } },
  })
  assert.equal(connection.synchronizeView(windowBlockResponse(connection.controller, 100)).ok, true)
  connection.setGridAttributes()
  // One header row plus the 100 rows of the source.
  assert.equal(root.getAttribute('aria-rowcount'), '101')

  // Move the viewport to rows 60..64; blocks 0 and 60 are retained with a gap between them.
  assert.equal(connection.controller.dispatch({
    type: 'set-access',
    accessState: { kind: 'window', window: { ...connection.getSnapshot().tabular.state.accessState.window, start: 60, size: 5 } },
  }).ok, true)
  assert.equal(connection.synchronizeView(windowBlockResponse(connection.controller, 100)).ok, true)
  const projection = connection.getProjection()
  assert.deepEqual(projection.rows.filter((row) => row.row.kind === 'gap').map((row) => [row.row.start, row.row.count]), [[10, 50], [70, 30]])

  const cell = document.createElement('div')
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r60', columnID: 'name' } }).ok, true)
  // Row r60 follows the header and the 60 rows before it, gaps included: absolute row 61 of the body, 62 of the grid.
  assert.equal(cell.getAttribute('aria-rowindex'), '62')
  const early = document.createElement('div')
  assert.equal(connection.registerCell(early, { cell: { rowID: 'r0', columnID: 'name' } }).ok, true)
  assert.equal(early.getAttribute('aria-rowindex'), '2')
  connection.disconnect()
})

test('DOM DataGrid reports an unknown row count as -1 and keeps header rows out of the body indexes', () => {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataGrid({
    columns,
    root,
    initialValues: { accessState: { kind: 'page', page: 1, itemsPerPage: 2, visibleRowCount: null, pagination: null } },
  })
  const request = connection.getSnapshot().tabular.state.requestState.pendingRequest
  assert.equal(request.access.cursor, null)
  assert.equal(connection.synchronizeView({
    ...windowBlockResponse({ getSnapshot: () => connection.getSnapshot() }, undefined),
    access: request.access,
    rows: [{ kind: 'leaf', id: 'a', cells: { name: 'A', score: 1 } }, { kind: 'leaf', id: 'b', cells: { name: 'B', score: 2 } }],
    pageInfo: { hasNextPage: true, nextCursor: 'next' },
  }).ok, true)
  connection.setGridAttributes()
  assert.equal(root.getAttribute('aria-rowcount'), '-1')
  const cell = document.createElement('div')
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'b', columnID: 'name' } }).ok, true)
  assert.equal(cell.getAttribute('aria-rowindex'), '3')
  connection.disconnect()
})

test('DOM Tabular profiles remain Virtual-free behind the aggregate subpath', async () => {
  assert.deepEqual(Object.keys(manifest.exports['./tabular']).sort(), ['default', 'import', 'types'])
  assert.equal(manifest.exports['./data-table'], undefined)
  assert.equal(manifest.exports['./data-grid'], undefined)
  assert.equal(manifest.exports['./data-tree-grid'], undefined)
  for (const name of ['data-table', 'data-grid', 'data-tree-grid']) {
    const source = await readFile(new URL(`../.verification-dist/tabular/${name}.js`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /@sectile\/virtual|\.\/virtual/u)
  }
  const root = await import('../.verification-dist/index.js')
  assert.equal(root.createDataTable, undefined)
  assert.equal(root.createDataGrid, undefined)
  assert.equal(root.createDataTreeGrid, undefined)
})
