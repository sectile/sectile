import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/overlay-exit' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver, PointerEvent: window.PointerEvent,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
const { createApp, h, ref } = await import('vue')
const { Popover } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

test('a closing popover keeps the width it was shown with and takes the new one when it reopens', async t => {
  const width = ref('30rem')
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(Popover, {
    defaultOpen: true, triggerLabel: 'Filter', title: 'Filters', panelWidth: width.value,
  }, { body: () => h('p', 'Body') }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const content = () => document.querySelector('[data-scope="popover"][data-part="content"]')
  const shown = () => content().style.getPropertyValue('--opus-popover-width')
  assert.equal(shown(), '30rem')
  width.value = '28rem'
  await settle()
  assert.equal(shown(), '28rem', 'an open panel follows its width')

  // A declared transition keeps the closing panel in the document.
  content().style.transitionProperty = 'opacity'
  content().style.transitionDuration = '10s'
  const trigger = container.querySelector('button')
  trigger.click()
  await settle()
  assert.equal(content().getAttribute('data-state'), 'closed')
  assert.equal(content().hidden, false, 'the exit is still running')
  width.value = '20rem'
  await settle()
  assert.equal(shown(), '28rem')

  trigger.click()
  await settle()
  assert.equal(shown(), '20rem')
})
