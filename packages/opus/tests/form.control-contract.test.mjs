import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import {
  Calendar as UICalendar, CheckboxGroup as UICheckboxGroup, CheckboxTree as UICheckboxTree, Editable as UIEditable, FileUpload as UIFileUpload, FileUploadQueue as UIFileUploadQueue, Form as UIForm, FormControl as UIFormControl, FormField as UIFormField,
  Grid as UIGrid, GridCell as UIGridCell, GridEditor as UIGridEditor, GridRow as UIGridRow,
  TextField as UITextField, PinInput as UIPinInput, RangeCalendar as UIRangeCalendar, Select as UISelect, TagsInput as UITagsInput, ToggleButton as UIToggleButton, ToggleGroup as UIToggleGroup, TreeSelect as UITreeSelect,
} from '@sectile/opus'

const nodes = [{ id: 'design', parentID: null, label: 'Design' }]
const options = [{ value: 'design', label: 'Design' }, { value: 'ops', label: 'Operations' }]
const date = { year: 2026, month: 8, day: 22 }

async function render(control, props, children, field = {}) {
  const app = createSSRApp({ render: () => h(UIForm, null, () => h(UIFormField, {
    id: 'audit', name: 'selection', label: 'Selection', description: 'Pick a value', required: true, ...field,
  }, () => h(control, props, children))) })
  return renderedElements(await renderToString(app))
}

function inputsNamed(elements, name = 'selection') {
  return elements.filter(({ tag, attrs }) => tag === 'input' && attrs.get('name') === name).map(({ attrs }) => attrs)
}

function selectedValue(elements) {
  const constraint = elements.find(({ tag, attrs }) => tag === 'select' && attrs.has('required') && !attrs.has('disabled'))
  assert.ok(constraint, 'whole-field native constraint')
  const option = elements.find(({ tag, attrs, parent }) => parent === constraint && tag === 'option' && attrs.has('selected'))
  assert.ok(option, 'native constraint must have a selected value')
  return option.attrs.get('value') ?? option.text
}

test('an adopted native form control inherits its accessible name and input state before hydration', async () => {
  const elements = await render(UIFormControl, {}, () => h('input', { value: 'OPS-2026' }), { readonly: true })
  const [input] = inputsNamed(elements)
  const label = elements.find(({ tag, text }) => tag === 'label' && text.includes('Selection'))
  assert.ok(label?.attrs.get('for'))
  assert.equal(input.get('id'), label.attrs.get('for'))
  assert.deepEqual(new Set(input.get('aria-describedby').split(/\s+/)), new Set(['audit-description', 'audit-message']))
  assert.ok(input.has('readonly'))
  assert.ok(!input.has('disabled'))
  const standalone = await renderToString(createSSRApp({
    render: () => h(UIFormControl, null, () => h('input', { disabled: true })),
  }))
  assert.match(standalone, /<input[^>]*\sdisabled\b/)
})

test('required composite controls validate the whole value and serialize only their accepted values', async () => {
  for (const [component, props] of [
    [UICheckboxGroup, { options, modelValue: ['design'] }],
    [UICheckboxTree, { nodes, modelValue: ['design'] }],
    [UITagsInput, { modelValue: ['design'] }],
  ]) {
    const elements = await render(component, props)
    assert.notEqual(selectedValue(elements), '')
    assert.deepEqual(inputsNamed(elements).map(input => input.get('value')), ['design'])
  }

  const partialPin = await render(UIPinInput, { length: 4, modelValue: '12' })
  assert.equal(selectedValue(partialPin), '')
  assert.equal(inputsNamed(partialPin)[0].get('value'), '12')
  const completePin = await render(UIPinInput, { length: 4, modelValue: '1234' })
  assert.notEqual(selectedValue(completePin), '')
})

test('pressed toggle group items and toggle buttons are command state and submit no form value', async () => {
  const elements = await render(UIToggleGroup, { options, modelValue: ['design'] })
  assert.deepEqual(inputsNamed(elements), [])
  assert.ok(!elements.some(({ tag, attrs }) => tag === 'select' && attrs.has('required')))
  const pressed = await render(UIToggleButton, { defaultValue: true }, () => 'Notify')
  assert.deepEqual(inputsNamed(pressed), [])
  assert.ok(!pressed.some(({ tag, attrs }) => tag === 'select' && attrs.has('required')))
  assert.equal(pressed.find(({ tag }) => tag === 'button')?.attrs.get('aria-pressed'), 'true')
})

