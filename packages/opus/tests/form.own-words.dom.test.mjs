/* The name and the description that a page gives to a control itself, alone and beside those of a form field. */
import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/form-own-words' })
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
const { createApp, h, shallowRef } = await import('vue')
const { Checkbox, FileUpload, FileUploadQueue, Form, FormControl, FormField, NumberField, TreeSelect } = await import('@sectile/opus')
const { controls, filled } = await import('./browser/form-controls.mjs')

const settle = () => new Promise(resolve => setTimeout(resolve, 20))

async function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.config.warnHandler = () => {}
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return container
}

const says = (element, attribute, word) => (element.getAttribute(attribute) ?? '').split(' ').includes(word)
const saying = (container, attribute, word) => [...container.querySelectorAll(`[${attribute}]`)].filter(element => says(element, attribute, word))
/** A name or a description on an element without a role is not read. */
const spoken = element => element.hasAttribute('role') || element.matches('input, button, select, textarea, fieldset')
const inField = control => () => h(Form, null, () => h(FormField, { id: 'field', name: 'value', label: 'Label', description: 'Help' }, control))

test('a control says its own name and description on an element that a reader reads', async t => {
  for (const [name, [component, props = {}]] of Object.entries({ ...controls, ...filled })) {
    await t.test(name, async t => {
      const container = await mount(t, () => h(component, { ...props, 'aria-label': 'Own', 'aria-describedby': 'hint' }))
      for (const [attribute, word] of [['aria-label', 'Own'], ['aria-describedby', 'hint']]) {
        const elements = saying(container, attribute, word)
        assert.ok(elements.length > 0, `${attribute} is lost`)
        assert.deepEqual(elements.filter(element => !spoken(element)).map(element => element.outerHTML.slice(0, 120)), [])
      }
    })
  }
})

test('a description of its own never hides what the field says of a control', async t => {
  for (const [name, [component, props = {}]] of Object.entries({ ...controls, ...filled })) {
    await t.test(name, async t => {
      const container = await mount(t, inField(() => h(component, { ...props, 'aria-describedby': 'hint' })))
      const own = saying(container, 'aria-describedby', 'hint')
      assert.ok(own.length > 0, 'its own description is lost')
      for (const word of ['field-description', 'field-message']) {
        assert.ok(own.some(element => says(element, 'aria-describedby', word) || saying(element, 'aria-describedby', word).length > 0), `${word} is lost`)
      }
    })
  }
})

test('an upload and an input of the page keep their own description beside that of the field', async t => {
  const adapter = { upload: async () => {} }
  for (const [name, control] of Object.entries({
    'an upload': () => h(FileUpload, { adapter, 'aria-describedby': 'hint' }),
    'a queue of uploads': () => h(FileUploadQueue, { adapter, 'items': [], 'aria-describedby': 'hint' }),
    'a form control': () => h(FormControl, { 'aria-describedby': 'hint' }, () => h('input')),
    'the input in a form control': () => h(FormControl, null, () => h('input', { 'aria-describedby': 'hint' })),
  })) {
    const [element] = saying(await mount(t, inField(control)), 'aria-describedby', 'hint')
    assert.equal(element?.getAttribute('aria-describedby'), 'hint field-description field-message', name)
  }
})

test('the unit of a number and the description of a checkbox stand beside the message of the field', async t => {
  const number = await mount(t, inField(() => h(NumberField, { unit: 'kg' })))
  const input = number.querySelector('input')
  assert.ok(says(input, 'aria-describedby', 'field-message'))
  assert.equal(input.getAttribute('aria-describedby').split(' ').map(id => number.ownerDocument.getElementById(id)?.textContent).includes('kg'), true)
  const checkbox = await mount(t, inField(() => h(Checkbox, { label: 'News', description: 'Once a week' })))
  assert.ok(says(checkbox.querySelector('[role="checkbox"]'), 'aria-describedby', 'field-message'))
})

test('a TreeSelect shows the name of its choice, and the text of the search only while a person searches', async t => {
  const nodes = [{ id: 'team', parentID: null, label: 'Design' }, { id: 'brand', parentID: 'team', label: 'Brand' }]
  const value = shallowRef([])
  const container = await mount(t, () => h(TreeSelect, { nodes, 'modelValue': value.value, 'onUpdate:modelValue': next => { value.value = next }, 'placeholder': 'Choose', 'portal': false }))
  const input = container.querySelector('input'), shown = container.querySelector('[data-part="value"]')
  assert.deepEqual([shown.hidden, input.placeholder, input.hasAttribute('aria-describedby')], [true, 'Choose', false])
  value.value = ['brand']; await settle()
  assert.deepEqual([shown.hidden, shown.textContent, input.placeholder], [false, 'Brand', 'Brand'])
  assert.equal(input.getAttribute('aria-describedby'), shown.id)
  input.focus(); await settle()
  assert.equal(shown.hidden, true)
  input.blur(); await settle()
  assert.equal(shown.hidden, false)
})
