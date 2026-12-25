import assert from 'node:assert/strict'
import test from 'node:test'
import { createNumberFieldFormat } from '@sectile/core/number-field-format'
import { createUnitRegistry } from '@sectile/core/units'
import { Window } from 'happy-dom'
import { createNumberField } from '../.verification-dist/number-field.js'
import { createQuantityField } from '../.verification-dist/quantity-field.js'
import { connectTextValidity } from '../.verification-dist/text.js'
import { alignedOffset } from '../.verification-dist/text/formatted-text.js'

const won = createNumberFieldFormat({ locale: 'ko-KR', style: 'currency', currency: 'KRW' })
const german = createNumberFieldFormat({ locale: 'de-DE' })

function page() {
  const window = new Window({ url: 'http://localhost/' }), { document } = window
  const form = document.createElement('form')
  document.body.append(form)
  const addInput = (attributes = {}) => {
    const input = document.createElement('input')
    for (const [name, value] of Object.entries(attributes)) input.setAttribute(name, value)
    form.append(input)
    return input
  }
  const send = (target, type, init = {}) => target.dispatchEvent(new window[type.startsWith('mouse') ? 'MouseEvent' : type === 'keydown' ? 'KeyboardEvent' : 'Event'](type, { bubbles: true, ...init }))
  return {
    window, document, form, addInput, send,
    type(input, value, caret = value.length) {
      input.value = value; input.setSelectionRange(caret, caret); send(input, 'input')
    },
    // happy-dom does not announce the entries of a form.
    submitted() {
      const formData = new window.FormData(form), event = new window.Event('formdata', { bubbles: true })
      Object.defineProperty(event, 'formData', { value: formData })
      form.dispatchEvent(event)
      return [...formData].map(([name, value]) => [name, typeof value === 'string' ? value : value.name])
    },
    close: () => window.happyDOM.abort(),
  }
}

const selection = ({ selectionStart, selectionEnd }) => [selectionStart, selectionEnd]

test('a settled number shows in its format, and focus shows the text to edit', () => {
  const { addInput, type, close } = page(), input = addInput(), changes = []
  const field = createNumberField({ input, defaultValue: '1234567', policies: { format: won }, onValueChange: ({ value }) => changes.push(value) })
  assert.equal(input.value, '₩1,234,567')
  assert.equal(field.getText(), '1234567')
  input.focus()
  assert.equal(input.value, '1234567')
  input.blur()
  assert.equal(input.value, '₩1,234,567')
  assert.deepEqual(changes, [], 'looking at a value does not change it')
  input.focus(); type(input, '₩2,500,000'); input.blur()
  assert.equal(input.value, '₩2,500,000')
  assert.deepEqual(changes, ['2500000'])
  input.focus(); type(input, '1,5'); input.blur()
  assert.equal(input.value, '₩2,500,000', 'a refused text gives way to the value')
  input.focus(); type(input, ''); input.blur()
  assert.equal(input.value, '')
  assert.deepEqual(changes, ['2500000', null])
  field.disconnect(); close()
})

