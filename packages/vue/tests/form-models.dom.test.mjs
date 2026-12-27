import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Document: browserWindow.Document, ShadowRoot: browserWindow.ShadowRoot,
  Node: browserWindow.Node, Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement, HTMLInputElement: browserWindow.HTMLInputElement, HTMLButtonElement: browserWindow.HTMLButtonElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLTextAreaElement: browserWindow.HTMLTextAreaElement, SVGElement: browserWindow.SVGElement, FormData: browserWindow.FormData,
  SubmitEvent: browserWindow.SubmitEvent, Event: browserWindow.Event, KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent, CompositionEvent: browserWindow.CompositionEvent, MutationObserver: browserWindow.MutationObserver,
})

const { createApp, h, nextTick, ref, shallowRef, vModelText, withDirectives } = await import('vue')
const { FormField, FormMessage, FormRoot } = await import('../.verification-dist/form.js')
const load = path => import(`../.verification-dist/${path}.js`)
const [
  { TextField }, { TelField }, { NumberField }, { SpinButtonInput, SpinButtonRoot }, { CheckboxRoot }, { SwitchRoot },
  { CheckboxGroupItem, CheckboxGroupRoot }, { RadioGroupItem, RadioGroupRoot }, { ListboxItem, ListboxRoot }, { SelectRoot, SelectTrigger },
  { ComboboxInput, ComboboxRoot }, { TreeSelectInput, TreeSelectRoot }, { CascadeListRoot }, { CascadeSelectRoot, CascadeSelectTrigger },
  { EditableInput, EditablePreview, EditableRoot }, { TagsInputInput, TagsInputRoot }, { PinInputInput, PinInputRoot },
  { createStandardQuantityPolicies, QuantityFieldInput, QuantityFieldRoot }, { SliderRoot, SliderThumb, SliderTrack },
  { MultiThumbSliderRoot, MultiThumbSliderThumb }, { ColorPickerRoot, ColorPickerTextInput }, { DateField },
  { DateRangeFieldEndInput, DateRangeFieldRoot, DateRangeFieldStartInput }, { CalendarGrid, CalendarRoot },
  { DatePickerInput, DatePickerRoot, DatePickerTrigger }, { FileInputInput, FileInputRoot },
] = await Promise.all([
  'text', 'tel-field', 'number-field', 'spin-button', 'checkbox', 'switch', 'checkbox-group', 'radio-group', 'listbox', 'select', 'combobox',
  'tree-select', 'cascade-list', 'cascade-select', 'editable', 'tags-input', 'pin-input', 'quantity-field', 'slider', 'multi-thumb-slider',
  'color-picker', 'temporal/date-field', 'temporal/date-range-field', 'temporal/calendar', 'temporal/date-picker', 'form/file-input',
].map(load))

const settle = () => new Promise(resolve => setTimeout(resolve, 5))
const day = date => ({ year: 2026, month: 5, day: date })
const file = name => new browserWindow.File(['data'], name)
const ids = ['a', 'b', 'c'], nodes = ids.map(id => ({ id, parentID: null }))

