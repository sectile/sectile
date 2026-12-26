import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createClientTabularSource, resolveClientTabularRequest } from '@sectile/tabular/source'
import { createDataTable } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { createDataTreeGrid } from '../.verification-dist/tabular/data-tree-grid.js'

const columns = [
  { id: 'name', label: 'Name', capabilities: ['edit', 'group'] },
  { id: 'score', label: 'Score' },
  { id: 'rank', label: 'Rank' },
]
const records = Array.from({ length: 6 }, (_, index) => ({ id: `r${index + 1}`, name: `Name ${index + 1}`, score: index, rank: index }))

function response(controller, rows = records) {
  const source = createClientTabularSource({
    records: rows,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const request = controller.getSnapshot().state?.requestState.pendingRequest ?? controller.getSnapshot().tabular.state.requestState.pendingRequest
  const resolved = resolveClientTabularRequest(source, request)
  assert.equal(resolved.ok, true)
  return resolved.value
}

/** A mounted grid whose every cell is registered as a div under the root. */
function mount(create = createDataGrid, options = {}, rows = records) {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = create({ columns, root, ...options })
  assert.equal(connection.synchronizeView(response(connection.controller, rows)).ok, true)
  const cells = new Map()
  const releases = new Map()
  for (const row of rows) for (const column of columns) {
    const element = document.createElement('div')
    root.append(element)
    const registered = connection.registerCell(element, { cell: { rowID: row.id, columnID: column.id } })
    assert.equal(registered.ok, true)
    cells.set(`${row.id}:${column.id}`, element)
    releases.set(`${row.id}:${column.id}`, registered.value)
  }
  return { window, document, root, connection, cells, releases, cleanup: () => { connection.disconnect(); return window.happyDOM.close() } }
}

function press(window, target, key, init = {}) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

const current = (connection) => connection.getProjection().cursor.current
const at = (rowID, columnID) => ({ rowID, columnID })
const selected = (connection) => [...connection.getProjection().rowSelection.rowIDs].sort()

test('DOM keyboard map moves the cursor with Home, End, Ctrl+Home, Ctrl+End, PageUp and PageDown', () => {
  const { window, connection, cells, cleanup } = mount()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r3', 'score') })
    const target = cells.get('r3:score')
    assert.equal(press(window, target, 'Home').defaultPrevented, true)
    assert.deepEqual(current(connection), at('r3', 'name'))
    press(window, cells.get('r3:name'), 'End')
    assert.deepEqual(current(connection), at('r3', 'rank'))
    press(window, cells.get('r3:rank'), 'Home', { ctrlKey: true })
    assert.deepEqual(current(connection), at('r1', 'name'))
    press(window, cells.get('r1:name'), 'End', { ctrlKey: true })
    assert.deepEqual(current(connection), at('r6', 'rank'))
    // Without layout a page is ten rows, which clamps to the loaded edge.
    press(window, cells.get('r6:rank'), 'PageUp')
    assert.deepEqual(current(connection), at('r1', 'rank'))
    press(window, cells.get('r1:rank'), 'PageDown')
    assert.deepEqual(current(connection), at('r6', 'rank'))
    // Alt belongs to the page and to column moves, not to cursor moves.
    const alt = press(window, cells.get('r6:rank'), 'Home', { altKey: true })
    assert.equal(alt.defaultPrevented, false)
    assert.deepEqual(current(connection), at('r6', 'rank'))
  } finally { void cleanup() }
})

test('DOM keyboard map marks the current cell with data-current and never writes aria-current', () => {
  const { window, root, connection, cells, cleanup } = mount()
  try {
    assert.equal([...cells.values()].some((cell) => cell.hasAttribute('data-current')), false)
    connection.handleEvent({ type: 'focus-cell', cell: at('r2', 'name') })
    assert.equal(cells.get('r2:name').getAttribute('data-current'), '')
    press(window, cells.get('r2:name'), 'ArrowRight')
    assert.equal(cells.get('r2:name').hasAttribute('data-current'), false)
    assert.equal(cells.get('r2:score').getAttribute('data-current'), '')
    assert.equal(root.querySelectorAll('[data-current]').length, 1)
    assert.equal(root.querySelectorAll('[aria-current]').length, 0)
    // A reprojection of every cell agrees with the incremental marker.
    connection.refresh(true)
    assert.deepEqual([...root.querySelectorAll('[data-current]')].map((cell) => cell.getAttribute('data-row-id') + ':' + cell.getAttribute('data-column-id')), ['r2:score'])
  } finally { void cleanup() }
})

test('DOM keyboard map mirrors Left and Right in right-to-left text and keeps Home and End logical', () => {
  const { window, root, connection, cells, cleanup } = mount()
  try {
    root.style.direction = 'rtl'
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'score') })
    press(window, cells.get('r1:score'), 'ArrowRight')
    assert.deepEqual(current(connection), at('r1', 'name'))
    press(window, cells.get('r1:name'), 'ArrowLeft')
    assert.deepEqual(current(connection), at('r1', 'score'))
    press(window, cells.get('r1:score'), 'Home')
    assert.deepEqual(current(connection), at('r1', 'name'))
  } finally { void cleanup() }
})

