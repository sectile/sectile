import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createClientTabularSource, resolveClientTabularRequest } from '@sectile/tabular/source'
import { createDataTable, getDataTableDetailDisclosureAttributes, getDataTableDetailRowAttributes } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid, getTabularGridDetailCellAttributes, getTabularGridDetailRowAttributes } from '../.verification-dist/tabular/data-grid.js'
import { createDataTreeGrid } from '../.verification-dist/tabular/data-tree-grid.js'

const columns = [{ id: 'name', label: 'Name' }, { id: 'score', label: 'Score' }, { id: 'rank', label: 'Rank' }]
const records = Array.from({ length: 5 }, (_, index) => ({ id: `r${index + 1}`, name: `Name ${index + 1}`, score: index, rank: index }))

function resolve(controller) {
  const source = createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const snapshot = controller.getSnapshot()
  const request = (snapshot.tabular ?? snapshot).state.requestState.pendingRequest
  const resolved = resolveClientTabularRequest(source, request)
  assert.equal(resolved.ok, true)
  return resolved.value
}

function mountGrid(create = createDataGrid, options = {}) {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  document.body.append(root)
  const connection = create({ columns, root, ...options })
  assert.equal(connection.synchronizeView(resolve(connection.controller)).ok, true)
  const cells = new Map()
  const releases = new Map()
  for (const row of records) for (const column of columns) {
    const element = document.createElement('div')
    root.append(element)
    const registered = connection.registerCell(element, { cell: { rowID: row.id, columnID: column.id } })
    assert.equal(registered.ok, true)
    cells.set(`${row.id}:${column.id}`, element)
    releases.set(`${row.id}:${column.id}`, registered.value)
  }
  return { window, document, root, connection, cells, releases, cleanup: () => { connection.disconnect(); return window.happyDOM.close() } }
}

function mountDetail(env, rowID) {
  const row = env.document.createElement('div')
  const cell = env.document.createElement('div')
  const button = env.document.createElement('button')
  cell.append(button)
  row.append(cell)
  env.root.append(row)
  assert.equal(env.connection.registerDetailRow(row, { rowID }).ok, true)
  const registered = env.connection.registerDetailCell(cell, { rowID })
  assert.equal(registered.ok, true)
  return { row, cell, button, release: registered.value }
}

function press(window, target, key, init = {}) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

test('DOM details: the grid counts details in aria-rowindex and aria-rowcount', () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2', 'r4'] } })
  try {
    // One header row, five rows and two details.
    assert.equal(env.connection.getProjection().detailRowCount, 2)
    env.connection.setGridAttributes(env.root)
    assert.equal(env.root.getAttribute('aria-rowcount'), '8')
    const detail = mountDetail(env, 'r2')
    assert.equal(detail.row.getAttribute('aria-rowindex'), '4')
    assert.equal(detail.row.getAttribute('role'), 'row')
    assert.equal(detail.row.hasAttribute('aria-expanded'), false, 'only the disclosure states expansion')
    assert.equal(detail.cell.getAttribute('role'), 'gridcell')
    assert.equal(detail.cell.getAttribute('aria-colindex'), '1')
    assert.equal(detail.cell.getAttribute('aria-colspan'), '3')
    assert.equal(detail.cell.getAttribute('tabindex'), '-1')
    // r3 follows r2's detail, and r5 follows both.
    const third = env.document.createElement('div')
    env.connection.setRowAttributes(third, { rowID: 'r3' })
    assert.equal(third.getAttribute('aria-rowindex'), '5')
    const fifth = env.document.createElement('div')
    env.connection.setRowAttributes(fifth, { rowID: 'r5' })
    assert.equal(fifth.getAttribute('aria-rowindex'), '8')
  } finally { void env.cleanup() }
})

test('DOM details: a registration fails while the detail is not projected', () => {
  const env = mountGrid()
  try {
    const row = env.document.createElement('div')
    env.root.append(row)
    assert.equal(env.connection.registerDetailRow(row, { rowID: 'r2' }).ok, false)
    env.connection.handleEvent({ type: 'set-row-detail-expanded', rowID: 'r2', open: true })
    assert.equal(env.connection.registerDetailRow(row, { rowID: 'r2' }).ok, true)
  } finally { void env.cleanup() }
})

