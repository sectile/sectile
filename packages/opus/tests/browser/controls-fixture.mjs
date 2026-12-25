// Controls of Opus between two buttons of the page, to see what one key or press does and who holds the focus.
import { Accordion, AppProvider, CascadeSelect, CheckboxGroup, Listbox, RadioGroup, Select, Tabs, ToggleGroup } from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'

const options = ['a', 'b', 'c'].map(value => ({ value, label: `Option ${value}` }))
const nodes = options.map(({ value, label }) => ({ id: value, label, parentID: null }))
const slots = { panel: ({ item }) => `Text of ${item.label}` }

/** Each control with its properties, and whether its value is a list. */
const choices = {
  'accordion': [Accordion, { items: options }, false],
  'tabs': [Tabs, { items: options }, false],
  'toggle-group': [ToggleGroup, { options }, true],
  'toggle-group-multiple': [ToggleGroup, { options, multiple: true }, true],
  'radio-group': [RadioGroup, { options }, false],
  'listbox': [Listbox, { options }, false],
  'listbox-multiple': [Listbox, { options, selectionMode: 'multiple' }, true],
  'checkbox-group': [CheckboxGroup, { options }, true],
}
const popups = {
  'select': [Select, { options }],
  'cascade-select': [CascadeSelect, { nodes }],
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