/** Each control: how it shows a value, a wrong value and the right one. */
const controls = {
  'native input': [value => h('input', { value }), 'wrong', 'right'],
  'native input with v-model': [value => withDirectives(h('input', { 'onUpdate:modelValue': () => {} }), [[vModelText, value]]), 'wrong', 'right'],
  'native checkbox': [value => h('input', { type: 'checkbox', checked: value }), false, true],
  TextField: [value => h(TextField, { modelValue: value }), 'wrong', 'right'],
  TelField: [value => h(TelField, { modelValue: value }), '01012345678', '01087654321'],
  NumberField: [value => h(NumberField, { modelValue: value }), '1', '2'],
  SpinButtonRoot: [value => h(SpinButtonRoot, { min: 0, max: 10, modelValue: value }, () => h(SpinButtonInput)), '1', '2'],
  QuantityFieldRoot: [value => h(QuantityFieldRoot, { policies: createStandardQuantityPolicies('metre'), modelValue: value }, () => h(QuantityFieldInput)), null, { value: '3', unit: 'metre' }],
  CheckboxRoot: [value => h(CheckboxRoot, { modelValue: value }), false, true],
  SwitchRoot: [value => h(SwitchRoot, { modelValue: value }), false, true],
  CheckboxGroupRoot: [value => h(CheckboxGroupRoot, { items: ids, modelValue: value }, () => ids.map(id => h(CheckboxGroupItem, { value: id }))), ['a'], ['a', 'b']],
  RadioGroupRoot: [value => h(RadioGroupRoot, { items: ids, modelValue: value }, () => ids.map(id => h(RadioGroupItem, { value: id }))), 'a', 'b'],
  ListboxRoot: [value => h(ListboxRoot, { items: ids, modelValue: value }, () => ids.map(id => h(ListboxItem, { value: id }))), 'a', 'b'],
  SelectRoot: [value => h(SelectRoot, { items: ids, modelValue: value, position: false }, () => h(SelectTrigger)), 'a', 'b'],
  ComboboxRoot: [value => h(ComboboxRoot, { items: ids.map(id => ({ id, label: id })), modelValue: value, position: false }, () => h(ComboboxInput)), 'a', 'b'],
  TreeSelectRoot: [value => h(TreeSelectRoot, { nodes, modelValue: value, position: false }, () => h(TreeSelectInput)), 'a', 'b'],
  'TreeSelectRoot of several': [value => h(TreeSelectRoot, { nodes, selectionMode: 'multiple', modelValue: value, position: false }, () => h(TreeSelectInput)), ['a'], ['a', 'b']],
  CascadeListRoot: [value => h(CascadeListRoot, { nodes, modelValue: value }), 'a', 'b'],
  CascadeSelectRoot: [value => h(CascadeSelectRoot, { nodes, modelValue: value, position: false }, () => h(CascadeSelectTrigger)), 'a', 'b'],
  EditableRoot: [value => h(EditableRoot, { modelValue: value }, () => [h(EditablePreview), h(EditableInput)]), 'wrong', 'right'],
  TagsInputRoot: [value => h(TagsInputRoot, { modelValue: value }, () => h(TagsInputInput)), ['a'], ['a', 'b']],
  PinInputRoot: [value => h(PinInputRoot, { length: 3, modelValue: value }, () => [0, 1, 2].map(index => h(PinInputInput, { index }))), '123', '321'],
  SliderRoot: [value => h(SliderRoot, { min: '0', max: '10', modelValue: value }, () => h(SliderTrack, null, () => h(SliderThumb))), '1', '2'],
  MultiThumbSliderRoot: [value => h(MultiThumbSliderRoot, { min: 0, max: 100, thumbs: ['low', 'high'], modelValue: value }, () => ['low', 'high'].map(id => h(MultiThumbSliderThumb, { value: id }))), [10, 20], [10, 30]],
  ColorPickerRoot: [value => h(ColorPickerRoot, { modelValue: value }, () => h(ColorPickerTextInput)), '#000000', '#ff0000'],
  DateField: [value => h(DateField, { modelValue: value }), day(1), day(2)],
  DateRangeFieldRoot: [value => h(DateRangeFieldRoot, { modelValue: value }, () => [h(DateRangeFieldStartInput), h(DateRangeFieldEndInput)]), { start: day(1), end: day(2) }, { start: day(1), end: day(3) }],
  CalendarRoot: [value => h(CalendarRoot, { modelValue: value }, () => h(CalendarGrid)), day(1), day(2)],
  DatePickerRoot: [value => h(DatePickerRoot, { modelValue: value, position: false }, () => [h(DatePickerInput), h(DatePickerTrigger)]), day(1), day(2)],
  FileInputRoot: [value => h(FileInputRoot, { modelValue: value }, () => h(FileInputInput)), [file('wrong.txt')], [file('right.txt')]],
}

async function mount(t, render) {
  const host = document.createElement('div'), errors = []
  document.body.append(host)
  const app = createApp({ render })
  app.config.errorHandler = error => errors.push(String(error))
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  await settle()
  return { host, errors, form: host.querySelector('form') }
}

