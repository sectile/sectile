import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalculatorExpression } from '@sectile/core/number-field'
import { unwrap } from '@sectile/core/result'
import { createTextEditingState } from '@sectile/core/text'
import { createNumberField } from '../.verification-dist/number-field.js'

const evaluator = createCalculatorExpression()

test('terminal number field edits at its caret and commits calculator expressions', () => {
  const field = createNumberField({ defaultValue: '50', policies: { evaluator } })
  field.handleKeyboardInput({ key: 'end' })
  field.handleTextInput('-20%')
  assert.equal(field.getText(), '50-20%')
  field.handleKeyboardInput({ key: 'left' })
  field.handleKeyboardInput({ key: 'backspace' })
  assert.equal(field.getText(), '50-2%')
  field.handleTextInput('0')
  assert.equal(field.getText(), '50-20%')
  field.handleKeyboardInput({ key: 'enter' })
  assert.equal(field.getValue(), '40')
})

test('terminal number field proposes controlled value and text state updates', () => {
  let proposed = null
  const field = createNumberField({ value: '2', inputState: editing('2'), policies: { evaluator }, onValueChange: (change) => { proposed = change } })
  field.handleTextInput('^3')
  assert.equal(field.getText(), '2')
  unwrap(field.syncControlledValues({ value: '2', inputState: editing('2^3') }))
  field.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(proposed, { value: '8', expression: '2^3' })
  assert.equal(field.getValue(), '2')
})

test('terminal number field shows the value that its owner answers with', () => {
  const field = createNumberField({ value: '5' })
  field.handleTextInput('0')
  field.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual([field.getValue(), field.getText()], ['5', '50'])
  unwrap(field.syncControlledValues({ value: '5' }))
  assert.equal(field.getText(), '5')
  field.handleTextInput('0')
  unwrap(field.syncControlledValues({ value: '7' }))
  assert.equal(field.getText(), '50', 'a text that is still being typed stays')
})

test('the caret of a terminal number field moves by characters and takes a selection along', () => {
  const field = createNumberField({ defaultValue: '1234' })
  const press = (key, init) => {
    assert.equal(field.handleKeyboardInput({ key, ...init }), true, key)
    const { anchorCodeUnitOffset, focusCodeUnitOffset } = field.state.inputState.snapshot.selection
    return [anchorCodeUnitOffset, focusCodeUnitOffset]
  }
  assert.deepEqual([press('home'), press('right'), press('right', { shiftKey: true }), press('end', { shiftKey: true })], [[0, 0], [1, 1], [1, 2], [1, 4]])
  assert.deepEqual([press('left'), press('end'), press('home', { shiftKey: true }), press('right')], [[1, 1], [4, 4], [4, 0], [4, 4]])
  press('left', { shiftKey: true }); press('left', { shiftKey: true })
  field.handleKeyboardInput({ key: '9', text: '9' })
  assert.deepEqual([field.getText(), field.getCaret()], ['129', 3])
  assert.equal(field.handleKeyboardInput({ key: 'left', ctrlKey: true }), false)
})

test('a read-only terminal number field still moves its caret, and a disabled one does not', () => {
  const heard = [], field = createNumberField({ defaultValue: '12', readOnly: true, onInputStateChange: ({ snapshot }) => heard.push(snapshot.text) })
  assert.deepEqual([field.handleKeyboardInput({ key: 'home' }), field.getCaret()], [true, 0])
  assert.deepEqual([field.handleTextInput('3'), field.handleKeyboardInput({ key: 'delete' }), field.handleKeyboardInput({ key: 'enter' })], [false, false, false])
  assert.equal(field.handleKeyboardInput({ key: 'escape' }), false)
  unwrap(field.configure({ disabled: true }))
  assert.deepEqual([field.handleKeyboardInput({ key: 'end' }), field.getCaret(), field.getText()], [false, 0, '12'])
  assert.deepEqual(heard, ['12'])
})

test('a pasted text is never the name of a key', () => {
  const field = createNumberField({ defaultValue: '1' })
  for (const text of ['escape', 'enter', 'home', 'backspace']) {
    assert.equal(field.handleTextInput(text), true)
    assert.equal(field.getText(), `1${text}`)
    field.handleEvent('cancel')
  }
  assert.deepEqual([field.handleTextInput(''), field.handleTextInput(5)], [false, false])
})

test('other rules take the place of the old ones and keep the typed text', () => {
  let updates = 0
  const field = createNumberField({ defaultValue: '0', policies: { max: '1' }, onUpdate: () => { updates += 1 } })
  field.handleKeyboardInput({ key: 'delete' })
  field.handleKeyboardInput({ key: 'home' })
  field.handleKeyboardInput({ key: 'delete' })
  field.handleTextInput('0.1+0.2')
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), false)
  const before = updates
  unwrap(field.configure({ policies: { evaluator } }))
  assert.deepEqual([field.getText(), updates], ['0.1+0.2', before + 1])
  field.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual([field.getValue(), field.getText()], ['0.3', '0.3'])
})

function editing(text) {
  return createTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}