test('a command writes the text to edit while the field is edited and the format otherwise', () => {
  const { addInput, close } = page(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1234.5', policies: { format: german } })
  assert.equal(input.value, '1.234,5')
  assert.equal(field.handleEvent({ type: 'step', delta: '1000' }), true)
  assert.equal(input.value, '2.234,5')
  input.focus()
  assert.equal(input.value, '2234,5')
  assert.equal(field.handleEvent({ type: 'step', delta: '1' }), true)
  assert.equal(input.value, '2235,5')
  input.blur()
  assert.equal(input.value, '2.235,5')
  field.disconnect(); close()
})

test('a press keeps the format until it ends, and the caret goes beside the same digit', () => {
  const { document, addInput, send, close } = page(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1234567', policies: { format: won } })
  send(input, 'mousedown', { button: 0 }); input.focus()
  assert.equal(input.value, '₩1,234,567', 'the browser places the caret by the text under the pointer')
  input.setSelectionRange(6, 6)
  send(document, 'mouseup')
  assert.equal(input.value, '1234567')
  assert.deepEqual(selection(input), [4, 4])
  input.blur()
  // A key ends the wait as well, and so does another button, whose menu pastes into the text.
  send(input, 'mousedown', { button: 0 }); input.focus(); input.setSelectionRange(3, 3); send(input, 'keydown', { key: '0' })
  assert.equal(input.value, '1234567')
  assert.deepEqual(selection(input), [1, 1])
  input.blur()
  send(input, 'mousedown', { button: 2 }); input.focus()
  assert.equal(input.value, '1234567')
  input.blur()
  // An application can keep a press from moving the focus.
  send(input, 'mousedown', { button: 0 }); send(document, 'mouseup')
  assert.equal(input.value, '₩1,234,567')
  field.disconnect(); close()
})

test('a selection keeps its digits, a whole one stays whole, and a caret waits for the field to come back', () => {
  const { addInput, close } = page(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1234567', policies: { format: won } })
  input.setSelectionRange(0, input.value.length); input.focus()
  assert.deepEqual(selection(input), [0, 7])
  input.setSelectionRange(2, 4)
  input.blur()
  assert.equal(input.value, '₩1,234,567')
  input.focus()
  assert.deepEqual(selection(input), [2, 4])
  input.blur(); input.setSelectionRange(1, 6); input.focus()
  assert.deepEqual(selection(input), [0, 4])
  field.disconnect(); close()
  for (const [shown, text, offsets] of [
    ['₩1,234,567', '1234567', { 0: 0, 1: 0, 2: 1, 3: 1, 4: 2, 7: 4, 10: 7 }],
    ['1.234,50 €', '1234,5', { 2: 1, 5: 4, 6: 5, 7: 6, 8: 6, 10: 6 }],
    ['($1,234.50)', '-1234.5', { 0: 0, 1: 1, 2: 1, 3: 2, 11: 7 }],
    ['−1 234', '-1234', { 1: 1, 2: 2, 6: 5 }],
    ['1.24', '1.239', { 0: 0, 2: 2, 4: 5 }],
  ]) for (const [offset, expected] of Object.entries(offsets)) assert.equal(alignedOffset(shown, text, Number(offset)), expected, `${shown} at ${offset}`)
})

test('a field nobody can edit keeps its format in focus', () => {
  const { addInput, close } = page(), input = addInput()
  const field = createNumberField({ input, defaultValue: '1234567', readOnly: true, policies: { format: won } })
  input.focus()
  assert.equal(input.value, '₩1,234,567')
  field.disconnect(); close()
})

test('a text that arrives without focus replaces the whole number', () => {
  const { addInput, type, close } = page(), input = addInput({ name: 'price' }), changes = []
  const field = createNumberField({ input, defaultValue: '1234567', policies: { format: won }, onValueChange: ({ value }) => changes.push(value) })
  type(input, '₩1,234,000')
  assert.equal(field.getText(), '₩1,234,000')
  assert.equal(field.prepareSubmission(), true)
  assert.equal(input.value, '₩1,234,000')
  assert.deepEqual(changes, ['1234000'])
  field.disconnect(); close()
})

test('a controlled field shows the answer of its owner in the format', () => {
  const { addInput, type, close } = page(), input = addInput()
  const field = createNumberField({ input, value: '1000', policies: { format: won } })
  assert.equal(input.value, '₩1,000')
  field.syncControlledValues({ value: '2000' })
  assert.equal(input.value, '₩2,000')
  input.focus(); type(input, '3000'); input.blur()
  field.syncControlledValues({ value: '2000' })
  assert.equal(input.value, '₩2,000', 'the owner kept its value')
  input.focus(); input.setSelectionRange(4, 4)
  field.syncControlledValues({ value: '20000' })
  assert.equal(input.value, '20000')
  field.disconnect(); close()
})

test('a form submits plain numbers, also of inputs that share a name', () => {
  const { form, addInput, type, submitted, close } = page()
  const option = addInput({ name: 'price', type: 'checkbox', value: 'none' })
  const inputs = ['1000', '1000.5', '3000'].map(() => addInput({ name: 'price' }))
  addInput({ name: 'note', value: 'last' })
  const fields = inputs.map((input, index) => createNumberField({ input, defaultValue: ['1000', '1000.5', '3000'][index], policies: { format: german } }))
  assert.deepEqual(inputs.map(({ value }) => value), ['1.000', '1.000,5', '3.000'])
  assert.deepEqual(submitted(), [['price', '1000'], ['price', '1000.5'], ['price', '3000'], ['note', 'last']])
  option.checked = true; inputs[0].disabled = true
  assert.deepEqual(submitted(), [['price', 'none'], ['price', '1000.5'], ['price', '3000'], ['note', 'last']])
  // Another field of the page submits its own text.
  inputs[1].focus(); type(inputs[1], '1.200,25')
  assert.deepEqual(submitted()[1], ['price', '1200.25'], 'a draft is read as well')
  type(inputs[1], 'x')
  assert.deepEqual(submitted()[1], ['price', 'x'])
  for (const field of fields) field.disconnect()
  assert.deepEqual(submitted()[2], ['price', '3.000'])
  form.remove(); close()
})

test('addresses with a fixed scheme that share a name all submit the whole URL', () => {
  const { addInput, submitted, close } = page()
  const connections = ['example.com', 'example.org'].map((value) => connectTextValidity({ element: addInput({ name: 'link', value }), scheme: 'https' }))
  assert.deepEqual(submitted(), [['link', 'https://example.com'], ['link', 'https://example.org']])
  for (const connection of connections) connection.disconnect()
  close()
})

test('a refused number names its bounds in the format', () => {
  const { addInput, type, send, close } = page(), input = addInput(), details = []
  const field = createNumberField({ input, defaultValue: '1000', policies: { format: won, max: '1000000' }, message: (issue, detail) => { details.push([issue, detail]); return issue } })
  input.focus(); type(input, '2000000'); send(input, 'keydown', { key: 'Enter' })
  assert.deepEqual(details, [['out-of-range', { max: '₩1,000,000' }]])
  assert.equal(input.value, '2000000')
  field.disconnect(); close()
})

test('a quantity shows its number in the format and submits it as a plain decimal', () => {
  const { addInput, type, submitted, close } = page(), input = addInput({ name: 'weight' })
  const registry = createUnitRegistry([
    { id: 'gram', symbol: 'g', dimension: { mass: 1 }, scale: '1' },
    { id: 'kilogram', symbol: 'kg', dimension: { mass: 1 }, scale: '1000' },
  ])
  const field = createQuantityField({
    input, defaultQuantity: { value: '1234500', unit: 'gram' }, defaultDisplayUnit: 'kilogram',
    policies: { registry, canonicalUnit: 'gram', format: createNumberFieldFormat({ locale: 'de-DE', minimumFractionDigits: 2 }) },
  })
  assert.equal(input.value, '1.234,50')
  assert.deepEqual(submitted(), [['weight', '1234.5']])
  input.focus()
  assert.equal(input.value, '1234,5')
  type(input, '1.500 g'); input.blur()
  assert.deepEqual(field.getQuantity(), { value: '1500', unit: 'gram' })
  assert.equal(input.value, '1.500,00')
  field.handleEvent({ type: 'set-display-unit', unit: 'kilogram' })
  assert.equal(input.value, '1,50')
  assert.deepEqual(submitted(), [['weight', '1.5']])
  field.disconnect(); close()
})
