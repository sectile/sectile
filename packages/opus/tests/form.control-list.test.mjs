import assert from 'node:assert/strict'
import test from 'node:test'
import { componentExports } from './published.types.mjs'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const { controls, fields, filled } = await import('./browser/form-controls.mjs')
const library = await import('@sectile/opus')

/** Components with `required` that are no control of a form of their own. */
const others = [
  // They give the state to the control inside them.
  'FormControl', 'FormField', 'FormFieldGroup',
  // They edit a cell, which shows a refusal under its text.
  'GridEditor', 'TabularTextEditor',
]

/** Controls that are no field with one frame: choices, lists, calendars, tracks, a text in place, and a file with looks of its own. */
const noFields = [
  'Calendar', 'Checkbox', 'CheckboxGroup', 'CheckboxTree', 'ColorPicker', 'Editable', 'FileInput', 'Listbox', 'MultiThumbSlider', 'RadioGroup',
  'RangeCalendar', 'Rating', 'Slider', 'Switch', 'Transfer',
]

test('every exported field has the two looks of a field', () => {
  const names = new Map(Object.entries(library).map(([name, component]) => [component, name]))
  const looks = new Set(componentExports('variant', values => values.toSorted().join() === 'outline,soft'))
  const all = { ...controls, ...filled }
  const drawn = new Set(fields.map(field => names.get(all[field][0])))
  assert.deepEqual([...drawn].filter(name => !looks.has(name)), [])
  const named = new Set(Object.values(all).map(([component]) => names.get(component)))
  assert.deepEqual([...named].filter(name => !drawn.has(name)).toSorted(), noFields)
})

test('every exported control that a form can require is refused in the browsers', () => {
  const names = new Map(Object.entries(library).map(([name, component]) => [component, name]))
  const measured = new Set([...Object.values(controls), ...Object.values(filled)].map(([component]) => names.get(component)))
  assert.deepEqual([...measured].toSorted(), componentExports('required').filter(name => !others.includes(name)).toSorted())
})
