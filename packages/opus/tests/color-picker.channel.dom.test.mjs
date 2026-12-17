import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/color' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event,
  MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, nextTick } = await import('vue')
const { ColorPicker, ColorPickerChannel, ColorPickerChannels, ColorPickerCoordinateInput } = await import('@sectile/opus')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

test('a mounted color channel keeps its visible label as the input name instead of the English fallback', async t => {
  const container = document.createElement('div')
  document.body.append(container)
  const errors = []
  const channel = (label, coordinate, attrs) => h(ColorPickerChannel, { label }, () => h(ColorPickerCoordinateInput, { format: 'rgb', coordinate, ...attrs }))
  const app = createApp({
    render: () => h(ColorPicker, { defaultValue: '#4168be' }, () => h(ColorPickerChannels, null, () => [
      channel('R', 'red', { 'aria-label': '빨강' }), channel('G', 'green'),
    ])),
  })
  app.config.errorHandler = error => errors.push(error)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()

  assert.deepEqual(errors, [])
  const [red, green] = container.querySelectorAll('[data-part="coordinate-input"]')
  const name = input => input.getAttribute('aria-labelledby').split(' ')
    .map(id => id === input.id ? input.getAttribute('aria-label') : document.getElementById(id).textContent).join(' ')
  assert.equal(name(red), 'R 빨강')
  assert.equal(name(green), 'G')
  assert.equal(green.hasAttribute('aria-label'), false)
})
