import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createTextEditingState } from '@sectile/core/text'
import {
  createCombobox,
  tryCreateCombobox,
  createComboboxController,
  toComboboxEffect,
  toComboboxEvent,
} from '../.verification-dist/combobox.js'

test('terminal combobox facade owns construction, text editing, navigation, and acceptance', () => {
  const accepted = []
  let updates = 0
  const connection = createCombobox({
    items: items(),
    policies: fixture().policies,
    onAccept: (id) => accepted.push(id),
    onUpdate: () => { updates += 1 },
  })
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), false, 'nothing is there to take, so the key may send a form')
  assert.equal(connection.handleKeyboardInput({ key: 'down', ctrlKey: true }), false)
  assert.equal(connection.handleKeyboardInput({ key: 'a', text: 'al' }), true)
  assert.equal(connection.getInputValue(), 'al')
  assert.equal(connection.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(connection.getSnapshot().state.cursor.current, 'c')
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
  assert.equal(connection.getInputValue(), 'Alpine')
  assert.deepEqual(accepted, ['c'])
  assert.equal(connection.handleKeyboardInput({ key: 'tab' }), false)
  assert.equal(updates, 3)

  const duplicate = tryCreateCombobox({
    items: [{ id: 'a', label: 'A' }, { id: 'a', label: 'Again' }],
  })
  assert.equal(duplicate.ok, false)
})

test('terminal keyboard inputs map onto combobox semantics', () => {
  assert.equal(toComboboxEvent({ key: 'down' }), 'next')
  assert.equal(toComboboxEvent({ key: 'up' }), 'previous')
  assert.equal(toComboboxEvent({ key: 'escape' }), 'close')
  assert.equal(toComboboxEvent({ key: 'enter' }), 'accept')
  assert.equal(toComboboxEvent({ key: 'left' }), null)
})

test('the caret keys of a terminal combobox stay in its text, and move nothing in the list', () => {
  const searched = [], connection = createCombobox({ items: items(), onSearch: (query) => searched.push(query) })
  connection.handleKeyboardInput({ key: 'b', text: 'bta' })
  const caret = () => connection.getSnapshot().state.text.snapshot.selection.focusCodeUnitOffset
  for (const key of ['home', 'right']) assert.equal(connection.handleKeyboardInput({ key }), true)
  assert.deepEqual([caret(), searched, connection.getSnapshot().state.popupOpen], [1, ['bta'], true])
  connection.handleKeyboardInput({ key: 'e', text: 'e' })
  assert.deepEqual([connection.getInputValue(), caret(), searched], ['beta', 2, ['bta', 'beta']])
})

test('a terminal combobox gives up its value once the last character is deleted', () => {
  const told = [], connection = createCombobox({ items: [{ id: 'a', label: 'Al' }], defaultValue: 'a', onValueChange: ({ value }) => told.push(value) })
  connection.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual([connection.getInputValue(), connection.getSnapshot().state.value, told], ['A', 'a', []])
  connection.handleKeyboardInput({ key: 'backspace' })
  assert.deepEqual([connection.getInputValue(), connection.getSnapshot().state.value, told], ['', null, [null]])
})

test('terminal combobox commands project into highlight and submission effects', () => {
  assert.deepEqual(toComboboxEffect({ type: 'focus', id: 'a' }), {
    type: 'highlight-candidate',
    id: 'a',
  })
  assert.deepEqual(toComboboxEffect({ type: 'accept', id: 'b' }), {
    type: 'submit-candidate',
    id: 'b',
  })
  assert.deepEqual(toComboboxEffect({ type: 'close-popup' }), { type: 'close-popup' })
})