test('DOM details: the disclosure carries aria-expanded and aria-controls and toggles on click', () => {
  const env = mountGrid()
  try {
    const button = env.document.createElement('button')
    env.root.append(button)
    env.connection.bindDetailDisclosure(button, { rowID: 'r2' })
    assert.equal(button.getAttribute('aria-expanded'), 'false')
    assert.equal(button.hasAttribute('aria-controls'), false, 'the controlled row exists only while open')
    button.click()
    assert.equal(button.getAttribute('aria-expanded'), 'true')
    const controls = button.getAttribute('aria-controls')
    assert.ok(controls)
    const row = env.document.createElement('div')
    env.root.append(row)
    assert.equal(env.connection.registerDetailRow(row, { rowID: 'r2' }).ok, true)
    assert.equal(row.id, controls)
    button.click()
    assert.equal(button.getAttribute('aria-expanded'), 'false')
    assert.deepEqual(env.connection.getProjection().detailExpansion, [])
  } finally { void env.cleanup() }
})

test('DOM details: arrows reach the detail and Enter and Escape move focus in and out of its content', () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2'] } })
  try {
    const detail = mountDetail(env, 'r2')
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'name' } })
    press(env.window, env.cells.get('r2:name'), 'ArrowDown')
    assert.deepEqual(env.connection.getProjection().cursor.current, { kind: 'detail', rowID: 'r2' })
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
    assert.equal(detail.cell.hasAttribute('data-current'), true)
    assert.equal(env.cells.get('r2:name').getAttribute('tabindex'), '-1')
    detail.cell.focus()
    assert.equal(press(env.window, detail.cell, 'Enter').defaultPrevented, true)
    assert.equal(env.document.activeElement, detail.button)
    assert.equal(press(env.window, detail.button, 'Escape').defaultPrevented, true)
    assert.equal(env.document.activeElement, detail.cell)
    // Arrows leave the detail again, and Space does not select it.
    assert.equal(press(env.window, detail.cell, ' ').defaultPrevented, false)
    press(env.window, detail.cell, 'ArrowDown')
    assert.deepEqual(env.connection.getProjection().cursor.current, { rowID: 'r3', columnID: 'name' })
    assert.equal(detail.cell.getAttribute('tabindex'), '-1')
  } finally { void env.cleanup() }
})

test('DOM details: focus inside the content puts the cursor on the detail', () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r4'] } })
  try {
    const detail = mountDetail(env, 'r4')
    detail.button.focus()
    assert.deepEqual(env.connection.getProjection().cursor.current, { kind: 'detail', rowID: 'r4' })
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
  } finally { void env.cleanup() }
})

test('DOM details: focus inside a closing detail returns to the current cell once the host removes it', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r4'] } })
  try {
    const detail = mountDetail(env, 'r4')
    detail.button.focus()
    assert.deepEqual(env.connection.getProjection().cursor.current, { kind: 'detail', rowID: 'r4' })
    env.connection.handleEvent({ type: 'set-row-detail-expanded', rowID: 'r4', open: false })
    // The host unregisters the detail and removes its element after the close.
    detail.release()
    detail.row.remove()
    assert.equal(env.document.activeElement === env.document.body, true, 'removing the focused element drops focus')
    await Promise.resolve()
    await Promise.resolve()
    const current = env.connection.getProjection().cursor.current
    assert.ok(current !== null && !('kind' in current), 'the cursor is on a cell')
    const focused = [...env.cells].find(([, element]) => element === env.document.activeElement)?.[0]
    assert.equal(focused, `${current.rowID}:${current.columnID}`, 'focus is on the current cell')
  } finally { await env.cleanup() }
})

