import assert from 'node:assert/strict'
import test from 'node:test'
import { createSpinButton } from '../.verification-dist/spin-button.js'

test('DOM spin button preserves invalid drafts and exposes decimal values instead of ticks', () => {
  const input = new FakeInput()
  const spin = createSpinButton({ input, min: '-1', max: '2', step: '0.5', defaultValue: '0' })
  assert.equal(input.attributes.get('role'), 'spinbutton')
  assert.equal(input.attributes.get('aria-valuemin'), '-1')
  assert.equal(input.attributes.get('aria-valuemax'), '2')
  assert.equal(input.attributes.get('aria-valuenow'), '0')
  assert.equal(spin.getText(), '0')
  input.value = '1.25'
  input.emit('input', {})
  input.emit('keydown', keyboard('Enter'))
  assert.equal(spin.getSnapshot().state.draft, '1.25')
  assert.equal(input.attributes.get('aria-invalid'), 'true')
  input.value = '1.5'
  input.emit('input', {})
  input.emit('keydown', keyboard('Enter'))
  assert.deepEqual(spin.getSnapshot().state, { value: '1.5', draft: null })
  assert.equal(spin.getValue(), '1.5')
})

test('DOM spin button restores the accepted value when an invalid draft loses focus', () => {
  const input = new FakeInput()
  const spin = createSpinButton({ input, min: '0', max: '10', step: '1', defaultValue: '4' })
  input.value = 'four'
  input.emit('input', {})
  input.emit('blur', {})
  assert.deepEqual(spin.getSnapshot().state, { value: '4', draft: null })
  assert.equal(input.value, '4')
  assert.equal(input.attributes.get('aria-invalid'), 'false')
})

test('DOM spin button steps from the accepted value instead of an invalid draft', () => {
  const input = new FakeInput()
  const spin = createSpinButton({ input, min: '0', max: '10', step: '1', defaultValue: '4' })
  input.value = 'not a number'
  input.emit('input', {})
  assert.equal(spin.handleEvent('increment'), true)
  assert.deepEqual(spin.getSnapshot().state, { value: '5', draft: null })
  assert.equal(input.value, '5')
  assert.notEqual(input.value, 'NaN')
})

test('DOM spin button keys step from typed text that is a value of the range', () => {
  const input = new FakeInput(), values = []
  const spin = createSpinButton({ input, min: '0', max: '100', step: '1', defaultValue: '3', policies: { page: 10 }, onValueChange: value => values.push(value) })
  const type = (text) => { input.value = text; input.emit('input', {}) }
  type('50'); input.emit('keydown', keyboard('ArrowUp'))
  assert.equal(input.value, '51')
  type('20'); input.emit('keydown', keyboard('PageDown'))
  assert.equal(input.value, '10')
  type('100'); input.emit('keydown', keyboard('ArrowUp'))
  assert.deepEqual(spin.getSnapshot().state, { value: '100', draft: null })
  type('x'); input.emit('keydown', keyboard('ArrowDown'))
  assert.deepEqual(values, ['51', '10', '100', '99'])
})

test('a step request comes before the value of a step, and only the handler can take it over', () => {
  const input = new FakeInput(), log = []
  let take = false, kept
  const spin = createSpinButton({
    input, min: '0', max: '100', step: '1', defaultValue: '3', policies: { page: 10 },
    onValueChange: value => log.push(value), onDraftChange: draft => log.push(['draft', draft]),
    onStepRequest: (details) => {
      kept = details
      log.push([details.step, details.value, details.draft])
      if (take) details.cancel()
    },
  })
  const type = (text) => { input.value = text; input.emit('input', {}) }
  input.emit('keydown', keyboard('ArrowUp'))
  assert.deepEqual(log.splice(0), [['increment', '3', null], '4'])
  assert.equal(Object.isFrozen(kept), true)
  kept.cancel()
  assert.equal(spin.handleEvent('page-up'), true)
  assert.deepEqual(log.splice(0), [['page-up', '4', null], '14'], 'a refusal after the request changes nothing')

  take = true
  type('50')
  assert.equal(spin.handleEvent('decrement'), false)
  assert.equal(spin.handleEvent('decrement'), false)
  assert.deepEqual(log.splice(0), [['draft', '50'], ['decrement', '14', '50'], ['draft', null], ['decrement', '14', null]])
  assert.equal(input.value, '14')

  // Home, End and a commit name a value.
  for (const event of ['home', 'end']) assert.equal(spin.handleEvent(event), true)
  type('7'); input.emit('keydown', keyboard('Enter'))
  assert.deepEqual(log.splice(0), ['0', '100', ['draft', '7'], '7', ['draft', null]])
})

