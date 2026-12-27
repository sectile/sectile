// Controls of Opus between two buttons of the page, to see what one key or press does and who holds the focus.
import {
  Accordion, AppProvider, Carousel, CascadeSelect, CheckboxGroup, CheckboxTree, ColorPicker, ColorPickerCoordinateInput, ColorPickerNativeInput, Editable, Feed, FeedItem, FeedLoadEarlier, Grid, GridCell, GridRow, Listbox,
  Menu, MultiThumbSlider, NumberField, PinInput, QuantityField, RadioGroup, Select, Slider, SpinButton, TabularEditTrigger, Tabs, TagsInput, ToggleGroup,
  TreeGrid, TreeGridCell, TreeGridDisclosure, TreeGridEditor, TreeGridRow, TreeSelect, TreeView, WindowSplitter,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowReactive, shallowRef } from 'vue'

const options = ['a', 'b', 'c'].map(value => ({ value, label: `Option ${value}` }))
const nodes = options.map(({ value, label }) => ({ id: value, label, parentID: null }))
const slots = { panel: ({ item }) => `Text of ${item.label}` }

/** Each control with its properties, and whether its value is a list. */
const choices = {
  'accordion': [Accordion, { items: options }, false],
  'tabs': [Tabs, { items: options }, false],
  'toggle-group': [ToggleGroup, { options }, false],
  'toggle-group-multiple': [ToggleGroup, { options, selectionMode: 'multiple' }, true],
  'radio-group': [RadioGroup, { options }, false],
  'radio-group-segmented': [RadioGroup, { options, variant: 'segmented' }, false],
  'listbox': [Listbox, { options }, false],
  'listbox-multiple': [Listbox, { options, selectionMode: 'multiple' }, true],
  'checkbox-group': [CheckboxGroup, { options }, true],
}
const popups = {
  'select': [Select, { options }],
  'cascade-select': [CascadeSelect, { nodes }],
}

const files = [
  { id: 'docs', parentID: null, label: 'Documents' }, { id: 'guide', parentID: 'docs', label: 'Guide' }, { id: 'tour', parentID: 'docs', label: 'Tour' },
  { id: 'music', parentID: null, label: 'Music' },
]
/** What the page keeps for a control, and the properties it gives by itself. */
const kept = shallowReactive({})
const props = shallowRef({})
const model = (name, event = `onUpdate:${name}`) => ({
  [name]: kept[name], [event]: (next) => { kept[name] = next; changes.push([name, next]) },
})
const names = shallowReactive({}), news = ['third', 'fourth']
/** A form with a button that resets it and one that reads what it would send. */
const inForm = (name, control) => h('form', null, [
  control,
  h('button', { type: 'reset' }, 'Reset'),
  h('button', { type: 'button', onClick: ({ target }) => { changes.push([name, new FormData(target.form).get(name)]) } }, 'Read'),
])
/** A code of digits. The page can clear a full one, or go on to something else. */
const pin = given => h(PinInput, {
  label: 'Code', name: 'code', length: 4, accept: character => /^\d$/u.test(character),
  onComplete: (code) => {
    changes.push(['complete', code])
    if (props.value.then === 'clear') kept.modelValue = ''
    if (props.value.then === 'leave') document.querySelector('#after').focus()
  },
  ...given,
})
const lengths = { label: 'Length', name: 'length', unit: 'metre', unitSystem: 'metric', displayUnits: ['centimetre', 'metre'] }
const places = ['Oslo', 'New Haven', 'New York', 'Save as', 'Saved', '1 day', '10 days', '11 days', 'École']
  .map((label, index) => ({ id: `place-${index}`, value: `place-${index}`, label, parentID: null }))