test('DOM keyboard map selects with Space, Shift+Space, Shift+Arrow and Ctrl+A', () => {
  const { window, connection, cells, cleanup } = mount()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r2', 'name') })
    assert.equal(press(window, cells.get('r2:name'), ' ').defaultPrevented, true)
    assert.deepEqual(selected(connection), ['r2'])
    press(window, cells.get('r2:name'), 'ArrowDown', { shiftKey: true })
    press(window, cells.get('r3:name'), 'ArrowDown', { shiftKey: true })
    assert.deepEqual(current(connection), at('r4', 'name'))
    assert.deepEqual(selected(connection), ['r2', 'r3', 'r4'])
    press(window, cells.get('r4:name'), 'ArrowUp', { shiftKey: true })
    // A range gives its rows the anchor row's state, so moving back toward a selected anchor keeps the row it left.
    assert.deepEqual(current(connection), at('r3', 'name'))
    assert.deepEqual(selected(connection), ['r2', 'r3', 'r4'])
  } finally { void cleanup() }
})

test('DOM keyboard map: Shift+Arrow extends the selection although the owner of the cursor answers later', () => {
  let proposed
  const { window, connection, cells, cleanup } = mount(createDataGrid, { controlled: { cursor: true }, initialValues: { cursor: { current: null } }, onCursorChange: (cursor) => { proposed = cursor } })
  const answer = () => assert.equal(connection.syncControlledValues({ cursor: proposed }).ok, true)
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r2', 'name') })
    answer()
    press(window, cells.get('r2:name'), 'ArrowDown', { shiftKey: true })
    assert.deepEqual(current(connection), at('r2', 'name'))
    answer()
    assert.deepEqual([current(connection), selected(connection)], [at('r3', 'name'), ['r2', 'r3']])
  } finally { void cleanup() }
})

test('DOM keyboard map: Shift+Space selects from the anchor to the current row and Ctrl+A selects all matching', () => {
  const { window, connection, cells, cleanup } = mount()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    press(window, cells.get('r1:name'), ' ')
    connection.handleEvent({ type: 'focus-cell', cell: at('r4', 'name') })
    press(window, cells.get('r4:name'), ' ', { shiftKey: true })
    assert.deepEqual(selected(connection), ['r1', 'r2', 'r3', 'r4'])
    const all = press(window, cells.get('r4:name'), 'a', { ctrlKey: true })
    assert.equal(all.defaultPrevented, true)
    assert.equal(connection.getProjection().rowSelection.kind, 'all-matching')
    const mac = press(window, cells.get('r4:name'), 'A', { metaKey: true })
    assert.equal(mac.defaultPrevented, true)
  } finally { void cleanup() }
})

