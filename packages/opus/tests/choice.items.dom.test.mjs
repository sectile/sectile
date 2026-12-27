import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/choice-items' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent, MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, shallowRef } = await import('vue')
const { Accordion, Listbox, RadioGroup, Stepper, Tabs, ToggleGroup, Toolbar, ToolbarItem } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 20))

async function mount(t, render) {
  const container = document.createElement('div'), errors = []
  document.body.append(container)
  const app = createApp({ render })
  app.config.errorHandler = error => { errors.push(error.message) }
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { container, errors }
}
const press = async (target, key) => {
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await settle()
}

const list = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }, { value: 'c', label: 'C' }]
for (const [name, component, props, key] of [
  ['Accordion', Accordion, { items: list }, 'ArrowDown'],
  ['Tabs', Tabs, { items: list, defaultValue: 'a' }, 'ArrowRight'],
  ['ToggleGroup', ToggleGroup, { options: list }, 'ArrowRight'],
  ['RadioGroup', RadioGroup, { options: list, defaultValue: 'a' }, 'ArrowDown'],
  ['RadioGroup of segments', RadioGroup, { options: list, defaultValue: 'a', variant: 'segmented' }, 'ArrowRight'],
  ['Listbox', Listbox, { options: list, defaultValue: 'a' }, 'ArrowDown'],
]) {
  test(`a disabled option of ${name} is neither chosen with a click nor reached with a key`, async t => {
    const changes = []
    const { container } = await mount(t, () => h(component, { ...props, label: 'Options', 'onUpdate:modelValue': value => { changes.push(value) } }))
    const items = [...container.querySelectorAll('[role=tab], [role=radio], [role=option], button')]
    assert.equal(items.length, 3)
    items[1].click(); await settle()
    assert.deepEqual(changes, [])
    items[0].focus()
    await press(items[0], key)
    // A listbox keeps the focus on its root and names the option.
    const reached = name === 'Listbox' ? container.querySelector('[data-highlighted]') : document.activeElement
    assert.equal(items.indexOf(reached), 2)
  })
}

test('one mark moves between the options of a ToggleGroup only while it holds one of them', async t => {
  for (const [selectionMode, marks] of [[undefined, 1], ['single', 1], ['multiple', 0]]) {
    const { container } = await mount(t, () => h(ToggleGroup, { options: list, defaultValue: selectionMode === 'multiple' ? ['a'] : 'a', ...(selectionMode && { selectionMode }) }))
    assert.equal(container.querySelectorAll('.opus-selection-thumb').length, marks, selectionMode)
  }
  // The thumb copies the labels, and it cannot copy what the application draws.
  for (const [slots, marks] of [[undefined, 1], [{ 'option-label': ({ option }) => option.label }, 0]]) {
    const { container } = await mount(t, () => h(RadioGroup, { variant: 'segmented', options: list, defaultValue: 'a' }, slots))
    assert.equal(container.querySelectorAll('.opus-selection-thumb').length, marks)
    assert.equal(container.querySelector('[role="radiogroup"]').getAttribute('aria-orientation'), 'horizontal')
  }
})

test('a Toolbar item that disables itself is passed over', async t => {
  const invoked = []
  const { container } = await mount(t, () => h(Toolbar, { items: ['a', 'b', 'c'], label: 'Tools', onInvoke: id => { invoked.push(id) } },
    () => ['a', 'b', 'c'].map(value => h(ToolbarItem, { value, label: value, disabled: value === 'b' }))))
  const items = [...container.querySelectorAll('button')]
  items[0].focus()
  await press(items[0], 'ArrowRight')
  assert.equal(document.activeElement, items[2])
  await press(items[2], 'Enter')
  assert.deepEqual(invoked, ['c'])
})

test('a Stepper keeps working when its selected step leaves, and its keys stop at the ends', async t => {
  const items = shallowRef(['one', 'two', 'three']), value = shallowRef('two')
  const { container, errors } = await mount(t, () => h(Stepper, {
    items: items.value, modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next },
  }))
  items.value = ['one', 'three']; await settle()
  assert.deepEqual([errors, value.value], [[], 'one'])
  const steps = () => [...container.querySelectorAll('[role=tab]')]
  const next = [...container.querySelectorAll('.opus-stepper__action')].filter(action => action.closest('[role=tabpanel]')?.hidden === false).at(-1)
  assert.equal(next.getAttribute('data-target-value'), 'three')
  next.click(); await settle()
  assert.equal(value.value, 'three')
  steps()[1].focus()
  await press(steps()[1], 'ArrowRight')
  assert.equal(document.activeElement, steps()[1])
})
