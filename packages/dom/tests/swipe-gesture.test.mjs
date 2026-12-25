import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDrawer } from '../.verification-dist/drawer.js'
import { connectToast, createToast, createToastController } from '../.verification-dist/toast.js'

const properties = ['--sectile-swipe-movement-x', '--sectile-swipe-movement-y', '--sectile-swipe-progress']
const frame = window => new Promise((resolve) => { window.requestAnimationFrame(() => resolve()) })

function capture(element) {
  const captured = new Set()
  element.setPointerCapture = (id) => { captured.add(id) }
  element.hasPointerCapture = id => captured.has(id)
  element.releasePointerCapture = (id) => { captured.delete(id) }
  return captured
}

/** Time is part of the gesture, so every event states its own. */
function send(target, type, { at = 0, x = 0, y = 0, id = 1, buttons = type === 'pointerup' ? 0 : 1 }) {
  const event = new target.ownerDocument.defaultView.PointerEvent(type, {
    bubbles: true, composed: true, cancelable: true, button: 0, buttons, pointerId: id, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y,
  })
  Object.defineProperty(event, 'timeStamp', { value: at })
  target.dispatchEvent(event)
}

// The families differ in their distance and in protecting a selection; every other rule is the same.
const families = {
  drawer: {
    distance: 80,
    mount(window, { refused = false } = {}) {
      const surface = window.document.createElement('section')
      window.document.body.append(surface)
      const drawer = createDrawer({ root: surface, side: 'right', ...(refused ? { open: true } : { defaultOpen: true }) })
      return { surface, open: () => drawer.getSnapshot().state.open, destroy: () => { drawer.destroy() } }
    },
  },
  toast: {
    distance: 50,
    mount(window, { refused = false } = {}) {
      const viewport = window.document.createElement('section'), surface = window.document.createElement('div')
      viewport.append(surface)
      window.document.body.append(viewport)
      const items = [{ id: 'saved', title: 'Saved' }]
      const toast = createToast({ root: viewport, autoDismiss: false, ...(refused ? { items } : { defaultItems: items }) })
      toast.setToastAttributes(surface, 'saved')
      return { surface, open: () => toast.getSnapshot().state.items.length === 1, destroy: () => { toast.destroy() } }
    },
  },
}

