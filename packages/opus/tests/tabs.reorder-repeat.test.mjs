import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/tabs' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLTextAreaElement: window.HTMLTextAreaElement, SVGElement: window.SVGElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent, PointerEvent: window.PointerEvent,
  MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: callback => setTimeout(() => callback(performance.now()), 0),
  cancelAnimationFrame: handle => clearTimeout(handle),
})
const { createApp, h, nextTick, ref } = await import('vue')
const { Tabs } = await import('@sectile/opus')

const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

const pointer = (type, target, x, buttons = 1) => target.dispatchEvent(new window.PointerEvent(type, {
  pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : buttons, clientX: x, clientY: 10, bubbles: true, cancelable: true,
}))

// Tabs hands the reorder a new array of the same order whenever it renders, which must not end a drag in progress.
test('a tab can be dragged again right after a drag moved one', async t => {
  const order = ref(['a', 'b', 'c', 'd'])
  const selected = ref('a')
  const container = document.createElement('div')
  document.body.append(container)
  const items = () => order.value.map(value => ({ value, label: value.toUpperCase() }))
  const app = createApp({
    render: () => h(Tabs, {
      modelValue: selected.value, 'onUpdate:modelValue': value => { selected.value = value },
      items: items(), reorderable: true, label: 'Reports', onReorderRequest: values => { order.value = [...values] },
    }),
  })
  const errors = []
  app.config.errorHandler = error => { errors.push(String(error?.stack ?? error).split('\n').slice(0, 4).join(' | ')) }
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await drain()
  assert.deepEqual(errors, [])
  // A started drag takes the pointer for the strip.
  const captures = []
  const root = container.querySelector('.opus-tabs__reorder')
  root.setPointerCapture = id => { captures.push(id) }
  root.hasPointerCapture = () => true
  root.releasePointerCapture = () => {}
  // A release well away from the strip cancels the move, so the strip needs a size.
  container.querySelector('.opus-tabs__viewport').getBoundingClientRect = () => ({ left: 0, right: 400, top: 0, bottom: 20, width: 400, height: 20, x: 0, y: 0 })
  const tabs = () => [...container.querySelectorAll('[role="tab"]')]
  const rects = () => [...container.querySelectorAll('[data-part="item"]')].forEach((item, index) => {
    item.getBoundingClientRect = () => ({ left: index * 100, right: index * 100 + 100, top: 0, bottom: 20, width: 100, height: 20, x: index * 100, y: 0 })
  })
  rects()

  const drag = async (from, to) => {
    const [source, target] = [tabs()[from], tabs()[to]]
    pointer('pointerdown', source, from * 100 + 50)
    pointer('pointermove', source, from * 100 + 60)
    pointer('pointermove', target, to * 100 + 90)
    await drain()
    // The drag took the pointer and its preview follows it.
    const started = captures.length > 0 && container.querySelector('[data-preview]') !== null
    captures.length = 0
    pointer('pointerup', target, to * 100 + 90)
    // A real release ends with the click the platform sends to the element under the pointer.
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
    await drain()
    rects()
    return started
  }

  assert.equal(await drag(0, 2), true, 'the first drag starts')
  assert.deepEqual(order.value, ['b', 'c', 'a', 'd'])
  assert.equal(await drag(1, 3), true, 'the next drag starts at once')
  assert.deepEqual(order.value, ['b', 'a', 'd', 'c'])
})
