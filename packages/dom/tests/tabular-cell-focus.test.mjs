import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createTabularViewResponse } from '@sectile/tabular/source'
import { createDataTable } from '../.verification-dist/tabular/data-table.js'

const columns = [{ id: 'name', label: 'Name' }, { id: 'score', label: 'Score' }]
const rows = [
  { kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1 } },
  { kind: 'leaf', id: 'b', cells: { name: 'Beta', score: 2 } },
]
const cell = (rowID, columnID = 'score') => ({ rowID, columnID })
const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await Promise.resolve() }
// A comparison of the elements themselves would print the whole window when it fails.
const holds = (document, element) => document.activeElement === element

// A DataTable cell holds a control the host removes once the cell's status settles, such as a retry button.
// Chromium reports the removal of the focused element as a `focusout` without a related target while the
// element is still connected; the active element is the body only after the removal.
function mount() {
  const window = new Window()
  const { document } = window
  const table = document.createElement('table')
  document.body.append(table)
  const connection = createDataTable({ columns, table })
  const pending = connection.getSnapshot().state.requestState.pendingRequest
  assert.equal(connection.synchronizeView(createTabularViewResponse(pending, { columns, rows })).ok, true)
  const cells = new Map()
  for (const rowID of ['a', 'b']) {
    const row = document.createElement('tr')
    table.append(row)
    assert.equal(connection.registerRow(row, { rowID }).ok, true)
    for (const columnID of ['name', 'score']) {
      const element = document.createElement('td')
      row.append(element)
      assert.equal(connection.registerCell(element, { cell: cell(rowID, columnID) }).ok, true)
      cells.set(`${rowID}:${columnID}`, element)
    }
  }
  const target = cells.get('a:score')
  const control = document.createElement('button')
  target.append(control)
  control.focus()
  assert.equal(holds(document, control), true)
  const remove = (element = control) => {
    control.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    element.remove()
  }
  return { connection, document, target, control, remove }
}

test('DOM DataTable cell: focus on a control the host removes from its cell moves to the cell', async () => {
  const { connection, document, target, remove } = mount()
  assert.equal(connection.handleEvent({ type: 'set-cell-status', cell: cell('a'), status: 'error', error: 'x' }), true)
  assert.equal(connection.handleEvent({ type: 'clear-cell-status', cell: cell('a') }), true)
  remove()
  assert.equal(holds(document, document.body), true, 'removing the focused element drops focus')
  await settle()
  assert.equal(holds(document, target), true, 'the cell holds focus')
  assert.equal(target.getAttribute('tabindex'), '-1', 'the cell is focusable by script only while it holds focus')
  target.blur()
  assert.equal(target.hasAttribute('tabindex'), false, 'the cell leaves the tab order again')
  connection.disconnect()
})

test('DOM DataTable cell: a connection that ends while the cell holds focus removes the tabindex it added', async () => {
  const { connection, document, target, remove } = mount()
  remove()
  await settle()
  assert.equal(holds(document, target), true)
  assert.equal(target.getAttribute('tabindex'), '-1')
  connection.disconnect()
  assert.equal(target.hasAttribute('tabindex'), false, 'a disconnected table leaves no tabindex behind')
  const { connection: other, document: otherDocument, target: otherTarget, remove: otherRemove } = mount()
  otherTarget.setAttribute('tabindex', '0')
  otherRemove()
  await settle()
  other.disconnect()
  assert.equal(otherTarget.getAttribute('tabindex'), '0', 'a tabindex the host set stays')
  assert.equal(otherDocument.body.contains(otherTarget), true)
})

test('DOM DataTable cell: a cell that was focusable keeps its tabindex', async () => {
  const { connection, document, target, remove } = mount()
  target.setAttribute('tabindex', '0')
  remove()
  await settle()
  assert.equal(holds(document, target), true)
  target.blur()
  assert.equal(target.getAttribute('tabindex'), '0')
  connection.disconnect()
})

test('DOM DataTable cell: focus that left on its own or went elsewhere is not pulled back to the cell', async () => {
  const { connection, document, control, target, remove } = mount()
  control.blur()
  await settle()
  assert.equal(holds(document, document.body), true, 'focus that left without a removal stays gone')
  control.focus()
  const other = document.createElement('button')
  document.body.append(other)
  remove()
  queueMicrotask(() => other.focus())
  await settle()
  assert.equal(holds(document, other), true, 'a control the host focused keeps focus')
  assert.equal(target.hasAttribute('tabindex'), false)
  connection.disconnect()
})

test('DOM DataTable cell: a cell removed with its control, or a disconnected table, takes no focus', async () => {
  const first = mount()
  first.remove(first.target)
  await settle()
  assert.equal(holds(first.document, first.document.body), true, 'the removed cell is gone with its control')
  first.connection.disconnect()
  const second = mount()
  second.connection.disconnect()
  second.remove()
  await settle()
  assert.equal(holds(second.document, second.document.body), true, 'a disconnected table restores nothing')
})

// The failure notice of a body is a row outside every cell, and its retry button leaves with the notice the moment
// the retry starts, so the table itself is the stable owner of the focus.
test('DOM DataTable body notice: focus on a control the host removes from a notice row moves to the table', async () => {
  const window = new Window()
  const { document } = window
  const table = document.createElement('table')
  const body = document.createElement('tbody')
  body.setAttribute('data-part', 'body')
  table.append(body)
  document.body.append(table)
  const connection = createDataTable({ columns, table })
  const row = document.createElement('tr')
  const notice = document.createElement('td')
  const control = document.createElement('button')
  body.append(row)
  row.append(notice)
  notice.append(control)
  control.focus()
  assert.equal(holds(document, control), true)
  control.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
  row.remove()
  await settle()
  assert.equal(holds(document, table), true, 'the table holds focus')
  assert.equal(table.getAttribute('tabindex'), '-1', 'the table is focusable by script only while it holds focus')
  table.blur()
  assert.equal(table.hasAttribute('tabindex'), false, 'the table leaves the tab order again')
  connection.disconnect()
})