const controls = {
  'native-by-name': () => h('select', { 'size': 6, 'aria-label': 'Places', ...props.value }, places.map(({ label }) => h('option', label))),
  'listbox-by-name': () => h(Listbox, { options: places, label: 'Places', ...props.value }),
  'select-by-name': () => h(Select, { options: places, label: 'Places', ...props.value }),
  'tree-view-by-name': () => h(TreeView, { nodes: places, label: 'Places', ...props.value }),
  'checkbox-tree-by-name': () => h(CheckboxTree, { nodes: places, label: 'Places', ...props.value }),
  'menu-by-name': () => h(Menu, { items: places, label: 'Places', ...props.value }),
  'carousel': () => h(Carousel, {
    slides: ['one', 'two', 'three'], label: 'Photos', indicators: true, wrap: false, ...model('modelValue'), ...props.value,
  }, { slide: ({ slide }) => [h('span', `Photo ${slide.id}`), h('input', { 'aria-label': `Note ${slide.id}` })] }),
  'tags-input': () => h(TagsInput, { label: 'Skills', ...model('modelValue'), ...model('inputValue'), ...props.value }),
  'editable': () => h(Editable, {
    label: 'Title', submitOnBlur: true, showActions: true, validate: text => text.length > 1, ...model('modelValue'), ...props.value,
  }),
  'slider': () => h(Slider, { label: 'Volume', step: 5, ...model('modelValue'), ...props.value }),
  // The slider keeps its own value here, and the browser resets the form.
  'slider-form': () => inForm('volume', h(Slider, { label: 'Volume', name: 'volume', step: 5, defaultValue: 30 })),
  'number-field': () => inForm('price', h(NumberField, {
    'aria-label': 'Price', 'name': 'price', 'clearable': true, ...model('modelValue'), ...props.value,
  })),
  'quantity-field': () => inForm('length', h(QuantityField, { ...lengths, ...model('modelValue'), ...model('displayUnit'), ...props.value })),
  // The field keeps its own amount and unit here.
  'quantity-form': () => inForm('length', h(QuantityField, { ...lengths, defaultValue: { value: '1', unit: 'metre' } })),
  'pin-input': () => [pin({ ...model('modelValue'), length: props.value.length ?? 4 }), h('input', { 'aria-label': 'Note' })],
  // The code belongs to the control here.
  'pin-form': () => inForm('code', pin({ defaultValue: '12' })),
  // Narrow enough for a pointer to leave it on every side and still be on the page.
  'color-picker': () => h(ColorPicker, { label: 'Accent', style: 'width: 300px; margin: 100px', ...model('modelValue'), ...props.value }),
  'color-parts': () => h(ColorPicker, { label: 'Accent', allowAlpha: true, ...model('modelValue'), ...props.value }, () => [
    h(ColorPickerNativeInput, { 'aria-label': 'Swatch' }), h(ColorPickerCoordinateInput, { format: 'oklch', coordinate: 'lightness' }),
    h(ColorPickerCoordinateInput, { format: 'oklch', coordinate: 'chroma' }),
  ]),
  // The color belongs to the control here.
  'color-form': () => inForm('accent', h(ColorPicker, { label: 'Accent', name: 'accent', defaultValue: '#336699', defaultFormat: 'hsl' })),
  'multi-thumb-slider': () => h(MultiThumbSlider, {
    thumbs: ['low', 'high'], getThumbLabel: id => id, step: 5, ...model('modelValue'), ...props.value,
  }),
  'window-splitter': () => h(WindowSplitter, { label: 'Panels', style: 'height: 500px', ...model('modelValue'), ...props.value }, {
    before: () => 'First', after: () => 'Second',
  }),
  'spin-button': () => h(SpinButton, { label: 'Guests', min: 0, max: 10, ...model('modelValue'), ...props.value }),
  'tree-grid': () => h(TreeGrid, {
    'rows': files.map(({ id, parentID }) => ({ id, parentID, cells: [`${id}:name`, `${id}:note`] })), 'label': 'Files',
    'getCellValue': id => names[id.split(':')[0]], 'setCellValue': (id, text) => { names[id.split(':')[0]] = text; changes.push(['text', text]) },
    ...model('highlightedValue'), ...model('editMode'), ...model('expandedValues'), ...props.value,
  }, ({ rows }) => rows.map(({ id, expandable }) => h(TreeGridRow, { key: id, value: id }, () => [
    h(TreeGridCell, { value: `${id}:name` }, () => [
      expandable && h(TreeGridDisclosure, { 'as': 'button', 'type': 'button', 'for': id, 'aria-label': `Open ${id}` }, () => '>'),
      h(TabularEditTrigger, { 'aria-label': `Rename ${id}`, 'onClick': () => { kept.highlightedValue = `${id}:name`; kept.editMode = 'editing' } }, () => names[id]),
      h(TreeGridEditor, { for: `${id}:name`, label: `New name of ${id}`, required: true }),
    ]),
    h(TreeGridCell, { value: `${id}:note` }, () => [
      h('span', `Note ${id}`), h('button', { 'type': 'button', 'aria-label': `Mark ${id}`, 'onClick': () => { changes.push(['mark', id]) } }, 'Mark'),
    ]),
  ]))),
  'grid': () => h(Grid, { rows: [['a', 'b'], ['c', 'd']], label: 'Letters', ...model('highlightedValue'), ...model('modelValue'), ...props.value }, () =>
    [['a', 'b'], ['c', 'd']].map(row => h(GridRow, null, () => row.map(value => h(GridCell, { value }, () => `Letter ${value}`))))),
  'tree-view': () => h(TreeView, { nodes: files, label: 'Files', ...model('expandedValues'), ...model('modelValue'), ...props.value }),
  'checkbox-tree': () => h(CheckboxTree, { nodes: files, label: 'Files', ...model('expandedValues'), ...model('modelValue'), ...props.value }),
  'tree-select': () => h(TreeSelect, { nodes: files, label: 'File', ...model('modelValue'), ...props.value }),
  'feed': () => h(Feed, {
    'label': 'News', 'start': 2, 'total': 6, 'items': news, ...props.value,
    'onRequestWindow': request => changes.push(['request', request.direction, request.anchor]),
    'onUpdate:highlightedValue': next => changes.push(['highlight', next]),
  }, () => [
    h(FeedLoadEarlier, null, () => 'Earlier'),
    (props.value.items ?? news).map(id => h(FeedItem, { 'key': id, 'value': id, 'aria-label': id }, () => [h('span', `Text ${id}`), h('button', { type: 'button' }, `Like ${id}`)])),
  ]),
}