// Chromium reports the removal of the focused element as a `focusout` without a related target, while the
// element is still connected and the document still has focus; the active element is the body only after.
function removeFocused(env, detail) {
  detail.button.dispatchEvent(new env.window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
  detail.row.remove()
}

test('DOM details: focus returns to the current cell when the host removes the closed detail in a later task than the release', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r4'] } })
  try {
    const detail = mountDetail(env, 'r4')
    detail.button.focus()
    env.connection.handleEvent({ type: 'set-row-detail-expanded', rowID: 'r4', open: false })
    // The host releases the detail before it removes the element, as a leave transition or a later flush does.
    detail.release()
    await new Promise((resolve) => setTimeout(resolve, 0))
    assert.equal(env.document.activeElement, detail.button, 'the control still holds focus when the release has run')
    removeFocused(env, detail)
    await Promise.resolve()
    await Promise.resolve()
    const current = env.connection.getProjection().cursor.current
    assert.ok(current !== null && !('kind' in current), 'the cursor is on a cell')
    const focused = [...env.cells].find(([, element]) => element === env.document.activeElement)?.[0]
    assert.equal(focused, `${current.rowID}:${current.columnID}`, 'focus is on the current cell')
  } finally { await env.cleanup() }
})

const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await Promise.resolve() }

// A host that hides a column returns focus to the neighbouring header's button in a microtask after the header
// went; the focusout of the removed button, the removal and that move run in this order.
function mountHeaders(env) {
  const headers = new Map()
  for (const column of columns.slice(0, 2)) {
    const header = env.document.createElement('div')
    const button = env.document.createElement('button')
    header.append(button)
    env.root.append(header)
    env.connection.setColumnHeaderAttributes(header, { columnID: column.id })
    headers.set(column.id, { header, button })
  }
  return headers
}

test('DOM columns: hiding a column leaves focus on the neighbouring header button instead of the current cell', async () => {
  const env = mountGrid(createDataGrid)
  try {
    const headers = mountHeaders(env)
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'score' } })
    const hidden = headers.get('name')
    const neighbour = headers.get('score')
    hidden.button.focus()
    assert.equal(env.document.activeElement, hidden.button)
    hidden.button.dispatchEvent(new env.window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    hidden.header.remove()
    queueMicrotask(() => neighbour.button.focus())
    await settle()
    assert.equal(env.document.activeElement === neighbour.button, true, 'the neighbour keeps focus')
    assert.equal([...env.cells.values()].includes(env.document.activeElement), false, 'the current cell did not take it')
  } finally { await env.cleanup() }
})

test('DOM details: a restore gives way to focus the host moved inside the grid before it ran', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r4'] } })
  try {
    const detail = mountDetail(env, 'r4')
    const other = env.document.createElement('button')
    env.root.append(other)
    detail.button.focus()
    env.connection.handleEvent({ type: 'set-row-detail-expanded', rowID: 'r4', open: false })
    detail.release()
    removeFocused(env, detail)
    queueMicrotask(() => other.focus())
    await settle()
    assert.equal(env.document.activeElement === other, true, 'the control the host focused keeps focus')
  } finally { await env.cleanup() }
})

test('DOM details: focus leaving for the page body without a removal stays there', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r4'] } })
  try {
    const detail = mountDetail(env, 'r4')
    detail.button.focus()
    detail.button.blur()
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(env.document.activeElement, env.document.body)
    detail.release()
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(env.document.activeElement, env.document.body, 'a released detail does not take focus back after the user left')
  } finally { await env.cleanup() }
})