for (const [name, [render, wrong, right]] of Object.entries(controls)) {
  test(`${name}: a value its owner corrects is a changed value of its field`, async t => {
    const model = shallowRef(wrong), runs = []
    let state
    const { host, errors, form } = await mount(t, () => h(FormRoot, {
      validate: (_values, { trigger }) => { runs.push(trigger); return model.value === right ? {} : { issues: [{ path: 'x', message: 'Wrong.' }] } },
      onSubmit: event => { event.preventDefault() }, onStateChange: next => { state = next },
    }, () => h(FormField, { name: 'x' }, () => [render(model.value), h(FormMessage)])))
    const message = () => host.querySelector('[data-part="message"]')?.textContent ?? ''
    form.requestSubmit(); await settle()
    assert.deepEqual([runs, message(), state.dirty, errors], [['submit'], 'Wrong.', false, []])

    model.value = right; await settle()
    assert.deepEqual([runs, message(), state.dirty, state.fields[0].valid], [['submit', 'input'], '', true, true])
    assert.equal(host.querySelectorAll('[aria-invalid="true"]').length, 0)

    model.value = wrong; await settle()
    assert.deepEqual([state.dirty, runs.length], [false, 2], 'back at its baseline, and accepted since')
    assert.deepEqual(errors, [])
  })
}

test('a value the owner changes with a reset or a new baseline is that baseline, not an edit', async t => {
  const model = ref('first'), form = ref(null), runs = []
  let state, submitted = () => {}
  const { host, form: root } = await mount(t, () => h(FormRoot, {
    ref: form, validateOn: ['input'], validate: () => { runs.push(model.value); return {} },
    onSubmit: event => { event.preventDefault(); submitted(event) }, onReset: () => { model.value = 'blank' }, onStateChange: next => { state = next },
  }, () => h(FormField, { name: 'x' }, () => h(TextField, { modelValue: model.value }))))
  const input = host.querySelector('input')

  model.value = 'edited'; await settle()
  assert.deepEqual([state.dirty, runs], [true, ['edited']])
  form.value.reset(); await settle()
  assert.deepEqual([input.value, state.dirty, runs.length], ['blank', false, 1])

  model.value = 'again'; form.value.reinitialize(); await settle()
  assert.deepEqual([input.value, state.dirty, runs.length], ['again', false, 1])

  submitted = event => { model.value = 'saved'; event.reinitialize() }
  root.requestSubmit(); await settle()
  assert.deepEqual([input.value, state.dirty, state.submission.status], ['saved', false, 'idle'])
  model.value = 'later'; await settle()
  assert.equal(state.dirty, true)
})

test('an edit made while a submission is saved is still unsaved after it', async t => {
  const model = ref('first'), other = ref('other')
  let state, save
  const { form: root } = await mount(t, () => h(FormRoot, {
    onStateChange: next => { state = next },
    onSubmit: async event => { await new Promise(resolve => { save = resolve }); other.value = 'normalized'; event.reinitialize() },
  }, () => [
    h(FormField, { id: 'x', name: 'x' }, () => h(TextField, { modelValue: model.value })),
    h(FormField, { id: 'y', name: 'y' }, () => h(TextField, { modelValue: other.value })),
  ]))
  const dirty = () => Object.fromEntries(state.fields.map(field => [field.id, field.dirty]))
  model.value = 'sent'; other.value = 'sent'; await settle(); root.requestSubmit(); await settle()
  model.value = 'sent and more'; await settle(); save(); await settle()
  assert.deepEqual(dirty(), { x: true, y: false })
  model.value = 'sent'; await settle()
  assert.deepEqual(dirty(), { x: false, y: false })
})

test('the issues prop alone decides about its issues, also after a reset, and repeated ids are fine', async t => {
  const issues = shallowRef([{ path: 'a', message: 'Taken.' }]), form = ref(null), reported = []
  let state, answer
  browserWindow.reportError = error => { reported.push(error.code) }
  t.after(() => { delete browserWindow.reportError })
  const { form: root } = await mount(t, () => h(FormRoot, {
    ref: form, issues: issues.value, onStateChange: next => { state = next }, onSubmit: () => answer,
  }, () => ['a', 'b'].map(name => h(FormField, { id: name, name }, () => h('input')))))
  const shown = () => state.allIssues.map(({ fieldID, message }) => [fieldID, message])
  assert.deepEqual([shown(), state.valid], [[['a', 'Taken.']], false])
  for (const renew of [() => { form.value.reset() }, () => { form.value.reinitialize() }]) {
    renew(); await settle(); assert.deepEqual([shown(), state.valid], [[['a', 'Taken.']], false])
  }
  issues.value = [{ id: 'required', path: 'a', message: 'One.' }, { id: 'required', path: 'b', message: 'Two.' }]; await settle()
  assert.deepEqual(shown(), [['a', 'One.'], ['b', 'Two.']])
  assert.deepEqual(state.allIssues.map(({ id }) => id), ['required', 'required-2'])

  answer = { ok: false, issues: [{ id: 'required', path: 'a', message: 'Three.' }, { id: 'required', path: 'b', message: 'Four.' }] }
  issues.value = []; await settle(); root.requestSubmit(); await settle()
  assert.deepEqual([shown(), state.submission.failure, reported], [[['a', 'Three.'], ['b', 'Four.']], null, []])

  issues.value = [{ path: 'a', message: '' }]; await settle()
  assert.deepEqual([state.allIssues.some(({ message }) => message === 'Some form issues cannot be shown.'), reported.length], [true, 1])
  issues.value = []; await settle()
  assert.equal(state.allIssues.some(({ source }) => source === 'form'), false)
})

