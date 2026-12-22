import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/form-native-reset' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, shallowRef } = await import('vue')
const { CheckboxGroup, Form, FormField, FormFieldGroup, PinInput, Switch, TextField } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
const options = ['a', 'b', 'c'].map(value => ({ value, label: value }))

/** Each way a control can sit in a form, and whether a FormField or a group speaks for it. */
const places = {
  'a plain form': content => h('form', null, h('div', content({ name: 'x' }))),
  'a plain form without names': content => h('form', null, h('div', content({}))),
  'a form field': content => h(Form, null, () => content({}).map((control, index) => h(FormField, { name: `field-${index}` }, () => control))),
  'a field group': content => h(Form, null, () => h(FormFieldGroup, { name: 'group', label: 'Group', modelValue: {} }, () => content({ name: 'x' }))),
}

for (const [place, wrap] of Object.entries(places)) {
  test(`a reset keeps controls and their values together in ${place}`, async t => {
    const bound = shallowRef('one')
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => wrap(attrs => [
      h(CheckboxGroup, { options, label: 'Group', defaultValue: ['b'], ...attrs }),
      h(PinInput, { length: 3, label: 'Code', defaultValue: '12', ...attrs }),
      h(Switch, { label: 'Switch', defaultValue: true, ...attrs }),
      h(TextField, { label: 'Text', class: 'bound', modelValue: bound.value, 'onUpdate:modelValue': value => { bound.value = value }, ...attrs }),
    ]) })
    app.mount(container)
    t.after(() => { app.unmount(); container.remove() })
    await settle()
    const form = container.querySelector('form')
    const text = [...container.querySelectorAll('input')].find(input => input.value === 'one')
    const read = () => ({
      checked: [...container.querySelectorAll('[aria-checked]')].map(node => node.getAttribute('aria-checked')),
      cells: [...container.querySelectorAll('[data-scope="pin-input"][data-part="input"]')].map(input => input.value),
    })
    const initial = read()
    assert.deepEqual(initial, { checked: ['false', 'true', 'false', 'true'], cells: ['1', '2', ''] })

    // The browser empties the cells of a code that never changed.
    form.reset()
    await settle()
    assert.deepEqual(read(), initial)

    container.querySelectorAll('[role="checkbox"]')[2].click()
    container.querySelector('[role="switch"]').click()
    text.value = 'two'
    text.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText' }))
    await settle()
    assert.deepEqual(read().checked, ['false', 'true', 'true', 'false'])

    form.reset()
    await settle()
    assert.deepEqual(read(), initial)
    assert.equal(bound.value, 'two')
    assert.equal(text.value, 'two', 'a bound value stays with its owner')
  })
}
