import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createToast } from '../.verification-dist/toast.js'

const MOVEMENT = '--sectile-swipe-movement-x'

/** A viewport beside a field, with an element for each toast. */
function mount(options = {}, ids = []) {
  const window = new Window(), { document } = window
  const input = document.createElement('input'), root = document.createElement('section')
  document.body.append(input, root)
  const toast = createToast({ root, autoDismiss: false, defaultItems: ids.map((id) => ({ id, title: id, durationMs: null })), ...options })
  const items = ids.map((id) => {
    const item = document.createElement('div')
    root.append(item)
    toast.setToastAttributes(item, id)
    return item
  })
  const press = (target, key, init = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  const point = (target, type, init = {}) => {
    const event = new window.PointerEvent(type, {
      pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, composed: true, cancelable: true, ...init,
    })
    target.dispatchEvent(event)
    return event
  }
  return { window, document, input, root, toast, items, press, point, shown: () => toast.state.items.map(({ id }) => id) }
}

function capture(item) {
  const captured = new Set()
  item.setPointerCapture = (id) => { captured.add(id) }
  item.hasPointerCapture = (id) => captured.has(id)
  item.releasePointerCapture = (id) => { captured.delete(id) }
  return captured
}

test('Escape closes the toast that a person is in, and the last one from the viewport itself', () => {
  const { document, input, root, toast, items: [a], press, shown } = mount({}, ['a', 'b', 'c'])
  const inside = document.createElement('button')
  a.append(inside)
  assert.equal(press(input, 'Escape'), false, 'a key elsewhere closes nothing')
  assert.equal(press(inside, 'Escape', { isComposing: true }), false)
  assert.equal(press(inside, 'Escape'), true)
  assert.deepEqual(shown(), ['b', 'c'])
  assert.equal(press(root, 'Escape'), true)
  assert.deepEqual(shown(), ['b'])
  toast.configure({ closeOnEscape: false })
  assert.equal(press(root, 'Escape'), false)
  toast.configure({})
  press(root, 'Escape')
  assert.equal(press(root, 'Escape'), false, 'a viewport without toasts leaves the key to the page')
  toast.destroy()
})

test('Escape reaches a toast inside a shadow tree', () => {
  const { document, root, toast, items: [a], press, shown } = mount({}, ['a', 'b'])
  document.body.append(document.createElement('div'))
  document.body.lastElementChild.attachShadow({ mode: 'open' }).append(root)
  press(a, 'Escape')
  assert.deepEqual(shown(), ['b'])
  toast.destroy()
})

test('a shortcut moves the focus to the viewport with exactly its keys', () => {
  const { window, document, input, root, toast, press } = mount({ hotkey: ['Control', 'Shift', 'K'] }, ['a'])
  const errors = []
  window.addEventListener('error', (event) => { errors.push(event.message) })
  input.focus()
  for (const init of [{ ctrlKey: true }, { ctrlKey: true, shiftKey: true, altKey: true }, { ctrlKey: true, shiftKey: true, metaKey: true }]) {
    assert.equal(press(input, 'k', init), false)
  }
  assert.equal(document.activeElement, input)
  assert.equal(press(input, 'k', { ctrlKey: true, shiftKey: true }), true)
  assert.equal(document.activeElement, root)
  for (const hotkey of [false, [], ['Shift']]) {
    toast.configure({ hotkey })
    input.focus()
    assert.equal(press(input, 'F8') || press(input, 'Shift', { shiftKey: true }), false)
    assert.equal(document.activeElement, input)
  }
  toast.configure({})
  // A browser that fills a field sends a key without a name.
  for (const key of [undefined, null, 42]) {
    const event = new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'key', { value: key })
    input.dispatchEvent(event)
    assert.equal(event.defaultPrevented, false)
  }
  assert.deepEqual(errors, [])
  assert.equal(press(input, 'F8'), true)
  assert.equal(document.activeElement, root)
  toast.destroy()
})

test('an element gets back what the application had set on it', () => {
  const { document, root, toast } = mount({ defaultItems: [{ id: 'a', title: 'A' }] })
  const [first, second, own] = Array.from({ length: 3 }, () => root.appendChild(document.createElement('div')))
  const [oldClose, newClose] = Array.from({ length: 2 }, () => root.appendChild(document.createElement('button')))
  first.setAttribute('hidden', 'until-found')
  toast.setToastAttributes(first, 'a')
  toast.setCloseButtonAttributes(oldClose, 'a')
  assert.deepEqual([first.getAttribute('hidden'), first.style.touchAction], [null, 'pan-y'])
  toast.setToastAttributes(second, 'a')
  toast.setCloseButtonAttributes(newClose, 'a')
  assert.deepEqual([first.getAttribute('hidden'), first.style.touchAction, toast.getToastElement('a')], ['until-found', '', second])
  oldClose.click()
  assert.equal(toast.state.items.length, 1)
  second.style.touchAction = 'none'
  toast.releaseToast(first, 'a')
  assert.equal(toast.getToastElement('a'), second, 'an element that was replaced has nothing to give back')
  toast.releaseToast(second, 'a')
  toast.releaseCloseButton(newClose, 'a')
  newClose.click()
  assert.deepEqual([second.style.touchAction, toast.state.items.length], ['none', 1])

  own.setAttribute('hidden', 'until-found')
  toast.configure({ manageVisibility: false })
  toast.setToastAttributes(own, 'a')
  assert.equal(own.getAttribute('hidden'), 'until-found')
  toast.destroy()
  assert.equal(own.getAttribute('hidden'), 'until-found')
})

