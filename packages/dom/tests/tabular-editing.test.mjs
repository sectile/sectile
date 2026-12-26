import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDataTable } from '../.verification-dist/tabular/data-table.js'
import { createDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { connectTabularSource } from '../.verification-dist/tabular/source.js'
import { createTabularViewResponse } from '@sectile/tabular/source'
import { getTabularCellDisplayState } from '@sectile/tabular/model'

const columns = [
  { id: 'name', label: 'Name', capabilities: ['edit'] },
  { id: 'score', label: 'Score', capabilities: ['edit'], commit: 'optimistic' },
  { id: 'done', label: 'Done', capabilities: ['edit'] },
]
const records = () => [
  { kind: 'leaf', id: 'r1', cells: { name: 'Alpha', score: 1, done: false } },
  { kind: 'leaf', id: 'r2', cells: { name: 'Beta', score: 2, done: true } },
  { kind: 'leaf', id: 'r3', cells: { name: 'Gamma', score: 3, done: false } },
]
const cell = (rowID, columnID = 'name') => ({ rowID, columnID })
const tick = () => new Promise((resolve) => setImmediate(resolve))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const stateOf = (connection) => {
  const snapshot = connection.getSnapshot()
  return (snapshot.tabular ?? snapshot).state
}

function grid(options = {}) {
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const commands = []
  const connection = createDataGrid({ columns, root, onCommand: (command) => commands.push(command), ...options })
  const request = stateOf(connection).requestState.pendingRequest
  assert.equal(connection.synchronizeView(createTabularViewResponse(request, { columns, rows: records() })).ok, true)
  const cells = new Map()
  const editors = new Map()
  for (const row of ['r1', 'r2', 'r3']) {
    const element = window.document.createElement('div')
    const editor = window.document.createElement('input')
    element.append(editor)
    root.append(element)
    assert.equal(connection.registerCell(element, { cell: cell(row) }).ok, true)
    cells.set(row, element)
    editors.set(row, editor)
  }
  return { window, root, connection, commands, cells, editors }
}

const key = (window, init) => new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
const requests = (commands) => commands.filter((command) => command.type === 'request-value-commit')

test('DOM edit: a printable key starts a replace edit seeded from Tabular and focuses the editor', async () => {
  const { window, root, connection, commands, cells, editors } = grid()
  const unbind = connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  const typed = key(window, { key: 'Q' })
  root.dispatchEvent(typed)
  assert.equal(typed.defaultPrevented, true, 'the key is not also typed by the browser')
  const edit = connection.getSnapshot().edit
  assert.deepEqual([edit.kind, edit.entry, edit.draft, edit.baseValue], ['editing', 'replace', 'Q', 'Alpha'])
  assert.equal(editors.get('r1').value, 'Q', 'the editor is seeded from the draft, not from an input event')
  await Promise.resolve()
  assert.equal(window.document.activeElement, editors.get('r1'))
  assert.equal(editors.get('r1').selectionStart, 1, 'the caret follows the seeded text')
  // Typing in the editor follows through set-edit-draft without reprojecting.
  editors.get('r1').value = 'Qu'
  editors.get('r1').dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.equal(connection.getSnapshot().edit.draft, 'Qu')
  assert.equal(commands.some((command) => command.type === 'cancel-edit'), false)
  unbind()
  connection.disconnect()
})

test('DOM edit: Backspace and Delete start from nothing, Space and modified keys do not start an edit', () => {
  const { window, root, connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  root.dispatchEvent(key(window, { key: ' ' }))
  root.dispatchEvent(key(window, { key: 'c', ctrlKey: true }))
  root.dispatchEvent(key(window, { key: 'x', metaKey: true }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  root.dispatchEvent(key(window, { key: 'Backspace' }))
  assert.deepEqual([connection.getSnapshot().edit.kind, connection.getSnapshot().edit.draft], ['editing', ''])
  assert.equal(editors.get('r1').value, '')
  connection.disconnect()
})

test('DOM edit: a character typed with AltGr starts an edit, while Ctrl+Alt without AltGraph does not', () => {
  const { window, root, connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  // Windows reports AltGr as Ctrl+Alt together with the AltGraph modifier state.
  const shortcut = key(window, { key: '@', ctrlKey: true, altKey: true })
  // happy-dom answers AltGraph from altKey, which browsers do not.
  Object.defineProperty(shortcut, 'getModifierState', { value: () => false })
  root.dispatchEvent(shortcut)
  assert.equal(connection.getSnapshot().edit.kind, 'navigation', 'Ctrl+Alt alone is a shortcut chord')
  const altGr = key(window, { key: '@', ctrlKey: true, altKey: true })
  Object.defineProperty(altGr, 'getModifierState', { value: (name) => name === 'AltGraph' })
  root.dispatchEvent(altGr)
  assert.equal(altGr.defaultPrevented, true)
  assert.deepEqual([connection.getSnapshot().edit.kind, connection.getSnapshot().edit.draft], ['editing', '@'])
  connection.disconnect()
})

test('DOM edit: a key that reaches the cell during an edit joins the draft, and typing in the editor is left alone', () => {
  const { window, root, connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit', entry: 'replace', draft: 'a' })
  const joined = key(window, { key: 'b' })
  cells.get('r1').dispatchEvent(joined)
  assert.equal(joined.defaultPrevented, true)
  assert.equal(connection.getSnapshot().edit.draft, 'ab')
  assert.equal(editors.get('r1').value, 'ab', 'the editor shows the key as well, so a commit has it')
  const native = key(window, { key: 'c' })
  editors.get('r1').dispatchEvent(native)
  assert.equal(native.defaultPrevented, false, 'the editor receives its own typing')
  assert.equal(connection.getSnapshot().edit.draft, 'ab')
  connection.disconnect()
})

test('DOM edit: an input method key starts a replace edit and focuses the editor at once', () => {
  const { window, root, connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  const process = key(window, { key: 'Process', keyCode: 229 })
  root.dispatchEvent(process)
  assert.equal(process.defaultPrevented, false, 'the composition must reach the editor')
  assert.equal(window.document.activeElement, editors.get('r1'), 'focus moved without waiting for a microtask')
  assert.equal(connection.getSnapshot().edit.entry, 'replace')
  connection.disconnect()
})

test('DOM edit: a lone Korean letter starts no edit, and one of an input method starts a composition', () => {
  for (const [init, started] of [[{ key: 'ㅎ', keyCode: 71 }, false], [{ key: 'ᄒ', keyCode: 71 }, false], [{ key: 'ㅎ', keyCode: 229 }, true]]) {
    const { window, root, connection, cells, editors } = grid()
    connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
    cells.get('r1').focus()
    const typed = key(window, init)
    root.dispatchEvent(typed)
    const { edit } = connection.getSnapshot()
    assert.deepEqual([typed.defaultPrevented, edit.kind, edit.draft ?? ''], [false, started ? 'editing' : 'navigation', ''], JSON.stringify(init))
    connection.disconnect()
  }
})

test('DOM edit: a controlled edit that is canceled gives the editor its text back', () => {
  let proposed
  const { window, connection, commands, cells, editors } = grid({ controlled: { edit: true }, initialValues: { edit: { kind: 'navigation' } }, onEditStateChange: (edit) => { proposed = edit } })
  const answer = () => assert.equal(connection.syncControlledValues({ edit: proposed }).ok, true)
  const editor = editors.get('r1')
  editor.value = 'Alpha'
  connection.bindEditor(editor, { cell: cell('r1') })
  cells.get('r1').focus()
  const begin = () => { connection.handleEvent({ type: 'begin-edit', cell: cell('r1') }); answer() }
  const press = (name) => { editor.dispatchEvent(key(window, { key: name })); answer() }
  begin()
  editor.focus()
  editor.value = 'Changed'
  editor.dispatchEvent(new window.Event('input', { bubbles: true }))
  answer()
  press('Escape')
  assert.deepEqual([connection.getSnapshot().edit.kind, editor.value], ['navigation', 'Alpha'])
  begin()
  press('Enter')
  assert.deepEqual([connection.getSnapshot().edit.kind, requests(commands)], ['navigation', []])
  connection.disconnect()
})

test('DOM edit: a select and a checkbox are not started by typing, and a double click preserves the value', async () => {
  const { window, root, connection, cells, editors } = grid()
  const select = window.document.createElement('select')
  cells.get('r2').append(select)
  connection.bindEditor(select, { cell: cell('r2') })
  cells.get('r2').focus()
  root.dispatchEvent(key(window, { key: 'x' }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  connection.bindEditor(editors.get('r3'), { cell: cell('r3') })
  cells.get('r3').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true }))
  await Promise.resolve()
  const edit = connection.getSnapshot().edit
  assert.deepEqual([edit.kind, edit.entry, edit.draft], ['editing', 'preserve', 'Gamma'])
  assert.equal(window.document.activeElement, editors.get('r3'))
  assert.equal(editors.get('r3').selectionEnd, editors.get('r3').value.length, 'a preserved value is selected')
  connection.disconnect()
})

test('DOM edit: a cell with no editor to hold the edit does not begin one, so the arrow keys keep moving the cursor', async () => {
  const { window, root, connection, cells, editors } = grid()
  editors.get('r1').remove()
  cells.get('r1').focus()
  for (const trigger of ['Enter', 'F2']) {
    const pressed = key(window, { key: trigger })
    root.dispatchEvent(pressed)
    assert.equal(pressed.defaultPrevented, false, `${trigger} has nothing to edit`)
    assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  }
  cells.get('r1').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  root.dispatchEvent(key(window, { key: 'ArrowDown' }))
  assert.equal(connection.getProjection().cursor.current.rowID, 'r2')
  // A disabled editor cannot take focus either.
  connection.bindEditor(editors.get('r2'), { cell: cell('r2'), disabled: true })
  root.dispatchEvent(key(window, { key: 'Enter' }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  connection.disconnect()
})

test('DOM edit: Enter commits one request and releases navigation, and the editor gives its text back', async () => {
  const { window, root, connection, commands, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  editors.get('r1').value = 'Alpha'
  cells.get('r1').focus()
  root.dispatchEvent(key(window, { key: 'F2' }))
  await Promise.resolve()
  editors.get('r1').value = 'Renamed'
  editors.get('r1').dispatchEvent(new window.Event('input', { bubbles: true }))
  editors.get('r1').dispatchEvent(key(window, { key: 'Enter' }))
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(requests(commands).length, 1)
  assert.deepEqual(requests(commands)[0].changes, [{ cell: cell('r1'), value: 'Renamed', baseValue: 'Alpha', mode: 'pessimistic' }])
  assert.equal(editors.get('r1').value, 'Alpha', 'the cell still shows the accepted value while the commit is on its way')
  assert.equal(cells.get('r1').getAttribute('data-state'), 'saving')
  assert.equal(cells.get('r1').getAttribute('aria-busy'), 'true')
  connection.resolveValueCommit(1)
  assert.equal(cells.get('r1').getAttribute('data-state'), 'saved')
  assert.equal(cells.get('r1').hasAttribute('aria-busy'), false)
  connection.disconnect()
})

test('DOM edit: an invalid value is reported through set-edit-error and links the editor to its error element', async () => {
  const { window, connection, commands, cells, editors } = grid()
  const message = window.document.createElement('span')
  cells.get('r1').append(message)
  connection.bindEditor(editors.get('r1'), {
    cell: cell('r1'),
    parseValue: (value) => /^\d+$/u.test(value) ? { ok: true, value: Number(value) } : { ok: false, error: { class: 'transition-rejection', code: 'invalid-edit-value', message: 'Digits only.' } },
  })
  const unbindError = connection.bindEditorError(message, { cell: cell('r1') })
  assert.equal(message.hidden, true)
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  editors.get('r1').value = 'abc'
  editors.get('r1').dispatchEvent(key(window, { key: 'Enter' }))
  const edit = connection.getSnapshot().edit
  assert.equal(edit.kind, 'editing')
  assert.equal(edit.error.code, 'invalid-edit-value')
  assert.equal(requests(commands).length, 0)
  assert.equal(message.hidden, false)
  assert.equal(editors.get('r1').getAttribute('aria-invalid'), 'true')
  assert.equal(cells.get('r1').getAttribute('aria-invalid'), 'true')
  assert.equal(editors.get('r1').getAttribute('aria-errormessage'), message.id)
  assert.equal(editors.get('r1').getAttribute('aria-describedby'), message.id)
  editors.get('r1').value = '42'
  editors.get('r1').dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.equal(connection.getSnapshot().edit.error, null, 'typing again clears the error')
  assert.equal(message.hidden, true)
  assert.equal(editors.get('r1').hasAttribute('aria-errormessage'), false)
  assert.equal(editors.get('r1').hasAttribute('aria-invalid'), false)
  unbindError()
  assert.equal(message.hasAttribute('id'), false)
  connection.disconnect()
})

test('DOM edit: blur commits by default, reverts and announces an invalid draft, and keep stays open', async () => {
  const messages = []
  const { window, connection, cells, editors, commands } = grid({ liveRegion: { throttleMs: 0, message: () => null, editReverted: ({ cell: reverted }) => { messages.push(reverted); return `reverted ${reverted.rowID}` } } })
  const outside = window.document.createElement('button')
  window.document.body.append(outside)
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  connection.bindEditor(editors.get('r2'), { cell: cell('r2'), blur: 'keep' })
  connection.bindEditor(editors.get('r3'), {
    cell: cell('r3'),
    parseValue: (value) => value === 'bad' ? { ok: false, error: { class: 'transition-rejection', code: 'invalid-edit-value', message: 'No.' } } : { ok: true, value },
  })
  editors.get('r2').value = 'Beta'
  editors.get('r3').value = 'Gamma'
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  editors.get('r1').value = 'Committed'
  outside.focus()
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(requests(commands).length, 1, 'leaving the editor commits')

  connection.handleEvent({ type: 'begin-edit', cell: cell('r2') })
  await Promise.resolve()
  editors.get('r2').focus()
  editors.get('r2').value = 'Held'
  outside.focus()
  assert.equal(connection.getSnapshot().edit.kind, 'editing', 'keep leaves the session open')
  assert.equal(requests(commands).length, 1)
  connection.handleEvent({ type: 'cancel-edit', reason: 'application' })

  connection.handleEvent({ type: 'begin-edit', cell: cell('r3') })
  await Promise.resolve()
  editors.get('r3').focus()
  editors.get('r3').value = 'bad'
  outside.focus()
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  assert.equal(editors.get('r3').value, 'Gamma', 'an invalid draft is reverted, never committed')
  assert.deepEqual(messages, [cell('r3')])
  assert.equal(requests(commands).length, 1)
  connection.disconnect()
})

test('DOM edit: focus moving into the editor popup is not a blur, and a checkbox commits on change', async () => {
  const { window, connection, cells, editors, commands } = grid()
  const popup = window.document.createElement('div')
  const option = window.document.createElement('button')
  popup.append(option)
  window.document.body.append(popup)
  editors.get('r1').value = 'Alpha'
  connection.bindEditor(editors.get('r1'), { cell: cell('r1'), ownsFocus: (node) => popup.contains(node) })
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  option.focus()
  assert.equal(connection.getSnapshot().edit.kind, 'editing')
  const checkbox = window.document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.checked = true
  cells.get('r2').append(checkbox)
  connection.bindEditor(checkbox, { cell: cell('r2', 'done') })
  cells.get('r2').focus()
  connection.handleEvent({ type: 'begin-edit', cell: cell('r2', 'done') })
  assert.equal(checkbox.checked, true, 'a preserved value is left to the host')
  checkbox.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(requests(commands).length, 0, 'the same value commits nothing')
  assert.equal(connection.getSnapshot().edit.kind, 'navigation')
  connection.handleEvent({ type: 'begin-edit', cell: cell('r2', 'done') })
  checkbox.checked = false
  checkbox.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.deepEqual(requests(commands)[0].changes, [{ cell: cell('r2', 'done'), value: false, baseValue: true, mode: 'pessimistic' }])
  connection.disconnect()
})

test('DOM edit: a failed commit returns to the editor with its error and announces when the cursor has moved', async () => {
  const announcements = []
  const { window, connection, cells, editors, commands } = grid({ liveRegion: { throttleMs: 0, message: () => null, commitFailed: (failure) => { announcements.push(failure); return `failed ${failure.count}` } } })
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  editors.get('r1').value = 'Renamed'
  editors.get('r1').dispatchEvent(key(window, { key: 'Enter' }))
  await Promise.resolve()
  const failure = new Error('refused')
  assert.equal(connection.failValueCommit(1, { error: failure }).ok, true)
  const edit = connection.getSnapshot().edit
  assert.deepEqual([edit.kind, edit.draft, edit.error], ['editing', 'Renamed', failure])
  assert.equal(editors.get('r1').value, 'Renamed', 'the editor shows what the person entered')
  assert.equal(editors.get('r1').getAttribute('aria-invalid'), 'true')
  await Promise.resolve()
  assert.equal(window.document.activeElement, editors.get('r1'), 'focus returns to the editor when it was in the grid')
  assert.equal(commands.some((command) => command.type === 'announce-commit-failure'), true)
  connection.disconnect()
})

test('DOM edit: a conflict is projected on the editor and the draft is kept', async () => {
  const { window, connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  await Promise.resolve()
  editors.get('r1').value = 'Mine'
  editors.get('r1').dispatchEvent(new window.Event('input', { bubbles: true }))
  connection.requestView()
  const changed = records()
  changed[0] = { ...changed[0], cells: { ...changed[0].cells, name: 'Theirs' } }
  connection.synchronizeView(createTabularViewResponse(stateOf(connection).requestState.pendingRequest, { columns, rows: changed }))
  assert.equal(editors.get('r1').hasAttribute('data-conflict'), true)
  assert.equal(connection.getSnapshot().edit.draft, 'Mine')
  connection.disconnect()
})

test('DOM edit: the error element shows for a conflict too, and an edit begun through the controller focuses the editor', async () => {
  const { window, connection, cells, editors } = grid()
  const message = window.document.createElement('div')
  window.document.body.append(message)
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  connection.bindEditorError(message, { cell: cell('r1') })
  assert.equal(message.hidden, true)
  cells.get('r1').focus()
  // A host dispatches through the controller it holds, so the connection learns of the edit when it refreshes.
  assert.equal(connection.controller.dispatch({ type: 'begin-edit', cell: cell('r1') }).ok, true)
  connection.refresh(false)
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(window.document.activeElement, editors.get('r1'))
  assert.equal(message.hidden, true)
  connection.requestView()
  const changed = records()
  changed[0] = { ...changed[0], cells: { ...changed[0].cells, name: 'Theirs' } }
  connection.synchronizeView(createTabularViewResponse(stateOf(connection).requestState.pendingRequest, { columns, rows: changed }))
  assert.equal(message.hidden, false)
  assert.equal(editors.get('r1').getAttribute('aria-errormessage'), message.id)
  connection.disconnect()
})

test('DOM edit: a plain edit starts an empty editor from the accepted value and keeps host-rendered text', async () => {
  const { connection, cells, editors } = grid()
  connection.bindEditor(editors.get('r1'), { cell: cell('r1') })
  connection.bindEditor(editors.get('r2'), { cell: cell('r2') })
  editors.get('r2').value = 'Beta (formatted)'
  cells.get('r1').focus()
  connection.handleEvent({ type: 'begin-edit' })
  assert.equal(editors.get('r1').value, 'Alpha')
  cells.get('r1').focus()
  connection.handleEvent({ type: 'cancel-edit', reason: 'user' })
  cells.get('r2').focus()
  connection.handleEvent({ type: 'begin-edit', cell: cell('r2') })
  assert.equal(editors.get('r2').value, 'Beta (formatted)')
  connection.disconnect()
})

test('DOM edit: the cell state follows the commit through saving, failed and saved', () => {
  const { connection, cells } = grid()
  connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1'), value: 'A' }, { cell: cell('r2'), value: 'B' }] })
  assert.deepEqual([cells.get('r1').getAttribute('data-state'), cells.get('r2').getAttribute('data-state')], ['saving', 'saving'])
  connection.failValueCommit(1, { error: 'no', cells: [cell('r2')] })
  assert.equal(cells.get('r1').getAttribute('data-state'), 'saved')
  assert.equal(cells.get('r2').getAttribute('data-state'), 'save-failed')
  assert.equal(cells.get('r2').hasAttribute('aria-busy'), false)
  connection.disconnect()
})

test('DOM DataTable editor: change commits a changed value once, Escape reverts and a failed save marks the control', async () => {
  const window = new Window()
  const table = window.document.createElement('table')
  window.document.body.append(table)
  const commands = []
  const connection = createDataTable({ columns, table, onCommand: (command) => commands.push(command) })
  const request = stateOf(connection).requestState.pendingRequest
  connection.synchronizeView(createTabularViewResponse(request, { columns, rows: records() }))
  const input = window.document.createElement('input')
  input.value = 'Alpha'
  table.append(input)
  const unbind = connection.bindEditor(input, { cell: cell('r1'), commitOn: 'change' })
  input.focus()
  input.value = 'Alpha'
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.equal(requests(commands).length, 0, 'an unchanged value asks for nothing')
  input.value = 'Edited'
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
  input.dispatchEvent(key(window, { key: 'Enter' }))
  input.blur()
  assert.equal(requests(commands).length, 1, 'the same value is committed once')
  connection.failValueCommit(1, { error: 'no' })
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  input.focus()
  input.dispatchEvent(key(window, { key: 'Enter' }))
  assert.deepEqual([requests(commands).length, input.hasAttribute('aria-invalid')], [2, false], 'Enter sends the same value again')
  connection.failValueCommit(2, { error: 'no' })
  input.value = 'Typing'
  input.dispatchEvent(key(window, { key: 'Escape' }))
  assert.equal(input.value, 'Alpha', 'Escape gives back the projected value, which the failed commit did not change')
  unbind()
  connection.disconnect()
})

test('DOM DataTable editor: blur policy cancel reverts and invalid text on blur is reverted and announced', () => {
  const window = new Window()
  const table = window.document.createElement('table')
  window.document.body.append(table)
  const announced = []
  const commands = []
  const connection = createDataTable({ columns, table, onCommand: (command) => commands.push(command), liveRegion: { throttleMs: 0, message: () => null, editReverted: (value) => { announced.push(value.cell); return 'x' } } })
  connection.synchronizeView(createTabularViewResponse(stateOf(connection).requestState.pendingRequest, { columns, rows: records() }))
  const cancel = window.document.createElement('input')
  const strict = window.document.createElement('input')
  const outside = window.document.createElement('button')
  cancel.value = 'Alpha'
  strict.value = 'Beta'
  table.append(cancel, strict)
  window.document.body.append(outside)
  connection.bindEditor(cancel, { cell: cell('r1'), blur: 'cancel' })
  connection.bindEditor(strict, { cell: cell('r2'), parseValue: (value) => value === 'bad' ? { ok: false, error: { class: 'transition-rejection', code: 'invalid-edit-value', message: 'No.' } } : { ok: true, value } })
  cancel.focus()
  cancel.value = 'Changed'
  outside.focus()
  assert.equal(cancel.value, 'Alpha')
  assert.equal(requests(commands).length, 0)
  strict.focus()
  strict.value = 'bad'
  outside.focus()
  assert.equal(strict.value, 'Beta')
  assert.deepEqual(announced, [cell('r2')])
  strict.focus()
  strict.value = 'Good'
  outside.focus()
  assert.equal(requests(commands).length, 1)
  connection.disconnect()
})

/** Counts the timers and controllers the commit executor holds. */
function instrument(t) {
  const timers = new Set()
  const stats = { controllers: [], get liveTimers() { return timers.size } }
  const setNative = globalThis.setTimeout
  const clearNative = globalThis.clearTimeout
  t.mock.method(globalThis, 'setTimeout', (callback, delay, ...args) => {
    const handle = setNative(() => { timers.delete(handle); callback(...args) }, delay)
    timers.add(handle)
    return handle
  })
  t.mock.method(globalThis, 'clearTimeout', (handle) => { timers.delete(handle); clearNative(handle) })
  const Native = globalThis.AbortController
  t.mock.method(globalThis, 'AbortController', class extends Native { constructor() { super(); stats.controllers.push(this) } })
  return stats
}

function executorSetup(create, handler, options = {}) {
  const window = new Window()
  const element = window.document.createElement(create === createDataTable ? 'table' : 'div')
  window.document.body.append(element)
  const connection = create === createDataTable ? create({ columns, table: element }) : create({ columns, root: element })
  const source = connectTabularSource(connection, (request) => createTabularViewResponse(request, { columns, rows: records() }), { commitValue: handler, ...options })
  return { window, connection, source }
}

for (const create of [createDataTable, createDataGrid]) {
  const name = create === createDataTable ? 'DataTable' : 'DataGrid'

  test(`DOM commit executor ${name}: a rejection whose cells the commit does not hold fails all of it`, async () => {
    const named = [[], [cell('zz')], [null], 'r1']
    const told = []
    const { window, connection, source } = executorSetup(create, async () => { throw { cells: named[told.length] } }, { onCommitError: ({ cells }) => told.push(cells) })
    try {
      connection.requestView()
      await tick()
      for (const [index] of named.entries()) {
        connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1'), value: `v${index}` }] })
        await tick()
        assert.equal(stateOf(connection).commits.records.get(index + 1).status, 'failed')
      }
      assert.deepEqual(told, named)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM commit executor ${name}: resolving saves the cell, rejecting fails it and a partial rejection fails only its cells`, async (t) => {
    const stats = instrument(t)
    const seen = []
    const { window, connection, source } = executorSetup(create, async (request) => {
      seen.push(request.requestID)
      if (request.requestID === 2) throw new Error('refused')
      if (request.requestID === 3) throw Object.assign(new Error('partial'), { cells: [cell('r2', 'score')] })
    })
    const errors = []
    try {
      connection.requestView()
      await tick()
      const commit = (...changes) => connection.handleEvent({ type: 'commit-values', changes })
      commit({ cell: cell('r1'), value: 'A' })
      commit({ cell: cell('r2'), value: 'B' })
      commit({ cell: cell('r3'), value: 'C' }, { cell: cell('r2', 'score'), value: 5 })
      await tick()
      await tick()
      assert.deepEqual(seen, [1, 2, 3])
      const display = (rowID, columnID = 'name') => getTabularCellDisplayState(connection.getSnapshot().tabular ?? connection.getSnapshot(), cell(rowID, columnID))
      assert.equal(display('r1'), 'saved')
      assert.equal(display('r2'), 'save-failed')
      assert.equal(display('r2', 'score'), 'save-failed')
      assert.equal(display('r3'), 'saved', 'a partial failure saves the cells it did not name')
      assert.equal(stats.liveTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
    assert.deepEqual(errors, [])
  })

  test(`DOM commit executor ${name}: a commit past commitTimeoutMs aborts and fails with a TimeoutError, and nothing is left running`, async (t) => {
    const stats = instrument(t)
    let signalOf
    const errors = []
    const { window, connection, source } = executorSetup(create, (_request, { signal }) => new Promise((_resolve, reject) => {
      signalOf = signal
      signal.addEventListener('abort', () => reject(signal.reason))
    }), { commitTimeoutMs: 20, onCommitError: (error) => errors.push(error) })
    try {
      connection.requestView()
      await tick()
      connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1'), value: 'A' }] })
      await tick()
      assert.equal(stats.liveTimers, 1)
      await sleep(60)
      assert.equal(signalOf.aborted, true)
      assert.equal(errors.length, 1)
      assert.equal(errors[0].name, 'TimeoutError')
      assert.equal(stateOf(connection).commits.records.get(1).status, 'failed')
      assert.equal(stats.liveTimers, 0)
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM commit executor ${name}: replacing the source aborts the pending write and drops its late answer`, async (t) => {
    const stats = instrument(t)
    let release
    let signalOf
    const { window, connection, source } = executorSetup(create, (_request, { signal }) => new Promise((resolve) => { signalOf = signal; release = resolve }), { commitTimeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1'), value: 'A' }] })
      await tick()
      assert.equal(stats.liveTimers, 1)
      connection.handleEvent({ type: 'replace-source' })
      assert.equal(signalOf.aborted, true)
      assert.equal(stats.liveTimers, 0, 'cancellation releases the timer')
      release()
      await tick()
      assert.equal(stateOf(connection).commits.records.size, 0, 'a late answer from the replaced source is discarded')
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM commit executor ${name}: dispose aborts every pending write, clears timers and stops listening`, async (t) => {
    const stats = instrument(t)
    const signals = []
    const { window, connection, source } = executorSetup(create, (_request, { signal }) => { signals.push(signal); return new Promise(() => {}) }, { commitTimeoutMs: 1000 })
    try {
      connection.requestView()
      await tick()
      for (const row of ['r1', 'r2', 'r3']) connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell(row), value: `v${row}` }] })
      await tick()
      assert.equal(signals.length, 3)
      assert.equal(stats.liveTimers, 3)
      source.dispose()
      assert.equal(signals.every((signal) => signal.aborted), true)
      assert.equal(stats.liveTimers, 0)
      for (const requestID of [1, 2, 3]) assert.equal(stateOf(connection).commits.records.get(requestID).status, 'failed', 'a commit the disposed source can no longer settle fails, so it can be retried')
      connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1', 'score'), value: 7 }] })
      await tick()
      assert.equal(signals.length, 3, 'a disposed executor writes nothing')
      assert.equal(stats.liveTimers, 0)
      source.dispose()
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })

  test(`DOM commit executor ${name}: invalid timeouts are refused and a connection without a handler leaves commits pending`, async () => {
    const window = new Window()
    const element = window.document.createElement(create === createDataTable ? 'table' : 'div')
    window.document.body.append(element)
    const connection = create === createDataTable ? create({ columns, table: element }) : create({ columns, root: element })
    assert.throws(() => connectTabularSource(connection, () => { throw new Error('unused') }, { commitTimeoutMs: 0 }), TypeError)
    const source = connectTabularSource(connection, (request) => createTabularViewResponse(request, { columns, rows: records() }))
    try {
      connection.requestView()
      await tick()
      connection.handleEvent({ type: 'commit-values', changes: [{ cell: cell('r1'), value: 'A' }] })
      await tick()
      assert.equal(stateOf(connection).commits.records.get(1).status, 'pending')
    } finally { source.dispose(); connection.disconnect(); await window.happyDOM.close() }
  })
}