test('uploads take the field name and help text on their group before hydration and submit nothing', async () => {
  const file = new File(['memo'], 'memo.txt')
  const adapter = () => ({ result: Promise.resolve() })
  for (const [component, props] of [[UIFileUpload, { file, adapter }], [UIFileUpload, { adapter }], [UIFileUploadQueue, { items: [{ id: 'memo', file }], adapter }]]) {
    const elements = await render(component, props, undefined, { required: false })
    assert.ok(elements.some(({ tag, attrs }) => tag === 'span' && attrs.get('id') === 'audit-label'))
    assert.ok(!elements.some(({ tag }) => tag === 'label'))
    const group = elements.find(({ attrs }) => attrs.get('role') === 'group')
    assert.equal(group?.attrs.get('aria-labelledby'), 'audit-label')
    assert.deepEqual(new Set(group.attrs.get('aria-describedby').split(/\s+/)), new Set(['audit-description', 'audit-message']))
    assert.deepEqual(inputsNamed(elements), [])
  }
})

test('readonly composite values remain successful controls and disabled values are omitted', async () => {
  const props = { nodes, defaultValue: ['design'] }
  const readonly = await render(UICheckboxTree, props, undefined, { readonly: true, form: 'outer' })
  assert.equal(readonly.find(({ attrs }) => attrs.get('role') === 'tree')?.attrs.get('data-readonly'), '')
  const [value] = inputsNamed(readonly)
  assert.equal(value.get('form'), 'outer')
  assert.equal(value.get('value'), 'design')
  assert.ok(!value.has('disabled'))
  const disabled = await render(UICheckboxTree, props, undefined, { disabled: true, readonly: true })
  assert.ok(inputsNamed(disabled)[0].has('disabled'))
})

test('search, inline and cell editors connect the visible or native control to field metadata', async () => {
  const tree = await render(UITreeSelect, { nodes, defaultValue: ['design'] })
  const label = tree.find(({ tag, text }) => tag === 'label' && text.includes('Selection'))
  assert.ok(label?.attrs.get('for'))
  const editor = tree.find(({ tag, attrs }) => tag === 'input' && attrs.get('id') === label.attrs.get('for'))
  // The input holds the text of a search, so its description names the choice first.
  const [choice, ...described] = editor.attrs.get('aria-describedby').split(/\s+/)
  assert.equal(tree.find(({ attrs }) => attrs.get('id') === choice)?.attrs.get('data-part'), 'value')
  assert.deepEqual(described, ['audit-description', 'audit-message'])
  assert.ok(tree.some(({ tag, attrs }) => tag === 'select' && attrs.get('name') === 'selection' && attrs.has('required')))
  // A grid editor edits a cell, so it renders inside one.
  const GridEditorInCell = props => h(UIGrid, { rows: [['a']], label: 'Cells' }, () => h(UIGridRow, null, () => h(UIGridCell, { value: 'a' }, () => h(UIGridEditor, props))))
  for (const [component, controlProps] of [[UIEditable, { defaultValue: 'Alpha' }], [GridEditorInCell, { modelValue: 'Alpha' }], [UITextField, { defaultValue: 'Alpha' }]]) {
    const elements = await render(component, { ...controlProps, form: 'external' })
    const [input] = inputsNamed(elements)
    assert.ok(input.has('required'))
    assert.equal(input.get('form'), 'external')
    assert.deepEqual(new Set(input.get('aria-describedby').split(/\s+/)), new Set(['audit-description', 'audit-message']))
  }
  const select = await render(UISelect, { options, label: 'Environment', 'aria-errormessage': 'external-error' })
  assert.ok(select.some(({ tag, attrs }) => tag === 'button' && attrs.get('aria-errormessage') === 'external-error'))
})

test('the default inline calendars submit single and range values with form names', async () => {
  const calendar = await render(UICalendar, { defaultValue: date })
  assert.equal(inputsNamed(calendar)[0].get('value'), '2026-08-22')
  const range = await render(UIRangeCalendar, { defaultValue: { start: date, end: { ...date, day: 25 } } })
  assert.equal(inputsNamed(range, 'selection.start')[0].get('value'), '2026-08-22')
  assert.equal(inputsNamed(range, 'selection.end')[0].get('value'), '2026-08-25')
})