test('DOM selection modes: single replaces on Space and ignores range and select-all keys, none ignores selection keys', () => {
  const single = mount(createDataGrid, { selectionMode: 'single' })
  try {
    assert.equal(single.root.hasAttribute('aria-multiselectable'), false)
    single.connection.handleEvent({ type: 'focus-cell', cell: at('r2', 'name') })
    press(single.window, single.cells.get('r2:name'), ' ')
    press(single.window, single.cells.get('r2:name'), 'ArrowDown', { shiftKey: true })
    assert.deepEqual(current(single.connection), at('r3', 'name'))
    assert.deepEqual(selected(single.connection), ['r2'], 'Shift+Arrow only moves in single mode')
    press(single.window, single.cells.get('r3:name'), ' ', { shiftKey: true })
    assert.deepEqual(selected(single.connection), ['r3'], 'Shift+Space replaces the selection in single mode')
    assert.equal(press(single.window, single.cells.get('r3:name'), 'a', { ctrlKey: true }).defaultPrevented, false)
    assert.equal(single.connection.getProjection().rowSelection.kind, 'explicit-rows')
  } finally { void single.cleanup() }
  const none = mount(createDataGrid, { selectionMode: 'none' })
  try {
    none.connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    assert.equal(press(none.window, none.cells.get('r1:name'), ' ').defaultPrevented, false)
    assert.deepEqual(selected(none.connection), [])
    assert.equal(none.cells.get('r1:name').hasAttribute('aria-selected'), false)
  } finally { void none.cleanup() }
  const multiple = mount()
  try {
    assert.equal(multiple.root.getAttribute('aria-multiselectable'), 'true')
  } finally { void multiple.cleanup() }
})

test('DOM arrow keys on the radio of a row move the grid cursor and never the native radio group', () => {
  const { window, document, connection, cells, cleanup } = mount(createDataGrid, { selectionMode: 'single' })
  try {
    const radios = ['r1', 'r2', 'r6'].map(rowID => {
      const input = document.createElement('input')
      cells.get(`${rowID}:name`).append(input)
      connection.bindRowSelectionControl(input, { rowID })
      return input
    })
    assert.equal(radios[0].type, 'radio')
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    const down = press(window, radios[0], 'ArrowDown')
    assert.equal(down.defaultPrevented, true, 'the browser would check the next radio of the group')
    assert.deepEqual(current(connection), at('r2', 'name'))
    assert.deepEqual(selected(connection), [], 'moving never changes the selection')
    assert.deepEqual(radios.map(input => input.checked), [false, false, false])
    assert.equal(press(window, radios[1], 'ArrowRight').defaultPrevented, true)
    assert.deepEqual(current(connection), at('r2', 'score'))
    // At the last row the grid refuses the move, and the radio group still must not take the key.
    connection.handleEvent({ type: 'focus-cell', cell: at('r6', 'name') })
    assert.equal(press(window, radios[2], 'ArrowDown').defaultPrevented, true)
    assert.deepEqual(current(connection), at('r6', 'name'))
    // A radio that the host put in a cell by itself keeps its own arrow keys.
    const own = document.createElement('input')
    own.type = 'radio'
    cells.get('r3:score').append(own)
    assert.equal(press(window, own, 'ArrowDown').defaultPrevented, false)
  } finally { void cleanup() }
})

test('DOM selection controls follow the selection rules and the bulk target selects the current page', () => {
  const blocked = new Set(['r2'])
  const { window, document, connection, cleanup } = mount(createDataGrid, { isRowSelectable: (rowID) => !blocked.has(rowID) })
  try {
    const rowControl = document.createElement('button')
    connection.bindRowSelectionControl(rowControl, { rowID: 'r2' })
    assert.equal(rowControl.disabled, true)
    assert.equal(rowControl.getAttribute('aria-disabled'), 'true')
    rowControl.click()
    assert.deepEqual(selected(connection), [])
    const page = document.createElement('button')
    connection.bindBulkSelectionControl(page, { target: { kind: 'visible-rows' } })
    assert.equal(page.getAttribute('aria-checked'), 'false')
    page.click()
    assert.deepEqual(selected(connection), ['r1', 'r3', 'r4', 'r5', 'r6'])
    assert.equal(page.getAttribute('aria-checked'), 'true')
    const all = document.createElement('button')
    connection.bindBulkSelectionControl(all, { target: { kind: 'all-matching' } })
    assert.equal(all.getAttribute('aria-checked'), 'mixed', 'the page is not every matching row that can be selected')
    page.click()
    assert.deepEqual(selected(connection), [])
    assert.equal(window.document, document)
  } finally { void cleanup() }
})

