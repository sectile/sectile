import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/form-required-messages' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLFormElement: window.HTMLFormElement, HTMLFieldSetElement: window.HTMLFieldSetElement,
  SVGElement: window.SVGElement, FormData: window.FormData, Event: window.Event, KeyboardEvent: window.KeyboardEvent, getComputedStyle: window.getComputedStyle.bind(window),
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, IntersectionObserver: window.IntersectionObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
const { createApp, h, ref } = await import('vue')
const O = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const options = ['a', 'b'].map(value => ({ value, label: value }))
const nodes = ['a', 'b'].map(id => ({ id, parentID: null, label: id }))
const lists = [{ id: 'from', parentID: null, label: 'From' }, { id: 'to', parentID: null, label: 'To' }, { id: 'a', parentID: 'from', label: 'A' }]

const texts = {
  value: ['Enter a value.', '값을 입력하세요.'],
  code: ['Enter the full verification code.', '확인 코드의 모든 자리를 입력하세요.'],
  check: ['This option is required.', '반드시 선택해야 하는 항목입니다.'],
  choice: ['Select an item.', '항목을 선택하세요.'],
  choices: ['Select at least one item.', '항목을 하나 이상 선택하세요.'],
  file: ['Choose a file.', '파일을 선택하세요.'],
  date: ['Choose a date.', '날짜를 선택하세요.'],
  time: ['Choose a time.', '시간을 선택하세요.'],
  dateTime: ['Choose a date and a time.', '날짜와 시간을 선택하세요.'],
  range: ['Choose both the start and the end.', '시작과 종료를 모두 선택하세요.'],
  native: ['This field is required.', '필수 항목입니다.'],
}
/** Every control that can be empty, with the text it owes its FormField. */
const controls = {
  text: ['value', O.TextField],
  multiline: ['value', O.TextField, { multiline: true }],
  password: ['value', O.PasswordField, { autocomplete: 'new-password' }],
  email: ['value', O.EmailField],
  url: ['value', O.URLField],
  tel: ['value', O.TelField],
  search: ['value', O.SearchField],
  editable: ['value', O.Editable],
  number: ['value', O.NumberField],
  quantity: ['value', O.QuantityField, { unit: 'metre' }],
  pin: ['code', O.PinInput, { length: 4 }],
  checkbox: ['check', O.Checkbox],
  switch: ['check', O.Switch],
  radioGroup: ['choice', O.RadioGroup, { options }],
  rating: ['choice', O.Rating, { options }],
  listbox: ['choice', O.Listbox, { options }],
  listboxMultiple: ['choices', O.Listbox, { options, selectionMode: 'multiple' }],
  checkboxGroup: ['choices', O.CheckboxGroup, { options }],
  checkboxTree: ['choices', O.CheckboxTree, { nodes }],
  select: ['choice', O.Select, { options }],
  combobox: ['choice', O.Combobox, { options }],
  treeSelect: ['choice', O.TreeSelect, { nodes }],
  cascadeSelect: ['choice', O.CascadeSelect, { nodes }],
  cascadeList: ['choice', O.CascadeSelect, { nodes, inline: true }],
  transfer: ['choices', O.Transfer, { nodes: lists, sourceId: 'from', targetId: 'to' }],
  file: ['file', O.FileInput],
  date: ['date', O.DateField],
  month: ['date', O.DateField, { granularity: 'month' }],
  calendar: ['date', O.Calendar],
  time: ['time', O.TimeField],
  inlineTime: ['time', O.TimeField, { inline: true }],
  dateTime: ['dateTime', O.DateTimeField],
  dateRange: ['range', O.DateRangeField],
  rangeCalendar: ['range', O.RangeCalendar],
  timeRange: ['range', O.TimeRangeField],
  dateTimeRange: ['range', O.DateTimeRangeField],
  native: ['native', 'input'],
}

function mount(t, render, messages) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(O.AppProvider, messages ? { messages } : {}, render) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}
const eachField = (container, read) => Object.fromEntries([...container.querySelectorAll('[data-field]')]
  .map(field => [field.dataset.field, read(field)]))
const shown = container => eachField(container, field => field.querySelector('.opus-form-field__error').textContent.trim())
/** What a control and its parts say about their value to assistive technology. */
const announced = container => eachField(container, field =>
  [...new Set([...field.querySelectorAll('[aria-invalid]')].map(part => part.getAttribute('aria-invalid')))].join())

for (const [index, [language, messages]] of [['English', undefined], ['Korean', O.koMessages]].entries()) {
  test(`every empty required control explains itself in ${language}`, async t => {
    const container = mount(t, () => h(O.Form, null, () => Object.entries(controls).map(([name, [, component, props]]) =>
      h(O.FormField, { name, label: name, required: true, 'data-field': name }, () => h(component, props)))), messages)
    await settle()
    container.querySelector('form').requestSubmit()
    await settle()
    assert.deepEqual(shown(container), Object.fromEntries(Object.entries(controls).map(([name, [text]]) => [name, texts[text][index]])))
    assert.deepEqual(announced(container), Object.fromEntries(Object.keys(controls).map(name => [name, 'true'])))
  })
}

test('a code that is not complete leads to its first empty cell, and a shorter one is told to its owner', async t => {
  const code = ref('12345'), length = ref(4), readonly = ref(false)
  const container = mount(t, () => h(O.Form, null, () => h(O.FormField, { name: 'code', label: 'Code', required: true }, () =>
    h(O.PinInput, { length: length.value, readonly: readonly.value, modelValue: code.value, 'onUpdate:modelValue': value => { code.value = value } }))))
  await settle()
  assert.equal(code.value, '1234')
  readonly.value = true; length.value = 3; await settle()
  assert.equal(code.value, '123', 'a rule of the application holds for a code that nobody can edit now')
  readonly.value = false; code.value = '1'; await settle()
  container.querySelector('form').requestSubmit(); await settle()
  const cells = [...container.querySelectorAll('[data-scope="pin-input"][data-part="input"]')]
  assert.equal(cells.indexOf(document.activeElement), 1)
})

test('text constraints name their limit, and a pattern adds the title of the input', async t => {
  const constrained = {
    text: [O.TextField, { defaultValue: 'x', pattern: '[0-9]+', title: '숫자 네 자리' }, '요청한 형식과 맞지 않습니다. 숫자 네 자리'],
    search: [O.SearchField, { defaultValue: 'x', pattern: '[0-9]+' }, '요청한 형식과 맞지 않습니다.'],
    native: ['input', { value: 'x', type: 'email' }, '이메일 주소 형식으로 입력하세요. 예: name@example.com'],
    own: ['input', { required: true, onVnodeMounted: ({ el }) => el.setCustomValidity('앱이 정한 문구') }, '앱이 정한 문구'],
  }
  const container = mount(t, () => h(O.Form, null, () => Object.entries(constrained).map(([name, [component, props]]) =>
    h(O.FormField, { name, label: name, 'data-field': name }, () => h(component, props)))), O.koMessages)
  await settle()
  container.querySelector('form').requestSubmit()
  await settle()
  assert.deepEqual(shown(container), Object.fromEntries(Object.entries(constrained).map(([name, [, , text]]) => [name, text])))
})

test('a FormField takes messages of the application for a native input', async t => {
  const container = mount(t, () => h(O.Form, null, () =>
    h(O.FormField, { name: 'x', required: true, 'data-field': 'x', messages: issue => `app ${issue}` }, () => h('input'))))
  await settle()
  container.querySelector('form').requestSubmit()
  await settle()
  assert.deepEqual(shown(container), { x: 'app missing' })
})