test('a swipe along its direction closes a toast and leaves it where the pointer left it', () => {
  const { toast, root, items: [item], point, shown } = mount({ swipeThreshold: 40 }, ['a'])
  const captured = capture(item)
  toast.destroy()
  item.setAttribute('data-swipe', 'original')
  item.style.setProperty(MOVEMENT, '2px', 'important')
  const swiped = createToast({ root, autoDismiss: false, swipeThreshold: 40, defaultItems: [{ id: 'a', title: 'A' }] })
  swiped.setToastAttributes(item, 'a')
  point(item, 'pointerdown', { clientX: 10 })
  point(item, 'pointermove', { clientX: 70 })
  point(item, 'pointerup', { clientX: 70 })
  assert.deepEqual([item.dataset.swipe, item.style.getPropertyValue(MOVEMENT), swiped.state.items.length, captured.size], ['end', '60px', 0, 0])
  swiped.destroy()
  assert.deepEqual([item.style.touchAction, item.dataset.swipe, item.style.getPropertyValue(MOVEMENT), item.style.getPropertyPriority(MOVEMENT)],
    ['', 'original', '2px', 'important'])
  assert.equal(item.style.getPropertyValue('--sectile-swipe-progress'), '')
  assert.deepEqual(shown(), ['a'])
})

test('a swipe that ends otherwise closes nothing, and one that is over does not come back', () => {
  const { toast, items: [item], point, shown } = mount({}, ['a'])
  const captured = capture(item)
  const swipe = (x) => { point(item, 'pointerdown'); point(item, 'pointermove', { clientX: x }) }
  for (const type of ['pointercancel', 'lostpointercapture']) {
    swipe(20)
    if (type === 'lostpointercapture') captured.clear()
    point(item, type)
    assert.deepEqual([item.dataset.swipe, item.style.getPropertyValue(MOVEMENT), captured.size, shown()], ['cancel', '0px', 0, ['a']])
  }
  swipe(20)
  toast.releaseToast(item, 'a')
  assert.deepEqual([captured.size, item.hasAttribute('data-swipe'), item.style.getPropertyValue(MOVEMENT)], [0, false, ''])
  toast.setToastAttributes(item, 'a')
  swipe(20)
  toast.destroy()
  swipe(20)
  assert.deepEqual([captured.size, item.hasAttribute('data-swipe'), item.style.touchAction], [0, false, ''])
})

test('a press on a control of a toast, or with another button, swipes nothing', () => {
  const { document, toast, items: [item], point, shown } = mount({}, ['a'])
  const captured = capture(item)
  const rejected = (target, init = {}, prevented = false) => {
    if (prevented) target.addEventListener('pointerdown', (event) => { event.preventDefault() }, { once: true })
    const down = point(target, 'pointerdown', init)
    point(target, 'pointermove', { clientX: 80 })
    point(target, 'pointerup', { clientX: 80 })
    assert.deepEqual([down.defaultPrevented, captured.size, item.hasAttribute('data-swipe'), shown()], [prevented, 0, false, ['a']])
  }
  const add = (tag, parent = item) => parent.appendChild(document.createElement(tag))
  rejected(item, {}, true)
  for (const init of [{ button: 2, buttons: 2 }, { button: 1, buttons: 4 }, { isPrimary: false }]) rejected(item, init)
  for (const tag of ['button', 'input', 'select', 'textarea', 'a', 'summary']) {
    const control = add(tag)
    if (tag === 'a') control.href = '#action'
    rejected(control)
    if (tag === 'button' || tag === 'a') rejected(control.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg')))
  }
  const editable = add('div')
  editable.setAttribute('contenteditable', 'true')
  rejected(add('span', editable))
  const slider = add('div')
  slider.setAttribute('role', 'slider')
  rejected(slider)
  rejected(add('button', add('div').attachShadow({ mode: 'open' })))
  const close = add('button')
  toast.setCloseButtonAttributes(close, 'a')
  rejected(close)
  close.click()
  assert.deepEqual(shown(), [])
  toast.destroy()
})

test('a mouse, a finger and a pen swipe a toast by its text', () => {
  const { document, toast, items: [item], point, shown } = mount({}, ['a'])
  const text = item.appendChild(document.createElement('span')), captured = capture(item)
  for (const pointerType of ['mouse', 'touch', 'pen']) {
    toast.push({ id: pointerType, title: pointerType })
    toast.setToastAttributes(item, pointerType)
    point(text, 'pointerdown', { pointerType })
    assert.equal(captured.size, 0)
    point(text, 'pointermove', { pointerType, clientX: 80 })
    assert.equal(captured.size, 1)
    point(text, 'pointerup', { pointerType, clientX: 80 })
    assert.deepEqual([shown(), captured.size], [['a'], 0])
  }
  toast.destroy()
})