test('a step request is made only for a step that is available', () => {
  for (const [state, events] of [
    [{ defaultValue: '10' }, ['increment', 'page-up']], [{ defaultValue: '0' }, ['decrement', 'page-down']],
    [{ defaultValue: '4', defaultDraft: '10' }, ['increment']], [{ defaultValue: '4', defaultDraft: '0' }, ['decrement']],
    [{ defaultValue: '4', disabled: true }, ['increment']], [{ defaultValue: '4', readOnly: true }, ['decrement']],
  ]) {
    const requests = []
    const spin = createSpinButton({ input: new FakeInput(), min: '0', max: '10', step: '1', ...state, onStepRequest: details => requests.push(details.step) })
    for (const event of events) spin.handleEvent(event)
    assert.deepEqual(requests, [], JSON.stringify(state))
  }
})

test('a step ends with the connection that its request closed', () => {
  const input = new FakeInput(), values = []
  const spin = createSpinButton({ input, min: '0', max: '10', step: '1', defaultValue: '4', onStepRequest: () => spin.disconnect(), onValueChange: value => values.push(value) })
  input.emit('keydown', keyboard('ArrowUp'))
  assert.deepEqual(values, [])
  assert.equal(input.value, '4')
})

test('controlled DOM spin button leaves native draft text until owner settlement', () => {
  const input = new FakeInput()
  const proposals = []
  const spin = createSpinButton({
    input,
    min: '0',
    max: '10',
    step: '1',
    value: '0',
    draft: null,
    onDraftChange: (draft) => proposals.push(draft),
  })

  input.value = '1'
  input.emit('input', { inputType: 'insertText', isComposing: false })

  assert.deepEqual(proposals, ['1'])
  assert.equal(spin.getSnapshot().state.draft, null)
  assert.equal(input.value, '1')

  assert.equal(spin.syncControlledValues({ value: '0', draft: null }).ok, true)
  assert.equal(input.value, '0')
})

test('DOM spin button does not intercept composition commit keys', () => {
  const input = new FakeInput()
  const spin = createSpinButton({ input, min: '0', max: '10', step: '1', defaultValue: '0' })
  let prevented = false

  input.emit('compositionstart', {})
  input.value = '1'
  input.emit('input', { inputType: 'insertCompositionText', isComposing: true })
  input.emit('keydown', keyboard('Enter', {
    isComposing: true,
    preventDefault() { prevented = true },
  }))

  assert.equal(prevented, false)
  assert.equal(spin.getSnapshot().state.draft, null)
  assert.equal(input.value, '1')

  input.emit('compositionend', {})
  assert.equal(spin.getSnapshot().state.draft, '1')
  assert.equal(input.value, '1')
})

function keyboard(key, overrides = {}) { return { key, altKey: false, ctrlKey: false, metaKey: false, isComposing: false, preventDefault() {}, ...overrides } }
class FakeInput {
  attributes = new Map(); listeners = new Map(); value = ''; disabled = false; readOnly = false
  addEventListener(type, listener) { const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type, event) { for (const listener of this.listeners.get(type) ?? []) listener(event) }
  setAttribute(name, value) { this.attributes.set(name, value) }
}
