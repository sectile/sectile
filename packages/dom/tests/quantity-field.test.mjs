import assert from 'node:assert/strict'
import test from 'node:test'
import { createCalculatorExpression } from '@sectile/core/number-field'
import {
  createStandardUnitRegistry,
  createUnitRegistry,
  createUSCustomaryUnitSystem,
} from '@sectile/core/units'
import { createQuantityField, createStandardQuantityPolicies, getQuantityFieldUnitSelectAttributes } from '../.verification-dist/quantity-field.js'
import { formPage, selection } from './support/form-page.mjs'

const registry = createUnitRegistry([
  { id: 'meter', symbol: 'm', dimension: { length: 1 }, scale: '1' },
  { id: 'centimeter', symbol: 'cm', dimension: { length: 1 }, scale: '0.01' },
  { id: 'inch', symbol: 'in', dimension: { length: 1 }, scale: '0.0254' },
  { id: 'second', symbol: 's', dimension: { time: 1 }, scale: '1' },
]), policies = { registry, canonicalUnit: 'meter' }

function page(options = {}) {
  const created = formPage(), input = created.addInput({ name: 'length' }), unitSelect = created.document.createElement('select')
  created.form.append(unitSelect)
  const field = createQuantityField({ input, unitSelect, policies, ...options })
  return {
    ...created, input, unitSelect, field,
    units: () => [...unitSelect.options].map(({ value }) => value),
    choose(unit) { unitSelect.value = unit; created.send(unitSelect, 'change') },
  }
}

test('the select offers the units of the amount, and another one shows the same amount', () => {
  const { input, field, unitSelect, units, choose, type, press, close } = page({ defaultQuantity: { value: '1', unit: 'meter' }, defaultDisplayUnit: 'centimeter' })
  assert.deepEqual([units(), unitSelect.value, input.value], [['meter', 'centimeter', 'inch'], 'centimeter', '100'])
  const [option] = unitSelect.options
  type(input, '250.5'); press(input, 'Enter')
  assert.deepEqual(field.getQuantity(), { value: '2.505', unit: 'meter' })
  choose('meter')
  assert.equal(input.value, '2.505')
  assert.equal(unitSelect.options[0] === option, false)
  const [kept] = unitSelect.options
  type(input, '2+2')
  assert.equal(unitSelect.options[0] === kept, true, 'typing leaves the units alone')
  input.focus(); input.blur()
  assert.deepEqual([input.value, input.getAttribute('aria-invalid')], ['2.505', 'false'])
  close()
})

test('a unit that is refused or that its owner keeps does not stay in the select', () => {
  const { input, unitSelect, choose, type, close, field } = page({ defaultQuantity: { value: '1', unit: 'meter' } })
  type(input, 'x'); choose('centimeter')
  assert.deepEqual([unitSelect.value, input.value, field.getDisplayUnit()], ['meter', 'x', 'meter'])
  close()
  const asked = [], held = page({ defaultQuantity: { value: '1', unit: 'meter' }, displayUnit: 'meter', onDisplayUnitChange: (unit) => asked.push(unit) })
  held.choose('centimeter')
  assert.deepEqual([asked, held.unitSelect.value, held.input.value], [['centimeter'], 'meter', '1'])
  held.field.syncControlledValues({ displayUnit: 'centimeter' })
  assert.deepEqual([held.unitSelect.value, held.input.value], ['centimeter', '100'])
  held.close()
})

test('a read-only amount can be seen in another unit, and a disabled one cannot', () => {
  const { input, field, unitSelect, choose, type, close } = page({ readOnly: true, defaultQuantity: { value: '1', unit: 'meter' }, label: 'Width' })
  type(input, '2')
  assert.deepEqual([input.value, field.getText()], ['1', '1'])
  choose('centimeter')
  assert.deepEqual([field.getDisplayUnit(), input.value], ['centimeter', '100'])
  assert.deepEqual([unitSelect.disabled, unitSelect.getAttribute('aria-readonly'), unitSelect.getAttribute('aria-label')], [false, null, 'Width unit'])
  field.configure({ policies, disabled: true })
  assert.deepEqual([unitSelect.disabled, unitSelect.getAttribute('aria-disabled'), unitSelect.getAttribute('aria-label')], [true, 'true', null])
  assert.deepEqual(getQuantityFieldUnitSelectAttributes({ label: 'Width' }), { 'aria-disabled': undefined, 'aria-label': 'Width unit' })
  close()
})