for (const [name, { distance, mount }] of Object.entries(families)) {
  const run = (title, body, options) => test(`${name}: ${title}`, async () => {
    const window = new Window(), view = mount(window, options)
    view.surface.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 200, bottom: 100, width: 200, height: 100 })
    const captured = capture(view.surface)
    const swipe = (to, duration, target = view.surface) => {
      send(target, 'pointerdown', { at: 1000 })
      send(target, 'pointermove', { at: 1000 + duration / 2, x: to })
      send(target, 'pointerup', { at: 1000 + duration, x: to })
    }
    try { await body({ window, captured, swipe, ...view }) }
    finally { view.destroy(); window.close() }
  })

  run('a press moves nothing until 6 px in the closing direction', ({ surface, captured }) => {
    send(surface, 'pointerdown', {})
    send(surface, 'pointermove', { x: 5 })
    assert.equal(surface.hasAttribute('data-swipe'), false)
    assert.equal(captured.size, 0)
    send(surface, 'pointermove', { x: 6 })
    assert.equal(surface.getAttribute('data-swipe'), 'move')
    assert.equal(captured.size, 1)
    send(surface, 'pointermove', { x: 40 })
    assert.deepEqual(properties.map(property => surface.style.getPropertyValue(property)), ['40px', '0px', '0.2'])
  })

  run('a movement across the direction gives the press up, and one away from the edge never starts', ({ surface, captured, open }) => {
    for (const path of [[{ x: 8, y: 20 }, { x: 150 }], [{ x: -20 }, { x: -150 }]]) {
      send(surface, 'pointerdown', {})
      for (const to of path) send(surface, 'pointermove', to)
      send(surface, 'pointerup', path[1])
      assert.equal(surface.hasAttribute('data-swipe'), false)
      assert.equal(captured.size, 0)
      assert.equal(open(), true)
    }
  })

  run('an ignored element starts no swipe', ({ window, surface, swipe, open }) => {
    const ignored = window.document.createElement('div')
    ignored.setAttribute('data-sectile-swipe-ignore', '')
    surface.append(ignored)
    swipe(150, 1000, ignored)
    assert.equal(open(), true)
    assert.equal(surface.hasAttribute('data-swipe'), false)
  })

  run('a slow swipe closes from its distance on', ({ surface, swipe, open }) => {
    swipe(distance - 1, 2000)
    assert.equal(open(), true)
    assert.equal(surface.getAttribute('data-swipe'), 'cancel')
    assert.equal(surface.style.getPropertyValue(properties[0]), '0px')
    swipe(distance, 2000)
    assert.equal(open(), false)
    assert.equal(surface.getAttribute('data-swipe'), 'end')
    assert.equal(surface.style.getPropertyValue(properties[0]), `${distance}px`)
  })

  run('a flick closes from 16 px and 0.5 px per ms on', ({ swipe, open }) => {
    swipe(15, 10)
    assert.equal(open(), true)
    swipe(16, 33)
    assert.equal(open(), true)
    swipe(16, 32)
    assert.equal(open(), false)
  })

  run('a cancelled pointer and a lost capture return the surface', ({ surface, captured, open }) => {
    for (const type of ['pointercancel', 'lostpointercapture']) {
      send(surface, 'pointerdown', {})
      send(surface, 'pointermove', { x: 100 })
      if (type === 'lostpointercapture') captured.clear()
      send(surface, type, { x: 100 })
      assert.equal(surface.getAttribute('data-swipe'), 'cancel')
      send(surface, 'pointerup', { x: 100 })
      assert.equal(open(), true)
      assert.equal(captured.size, 0)
    }
  })

  run('a press that was released beside the surface swipes nothing, and the next one starts again', ({ surface, captured, open }) => {
    send(surface, 'pointerdown', {})
    send(surface, 'pointermove', { x: 100, buttons: 0 })
    send(surface, 'pointerup', { x: 100 })
    assert.deepEqual([surface.hasAttribute('data-swipe'), captured.size, open()], [false, 0, true])
    send(surface, 'pointerdown', {})
    send(surface, 'pointerdown', { x: 200 })
    send(surface, 'pointermove', { x: 230 })
    assert.equal(surface.style.getPropertyValue(properties[0]), '30px')
    send(surface, 'pointermove', { x: 300, buttons: 0 })
    assert.deepEqual([surface.getAttribute('data-swipe'), captured.size, open()], ['cancel', 0, true])
  })

  run('a controlled surface that stays open returns at the next frame', async ({ window, surface, swipe, open }) => {
    swipe(150, 1000)
    assert.equal(surface.getAttribute('data-swipe'), 'end')
    await frame(window)
    assert.equal(open(), true)
    assert.equal(surface.getAttribute('data-swipe'), 'cancel')
    assert.equal(surface.style.getPropertyValue(properties[0]), '0px')
  }, { refused: true })

  run('a press on text swipes a toast and selects in a drawer', ({ window, surface, swipe, open }) => {
    const paragraph = window.document.createElement('p')
    paragraph.textContent = 'Saved to the shared folder'
    surface.append(paragraph)
    const createRange = window.document.createRange.bind(window.document)
    window.document.createRange = () => { const range = createRange(); range.getClientRects = () => [{ x: 0, y: 0, width: 20, height: 20 }]; return range }
    window.document.caretPositionFromPoint = () => ({ offsetNode: paragraph.firstChild, offset: 1 })
    swipe(150, 1000, paragraph)
    assert.equal(open(), name === 'drawer')
  })
}