test('groups of any number of values are lists in the values of the form', async t => {
  const chosen = shallowRef([]), disabled = ref(false), seen = []
  const { form: root } = await mount(t, () => h(FormRoot, { onSubmit: ({ values }) => { seen.push(values) } }, () => [
    h(FormField, { name: 'boxes', disabled: disabled.value }, () => h(CheckboxGroupRoot, { items: ids, modelValue: chosen.value }, () => ids.map(id => h(CheckboxGroupItem, { value: id })))),
    h(FormField, { name: 'tags' }, () => h(TagsInputRoot, { modelValue: chosen.value }, () => h(TagsInputInput))),
    h(FormField, { name: 'plain' }, () => h(TextField, { modelValue: 'text' })),
  ]))
  for (const value of [[], ['a'], ['a', 'b']]) {
    chosen.value = value; await settle(); root.requestSubmit(); await settle()
    assert.deepEqual([[...seen.at(-1).boxes], [...seen.at(-1).tags], seen.at(-1).plain], [value, value, 'text'])
  }
  disabled.value = true; await settle(); root.requestSubmit(); await settle()
  assert.equal('boxes' in seen.at(-1), false)
})

test('rules written in a template keep the form as it was through the renders of its owner', async t => {
  const tick = ref(0), limit = ref(3), answers = [], sent = []
  let state, wait = false
  const { host, form } = await mount(t, () => h(FormRoot, {
    'data-tick': tick.value, validateOn: ['input'], revalidateOn: ['input'],
    validate: values => {
      if (wait) return new Promise(resolve => { answers.push(resolve) })
      return values.x.length < limit.value ? { issues: [{ path: 'x', message: `At least ${limit.value}.` }] } : {}
    },
    schema: { '~standard': { version: 1, vendor: 'test', validate: value => ({ value: { ...value, limit: limit.value } }) } },
    onSubmit: event => { event.preventDefault(); sent.push(event.values) }, onStateChange: next => { state = next },
  }, () => h(FormField, { name: 'x' }, () => [h('input', { defaultValue: 'ab' }), h(FormMessage)])))
  const input = host.querySelector('input')
  const type = async text => { input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); await settle() }
  form.requestSubmit(); await settle()
  const { validation } = state
  tick.value += 1; await settle()
  assert.equal(state.validation, validation, 'a render alone changes no rule')
  assert.equal(host.querySelector('[data-part="message"]').textContent, 'At least 3.')

  limit.value = 4; await settle(); await type('abc')
  assert.equal(host.querySelector('[data-part="message"]').textContent, 'At least 4.', 'the present rule decides')
  await type('abcd'); wait = true; form.requestSubmit(); tick.value += 1; await settle()
  assert.equal(sent.length, 0); answers[0]({}); await settle()
  assert.deepEqual(sent, [{ x: 'abcd', limit: 4 }], 'a render during the checks does not end the submission')
})

test('a rule that comes or goes starts the checks anew', async t => {
  const strict = ref(true)
  let state
  const { form } = await mount(t, () => h(FormRoot, {
    ...(strict.value ? { validate: () => ({ issues: [{ path: 'x', message: 'Wrong.' }] }) } : {}),
    onSubmit: event => { event.preventDefault() }, onStateChange: next => { state = next },
  }, () => h(FormField, { name: 'x' }, () => h('input'))))
  form.requestSubmit(); await settle()
  assert.equal(state.valid, false)
  strict.value = false; await settle()
  assert.deepEqual([state.valid, state.validation.status], [true, 'idle'])
  strict.value = true; await nextTick(); await settle(); form.requestSubmit(); await settle()
  assert.equal(state.valid, false)
})
