import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalculatorExpression } from '@sectile/core/number-field'
import { unwrap } from '@sectile/core/result'
import { createNumberField } from '../.verification-dist/number-field.js'

test('DOM number field commits calculator expressions and retains invalid drafts', () => {
  const input = new FakeInput()
  const changes = []
  const field = createNumberField({
    input,
    defaultValue: '50',
    inputMode: 'text',
    policies: { evaluator: createCalculatorExpression() },
    onValueChange: (change) => changes.push(change),
  })
  nativeInput(input, '50-20%')
  input.emit('keydown', keyboard('Enter'))
  assert.equal(field.getValue(), '40')
  assert.equal(field.getText(), '40')
  assert.deepEqual(changes, [{ value: '40', expression: '50-20%' }])
  nativeInput(input, '1/0')
  input.emit('keydown', keyboard('Enter'))
  assert.equal(field.getText(), '1/0')
  assert.equal(input.attributes.get('aria-invalid'), 'true')
  input.emit('blur', {})
  assert.equal(field.getText(), '40')
  assert.equal(input.attributes.get('aria-invalid'), 'false')
})

test('DOM number field ignores Enter while IME composition is active', async () => {
  const input = new FakeInput()
  const field = createNumberField({ input, defaultValue: '1' })
  input.setSelectionRange(1, 1)
  input.emit('compositionstart', { data: '' })
  input.value = '12'
  input.setSelectionRange(2, 2)
  input.emit('input', { inputType: 'insertCompositionText' })
  input.emit('keydown', keyboard('Enter', true))
  assert.equal(field.getSnapshot().state.value, '1')
  assert.equal(field.getSnapshot().state.inputState.snapshot.text, '12')
  assert.notEqual(field.getSnapshot().state.inputState.composition, null)
  input.emit('compositionend', { data: '2' })
  input.emit('input', { inputType: 'insertCompositionText' })
  await Promise.resolve()
  input.emit('keydown', keyboard('Enter'))
  assert.equal(field.getSnapshot().state.value, '12')
  assert.equal(field.getSnapshot().state.inputState.snapshot.text, '12')
})

test('controlled DOM number field rebases clean text without replacing a draft or composition', () => {
  const cleanInput = new FakeInput()
  const clean = createNumberField({ input: cleanInput, value: '12' })
  cleanInput.setSelectionRange(0, 2)
  assert.equal(clean.syncControlledValues({ value: '34' }).ok, true)
  assert.equal(cleanInput.value, '34')
  assert.deepEqual([cleanInput.selectionStart, cleanInput.selectionEnd], [0, 2])

  const draftInput = new FakeInput()
  const draft = createNumberField({ input: draftInput, value: '12' })
  nativeInput(draftInput, '1+')
  assert.equal(draft.syncControlledValues({ value: '34' }).ok, true)
  assert.equal(draftInput.value, '1+')

  draftInput.emit('compositionstart', { data: '' })
  draftInput.value = '1+한'
  draftInput.setSelectionRange(3, 3)
  draftInput.emit('input', { inputType: 'insertCompositionText' })
  const composing = draft.getSnapshot().state.inputState
  assert.notEqual(composing.composition, null)
  assert.equal(draft.syncControlledValues({ value: '56' }).ok, true)
  assert.deepEqual(draft.getSnapshot().state.inputState, composing)
  assert.equal(draftInput.attributes.get('aria-invalid'), 'false')
})

function keyboard(key, isComposing = false) { return { key, isComposing, preventDefault() {} } }
function nativeInput(input, value) {
  input.value = value
  input.setSelectionRange(value.length, value.length)
  input.emit('input', { inputType: 'insertReplacementText' })
}
test('a controlled DOM number field shows the value its owner keeps for a committed text', () => {
  const input = new FakeInput(), proposals = []
  let owner = () => true
  const field = createNumberField({ input, value: '12', onValueChange: ({ value }) => { proposals.push(value); return owner(value) } })
  const commit = (text) => { nativeInput(input, text); input.emit('keydown', keyboard('Enter')) }

  commit('99')
  assert.equal(input.value, '99', 'the text waits for the owner')
  assert.equal(field.syncControlledValues({ value: '12' }).ok, true)
  assert.equal(input.value, '12')

  nativeInput(input, '99')
  assert.equal(field.syncControlledValues({ value: '12' }).ok, true)
  assert.equal(input.value, '99', 'a text that nobody committed is no proposal')

  // An owner that answers while it hears of the value.
  owner = () => field.syncControlledValues({ value: '50' }).ok
  commit('99')
  assert.equal(input.value, '50')
  assert.deepEqual(proposals, ['99', '99'])
  field.destroy()
})

class FakeInput {
  attributes = new Map(); listeners = new Map(); value = ''; type = ''; inputMode = ''; disabled = false; readOnly = false; required = false; selectionStart = 0; selectionEnd = 0; selectionDirection = 'none'
  addEventListener(type, listener) { const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event = {}) {
    const dispatched = { ...event, type }
    for (const listener of this.listeners.get(type) ?? []) {
      if (typeof listener === 'function') listener.call(this, dispatched)
      else listener.handleEvent(dispatched)
    }
  }
  setAttribute(name, value) { this.attributes.set(name, value) }
  removeAttribute(name) { this.attributes.delete(name) }
  setSelectionRange(start, end, direction = 'none') { this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction }
}