function mountToasts(ids, options = {}) {
  const window = new Window(), viewport = window.document.createElement('section')
  window.document.body.append(viewport)
  const toast = createToast({ root: viewport, autoDismiss: false, maxVisible: ids.length, ...options(ids.map(id => ({ id, title: id }))) })
  const elements = ids.map((id) => {
    const element = window.document.createElement('div')
    viewport.append(element)
    toast.setToastAttributes(element, id)
    return element
  })
  return { window, viewport, toast, elements }
}

test('a toast that leaves during its swipe releases the pointer, and another one keeps moving', () => {
  const { toast, elements: [first, second], window } = mountToasts(['first', 'second'], defaultItems => ({ defaultItems }))
  const captures = [capture(first), capture(second)]
  send(first, 'pointerdown', {}); send(first, 'pointermove', { x: 30 })
  toast.dismiss('first')
  assert.equal(captures[0].size, 0)
  assert.equal(first.getAttribute('data-swipe'), 'cancel')

  send(second, 'pointerdown', {}); send(second, 'pointermove', { x: 30 })
  toast.releaseToast(first, 'first')
  assert.equal(first.hasAttribute('data-swipe'), false)
  assert.equal(captures[1].size, 1)
  send(second, 'pointermove', { x: 60 })
  assert.equal(second.style.getPropertyValue(properties[0]), '60px')
  toast.releaseToast(second, 'second')
  assert.equal(captures[1].size, 0)
  assert.equal(second.hasAttribute('data-swipe'), false)
  toast.destroy(); window.close()
})

test('a press on the next toast still returns the one that a controlled list kept', async () => {
  const { toast, elements: [first, second], window } = mountToasts(['first', 'second'], items => ({ items }))
  send(first, 'pointerdown', {}); send(first, 'pointermove', { x: 100 }); send(first, 'pointerup', { at: 1000, x: 100 })
  assert.equal(first.getAttribute('data-swipe'), 'end')
  send(second, 'pointerdown', {}); send(second, 'pointermove', { x: 30 })
  assert.equal(first.getAttribute('data-swipe'), 'cancel')
  assert.equal(second.getAttribute('data-swipe'), 'move')
  await frame(window)
  assert.equal(second.getAttribute('data-swipe'), 'move')
  toast.destroy(); window.close()
})

test('a toast press that never became a swipe leaves the values of the application alone', () => {
  const { toast, elements: [element], window } = mountToasts(['saved'], defaultItems => ({ defaultItems }))
  send(element, 'pointerdown', {}); send(element, 'pointerup', {})
  element.style.setProperty(properties[1], '7px')
  toast.releaseToast(element, 'saved')
  assert.equal(element.style.getPropertyValue(properties[1]), '7px')
  toast.destroy(); window.close()
})

test('repeated toast swipes leave no listener, inline style or attribute behind', () => {
  const window = new Window(), viewport = window.document.createElement('section')
  window.document.body.append(viewport)
  const listeners = new Map()
  for (const [method, change] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const native = viewport[method].bind(viewport)
    viewport[method] = (type, ...rest) => { listeners.set(type, (listeners.get(type) ?? 0) + change); native(type, ...rest) }
  }
  const { value: controller } = createToastController({ autoDismiss: false })
  for (let round = 0; round < 50; round++) {
    const toast = connectToast({ controller, root: viewport })
    const element = window.document.createElement('div')
    viewport.append(element)
    toast.push({ id: 'saved', title: 'Saved' })
    toast.setToastAttributes(element, 'saved')
    send(element, 'pointerdown', {}); send(element, 'pointermove', { x: 60 })
    if (round % 2 === 0) send(element, 'pointerup', { at: 1000, x: 60 })
    if (round % 3 === 0) toast.releaseToast(element, 'saved')
    toast.disconnect()
    assert.equal(element.style.length, 0, `round ${round}`)
    assert.equal(element.hasAttribute('data-swipe'), false, `round ${round}`)
    element.remove()
    controller.handleEvent('dismiss-all')
  }
  assert.ok(listeners.get('pointerdown') === 0)
  assert.deepEqual([...listeners.values()].filter(count => count !== 0), [])
  window.close()
})
