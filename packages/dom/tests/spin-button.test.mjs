import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { createSpinButton, createSpinButtonController, getSpinButtonInputAttributes } from '../.verification-dist/spin-button.js'

const digits = { min: '0', max: '10', step: '1' }
/** The next task, which is after the owner has rendered. */
const settle = () => new Promise((resolve) => { setTimeout(resolve) })

/** A spin button in a form. */
function onPage(t, options = {}) {
  const window = new Window({ url: 'https://sectile.dev/spin' }), { document } = window
  t.after(() => window.happyDOM.close())
  const form = document.createElement('form'), input = document.createElement('input')
  input.name = 'count'
  form.append(input)
  document.body.append(form)
  const values = [], drafts = []
  const spin = createSpinButton({
    input, ...digits, onValueChange: (value) => values.push(value), onDraftChange: (draft) => drafts.push(draft), ...options,
  })
  const emit = (type, init = {}, Type = window.Event) => {
    const event = new Type(type, { bubbles: true, cancelable: true, ...init })
    input.dispatchEvent(event)
    return event.defaultPrevented
  }
  return {
    window, form, input, spin, values, drafts, emit,
    key: (key, init) => emit('keydown', { key, ...init }, window.KeyboardEvent),
    type: (text, init) => { input.value = text; emit('input', init, window.InputEvent) },
    state: () => { const { value, draft } = spin.getSnapshot().state; return [value, draft] },
  }
}

test('a spin button shows its value and its bounds, also in what a server renders', (t) => {
  const { input, spin, state } = onPage(t, { min: '-1', max: '2', step: '0.5', defaultValue: '0', label: 'Offset' })
  const read = (...names) => names.map((name) => input.getAttribute(name))
  assert.deepEqual(read('role', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-label', 'aria-disabled', 'aria-readonly'),
    ['spinbutton', '-1', '2', '0', '0', 'Offset', 'false', 'false'])
  assert.equal(input.value, '0')
  unwrap(spin.configure({ min: '1', max: '3', step: '1', readOnly: true }))
  assert.deepEqual([state(), input.value, input.readOnly, read('aria-valuemin', 'aria-valuenow', 'aria-label', 'aria-readonly')],
    [['1', null], '1', true, ['1', '1', null, 'true']])
  unwrap(spin.configure({ min: '1', max: '3', step: '1', disabled: true }))
  assert.deepEqual([input.disabled, input.readOnly, spin.range.upper], [true, false, '3'])
  const attributes = getSpinButtonInputAttributes(unwrap(createSpinButtonController({ ...digits, defaultValue: '4', disabled: true, label: 'Count' })))
  assert.deepEqual([attributes.role, attributes['aria-valuenow'], attributes['aria-valuemax'], attributes['aria-disabled'], attributes['aria-label']],
    ['spinbutton', '4', '10', 'true', 'Count'])
})

test('a refused text stays with its reason until it changes, and leaving puts the value back', (t) => {
  const { input, type, key, emit, state, spin } = onPage(t, { min: '-1', max: '2', step: '0.5', defaultValue: '0', message: (issue, details) => `${issue} ${details.min} ${details.max} ${details.step}` })
  for (const [text, issue] of [['', 'missing'], ['x', 'invalid-format'], ['1.25', 'step-mismatch'], ['2.5', 'out-of-range'], ['-7', 'out-of-range']]) {
    type(text)
    assert.equal(input.validationMessage, '')
    assert.equal(key('Enter'), true)
    assert.deepEqual([state(), input.getAttribute('aria-invalid'), input.validationMessage], [['0', text], 'true', `${issue} -1 2 0.5`])
  }
  type(' 1.50 ')
  assert.deepEqual([input.getAttribute('aria-invalid'), input.validationMessage], ['false', ''])
  key('Enter')
  assert.deepEqual([state(), input.value, input.getAttribute('aria-invalid')], [['1.5', null], '1.5', 'false'])
  type('four')
  emit('blur')
  assert.deepEqual([state(), input.value, input.getAttribute('aria-invalid')], [['1.5', null], '1.5', 'false'])
  type('5')
  key('Enter')
  unwrap(spin.configure({ min: '0', max: '10', step: '1', readOnly: true }))
  assert.deepEqual([state(), input.validationMessage], [['2', null], ''], 'a text that cannot be edited any more takes its report along')
})

test('the keys step from a typed text that is a value and leave the text its own keys', (t) => {
  const { input, key, type, state, values } = onPage(t, { max: '100', defaultValue: '3' })
  type('50')
  key('ArrowUp')
  assert.deepEqual(state(), ['51', null])
  type('x')
  key('ArrowDown')
  for (const [name, value] of [['PageDown', '40'], ['PageUp', '50'], ['Home', '0'], ['End', '100'], ['ArrowUp', '100']]) {
    assert.equal(key(name), true)
    assert.equal(state()[0], value)
  }
  assert.deepEqual(values, ['51', '50', '40', '50', '0', '100'])
  for (const name of ['Home', 'End']) assert.equal(key(name, { shiftKey: true }), false)
  for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) assert.equal(key('ArrowDown', { [modifier]: true }), false)
  assert.equal(key('ArrowLeft'), false)
  assert.equal(key('Escape'), false, 'Escape belongs to what is around the control while there is no text')
  type('7')
  assert.equal(key('Escape'), true)
  assert.deepEqual([state(), input.value], [['100', null], '100'])
})