// A virtualizing host unmounts the focused cell when its window moves away from it: the registration is released,
// the element is removed and Chromium reports a focusout without a target while the element is still connected.
// The viewport took the cell, so the grid neither restores focus, nor asks the host to reveal the cell, nor
// scrolls anything, then or when the window reaches the cell again.
test('DOM details: a window that moves away from the focused cell does not pull the viewport back to it', async () => {
  const commands = []
  const env = mountGrid(createDataGrid, { onCommand: (command) => commands.push(command) })
  try {
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'score' } })
    const cell = env.cells.get('r2:score')
    cell.focus()
    await settle()
    assert.equal(env.document.activeElement, cell)
    const current = env.connection.getProjection().cursor.current
    commands.length = 0
    env.releases.get('r2:score')()
    cell.dispatchEvent(new env.window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    cell.remove()
    await settle()
    assert.deepEqual(commands.filter((command) => command.type.startsWith('request-reveal')), [], 'the grid asked for no reveal')
    assert.equal(env.document.activeElement, env.document.body, 'focus was not restored')
    assert.deepEqual(env.connection.getProjection().cursor.current, current, 'the cursor stays on its cell')
    // The window reaches the cell again: focus is not taken back and the viewport is not moved to it.
    const back = env.document.createElement('div')
    let scrolled = 0
    back.scrollIntoView = () => { scrolled += 1 }
    env.root.append(back)
    assert.equal(env.connection.registerCell(back, { cell: { rowID: 'r2', columnID: 'score' } }).ok, true)
    await settle()
    assert.equal(env.document.activeElement, env.document.body, 'a cell that comes back does not take focus')
    assert.equal(scrolled, 0, 'a cell that comes back is not scrolled into view')
    assert.deepEqual(commands.filter((command) => command.type.startsWith('request-reveal')), [], 'the grid still asked for no reveal')
  } finally { await env.cleanup() }
})

test('DOM details: the tree grid keeps details out of the sibling positions', () => {
  const env = mountGrid(createDataTreeGrid, { initialValues: { detailExpansion: ['r1'] } })
  try {
    env.connection.setGridAttributes(env.root)
    assert.equal(env.root.getAttribute('aria-rowcount'), '7')
    const detail = mountDetail(env, 'r1')
    assert.equal(detail.row.hasAttribute('aria-level'), false)
    assert.equal(detail.row.hasAttribute('aria-posinset'), false)
    const second = env.document.createElement('div')
    env.connection.setRowAttributes(second, { rowID: 'r2' })
    assert.equal(second.getAttribute('aria-posinset'), '2')
    assert.equal(second.getAttribute('aria-setsize'), '5')
    assert.equal(second.getAttribute('aria-rowindex'), '4')
  } finally { void env.cleanup() }
})

test('DOM details: the grid helpers match what the connection projects', () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2'] } })
  try {
    const context = { profile: 'data-grid', projection: env.connection.getProjection(), snapshot: env.connection.getSnapshot() }
    const row = getTabularGridDetailRowAttributes(context, { rowID: 'r2' })
    assert.equal(row['aria-rowindex'], '4')
    assert.equal(row.role, 'row')
    const cell = getTabularGridDetailCellAttributes(context, { rowID: 'r2' })
    assert.equal(cell.role, 'gridcell')
    assert.equal(cell['aria-colspan'], '3')
    assert.equal(getTabularGridDetailRowAttributes(context, { rowID: 'r3' })['aria-rowindex'], undefined, 'a closed detail has no position')
  } finally { void env.cleanup() }
})

function mountTable(options = {}) {
  const window = new Window()
  const document = window.document
  const root = document.createElement('table')
  document.body.append(root)
  const connection = createDataTable({ columns, table: root, ...options })
  assert.equal(connection.synchronizeView(resolve(connection.controller)).ok, true)
  return { window, document, root, connection, cleanup: () => { connection.disconnect(); return window.happyDOM.close() } }
}

test('DOM details: the table detail row spans every column and counts as a row', () => {
  const env = mountTable({ initialValues: { detailExpansion: ['r2'] } })
  try {
    env.connection.setTableAttributes(env.root)
    assert.equal(env.root.getAttribute('aria-rowcount'), '7')
    const row = env.document.createElement('tr')
    const cell = env.document.createElement('td')
    row.append(cell)
    assert.equal(env.connection.registerDetailRow(row, { rowID: 'r2' }).ok, true)
    assert.equal(env.connection.registerDetailCell(cell, { rowID: 'r2' }).ok, true)
    assert.equal(row.getAttribute('aria-rowindex'), '4')
    assert.equal(cell.colSpan, 3)
    const button = env.document.createElement('button')
    env.connection.bindDetailDisclosure(button, { rowID: 'r2' })
    assert.equal(button.getAttribute('aria-expanded'), 'true')
    assert.equal(button.getAttribute('aria-controls'), row.id)
    button.click()
    assert.equal(button.getAttribute('aria-expanded'), 'false')
    const snapshot = env.connection.getSnapshot()
    assert.equal(getDataTableDetailRowAttributes(snapshot, { rowID: 'r2' })['aria-rowindex'], undefined)
    assert.equal(getDataTableDetailDisclosureAttributes(snapshot, { rowID: 'r2' })['aria-expanded'], 'false')
  } finally { void env.cleanup() }
})

