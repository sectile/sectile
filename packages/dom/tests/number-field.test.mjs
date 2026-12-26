import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalculatorExpression } from '@sectile/core/number-field'
import { createNumberFieldFormat } from '@sectile/core/number-field-format'
import { createTextEditingState } from '@sectile/core/text'
import { connectNumberField, createNumberField, createNumberFieldController, getNumberFieldInputAttributes } from '../.verification-dist/number-field.js'
import {
  connectQuantityField,
  createQuantityField,
  createQuantityFieldController,
  createStandardQuantityPolicies,
  getQuantityFieldInputAttributes,
} from '../.verification-dist/quantity-field.js'
import { formPage, selection } from './support/form-page.mjs'

const german = createNumberFieldFormat({ locale: 'de-DE' }), evaluator = createCalculatorExpression()

// The amount of a quantity is a number in an input as well, so both fields follow the rules of this file.
const fields = {
  number: { create: createNumberField, held: 'value', wrap: (value) => value, policies: {}, name: 'onValueChange', read: ({ value }) => value },
  quantity: {
    create: createQuantityField, held: 'quantity', wrap: (value) => value === null ? null : { value, unit: 'metre' }, policies: createStandardQuantityPolicies('metre'),
    name: 'onQuantityChange', read: ({ value }) => value?.value ?? null,
  },
}

function each(run) {
  for (const [label, { create, held, wrap, policies, name, read }] of Object.entries(fields)) {
    const page = formPage(), input = page.addInput({ name: 'amount' }), changes = []
    const connect = ({ value, defaultValue, policies: own, onChange, ...options } = {}) => create({
      input, ...options, policies: { ...policies, ...own },
      ...(value === undefined ? {} : { [held]: wrap(value) }), ...(defaultValue === undefined ? {} : { [`default${held[0].toUpperCase()}${held.slice(1)}`]: wrap(defaultValue) }),
      [name]: (details) => { changes.push([read(details), details.expression]); onChange?.(read(details)) },
    })
    run({ ...page, label, input, changes, connect, policies, owner: (value) => ({ [held]: wrap(value) }), held: (field) => read({ value: field.state[held] }) })
    page.close()
  }
}

test('Enter reads a calculation, keeps a text that is none, and leaving the field gives it up', () => each(({ label, input, changes, connect, type, press, held }) => {
  const field = connect({ defaultValue: '50', policies: { evaluator } })
  input.focus(); type(input, '50-20%')
  assert.equal(press(input, 'Enter').defaultPrevented, true)
  assert.deepEqual([held(field), input.value, changes], ['40', '40', [['40', '50-20%']]], label)
  type(input, '1/0'); press(input, 'Enter')
  assert.deepEqual([input.value, input.getAttribute('aria-invalid')], ['1/0', 'true'])
  input.blur()
  assert.deepEqual([input.value, input.getAttribute('aria-invalid'), changes.length], ['40', 'false', 1])
}))

test('Escape is for a typed text, and a key with a modifier belongs to the page', () => each(({ input, connect, type, press, label }) => {
  connect({ defaultValue: '5' })
  input.focus()
  assert.equal(press(input, 'Escape').defaultPrevented, false, label)
  type(input, '7')
  assert.equal(press(input, 'Escape', { ctrlKey: true }).defaultPrevented, false)
  assert.equal(press(input, 'Enter', { metaKey: true }).defaultPrevented, false)
  assert.equal(input.value, '7')
  assert.equal(press(input, 'Escape').defaultPrevented, true)
  assert.equal(input.value, '5')
}))

