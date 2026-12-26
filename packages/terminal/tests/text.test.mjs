import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createTextEditingState } from '@sectile/core/text'
import { connectText, createText, createTextController, toTextEvent } from '../.verification-dist/text.js'

test('terminal text facade owns grapheme-safe keyboard editing', () => {
  let updates = 0
  const connection = createText({
    defaultValue: createTextEditingState('a😀', selection(3)),
    onUpdate: () => { updates += 1 },
  })
  assert.equal(connection.handleKeyboardInput({ key: 'backspace' }), true)
  assert.equal(connection.getValue(), 'a')
  assert.equal(connection.handleKeyboardInput({ key: '한', text: '한' }), true)
  assert.equal(connection.getValue(), 'a한')
  assert.equal(connection.handleKeyboardInput({ key: 'tab' }), false)
  assert.equal(connection.handleKeyboardInput({ key: 'x', text: 'x', ctrlKey: true }), false)
  assert.equal(updates, 2)
})

test('terminal keys move the caret, and typing works where it is', () => {
  const connection = createText({ defaultValue: createTextEditingState('a😀b', selection(4)) })
  const press = (key, shiftKey = false) => {
    assert.equal(connection.handleKeyboardInput({ key, shiftKey }), true)
    return connection.getCaret()
  }
  assert.deepEqual([press('left'), press('left'), press('right'), press('home'), press('end')], [3, 1, 3, 0, 4])
  press('home'); press('right'); press('right', true)
  assert.deepEqual([connection.getCaret(), connection.getSnapshot().state.snapshot.selection.startCodeUnitOffset], [3, 1])
  connection.handleKeyboardInput({ key: 'x', text: 'x' })
  assert.deepEqual([connection.getValue(), connection.getCaret()], ['axb', 2])
  assert.equal(connection.handleTextInput('left'), true, 'a pasted text is never the name of a key')
  assert.deepEqual([connection.getValue(), connection.getCaret()], ['axleftb', 6])
  assert.deepEqual([connection.handleTextInput(''), connection.handleTextInput(5)], [false, false])
})

test('keys that write or delete become one replacement of the text', () => {
  const state = createTextEditingState('a😀b', { anchorCodeUnitOffset: 3, focusCodeUnitOffset: 1 })
  const edit = (text, end) => ({ type: 'replace', startCodeUnitOffset: 1, endCodeUnitOffset: end, text, selection: selection(1 + text.length) })
  assert.deepEqual(toTextEvent({ key: '가', text: '가' }, state), edit('가', 3))
  assert.deepEqual(toTextEvent({ key: 'backspace' }, state), edit('', 3))
  assert.deepEqual(toTextEvent({ key: 'delete' }, createTextEditingState('a😀b', selection(1))), edit('', 3))
  assert.equal(toTextEvent({ key: 'enter' }, state), null)
})

test('uncontrolled terminal text owns UTF-16-safe editing state', () => {
  const controller = unwrap(createTextController({
    defaultValue: createTextEditingState('a😀b', selection(4)),
  }))
  const result = controller.handleEvent({
    type: 'replace',
    text: '가',
    startCodeUnitOffset: 1,
    endCodeUnitOffset: 3,
    selection: selection(2),
  })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.state.snapshot.text, 'a가b')
  const rejected = controller.handleEvent({ type: 'replace', text: '', startCodeUnitOffset: 0, endCodeUnitOffset: 1, selection: selection(5) })
  assert.equal(rejected.ok, false)
  assert.equal(controller.getSnapshot(), result.snapshot)
})

test('controlled terminal text emits a full-state proposal until synchronized', () => {
  const changes = []
  const initial = createTextEditingState('a', selection(1))
  const controller = unwrap(createTextController({
    value: initial,
    onValueChange(change) {
      changes.push(change)
    },
  }))
  const result = controller.handleKeyboardInput({ key: 'b', text: 'b' })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.state.snapshot.text, 'a')
  assert.equal(changes[0].value.snapshot.text, 'ab')
  assert.equal(unwrap(controller.syncControlledValues({ value: changes[0].value })).state.snapshot.text, 'ab')
})

test('an application hears of each key, and may take the editing away and give it back', () => {
  const controller = unwrap(createTextController({ defaultValue: createTextEditingState('ab', selection(2)) })), told = []
  const connection = connectText({ controller, onTransition: ({ event, result }) => told.push([event.type, result.ok]) })
  assert.equal(connection.configure({ readOnly: true }).ok, true)
  assert.deepEqual([connection.handleKeyboardInput({ key: 'c', text: 'c' }), connection.handleKeyboardInput({ key: 'left' })], [false, true])
  assert.equal(connection.configure({ disabled: true }).ok, true)
  assert.equal(connection.handleKeyboardInput({ key: 'left' }), false)
  assert.equal(connection.configure({}, { value: createTextEditingState('xyz', selection(3)) }).ok, true)
  assert.equal(connection.handleKeyboardInput({ key: 'c', text: 'c' }), true)
  assert.equal(connection.getValue(), 'xyzc')
  assert.deepEqual(told, [['replace', false], ['select', true], ['select', false], ['replace', true]])
})

test('terminal text rejects unsupported input and malformed external state atomically', () => {
  const malformed = createTextController({ value: { snapshot: null, composition: null } })
  assert.equal(malformed.ok, false)
  const controller = unwrap(createTextController())
  const initial = controller.getSnapshot()
  const result = controller.handleEvent({ type: 'paste' })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'invalid-text-event')
  assert.equal(result.snapshot, initial)
  assert.equal(controller.handleKeyboardInput({ key: 'enter' }).ok, false)
  assert.equal(controller.getSnapshot(), initial)
})

function selection(offset) {
  return { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset }
}
