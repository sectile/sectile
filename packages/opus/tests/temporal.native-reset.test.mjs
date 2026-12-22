import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/temporal-native-reset' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h } = await import('vue')
const { DateField, DateTimeField, TimeField } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 50))
const initialDate = { year: 2026, month: 12, day: 16 }, initialTime = { hour: 9, minute: 0, second: 0, millisecond: 0 }

test('a native form reset returns the fields and the values they hold to their defaults', async t => {
  const container = document.createElement('div')
  document.body.append(container)
  const values = [initialDate, { date: initialDate, time: initialTime }, initialTime]
  const app = createApp({ render: () => h('form', [DateField, DateTimeField, TimeField].map((field, index) => h('div', { class: `field-${index}` }, [
    h(field, { defaultValue: values[index], picker: true, clearable: true, clearLabel: 'Clear' }),
  ]))) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const inputs = [0, 1, 2].map(index => container.querySelector(`.field-${index} input`))
  // The clear button of a field without a value stays in place, but hidden.
  const clears = () => container.querySelectorAll('button[aria-label="Clear"]:not(.opus-clear-button--hidden)').length
  const texts = () => inputs.map(input => input.value)
  const before = texts(), offered = clears()
  assert.ok(before.every(text => text !== ''))
  for (const input of inputs) {
    input.value = ''
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  }
  await settle()
  assert.deepEqual(texts(), ['', '', ''])
  assert.ok(clears() < offered)

  container.querySelector('form').reset()
  await settle()
  assert.deepEqual(texts(), before)
  assert.equal(clears(), offered)
})