test('Enter belongs to the input method while a text is being composed', async () => {
  const { addInput, send, press, close } = formPage(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1' })
  input.setSelectionRange(1, 1); send(input, 'compositionstart')
  input.value = '12'; input.setSelectionRange(2, 2); send(input, 'input')
  press(input, 'Enter')
  assert.deepEqual([field.state.value, field.getText(), field.state.inputState.composition !== null], ['1', '12', true])
  send(input, 'compositionend'); await Promise.resolve()
  press(input, 'Enter')
  assert.deepEqual([field.state.value, field.getText()], ['12', '12'])
  close()
})

test('a focus that leaves with the end of a composition settles the composed text as well', () => {
  const { addInput, send, close } = formPage(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1' })
  const compose = (text) => {
    input.setSelectionRange(0, input.value.length); send(input, 'compositionstart')
    input.value = text; input.setSelectionRange(text.length, text.length); send(input, 'input')
    send(input, 'compositionend'); send(input, 'blur')
  }
  compose('12')
  assert.deepEqual([field.state.value, field.getText(), input.value, field.state.inputState.composition], ['12', '12', '12', null])
  compose('한')
  assert.deepEqual([field.state.value, field.getText(), input.value], ['12', '12', '12'])
  close()
})

test('an owner replaces the text of the value and leaves a typed or a composed one alone', () => each(({ input, connect, type, send, owner, label }) => {
  const field = connect({ value: '12' })
  input.focus(); input.setSelectionRange(0, 2)
  assert.equal(field.syncControlledValues(owner('34')).ok, true)
  assert.deepEqual([input.value, selection(input)], ['34', [0, 2]], label)
  type(input, '1+')
  field.syncControlledValues(owner('56'))
  assert.equal(input.value, '1+')
  send(input, 'compositionstart'); input.value = '1+한'; input.setSelectionRange(3, 3); send(input, 'input')
  const composing = field.state.inputState
  assert.notEqual(composing.composition, null)
  field.syncControlledValues(owner('78'))
  assert.equal(field.state.inputState, composing)
  assert.equal(input.value, '1+한')
}))

test('a committed text waits for its owner, who may take it, change it or keep the value', () => each(({ input, connect, type, press, owner, changes, label }) => {
  let answer
  const field = connect({ value: '12', onChange: () => { answer?.() } })
  const commit = (text) => { type(input, text); press(input, 'Enter') }
  input.focus(); commit('99')
  assert.equal(input.value, '99', label)
  field.syncControlledValues(owner('12'))
  assert.equal(input.value, '12')
  type(input, '99'); field.syncControlledValues(owner('12'))
  assert.equal(input.value, '99', 'a text that nobody committed is no proposal')
  // An owner that answers while it hears of the value.
  answer = () => { field.syncControlledValues(owner('50')) }
  commit('99')
  assert.deepEqual([input.value, changes.length], ['50', 2])
}))

test('a caret that nobody announced keeps its place when the value changes', () => each(({ input, connect, owner, label }) => {
  const field = connect({ value: '1234' })
  input.focus(); input.setSelectionRange(1, 1)
  field.syncControlledValues(owner('1934'))
  assert.deepEqual([input.value, selection(input)], ['1934', [1, 1]], label)
}))

test('the owner of the text hears of the new text together with the old one', () => each(({ input, connect, owner, type, label }) => {
  const editing = (text) => createTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length }), heard = []
  const field = connect({ value: '5', inputState: editing('5'), onInputStateChange: (next, previous) => heard.push([next.snapshot.text, previous.snapshot.text]) })
  type(input, '57')
  assert.deepEqual([heard, input.value], [[['57', '5']], '5'], label)
  field.syncControlledValues({ ...owner('5'), inputState: editing('57') })
  assert.equal(input.value, '57')
}))

test('other rules and names take the place of the old ones without a new field', () => each(({ input, connect, type, press, policies, label, submitted }) => {
  const field = connect({ defaultValue: '1234.5', label: 'Width', policies: { max: '2000' } })
  assert.equal(input.getAttribute('aria-label'), 'Width', label)
  input.focus(); type(input, '3000.5'); press(input, 'Enter')
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  // The draft goes on in the new format, and the report about the old rules ends.
  assert.equal(field.configure({ policies: { ...policies, max: '4000', format: german }, label: 'Height' }).ok, true)
  assert.deepEqual([input.value, input.getAttribute('aria-label'), input.getAttribute('aria-invalid')], ['3000,5', 'Height', 'false'])
  press(input, 'Enter')
  assert.equal(input.value, '3000,5')
  // A field that nobody can edit shows its value in the format, also while it has the focus.
  field.configure({ policies: { ...policies, format: german }, readOnly: true })
  assert.deepEqual([input.value, input.readOnly, input.getAttribute('aria-readonly'), input.getAttribute('aria-label')], ['3.000,5', true, 'true', null])
  assert.deepEqual(submitted(), [['amount', '3000.5']])
  field.configure({ policies, disabled: true })
  assert.deepEqual([input.value, input.disabled, input.readOnly], ['3000.5', true, false])
  assert.equal(field.configure({ policies: { ...policies, min: 'x' } }).ok, false)
  assert.equal(input.disabled, true)
}))

test('a draft that a field can no longer edit is neither shown nor submitted', () => each(({ input, connect, type, policies, submitted, label }) => {
  const field = connect({ defaultValue: '5' })
  input.focus(); type(input, '7')
  assert.deepEqual(submitted(), [['amount', '7']], label)
  field.configure({ policies, readOnly: true })
  assert.deepEqual([input.value, submitted()], ['5', [['amount', '5']]])
}))