test('a step request comes before the value of a step, and only the handler can take it over', (t) => {
  const log = []
  let take = false, kept
  const { spin, input, key, type } = onPage(t, {
    max: '100', defaultValue: '3',
    onValueChange: (value) => log.push(value), onDraftChange: (draft) => log.push(['draft', draft]),
    onStepRequest: (details) => {
      kept = details
      log.push([details.step, details.value, details.draft])
      if (take) details.cancel()
    },
  })
  key('ArrowUp')
  assert.deepEqual(log.splice(0), [['increment', '3', null], '4'])
  assert.equal(Object.isFrozen(kept), true)
  kept.cancel()
  assert.equal(spin.handleEvent('page-up'), true)
  assert.deepEqual(log.splice(0), [['page-up', '4', null], '14'], 'a refusal after the request changes nothing')

  take = true
  type('50')
  assert.equal(key('ArrowDown'), true)
  assert.equal(spin.handleEvent('decrement'), false)
  assert.deepEqual(log.splice(0), [['draft', '50'], ['decrement', '14', '50'], ['draft', null], ['decrement', '14', null]])
  assert.equal(input.value, '14')
  // Home, End and a commit name a value.
  for (const event of ['home', 'end']) assert.equal(spin.handleEvent(event), true)
  type('7')
  key('Enter')
  assert.deepEqual(log.splice(0), ['0', '100', ['draft', '7'], '7', ['draft', null]])
})

test('a step request is made only for a step that is available', (t) => {
  for (const [state, events] of [
    [{ defaultValue: '10' }, ['increment', 'page-up']], [{ defaultValue: '0' }, ['decrement', 'page-down']],
    [{ defaultValue: '4', defaultDraft: '10' }, ['increment']], [{ defaultValue: '4', defaultDraft: '0' }, ['decrement']],
    [{ defaultValue: '4', disabled: true }, ['increment']], [{ defaultValue: '4', readOnly: true }, ['decrement']],
  ]) {
    const requests = [], { spin } = onPage(t, { ...state, onStepRequest: (details) => requests.push(details.step) })
    for (const event of events) spin.handleEvent(event)
    assert.deepEqual(requests, [], JSON.stringify(state))
  }
})

test('a step ends with the connection that its request closed', (t) => {
  const { spin, input, key, values } = onPage(t, { defaultValue: '4', onStepRequest: () => spin.disconnect() })
  key('ArrowUp')
  assert.deepEqual([values, input.value, spin.handleEvent('increment')], [[], '4', false])
})

test('a typed text waits for its owner, who keeps the last word on it', async (t) => {
  const { spin, input, type, drafts, state } = onPage(t, { value: '0', draft: null })
  type('1')
  assert.deepEqual([drafts.splice(0), state(), input.value], [['1'], ['0', null], '1'])
  await settle()
  assert.equal(input.value, '0', 'an owner that does not answer refuses the text')

  type('12')
  queueMicrotask(() => { unwrap(spin.syncControlledValues({ value: '0', draft: '1.2' })) })
  await settle()
  assert.equal(input.value, '1.2')

  // An owner that renders in its own listener is there before the control has seen the event.
  input.value = '1.25'
  unwrap(spin.configure({ ...digits, max: '20' }, { value: '0', draft: '1.2' }))
  assert.equal(input.value, '1.25')
  type('1.25')
  assert.deepEqual(drafts.splice(0), ['12', '1.25'])
  await settle()
  spin.refresh()
  assert.equal(input.value, '1.2')
})

test('a composition is read once it ends, and so is every other text after it', async (t) => {
  const { window, input, emit, key, type, state, drafts } = onPage(t, { defaultValue: '0' })
  emit('compositionstart')
  type('1', { inputType: 'insertCompositionText', isComposing: true })
  assert.equal(key('Enter', { isComposing: true }), false)
  emit('blur')
  assert.deepEqual([state(), input.value], [['0', null], '1'])
  emit('compositionend')
  assert.deepEqual(state(), ['0', '1'])
  // Safari tells of the same text once more, and Chromium does not.
  type('1', { inputType: 'insertCompositionText' })
  assert.deepEqual(drafts, ['1'])
  await settle()
  input.value = '7'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.deepEqual([state(), input.value], [['0', '7'], '7'])
})

test('a form waits for the owner of a typed value and submits nothing that was refused', async (t) => {
  const readiness = async (options, answer) => {
    const page = onPage(t, options)
    page.type(options.text ?? '7')
    const prepared = page.spin.prepareSubmission()
    answer?.(page.spin)
    return [await prepared, page.state()]
  }
  assert.deepEqual(await readiness({ defaultValue: '3' }), [true, ['7', null]])
  assert.deepEqual(await readiness({ defaultValue: '3', text: 'x' }), [false, ['3', 'x']])
  assert.deepEqual(await readiness({ value: '3' }, (spin) => unwrap(spin.syncControlledValues({ value: '7' }))), [true, ['7', null]])
  assert.deepEqual(await readiness({ value: '3' }), ['unavailable', ['3', null]])
  assert.deepEqual(await readiness({ defaultValue: '3', draft: '3.0', text: '3.0' }), [true, ['3', '3.0']], 'the same value needs no answer')
  assert.deepEqual(await readiness({ defaultValue: '3', draft: '7' }, (spin) => unwrap(spin.syncControlledValues({ draft: null }))), [true, ['7', null]])
})