// A grid is one Tab stop: what a cell or a detail holds is reached with Enter or F2, so the controls that were
// rendered with it leave the Tab sequence and come back when the connection lets go of them.
test('DOM cell widget: the controls a cell and a detail hold are not Tab stops, and the tab index comes back on release', () => {
  const env = mountGrid()
  try {
    const cell = env.document.createElement('div')
    const button = env.document.createElement('button')
    const field = env.document.createElement('input')
    const span = env.document.createElement('span')
    span.setAttribute('tabindex', '0')
    const skipped = env.document.createElement('button')
    skipped.setAttribute('tabindex', '-1')
    const nested = env.document.createElement('div')
    nested.append(env.document.createElement('a'))
    nested.firstChild.setAttribute('href', '#')
    cell.append(button, field, span, skipped, nested)
    env.root.append(cell)
    env.releases.get('r1:name')()
    const registered = env.connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'name' } })
    assert.equal(registered.ok, true)
    for (const element of [button, field, span, skipped, nested.firstChild]) assert.equal(element.getAttribute('tabindex'), '-1')
    // Enter still reaches the first control of the cell.
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r1', columnID: 'name' } })
    cell.focus()
    assert.equal(press(env.window, cell, 'Enter').defaultPrevented, true)
    assert.equal(env.document.activeElement, button)
    env.connection.handleEvent({ type: 'set-row-detail-expanded', rowID: 'r2', open: true })
    const detail = mountDetail(env, 'r2')
    assert.equal(detail.button.getAttribute('tabindex'), '-1')
    detail.release()
    assert.equal(detail.button.hasAttribute('tabindex'), false, 'a control the host keeps gets its own tab index back')
    registered.value()
    assert.equal(button.hasAttribute('tabindex'), false)
    assert.equal(field.hasAttribute('tabindex'), false)
    assert.equal(span.getAttribute('tabindex'), '0')
    assert.equal(skipped.getAttribute('tabindex'), '-1')
  } finally { void env.cleanup() }
})

test('DOM cell widget: Enter or F2 moves focus into a cell action and Escape returns to the cell', () => {
  const env = mountGrid()
  try {
    const cell = env.cells.get('r2:score')
    const button = env.document.createElement('button')
    cell.append(button)
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r2', columnID: 'score' } })
    cell.focus()
    assert.equal(press(env.window, cell, 'Enter').defaultPrevented, true)
    assert.equal(env.document.activeElement, button)
    assert.equal(press(env.window, button, 'Escape').defaultPrevented, true)
    assert.equal(env.document.activeElement, cell)
    assert.equal(press(env.window, cell, 'F2').defaultPrevented, true)
    assert.equal(env.document.activeElement, button)
    // A cell without a widget leaves Enter to the page.
    const plain = env.cells.get('r3:score')
    env.connection.handleEvent({ type: 'focus-cell', cell: { rowID: 'r3', columnID: 'score' } })
    assert.equal(press(env.window, plain, 'Enter').defaultPrevented, false)
  } finally { void env.cleanup() }
})

