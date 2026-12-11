import assert from 'node:assert/strict'
import test from 'node:test'
import { defineStyleRecipe } from '@sectile/opus'

test('field layouts resolve to one class and state bindings apply to the control that owns them', () => {
  const recipe = defineStyleRecipe({
    slots: {
      button: { role: 'button', slot: 'root' },
      field: { role: 'field', slot: 'root' },
      row: { role: 'choice-row', slot: 'root' },
      label: { role: 'choice-row', slot: 'label' },
    },
    variants: { layout: { text: { field: { layout: 'input' } } } },
  })
  const slots = recipe({ layout: 'text' }, {
    button: { selected: true },
    field: { invalid: true, open: true, selected: true },
    row: { disabled: true, selected: true },
    label: { disabled: true },
  })
  const inputClasses = slots.field.class.split(/\s+/)
  assert.ok(inputClasses.includes('opus-field-control') && inputClasses.includes('opus-input'))
  assert.ok(!inputClasses.includes('opus-popup-trigger'))
  assert.equal(slots.field['data-invalid'], 'true')
  assert.equal(slots.field['data-opus-open'], 'true')
  assert.equal(slots.field['data-opus-selected'], undefined)
  assert.equal(slots.field['data-opus-feedback'], undefined)
  assert.equal(slots.button['data-opus-selected'], 'true')
  assert.equal(slots.button['data-opus-feedback'], 'suppressed')
  assert.equal(slots.row['data-opus-selected'], 'true')
  assert.equal(slots.row['data-disabled'], 'true')
  assert.equal(slots.row['data-opus-feedback'], 'suppressed')
  assert.equal(slots.label['data-disabled'], undefined)
  const defaultClasses = recipe().field.class.split(/\s+/)
  assert.ok(defaultClasses.includes('opus-field-control') && defaultClasses.includes('opus-popup-trigger'))
  assert.ok(!defaultClasses.includes('opus-input'))
  assert.equal(recipe(undefined, { row: { highlighted: true } }).row['data-opus-feedback'], undefined)
})