test('DOM bulk controls are inert outside the multiple selection mode', () => {
  const { document, connection, cleanup } = mount(createDataGrid, { selectionMode: 'single' })
  try {
    const page = document.createElement('button')
    connection.bindBulkSelectionControl(page, { target: { kind: 'visible-rows' } })
    assert.equal(page.disabled, true)
    page.click()
    assert.deepEqual(selected(connection), [])
  } finally { void cleanup() }
})

test('DOM DataTable selection controls honor the mode, selectable rows and project disabled rows and cells', () => {
  const window = new Window()
  const table = createDataTable({
    columns, table: window.document.createElement('table'), selectionMode: 'single', isRowSelectable: (rowID) => rowID !== 'r3',
  })
  assert.equal(table.synchronizeView(response(table.controller)).ok, true)
  const control = (rowID) => {
    const element = window.document.createElement('button')
    table.bindSelectionControl(element, { rowID })
    return element
  }
  const [first, second, third] = [control('r1'), control('r2'), control('r3')]
  first.click()
  second.click()
  assert.deepEqual(table.getSnapshot().state.rowSelection.rowIDs, ['r2'])
  assert.equal(third.disabled, true)
  third.click()
  assert.deepEqual(table.getSnapshot().state.rowSelection.rowIDs, ['r2'])
  const row = window.document.createElement('tr')
  assert.equal(table.registerRow(row, { rowID: 'r3', disabled: true }).ok, true)
  assert.equal(row.getAttribute('aria-disabled'), 'true')
  const cell = window.document.createElement('td')
  assert.equal(table.registerCell(cell, { cell: at('r3', 'name'), disabled: true }).ok, true)
  assert.equal(cell.getAttribute('aria-disabled'), 'true')
  table.disconnect()
})

test('DOM grid announces bulk selection through the live region and stays silent for a single toggle', async () => {
  const { window, document, connection, cells, cleanup } = mount(createDataGrid, {
    liveRegion: {
      throttleMs: 0,
      message: () => null,
      selectionChanged: ({ change, count }) => `${change}:${count.kind === 'known' ? count.value : 'unknown'}`,
    },
  })
  try {
    const region = () => document.querySelector('[data-part="live-region"]')?.textContent
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    press(window, cells.get('r1:name'), ' ')
    await new Promise((resolve) => setTimeout(resolve, 5))
    assert.equal(region(), '')
    press(window, cells.get('r1:name'), 'ArrowDown', { shiftKey: true })
    await new Promise((resolve) => setTimeout(resolve, 5))
    assert.equal(region(), 'select:2')
    press(window, cells.get('r2:name'), 'a', { ctrlKey: true })
    await new Promise((resolve) => setTimeout(resolve, 5))
    assert.equal(region(), 'all-matching:6')
  } finally { void cleanup() }
})

test('DOM grid puts focus back on the current cell when a render replaces the focused element', async () => {
  const { document, root, connection, cells, releases, cleanup } = mount()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r2', 'score') })
    connection.focusCurrent()
    await Promise.resolve()
    const old = cells.get('r2:score')
    assert.equal(document.activeElement, old)
    // A render swaps the element: the old one is released and leaves the document, and a new one registers for the same cell.
    releases.get('r2:score')()
    old.remove()
    const registration = connection.getProjection()
    assert.notEqual(registration, null)
    const replacement = document.createElement('div')
    root.append(replacement)
    assert.equal(connection.registerCell(replacement, { cell: at('r2', 'score') }).ok, true)
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(document.activeElement, replacement)
    // Focus that left the grid for another element is not taken back.
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    connection.refresh(true)
    await Promise.resolve()
    assert.equal(document.activeElement, outside)
  } finally { void cleanup() }
})