let app
const value = shallowRef(), changes = []
/** What the page does with its focus when a value changes. */
let answer = () => {}

async function show(control) {
  app?.unmount()
  changes.length = 0
  app = createApp({ render: () => h(AppProvider, null, () => [
    h('button', { id: 'before' }, 'Before'), h('div', { id: 'subject' }, [control()]), h('button', { id: 'after' }, 'After'),
  ]) })
  app.mount('#app')
  await nextTick()
}

window.opusControls = {
  choices: Object.keys(choices),
  popups: Object.keys(popups),
  isList: name => choices[name][2],
  /** Shows a choice control whose value belongs to the page. */
  async mount(name, initial, leaves = false) {
    const [component, props] = choices[name] ?? popups[name]
    value.value = initial
    answer = leaves ? () => document.querySelector('#after').focus() : () => {}
    await show(() => h(component, {
      ...props, 'label': 'Subject', 'modelValue': value.value,
      'onUpdate:modelValue': (next) => { changes.push(next); value.value = next; answer() },
    }, name === 'accordion' || name === 'tabs' ? slots : undefined))
  },
  async set(next) { value.value = next; await nextTick() },
  /** Shows a control with the values the page keeps for it. */
  async show(name, values = {}) {
    for (const key of Object.keys(kept)) delete kept[key]
    Object.assign(kept, values)
    Object.assign(names, Object.fromEntries(files.map(({ id, label }) => [id, label])))
    props.value = {}
    await show(controls[name])
  },
  /** The page changes values it keeps, or gives other properties. */
  async change(values, given) {
    Object.assign(kept, values)
    if (given !== undefined) props.value = given
    await nextTick()
  },
  /** Fills the cells of a code one by one as a password manager does, in the order of their numbers. */
  fill(cells) {
    const inputs = document.querySelectorAll('#subject [data-scope="pin-input"][data-part="input"]')
    for (const number of cells) {
      const input = inputs[number - 1]
      input.focus()
      input.value = String(number)
      input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    }
  },
  /** What a person meets: the values, what the control reported, and the element that takes the keys, with the caret in its text. */
  state() {
    const active = document.activeElement, { value: text, selectionStart: caret } = active
    return {
      /** The cells of a code, and the character of one that typing takes the place of. */
      code: [...document.querySelectorAll('#subject [data-scope="pin-input"][data-part="input"]')].map(cell => cell.value || '_').join(''),
      /** The values of all inputs of a color picker. */
      color: [...document.querySelectorAll('#subject [data-scope="color-picker"] input, #subject input[data-scope="color-picker"]')].map(input => input.value).join(' '),
      /** The item where a typed name led. */
      place: document.querySelector('#subject select[size]')?.selectedOptions[0]?.text
        ?? document.querySelector('[data-part="item"][data-highlighted]')?.innerText.trim(),
      selected: active.localName === 'input' ? text.slice(caret, active.selectionEnd) : null,
      ...kept, names: { ...names }, changes: changes.splice(0),
      shown: [...document.querySelectorAll('#subject [aria-valuenow]')].map(control => control.getAttribute('aria-valuenow')),
      line: document.querySelector('#subject [role="separator"]')?.getAttribute('aria-orientation'),
      /** The text of the first input, and the last word of the first list beside it, such as a unit. */
      text: document.querySelector('#subject input')?.value,
      unit: document.querySelector('#subject [aria-haspopup]')?.innerText.trim().split(/\s+/u).at(-1),
      caret: active.localName === 'input' ? `${text.slice(0, caret)}|${text.slice(caret)}` : null,
      focus: active.id === 'before' || active.id === 'after' ? active.id : active === document.body ? 'nowhere'
        : `${active.getAttribute('role') ?? (active.localName === 'input' ? 'textbox' : active.localName)} ${active.getAttribute('aria-label') ?? active.innerText.trim().replace(/\s+/gu, ' ')}`.trim(),
    }
  },
  read() {
    const subject = document.querySelector('#subject'), active = document.activeElement
    const chosen = subject.querySelectorAll('[aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], [aria-expanded="true"]')
    const named = active.getAttribute('aria-activedescendant')
    return {
      value: value.value,
      changes: [...changes],
      chosen: [...new Set([...chosen].map(item => (item.textContent.trim() || item.closest('label')?.textContent.trim())))],
      focus: active.id === 'before' || active.id === 'after' ? active.id : !subject.contains(active) ? 'elsewhere'
        : (named === null ? active : document.getElementById(named) ?? active.querySelector('[data-highlighted]'))?.textContent.trim()
          || active.closest('label')?.textContent.trim() || active.localName,
    }
  },
}