test('DOM group trigger toggles the column group and reflects aria-pressed', () => {
  const grouped = [{ id: 'name', label: 'Name', capabilities: ['group'] }, { id: 'score', label: 'Score' }]
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const connection = createDataTreeGrid({ columns: grouped, root })
  try {
    const button = window.document.createElement('button')
    root.append(button)
    connection.bindGroupTrigger(button, { columnID: 'name' })
    assert.equal(button.getAttribute('aria-pressed'), 'false')
    button.click()
    assert.deepEqual(connection.getSnapshot().tabular.state.query.groups.map((group) => group.columnID), ['name'])
    assert.equal(button.getAttribute('aria-pressed'), 'true')
    assert.equal(button.hasAttribute('data-grouped'), true)
    button.click()
    assert.deepEqual(connection.getSnapshot().tabular.state.query.groups, [])
    assert.equal(button.getAttribute('aria-pressed'), 'false')
  } finally { connection.disconnect() }
})

test('DOM details: the root is the stop while a detail cursor target is not mounted and no cell can stand in, and the detail takes it back', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2'] } })
  const stops = () => [...env.cells].filter(([, cell]) => cell.getAttribute('tabindex') === '0').map(([key]) => key)
  try {
    env.connection.handleEvent({ type: 'focus-detail', rowID: 'r2' })
    for (const row of records) for (const column of columns) {
      env.connection.setCellAttributes(env.cells.get(`${row.id}:${column.id}`), { cell: { rowID: row.id, columnID: column.id }, disabled: true })
    }
    await Promise.resolve()
    assert.deepEqual(stops(), [])
    assert.equal(env.root.getAttribute('tabindex'), '0')
    const detail = mountDetail(env, 'r2')
    await Promise.resolve()
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
    assert.equal(env.root.getAttribute('tabindex'), '-1', 'the root is not a second stop')
    assert.deepEqual(stops(), [])
  } finally { void env.cleanup() }
})

test('DOM details: the root seeded as the stop gives it up when the first pass chooses a detail', async () => {
  // Every cell is refused by the host, so the server attributes seed the root as the stop; the cursor then goes to the detail before any pass.
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2'] }, isCellDisabled: () => true })
  try {
    assert.equal(env.root.getAttribute('tabindex'), '0')
    const detail = mountDetail(env, 'r2')
    env.connection.handleEvent({ type: 'focus-detail', rowID: 'r2' })
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
    assert.equal(env.root.getAttribute('tabindex'), '-1', 'the root is not a second stop')
    await Promise.resolve()
    assert.equal(env.root.getAttribute('tabindex'), '-1')
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
  } finally { void env.cleanup() }
})

test('DOM details: the Tab stop follows a detail cursor target that is unmounted and mounted again', async () => {
  const env = mountGrid(createDataGrid, { initialValues: { detailExpansion: ['r2'] } })
  const stops = () => [...env.cells].filter(([, cell]) => cell.getAttribute('tabindex') === '0').map(([key]) => key)
  try {
    await Promise.resolve()
    assert.deepEqual(stops(), ['r1:name'])
    const detail = mountDetail(env, 'r2')
    env.connection.handleEvent({ type: 'focus-detail', rowID: 'r2' })
    await Promise.resolve()
    assert.deepEqual(env.connection.getProjection().cursor.current, { kind: 'detail', rowID: 'r2' })
    assert.deepEqual(stops(), [], 'the mounted detail is the stop')
    assert.equal(detail.cell.getAttribute('tabindex'), '0')
    assert.equal(env.root.getAttribute('tabindex'), '-1')

    // The detail leaves while the cursor stays on it, as when a virtual window moves past its row: an entry cell stands in.
    detail.release()
    detail.cell.remove()
    await Promise.resolve()
    assert.deepEqual(stops(), ['r1:name'])
    assert.equal(env.root.getAttribute('tabindex'), '-1')

    // The detail comes back while an entry cell is the stop: the detail takes it over and the entry cell gives it up.
    const cell = env.document.createElement('div')
    detail.row.append(cell)
    const again = env.connection.registerDetailCell(cell, { rowID: 'r2' })
    assert.equal(again.ok, true)
    await Promise.resolve()
    assert.equal(cell.getAttribute('tabindex'), '0')
    assert.deepEqual(stops(), [])
    again.value()
    cell.remove()
    await Promise.resolve()
    assert.deepEqual(stops(), ['r1:name'])
  } finally { void env.cleanup() }
})
