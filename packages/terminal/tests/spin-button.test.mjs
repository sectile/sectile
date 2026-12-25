import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createSpinButton } from '../.verification-dist/spin-button.js'

const range = { min: '0', max: '30', step: '0.5' }

test('a person types over the value of a terminal spin button and commits it or gives it up', () => {
  const spin = createSpinButton({ ...range, defaultValue: '1.5' })
  const press = (key, init) => [spin.handleKeyboardInput({ key, ...init }), spin.getText(), spin.state.value]
  assert.deepEqual(press('escape'), [false, '1.5', '1.5'], 'without a text the key is for what is around the control')
  assert.deepEqual(press('backspace'), [true, '1.', '1.5'])
  assert.deepEqual(press('x', { text: 'x' }), [true, '1.x', '1.5'])
  assert.deepEqual(press('enter'), [false, '1.x', '1.5'])
  assert.deepEqual(press('escape'), [true, '1.5', '1.5'])
  press('backspace')
  press('backspace')
  assert.deepEqual(press('2', { text: '2' }), [true, '12', '1.5'])
  assert.deepEqual(press('up'), [true, '12.5', '12.5'])
  assert.deepEqual(['down', 'page-down', 'page-up', 'home', 'end'].map((key) => press(key)[2]), ['12', '7', '12', '0', '30'])
  for (const init of [{ ctrlKey: true }, { altKey: true }]) assert.equal(press('up', init)[0], false)
  assert.equal(press('left')[0], false)
})

test('the owner of a terminal spin button answers for its value and its text', () => {
  const heard = [], spin = createSpinButton({
    ...range, value: '0.5', draft: null, onValueChange: (value) => heard.push(value), onDraftChange: (draft) => heard.push(['draft', draft]),
  })
  spin.handleKeyboardInput({ key: 'up' })
  spin.handleKeyboardInput({ key: '5', text: '5' })
  assert.deepEqual([heard.splice(0), spin.getText()], [['1', ['draft', '0.55']], '0.5'])
  unwrap(spin.syncControlledValues({ value: '1', draft: '1.5' }))
  assert.deepEqual([spin.getText(), spin.state.value], ['1.5', '1'])
  unwrap(spin.configure({ min: '2', max: '4', step: '1', readOnly: true }, { value: '1', draft: '1.5' }))
  assert.deepEqual([heard, spin.getText(), spin.range.lower, spin.handleKeyboardInput({ key: 'up' })], [['2', ['draft', null]], '2', '2', false])
})