test('terminal combobox takes other candidates and rules in place', () => {
  const searched = [], transitions = []
  let updates = 0
  const connection = createCombobox({
    items: [], onSearch: (query) => searched.push(query), onUpdate: () => { updates += 1 },
    onTransition: ({ event, result }) => transitions.push([event, result.ok]),
  })
  connection.handleKeyboardInput({ key: 'b', text: 'b' })
  assert.deepEqual([searched, connection.getSnapshot().state.cursor.current], [['b'], null])
  updates = 0
  assert.equal(connection.configure({ items: items(), disabledItems: ['a'] }).ok, true)
  assert.deepEqual([updates, connection.getSnapshot().state.cursor.current], [1, 'b'], 'the first candidate that can be taken')
  assert.deepEqual(['a', 'b', 'gone'].map((id) => connection.isDisabled(id)), [true, false, null])
  assert.equal(connection.handleEvent({ type: 'accept', id: 'a' }), false)
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
  assert.deepEqual(transitions.slice(1), [[{ type: 'accept', id: 'a' }, false], ['accept', true]])
  assert.deepEqual([connection.getInputValue(), connection.getSnapshot().state.value], ['Beta', 'b'])
  assert.equal(connection.configure({ items: items(), disabled: true }).ok, true)
  assert.equal(connection.handleKeyboardInput({ key: 'x', text: 'x' }), false)
  assert.equal(connection.getInputValue(), 'Beta')
})

test('uncontrolled terminal combobox filters, navigates, and accepts', () => {
  const controller = unwrap(createComboboxController(fixture()))
  let result = controller.handleKeyboardInput({ key: 'a', text: 'al' })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.state.cursor.current, 'a')
  assert.equal(result.snapshot.state.popupOpen, true)
  result = controller.handleKeyboardInput({ key: 'down' })
  assert.equal(result.snapshot.state.cursor.current, 'c')
  result = controller.handleKeyboardInput({ key: 'up' })
  assert.equal(result.snapshot.state.cursor.current, 'a')
  result = controller.handleEvent({
    type: 'text', event: { type: 'replace', text: 'be', startCodeUnitOffset: 0, endCodeUnitOffset: 2, selection: selection(2) },
  })
  assert.equal(result.snapshot.state.cursor.current, 'b')
  result = controller.handleKeyboardInput({ key: 'enter' })
  assert.equal(result.snapshot.state.text.snapshot.text, 'Beta')
  assert.equal(result.snapshot.state.value, 'b')
  assert.deepEqual(result.commands, [{ type: 'submit-candidate', id: 'b' }, { type: 'close-popup' }])
})

test('controlled terminal combobox proposes and synchronizes complete input state', () => {
  const inputStates = []
  const initial = createTextEditingState()
  const controller = unwrap(createComboboxController({
    ...fixture(),
    inputState: initial,
    onInputStateChange(change) {
      inputStates.push(change)
    },
  }))
  const result = controller.handleKeyboardInput({ key: 'b', text: 'be' })
  assert.equal(result.snapshot.state.text.snapshot.text, '')
  assert.equal(result.snapshot.state.cursor.current, null, 'nothing is searched before the owner has taken the text')
  assert.equal(inputStates[0].value.snapshot.text, 'be')
  const synchronized = unwrap(controller.syncControlledValues({ inputState: inputStates[0].value }))
  assert.equal(synchronized.state.text.snapshot.text, 'be')
  assert.equal(synchronized.state.cursor.current, 'b')
})

test('unsupported terminal combobox input is failure-atomic', () => {
  const controller = unwrap(createComboboxController(fixture()))
  const initial = controller.getSnapshot()
  const result = controller.handleEvent({ type: 'text', event: { type: 'paste' } })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'invalid-text-event')
  assert.equal(result.snapshot, initial)
})

function fixture() {
  return {
    items: items(),
    policies: {
      matches: (label, query) => label.toLowerCase().startsWith(query.toLowerCase()),
    },
  }
}

function items() {
  return [
    { id: 'a', label: 'Alpha' },
    { id: 'b', label: 'Beta' },
    { id: 'c', label: 'Alpine' },
  ]
}

function selection(offset) {
  return { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset }
}