test('DOM header keys never reach the grid keyboard map', () => {
  const { window, root, connection, cleanup } = mount()
  try {
    const header = window.document.createElement('div')
    root.append(header)
    connection.setColumnHeaderAttributes(header, { columnID: 'name' })
    connection.handleEvent({ type: 'focus-cell', cell: at('r3', 'score') })
    for (const [key, init] of [['ArrowLeft', { altKey: true }], ['Home', { altKey: true }], ['End', { altKey: true }], ['Home', {}], ['PageDown', {}], [' ', {}], ['Enter', {}]]) {
      const event = press(window, header, key, init)
      assert.equal(event.defaultPrevented, false, `${key} on a header`)
    }
    assert.deepEqual(current(connection), at('r3', 'score'))
    assert.deepEqual(selected(connection), [])
  } finally { void cleanup() }
})

const tree = [
  { kind: 'group', id: 'group:a', parentGroupID: null, depth: 0, expanded: false, cells: { name: 'A', score: 1, rank: 1 } },
  { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1, rank: 1 } },
  { kind: 'leaf', id: 'r2', cells: { name: 'Beta', score: 2, rank: 2 } },
]

function mountTree() {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = createDataTreeGrid({
    columns, root,
    initialValues: {
      query: { sort: [], filters: [], groups: [{ id: 'by-name', columnID: 'name', policy: 'group' }], aggregates: [], pivots: [] },
      accessState: { kind: 'window', window: { revision: 0, requestGeneration: 0, start: 0, size: 3, total: null, pending: null } },
    },
  })
  const request = connection.getSnapshot().tabular.state.requestState.pendingRequest
  const synced = connection.synchronizeView({
    protocolVersion: 1,
    requestID: request.requestID,
    sourceGeneration: request.sourceGeneration,
    queryRevision: request.queryRevision,
    expansionRevision: request.expansionRevision,
    viewRevision: 1,
    access: request.access,
    matchingLeafCount: { kind: 'known', value: 3 },
    visibleRowCount: { kind: 'known', value: 3 },
    rows: tree,
    columnSchema: { revision: 0, columns, headers: [] },
    removedRowIDs: [],
  })
  assert.equal(synced.ok, true)
  const cells = new Map()
  for (const row of tree) for (const column of columns) {
    const element = document.createElement('div')
    root.append(element)
    assert.equal(connection.registerCell(element, { cell: { rowID: row.id, columnID: column.id } }).ok, true)
    cells.set(`${row.id}:${column.id}`, element)
  }
  return { window, document, root, connection, cells, cleanup: () => { connection.disconnect(); return window.happyDOM.close() } }
}

test('DOM tree grid opens and closes the group row under the cursor with Alt+Arrow and toggles it with Enter', () => {
  const { window, connection, cells, cleanup } = mountTree()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('group:a', 'name') })
    const expansion = () => [...connection.getSnapshot().tabular.state.expansion]
    assert.equal(press(window, cells.get('group:a:name'), 'ArrowRight', { altKey: true }).defaultPrevented, true)
    assert.deepEqual(expansion(), ['group:a'])
    press(window, cells.get('group:a:name'), 'ArrowLeft', { altKey: true })
    assert.deepEqual(expansion(), [])
    assert.equal(press(window, cells.get('group:a:name'), 'Enter').defaultPrevented, true)
    assert.deepEqual(expansion(), ['group:a'])
    // A leaf row has nothing to open, and plain Arrow keys still move the cursor.
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    assert.equal(press(window, cells.get('r1:name'), 'ArrowRight', { altKey: true }).defaultPrevented, false)
    press(window, cells.get('r1:name'), 'ArrowRight')
    assert.deepEqual(current(connection), at('r1', 'score'))
  } finally { void cleanup() }
})

