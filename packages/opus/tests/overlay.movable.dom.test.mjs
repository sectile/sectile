import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

const window = new Window({ url: 'https://sectile.test/movable', width: 1000, height: 800 })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
const visual = Object.assign(new window.EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 1000, height: 800 })
Object.defineProperty(window, 'visualViewport', { configurable: true, value: visual })
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
  Event: window.Event, MutationObserver: window.MutationObserver,
})
const { createApp, h, shallowRef } = await import('vue')
const { useMovableOverlay } = await import('../dist/components/overlay/overlay-drag-position.js')

const settle = () => new Promise(resolve => setTimeout(resolve, 5))
const page = { width: 1000, height: 800 }
for (const [name, key] of [['clientWidth', 'width'], ['clientHeight', 'height']]) {
  Object.defineProperty(document.documentElement, name, { configurable: true, get: () => page[key] })
}

/** A panel of 200 by 100 pixels that rests in the middle of the page and lies where its two properties move it. */
async function mount(t, saved) {
  Object.assign(page, { width: 1000, height: 800 })
  Object.assign(visual, { offsetLeft: 0, offsetTop: 0, width: 1000, height: 800 })
  const container = document.body.appendChild(document.createElement('div'))
  const box = container.appendChild(document.createElement('div'))
  const moved = axis => Number.parseFloat(box.style.getPropertyValue(`--opus-overlay-move-${axis}`)) || 0
  Object.defineProperties(box, { offsetWidth: { value: 200 }, offsetHeight: { value: 100 } })
  box.getBoundingClientRect = () => {
    const left = page.width / 2 - 100 + moved('x'), top = page.height / 2 - 50 + moved('y')
    return { left, top, right: left + 200, bottom: top + 100, width: 200, height: 100 }
  }
  let move
  const app = createApp({ setup() {
    move = useMovableOverlay(() => shallowRef(box).value, () => null, () => ({ x: 0, y: 0 }), () => saved)
    return () => h('span', { ref: move.handle })
  } })
  app.mount(container.appendChild(document.createElement('div')))
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const handle = container.appendChild(document.createElement('button'))
  Object.assign(handle, { setPointerCapture() {}, hasPointerCapture: () => false, releasePointerCapture() {} })
  const pointer = (clientX, clientY) => ({ pointerId: 1, isPrimary: true, button: 0, clientX, clientY, currentTarget: handle, preventDefault() {} })
  return {
    box, move, handle,
    at: () => [moved('x'), moved('y')],
    drag(x, y) {
      move.down(pointer(500, 400))
      move.pointerMove(pointer(500 + x, 400 + y))
    },
    drop: () => move.finish(pointer(0, 0)),
    async resize(width, height) {
      Object.assign(page, { width, height })
      window.dispatchEvent(new window.Event('resize'))
      await settle()
    },
  }
}

test('a moved panel takes the place the user chose again once the page has room for it', async t => {
  const panel = await mount(t)
  panel.drag(380, 0)
  assert.deepEqual(panel.at(), [380, 0])
  panel.drop()
  await panel.resize(600, 800)
  assert.deepEqual(panel.at(), [200, 0], 'the narrow page keeps the panel at its edge')
  await panel.resize(1000, 800)
  assert.deepEqual(panel.at(), [380, 0])
  panel.move.center()
  await panel.resize(600, 800)
  assert.deepEqual(panel.at(), [0, 0])
})

test('zooming in or opening a keyboard does not move the panel, but a move stays in what shows', async t => {
  const panel = await mount(t)
  Object.assign(visual, { offsetLeft: 0, offsetTop: 0, width: 300, height: 300 })
  visual.dispatchEvent(new window.Event('resize'))
  visual.dispatchEvent(new window.Event('scroll'))
  await panel.resize(1000, 800)
  assert.deepEqual(panel.at(), [0, 0])
  panel.move.nudge(16, 0)
  assert.deepEqual(panel.at(), [-300, -150], 'the panel goes into the part that shows at the next move of the user')
})

test('Escape gives a drag up and leaves the panel open', async t => {
  const saved = { x: 40, y: 0 }
  const panel = await mount(t, saved)
  assert.deepEqual(panel.at(), [40, 0])
  let heard = 0
  const listen = () => { heard += 1 }
  document.addEventListener('keydown', listen)
  t.after(() => document.removeEventListener('keydown', listen))
  const press = key => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    panel.handle.dispatchEvent(event)
    return event.defaultPrevented
  }
  panel.drag(100, 0)
  assert.deepEqual(panel.at(), [140, 0])
  assert.equal(panel.box.hasAttribute('data-opus-overlay-dragging'), true)
  assert.equal(press('Escape'), true)
  assert.deepEqual([panel.at(), panel.box.hasAttribute('data-opus-overlay-dragging'), heard], [[40, 0], false, 0])
  panel.drop()
  assert.deepEqual(saved, { x: 40, y: 0 }, 'a move that was given up is not remembered')
  assert.equal(press('Escape'), false, 'the next Escape belongs to the overlay')
  assert.equal(heard, 1)
})
