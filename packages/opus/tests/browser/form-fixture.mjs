// One Opus control per form, to submit it empty or with a text in an English browser while the application speaks Korean.
import {
  AppProvider, Calendar, CascadeSelect, Checkbox, CheckboxGroup, CheckboxTree, ColorPicker, Combobox, DateField, DateRangeField, DateTimeField,
  DateTimeRangeField, Editable, EmailField, FileInput, Form, FormField, FormSubmit, Listbox, NumberField, PasswordField, PinInput, QuantityField,
  RadioGroup, RangeCalendar, Rating, SearchField, Select, SpinButton, Switch, TagsInput, TelField, TextField, TimeField, TimeRangeField, Transfer,
  TreeSelect, URLField, koMessages,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'

const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: null }]
const lists = { sourceID: 'l', targetID: 'r', nodes: [{ id: 'l', parentID: null }, { id: 'r', parentID: null }, { id: 'z', parentID: 'l' }] }

const controls = {
  'text': [TextField],
  'multiline': [TextField, { multiline: true }],
  'password': [PasswordField, { autocomplete: 'new-password' }],
  'email': [EmailField],
  'url': [URLField],
  'tel': [TelField],
  'search': [SearchField],
  'editable': [Editable],
  'number': [NumberField],
  'quantity': [QuantityField, { unit: 'metre' }],
  'pin': [PinInput, { length: 4 }],
  'tags': [TagsInput],
  'checkbox': [Checkbox],
  'switch': [Switch],
  'radio-group': [RadioGroup, { options }],
  'rating': [Rating, { options }],
  'listbox': [Listbox, { options }],
  'listbox-multiple': [Listbox, { options, selectionMode: 'multiple' }],
  'checkbox-group': [CheckboxGroup, { options }],
  'checkbox-tree': [CheckboxTree, { nodes }],
  'select': [Select, { options }],
  'combobox': [Combobox, { options }],
  'tree-select': [TreeSelect, { nodes }],
  'cascade-select': [CascadeSelect, { nodes }],
  'cascade-list': [CascadeSelect, { nodes, inline: true }],
  'transfer': [Transfer, lists],
  'file': [FileInput],
  'date': [DateField, { picker: true }],
  'date-range': [DateRangeField, { picker: true }],
  'date-time': [DateTimeField],
  'date-time-range': [DateTimeRangeField],
  'time': [TimeField],
  'time-list': [TimeField, { inline: true }],
  'time-range': [TimeRangeField],
  'date-time-range-summary': [DateTimeRangeField, { inputLayout: 'summary', picker: true }],
  'calendar': [Calendar],
  'calendar-weeks': [Calendar, { granularity: 'week' }],
  'calendar-months': [Calendar, { granularity: 'month' }],
  'range-calendar': [RangeCalendar],
  'range-calendar-weeks': [RangeCalendar, { granularity: 'week' }],
  'range-calendar-years': [RangeCalendar, { granularity: 'year' }],
  'native': ['input'],
}

/** Controls that hold a typed text until it is settled, and the value they start from. */
const typed = {
  'tel': [TelField],
  'number': [NumberField],
  'quantity': [QuantityField, { unit: 'metre' }],
  'price': [NumberField, { format: { style: 'currency', currency: 'KRW' } }],
  'weight': [QuantityField, { unit: 'kilogram', format: { locale: 'de-DE', minimumFractionDigits: 2 } }],
  'spin': [SpinButton, { min: 0, max: 100 }, '0'],
  'color': [ColorPicker, {}, '#000000'],
  'date': [DateField, { picker: true }],
  'time': [TimeField],
  'date-time': [DateTimeField],
  'date-range': [DateRangeField, { picker: true }],
  'time-range': [TimeRangeField, { precision: 'minute' }],
  'date-time-range': [DateTimeRangeField],
}

let app
let submits = 0
let sent
addEventListener('submit', (event) => {
  // A Form that refuses the submission prevents it as well.
  if (event.defaultPrevented) return
  submits++
  sent = [...new FormData(event.target).values()]
  event.preventDefault()
})

window.opusForm = {
  controls: Object.keys(controls),
  typed: Object.keys(typed),
  /** Shows a control that takes typed text, optional, with a value of its own or one the application owns. */
  async mountTyped(name, plain, owned) {
    app?.unmount()
    submits = 0
    sent = undefined
    const [component, props, initial = null] = typed[name], value = shallowRef(initial)
    const model = () => owned ? { 'modelValue': value.value, 'onUpdate:modelValue': (next) => { value.value = next } } : initial === null ? {} : { defaultValue: initial }
    const content = () => plain
      ? h('form', null, [h(component, { ...props, ...model(), name: 'x', 'aria-label': 'Label' })])
      : h(Form, null, () => h(FormField, { name: 'x', label: 'Label' }, () => h(component, { ...props, ...model() })))
    app = createApp({ render: () => h(AppProvider, { messages: koMessages, locale: 'ko-KR' }, content) })
    app.mount('#app')
    await nextTick()
    document.querySelector('form input:not([type="hidden"], [type="range"])').focus()
  },
  /** Shows numbers in a format, two of them under one name, and lists what the inputs report. */
  async mountNumbers() {
    app?.unmount()
    const events = window.opusForm.events = [], price = { style: 'currency', currency: 'KRW' }
    const report = { onInput: event => events.push(`input ${event.target.value}`), onChange: event => events.push(`change ${event.target.value}`) }
    app = createApp({ render: () => h(AppProvider, { locale: 'ko-KR' }, () => h('form', report, [
      h('button', { type: 'button' }, 'Before'),
      ...['1234567', '1000'].map((defaultValue, index) => h(NumberField, {
        defaultValue, 'name': 'price', 'format': price, 'aria-label': `Price ${index + 1}`, 'onUpdate:modelValue': value => events.push(`value ${value}`),
      })),
      h(QuantityField, { name: 'weight', unit: 'kilogram', label: 'Weight', format: { locale: 'de-DE', minimumFractionDigits: 2 }, defaultValue: { value: '1234.5', unit: 'kilogram' } }),
      h(NumberField, { 'defaultValue': '5000', 'name': 'fixed', 'format': price, 'readonly': true, 'aria-label': 'Fixed' }),
      h('button', { type: 'button' }, 'After'),
    ])) })
    app.mount('#app')
    await nextTick()
  },
  /** Submits while the text is still being typed, as a shortcut of the application does. */
  submit: () => document.querySelector('form').requestSubmit(),
  /** Shows a control in a form of Opus with a FormField, or in a plain form. */
  async mount(name, plain) {
    app?.unmount()
    submits = 0
    const [component, props] = controls[name]
    const content = () => plain
      ? h('form', null, [h(component, { ...props, name: 'x', required: true, 'aria-label': 'Label' }), h('button', 'Submit')])
      : h(Form, null, () => [h(FormField, { name: 'x', label: 'Label', required: true }, () => h(component, props)), h(FormSubmit, null, () => 'Submit')])
    app = createApp({ render: () => h(AppProvider, { messages: koMessages, locale: 'ko-KR' }, content) })
    app.mount('#app')
    await nextTick()
  },
  read() {
    const form = document.querySelector('form')
    return {
      submits,
      sent,
      shown: form.querySelector('.opus-form-field__error')?.textContent.trim() ?? '',
      native: [...form.elements].find(element => element.willValidate && !element.validity.valid)?.validationMessage ?? '',
      focused: document.activeElement !== document.body && document.activeElement.type !== 'submit' && form.contains(document.activeElement),
    }
  },
}