test('DOM DataGrid leaves Alt+Arrow and Enter on a read-only cell alone', () => {
  const { window, connection, cells, cleanup } = mount()
  try {
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'score') })
    assert.equal(press(window, cells.get('r1:score'), 'ArrowRight', { altKey: true }).defaultPrevented, false)
    assert.equal(press(window, cells.get('r1:score'), 'Enter').defaultPrevented, false)
  } finally { void cleanup() }
})

test('DOM focusCurrent brings a rendered cell to the nearest edge of its scroll container', async () => {
  const { connection, cells, cleanup } = mount()
  try {
    const scrolled = []
    for (const [key, element] of cells) element.scrollIntoView = (options) => { scrolled.push([key, options]) }
    connection.handleEvent({ type: 'focus-cell', cell: at('r4', 'score') })
    connection.focusCurrent()
    await new Promise((resolve) => queueMicrotask(resolve))
    assert.deepEqual(scrolled, [['r4:score', { block: 'nearest', inline: 'nearest' }]])
  } finally { void cleanup() }
})

const box = (left, right) => () => ({ left, right, top: 0, bottom: 40, x: left, y: 0, width: right - left, height: 40, toJSON() { return this } })

function scrollRoot(root, scrollLeft) {
  root.style.overflowX = 'auto'
  Object.defineProperty(root, 'scrollWidth', { value: 600, configurable: true })
  Object.defineProperty(root, 'clientWidth', { value: 300, configurable: true })
  root.scrollLeft = scrollLeft
  root.getBoundingClientRect = box(0, 300)
}

test('DOM focusCurrent scrolls a cell out from under a pinned start column', async () => {
  const { connection, cells, root, cleanup } = mount()
  try {
    for (const element of cells.values()) element.scrollIntoView = () => {}
    cells.get('r1:name').setAttribute('data-pinned', 'start')
    cells.get('r1:name').getBoundingClientRect = box(0, 100)
    cells.get('r1:score').getBoundingClientRect = box(60, 160)
    scrollRoot(root, 80)
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'score') })
    connection.focusCurrent()
    await new Promise((resolve) => queueMicrotask(resolve))
    assert.equal(root.scrollLeft, 40, 'the 40px the pinned column covers are scrolled back')
    // The pinned cell itself is never moved out from under its own column.
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'name') })
    connection.focusCurrent()
    await new Promise((resolve) => queueMicrotask(resolve))
    assert.equal(root.scrollLeft, 40)
  } finally { void cleanup() }
})

test('DOM focusCurrent scrolls a cell that lies entirely under a pinned start column back to the right', async () => {
  const { connection, cells, root, cleanup } = mount()
  try {
    for (const element of cells.values()) element.scrollIntoView = () => {}
    cells.get('r1:name').setAttribute('data-pinned', 'start')
    cells.get('r1:name').getBoundingClientRect = box(0, 100)
    // The nearest edge leaves the cell exactly where the pin is, so the pin's middle is the cell's middle.
    cells.get('r1:score').getBoundingClientRect = box(0, 100)
    scrollRoot(root, 100)
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'score') })
    connection.focusCurrent()
    await new Promise((resolve) => queueMicrotask(resolve))
    assert.equal(root.scrollLeft, 0, 'scrolled back by the whole cell, not forward')
  } finally { void cleanup() }
})

test('DOM focusCurrent scrolls a cell out from under a pinned end column', async () => {
  const { connection, cells, root, cleanup } = mount()
  try {
    for (const element of cells.values()) element.scrollIntoView = () => {}
    cells.get('r1:rank').setAttribute('data-pinned', 'end')
    cells.get('r1:rank').getBoundingClientRect = box(200, 300)
    cells.get('r1:score').getBoundingClientRect = box(150, 250)
    scrollRoot(root, 0)
    connection.handleEvent({ type: 'focus-cell', cell: at('r1', 'score') })
    connection.focusCurrent()
    await new Promise((resolve) => queueMicrotask(resolve))
    assert.equal(root.scrollLeft, 50, 'the 50px the pinned column covers are scrolled forward')
  } finally { void cleanup() }
})
