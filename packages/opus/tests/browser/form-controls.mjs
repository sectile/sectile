// Every exported control that takes part in a form: the component, and what it needs to be drawn. A control that looks
// different in another variant has one entry for each. tests/form.control-list.test.mjs compares the components with the
// published types, so that a new control cannot be left out.
import {
  Calendar, CascadeSelect, Checkbox, CheckboxGroup, CheckboxTree, ColorPicker, Combobox, DateField, DateRangeField, DateTimeField,
  DateTimeRangeField, Editable, EmailField, FileInput, Listbox, MultiThumbSlider, NumberField, PasswordField, PinInput, QuantityField, RadioGroup,
  RangeCalendar, Rating, SearchField, Select, Slider, SpinButton, Switch, TagsInput, TelField, TextField, TimeField, TimeRangeField, Transfer,
  TreeSelect, URLField,
} from '@sectile/opus'

const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: null }]
const lists = { sourceID: 'l', targetID: 'r', nodes: [{ id: 'l', parentID: null }, { id: 'r', parentID: null }, { id: 'z', parentID: 'l' }] }

/** Controls that are a field with a frame, which has a line or is filled. */
export const fields = [
  'text', 'multiline', 'password', 'email', 'url', 'tel', 'search', 'number', 'quantity', 'pin', 'tags', 'select', 'combobox', 'tree-select',
  'cascade-select', 'date', 'date-range', 'date-time', 'date-time-range', 'time', 'time-range', 'spin',
]

/** Controls that can be empty, so that a form can require a value of them. */
export const controls = {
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
  'radio-group-segmented': [RadioGroup, { options, variant: 'segmented' }],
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
  'file-card': [FileInput, { variant: 'card' }],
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
}

/** Controls that always have a value, which only the rules of the application can refuse. */
export const filled = {
  'color': [ColorPicker],
  'slider': [Slider],
  'multi-thumb-slider': [MultiThumbSlider, { thumbs: ['a', 'b'], min: '0', max: '9', step: '1', defaultValue: ['1', '2'] }],
  'spin': [SpinButton, { min: '0', max: '9', defaultValue: '1' }],
}