test('a form reads the value that a text stands for, and a text that stands for none as it is', () => each(({ input, connect, type, submitted, label }) => {
  const field = connect({ policies: { evaluator, max: '10' } })
  for (const [typed, expected] of [['', ''], ['1.50', '1.5'], ['2*3', '6'], ['20', '20'], ['2*', '2*'], [' ', '']]) {
    type(input, typed)
    assert.deepEqual([submitted(), field.getSubmittedText()], [[['amount', expected]], expected], `${label} ${typed}`)
  }
}))

test('an update is told once per step, also when a callback fails or ends the field', () => each(({ input, connect, type, label, changes }) => {
  let updates = 0, fail = true
  const field = connect({ defaultValue: '1', onUpdate: () => { updates += 1 }, onChange: () => { if (fail) throw new Error('application') } })
  type(input, '2')
  assert.equal(updates, 1, label)
  assert.throws(() => field.handleEvent('commit'), /application/u)
  assert.deepEqual([input.value, updates, changes.length], ['2', 2, 1])
  type(input, 'x')
  assert.equal(field.handleEvent('commit'), false)
  assert.equal(updates, 4, 'a refused commit is news about the text')
  assert.equal(field.handleEvent({ type: 'step', delta: '1' }), false)
  assert.equal(updates, 4)
  fail = false
  field.disconnect()
  type(input, '9')
  assert.deepEqual([updates, changes.length, input.getAttribute('aria-invalid')], [4, 1, 'false'])
}))

test('a number field shows what is required, how it is typed and what the page called it', () => {
  const { addInput, close } = formPage(), input = addInput({ 'aria-label': 'Price' })
  const field = createNumberField({ input, label: 'Number', policies: { required: true, evaluator } })
  // The keys of a decimal have no operators.
  assert.deepEqual([input.type, input.inputMode, input.required, input.getAttribute('aria-label')], ['text', 'text', true, 'Price'])
  assert.equal(field.handleEvent('commit'), false)
  field.configure({ policies: { required: true }, required: false })
  assert.deepEqual([input.inputMode, input.required, field.handleEvent('commit')], ['decimal', false, true])
  field.configure({ inputMode: 'text' })
  assert.equal(input.inputMode, 'text')
  close()
})

test('a page that is rendered on a server says the same of a field as its connection', () => {
  for (const configuration of [{}, { disabled: true }, { readOnly: true, label: 'Width' }]) {
    const { addInput, close } = formPage(), [first, second] = [addInput(), addInput()]
    const policies = createStandardQuantityPolicies('metre')
    const number = createNumberFieldController(configuration), quantity = createQuantityFieldController({ ...configuration, policies })
    assert.deepEqual([number.ok, quantity.ok], [true, true])
    connectNumberField({ controller: number.value, input: first })
    connectQuantityField({ controller: quantity.value, input: second })
    for (const [input, attributes] of [[first, getNumberFieldInputAttributes(number.value)], [second, getQuantityFieldInputAttributes(quantity.value)]]) {
      for (const [name, value] of Object.entries(attributes)) assert.equal(input.getAttribute(name), value ?? null, name)
    }
    close()
  }
})

test('one controller goes from one input to another with the text that is typed in it', () => {
  const { addInput, type, press, close } = formPage(), [first, second] = [addInput(), addInput()]
  const created = createNumberFieldController({ defaultValue: '1' })
  const before = connectNumberField({ controller: created.value, input: first })
  first.focus(); type(first, '12')
  before.disconnect()
  const after = connectNumberField({ controller: created.value, input: second })
  after.focusCurrent()
  assert.deepEqual([second.value, second.matches(':focus'), after.getSubmittedText()], ['12', true, '12'])
  press(second, 'Enter')
  assert.deepEqual([created.value.getSnapshot().state.value, first.value], ['12', '12'])
  type(first, '5')
  assert.equal(after.getText(), '12')
  close()
})

test('a submission waits for the owner of the value, and not for one that only holds the text', async () => {
  const editing = (text) => createTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
  const { addInput, close } = formPage(), input = addInput({ name: 'amount' })
  const text = createNumberField({ input, defaultValue: '5', inputState: editing('5.0') })
  assert.equal(text.prepareSubmission(), true)
  text.disconnect()
  const value = createNumberField({ input, value: '5', defaultInputState: editing('6') })
  const answer = value.prepareSubmission()
  assert.equal(value.syncControlledValues({ value: '6' }).ok, true)
  assert.equal(await answer, true)
  value.disconnect()
  const kept = createNumberField({ input, value: '5', defaultInputState: editing('6') })
  assert.equal(await kept.prepareSubmission(), 'unavailable')
  close()
})
