import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalculatorExpression } from '@sectile/core/number-field'
import { unwrap } from '@sectile/core/result'
import {
  createStandardUnitRegistry,
  createUnitRegistry,
  createUSCustomaryUnitSystem,
} from '@sectile/core/units'
import { createQuantityField } from '../.verification-dist/quantity-field.js'

const registry = createUnitRegistry([
  { id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' },
  { id: 'centimeter', symbol: 'cm', dimension: { length: 1 }, scale: '0.01' },
  { id: 'inch', symbol: 'in', dimension: { length: 1 }, scale: '0.0254' },
])

test('terminal quantity field cycles units and commits canonical decimal values', () => {
  const field = createQuantityField({
    policies: { registry, canonicalUnit: 'meter' },
    defaultQuantity: { value: '1', unit: 'meter' },
  })
  field.handleKeyboardInput({ key: ']' })
  assert.equal(field.getDisplayUnit(), 'centimeter')
  assert.equal(field.getText(), '100')
  field.handleKeyboardInput({ key: 'home' })
  field.handleKeyboardInput({ key: 'delete' })
  field.handleKeyboardInput({ key: 'delete' })
  field.handleKeyboardInput({ key: 'delete' })
  field.handleTextInput('250.5')
  field.handleKeyboardInput({ key: 'enter' })
  assert.deepEqual(field.getQuantity(), { value: '2.505', unit: 'meter' })
})

test('terminal read-only quantity field allows unit navigation and rejects value mutation', () => {
  const field = createQuantityField({
    readOnly: true,
    policies: { registry, canonicalUnit: 'meter' },
    defaultQuantity: { value: '1', unit: 'meter' },
  })
  assert.equal(field.handleTextInput('2'), false)
  assert.equal(field.handleKeyboardInput({ key: ']' }), true)
  assert.equal(field.getDisplayUnit(), 'centimeter')
  assert.deepEqual(field.getQuantity(), { value: '1', unit: 'meter' })
})

test('terminal quantity field applies profiles and accepts calculator input with a compact unit', () => {
  const standard = createStandardUnitRegistry()
  const field = createQuantityField({
    policies: {
      registry: standard,
      canonicalUnit: 'metre',
      unitSystem: createUSCustomaryUnitSystem(standard),
      evaluator: createCalculatorExpression(),
    },
    defaultQuantity: { value: '1', unit: 'metre' },
  })
  assert.equal(field.getDisplayUnit(), 'foot')
  assert.equal(field.handleKeyboardInput({ key: ']' }), true)
  assert.equal(field.getDisplayUnit(), 'yard')
  replaceTerminalText(field, '100-20%cm')
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
  assert.deepEqual(field.getQuantity(), { value: '0.8', unit: 'metre' })
  assert.equal(field.getDisplayUnit(), 'centimetre')
  assert.equal(field.getText(), '80')
  assert.equal(field.handleKeyboardInput({ key: ']' }), true)
  assert.equal(field.getDisplayUnit(), 'inch')
})

test('another unit commits the typed number first, and does not come without it', () => {
  const units = [], field = createQuantityField({
    policies: { registry, canonicalUnit: 'meter' }, defaultQuantity: { value: '1', unit: 'meter' }, onDisplayUnitChange: (unit) => units.push(unit),
  })
  replaceTerminalText(field, '2.5')
  assert.equal(field.handleKeyboardInput({ key: ']' }), true)
  assert.deepEqual([field.getText(), field.getQuantity()], ['250', { value: '2.5', unit: 'meter' }])
  replaceTerminalText(field, '2x')
  assert.equal(field.handleKeyboardInput({ key: ']' }), false)
  assert.deepEqual([field.getText(), field.getDisplayUnit(), units], ['2x', 'centimeter', ['centimeter']])
  // The list goes round, and a key with a modifier is not for the field.
  field.handleKeyboardInput({ key: 'escape' })
  assert.deepEqual([field.handleKeyboardInput({ key: '[' }), field.handleKeyboardInput({ key: '[' }), field.getDisplayUnit()], [true, true, 'inch'])
  assert.equal(field.handleKeyboardInput({ key: ']', ctrlKey: true }), false)
  assert.equal(field.handleTextInput('['), true, 'a pasted text is a text')
})

test('the owner of a terminal quantity field changes its amount, its unit and its rules', () => {
  const asked = [], field = createQuantityField({
    policies: { registry, canonicalUnit: 'meter' }, quantity: { value: '1', unit: 'meter' }, displayUnit: 'meter', onDisplayUnitChange: (unit) => asked.push(unit),
  })
  field.handleKeyboardInput({ key: ']' })
  assert.deepEqual([asked, field.getDisplayUnit(), field.getText()], [['centimeter'], 'meter', '1'])
  unwrap(field.syncControlledValues({ quantity: { value: '2', unit: 'meter' }, displayUnit: 'centimeter' }))
  assert.deepEqual([field.getText(), field.getCaret()], ['200', 3])
  const own = createUnitRegistry([{ id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' }, { id: 'foot', symbol: 'ft', dimension: { length: 1 }, scale: '0.3048' }])
  unwrap(field.configure({ policies: { registry: own, canonicalUnit: 'meter' } }, { quantity: { value: '0.3048', unit: 'meter' }, displayUnit: 'foot' }))
  assert.equal(field.getText(), '1')
  field.handleKeyboardInput({ key: ']' })
  assert.deepEqual(asked, ['centimeter', 'meter'], 'the keys go through the units of the new rules')
})

function replaceTerminalText(field, text) {
  field.handleKeyboardInput({ key: 'home' })
  field.handleKeyboardInput({ key: 'end', shiftKey: true })
  field.handleKeyboardInput({ key: text, text })
}
