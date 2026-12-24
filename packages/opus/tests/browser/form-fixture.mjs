// One required Opus control per form, to submit it empty in an English browser while the application speaks Korean.
import {
  AppProvider, Calendar, CascadeSelect, Checkbox, CheckboxGroup, CheckboxTree, Combobox, DateField, DateRangeField, DateTimeField, DateTimeRangeField,
  Editable, EmailField, FileInput, Form, FormField, FormSubmit, Listbox, NumberField, PasswordField, PinInput, QuantityField, RadioGroup, RangeCalendar,
  Rating, SearchField, Select, Switch, TagsInput, TelField, TextField, TimeField, TimeRangeField, Transfer, TreeSelect, URLField, koMessages,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick } from 'vue'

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

let app
let submits = 0
addEventListener('submit', (event) => {
  submits++
  event.preventDefault()
})

window.opusForm = {
  controls: Object.keys(controls),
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
      shown: form.querySelector('.opus-form-field__error')?.textContent.trim() ?? '',
      native: [...form.elements].find(element => element.willValidate && !element.validity.valid)?.validationMessage ?? '',
      focused: document.activeElement !== document.body && document.activeElement.type !== 'submit' && form.contains(document.activeElement),
    }
  },
}