test('a unit in the text becomes the one that shows, beside those of the unit system', () => {
  const standard = createStandardUnitRegistry()
  const { input, field, unitSelect, units, type, press, close } = page({
    policies: { registry: standard, canonicalUnit: 'metre', unitSystem: createUSCustomaryUnitSystem(standard), evaluator: createCalculatorExpression() },
    defaultQuantity: { value: '1', unit: 'metre' },
  })
  assert.deepEqual([field.getDisplayUnit(), units(), input.inputMode], ['foot', ['inch', 'foot', 'yard', 'mile'], 'text'])
  type(input, '100-20% cm'); press(input, 'Enter')
  assert.deepEqual([field.getQuantity(), field.getDisplayUnit(), input.value], [{ value: '0.8', unit: 'metre' }, 'centimetre', '80'])
  assert.deepEqual([units(), unitSelect.value], [['inch', 'foot', 'yard', 'mile', 'centimetre'], 'centimetre'])
  close()
})

test('a form reads the amount in the canonical unit, whatever unit shows', () => {
  const { input, type, choose, submitted, close } = page({ defaultQuantity: { value: '1.5', unit: 'meter' }, defaultDisplayUnit: 'centimeter' })
  assert.deepEqual([input.value, submitted()], ['150', [['length', '1.5']]])
  choose('inch')
  assert.deepEqual(submitted(), [['length', '1.5']])
  type(input, '25 cm')
  assert.deepEqual(submitted(), [['length', '0.25']], 'a typed text is read with its unit')
  type(input, '3 s')
  assert.deepEqual(submitted(), [['length', '3 s']])
  close()
})

test('rules that require an amount also mark the input, and give back what the page said', () => {
  for (const authored of [false, true]) {
    const { document, form, addInput, close } = formPage(), input = addInput({ name: 'length' })
    input.required = authored
    const field = createQuantityField({ input, policies: { ...policies, required: true } })
    assert.deepEqual([input.required, form.checkValidity(), document.activeElement === input], [true, false, false])
    field.configure({ policies })
    assert.equal(input.required, authored)
    field.configure({ policies: { ...policies, required: true } }); field.refresh(); field.configure({ policies })
    assert.equal(input.required, authored)
    close()
  }
})

test('a page that writes its own options keeps them', () => {
  const { document, input, unitSelect, close } = page(), option = document.createElement('option')
  option.value = 'meter'
  unitSelect.replaceChildren(option)
  const field = createQuantityField({ input, unitSelect, manageUnitOptions: false, policies })
  field.refresh()
  field.disconnect()
  assert.equal(unitSelect.children.length === 1 && unitSelect.children[0] === option, true)
  close()
})

test('standard policies come with the units of a system or with all of them', () => {
  const [metric, customary, all] = ['metric', 'us-customary', undefined].map((system) => createStandardQuantityPolicies('metre', system))
  assert.deepEqual([metric, customary, all].map(({ canonicalUnit, unitSystem }) => [canonicalUnit, unitSystem?.id]), [['metre', 'metric'], ['metre', 'us-customary'], ['metre', undefined]])
  assert.equal(metric.registry.get('centimetre')?.symbol, 'cm')
})

test('an owner changes the amount and the unit together, and a typed number stays the same amount', () => {
  const { input, field, type, close } = page({ quantity: { value: '1', unit: 'meter' }, displayUnit: 'centimeter' })
  input.focus(); input.setSelectionRange(0, 3)
  field.syncControlledValues({ quantity: { value: '2', unit: 'meter' }, displayUnit: 'centimeter' })
  assert.deepEqual([input.value, selection(input)], ['200', [0, 3]])
  type(input, '250')
  field.syncControlledValues({ quantity: { value: '3', unit: 'meter' }, displayUnit: 'meter' })
  assert.equal(input.value, '2.5')
  type(input, '2+')
  field.syncControlledValues({ quantity: { value: '3', unit: 'meter' }, displayUnit: 'centimeter' })
  assert.equal(input.value, '2+')
  close()
})
