import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { connectToast, createToast, createToastController, tryCreateToast } from '../.verification-dist/toast.js'
import { scheduler } from './support/clock.mjs'

function page() {
  const window = new Window(), { document } = window
  const viewport = document.createElement('section'), outside = document.createElement('button')
  document.body.append(viewport, outside)
  return { window, document, viewport, outside }
}

/** An element for each toast, with a button that closes it. */
function fill(toast, viewport, ids) {
  return ids.map((id) => {
    const item = viewport.ownerDocument.createElement('div'), close = viewport.ownerDocument.createElement('button')
    item.append(close)
    viewport.append(item)
    toast.setToastAttributes(item, id)
    toast.setCloseButtonAttributes(close, id)
    return { item, close }
  })
}

const list = (...ids) => ids.map((id) => ({ id, title: id }))
const lefts = (toast) => toast.getSnapshot().state.items.map(({ remainingMs }) => remainingMs)

test('a viewport is the one live region of its toasts, and their buttons close them', () => {
  const { viewport } = page()
  const toast = createToast({ root: viewport, autoDismiss: false, defaultItems: list('a', 'b') })
  const [a, b] = fill(toast, viewport, ['a', 'b'])
  assert.deepEqual(['role', 'aria-live', 'aria-label', 'tabindex', 'data-paused'].map((name) => viewport.getAttribute(name)),
    ['region', 'polite', 'Notifications', '-1', 'false'])
  assert.deepEqual([a.item.hasAttribute('role'), a.item.dataset.state, a.item.dataset.kind, a.close.type], [false, 'open', 'info', 'button'])
  a.close.click()
  assert.deepEqual([a.item.hidden, a.item.dataset.state, a.close.disabled, b.item.hidden, b.close.disabled], [true, 'closed', true, false, false])
  toast.updateToast('b', { kind: 'error' })
  assert.equal(b.item.dataset.kind, 'error')
  assert.equal(toast.state.items.length, 1)
  toast.destroy()
})

test('the focus goes to the viewport before its toast is hidden, and only from there', () => {
  for (const manageVisibility of [true, false]) for (const shadow of [false, true]) {
    const { document, viewport, outside } = page()
    const place = shadow ? document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }) : document.body
    place.append(viewport)
    const toast = createToast({ root: viewport, manageVisibility, autoDismiss: false, items: list('a') })
    const [{ item, close }] = fill(toast, viewport, ['a'])
    let options
    const { focus } = viewport
    viewport.focus = (given) => {
      options = given
      assert.deepEqual([item.hidden, close.disabled], [false, false])
      focus.call(viewport)
    }
    close.focus()
    toast.dismiss('a')
    assert.ok(place.activeElement === close || document.activeElement === close, 'a list that keeps the toast keeps the focus')
    toast.syncControlledValues({ items: [] })
    assert.deepEqual(options, { preventScroll: true })
    assert.deepEqual([item.hidden, close.disabled], [manageVisibility, true])
    toast.syncControlledValues({ items: list('a') })
    outside.focus()
    options = undefined
    toast.syncControlledValues({ items: [] })
    assert.equal(options, undefined)
    toast.destroy()
  }
})

test('a page that answers the focus with another list, or ends the connection, has the last word', () => {
  const { viewport } = page()
  const toast = createToast({ root: viewport, autoDismiss: false, items: list('a') })
  const [{ item, close }] = fill(toast, viewport, ['a'])
  const { focus } = viewport
  close.focus()
  viewport.focus = () => { focus.call(viewport); toast.syncControlledValues({ items: list('a') }) }
  toast.syncControlledValues({ items: [] })
  assert.deepEqual([item.hidden, item.dataset.state, close.disabled], [false, 'open', false])
  close.focus()
  viewport.focus = () => { focus.call(viewport); toast.disconnect(); item.dataset.state = 'mine' }
  toast.syncControlledValues({ items: [] })
  assert.deepEqual([item.dataset.state, close.disabled], ['mine', false])
})

test('an attribute that changes the toasts while they are shown leaves nothing older behind', () => {
  for (const ends of [false, true]) {
    const { viewport } = page()
    const toast = createToast({ root: viewport, autoDismiss: false, items: list('a') })
    const [{ item }] = fill(toast, viewport, ['a'])
    const { setAttribute } = item
    item.setAttribute = (name, value) => {
      setAttribute.call(item, name, value)
      if (name !== 'data-state' || value !== 'open') return
      item.setAttribute = setAttribute
      if (ends) { toast.disconnect(); item.dataset.kind = 'mine' }
      else toast.syncControlledValues({ items: [{ id: 'a', title: 'A', kind: 'error' }] })
    }
    toast.syncControlledValues({ items: [] })
    toast.syncControlledValues({ items: [{ id: 'a', title: 'A', kind: 'success' }] })
    assert.equal(item.dataset.kind, ends ? 'mine' : 'error')
    toast.disconnect()
  }
})

test('one schedule counts the time, and none while nothing is to be counted', (t) => {
  const clock = scheduler(t), { viewport } = page()
  const toast = createToast({ root: viewport })
  const schedules = () => clock.intervals.size
  toast.push({ id: 'stays', title: 'Stays', durationMs: null })
  assert.equal(schedules(), 0)
  toast.push({ id: 'timed', title: 'Timed', durationMs: 1000 })
  const first = clock.callback()
  clock.advance(300)
  first()
  assert.deepEqual([lefts(toast), clock.callback()], [[null, 700], first])
  toast.handleEvent('pause')
  assert.equal(schedules(), 0)
  clock.advance(5000)
  first()
  assert.deepEqual(lefts(toast), [null, 700], 'a tick that was still queued counts nothing')
  toast.handleEvent('resume')
  assert.equal(schedules(), 1)
  clock.advance(700)
  clock.callback()()
  assert.deepEqual([lefts(toast), schedules()], [[null], 0])
  toast.push({ id: 'timed', title: 'Timed', durationMs: 1000 })
  toast.configure({ autoDismiss: false })
  assert.equal(schedules(), 0)
  toast.destroy()
})

test('no time is lost between two ticks, whatever the time of the day is', (t) => {
  const clock = scheduler(t), { viewport } = page()
  const toast = createToast({ root: viewport, defaultItems: [{ id: 'a', title: 'A', durationMs: 1000 }], tickIntervalMs: 100 })
  t.mock.method(Date, 'now', () => 0)
  for (let turn = 0; turn < 3; turn += 1) {
    clock.advance(90.5)
    toast.handleEvent('pause')
    clock.advance(1000)
    toast.handleEvent('resume')
  }
  assert.deepEqual(lefts(toast), [730])
  clock.advance(60)
  toast.push({ id: 'b', title: 'B', durationMs: 1000 })
  assert.deepEqual(lefts(toast), [670, 1000], 'a new toast has its whole time')
  clock.advance(670)
  toast.updateToast('b', { title: 'Changed' })
  assert.deepEqual(lefts(toast), [1000])
  toast.destroy()
})

test('toasts wait while somebody is there, and no longer than the application wants', () => {
  const { window, document, viewport, outside } = page()
  const toast = createToast({ root: viewport, autoDismiss: false, defaultItems: list('a') })
  const [{ close }] = fill(toast, viewport, ['a'])
  const waits = () => viewport.dataset.paused === 'true'
  const send = (target, type) => { target.dispatchEvent(new window.Event(type)) }
  send(viewport, 'pointerenter')
  assert.deepEqual([waits(), toast.state.paused, toast.state.pauseReasons], [true, false, ['hover']])
  toast.handleEvent('pause')
  send(viewport, 'pointerleave')
  assert.ok(waits(), 'a pointer that leaves does not end the pause of the application')
  toast.handleEvent('resume')
  assert.ok(!waits())
  close.focus()
  viewport.focus()
  assert.ok(waits())
  send(window, 'blur')
  outside.focus()
  assert.deepEqual(toast.state.pauseReasons, ['visibility'])
  toast.configure({ autoDismiss: false, pauseOnWindowBlur: false })
  assert.ok(!waits())
  toast.configure({ autoDismiss: false })
  assert.ok(waits())
  send(window, 'focus')
  assert.ok(!waits())
  toast.destroy()

  document.hasFocus = () => false
  const later = createToast({ root: viewport, autoDismiss: false, defaultItems: list('a') })
  assert.deepEqual(later.state.pauseReasons, ['visibility'], 'a window that a person left before is left still')
  later.destroy()
})

test('toasts outlive their viewport, and their time passes only in one', (t) => {
  const clock = scheduler(t), { window, document, viewport } = page(), dismissed = []
  const { value: controller } = createToastController({
    defaultItems: [{ id: 'a', title: 'A', durationMs: 1000 }], onDismiss: (id, reason) => { dismissed.push([id, reason]) },
  })
  clock.advance(5000)
  assert.equal(clock.intervals.size, 0)
  let updates = 0
  const first = connectToast({ controller, root: viewport, onUpdate: () => { updates += 1 } })
  const [{ item, close }] = fill(first, viewport, ['a'])
  clock.advance(300)
  viewport.dispatchEvent(new window.Event('pointerenter'))
  assert.deepEqual([lefts(first), updates], [[700], 2])
  item.remove()
  first.disconnect()
  assert.deepEqual([controller.getSnapshot().state.pauseReasons, clock.intervals.size, updates], [[], 0, 2])
  close.click()
  for (const type of ['pointerenter', 'focusin']) viewport.dispatchEvent(new window.Event(type))
  assert.deepEqual([first.push({ id: 'b', title: 'B' }), first.getToastElement('a'), lefts(first)], [false, undefined, [700]])

  controller.handleEvent({ type: 'push', toast: { id: 'b', title: 'B', durationMs: null } })
  const root = document.body.appendChild(document.createElement('section')), second = connectToast({ controller, root })
  const [b] = fill(second, root, ['b'])
  controller.handleEvent({ type: 'dismiss', id: 'b' })
  assert.equal(b.item.hidden, true, 'an event of the application itself is shown as well')
  clock.advance(700)
  clock.callback()()
  assert.deepEqual(dismissed, [['b', 'manual'], ['a', 'timeout']])
  second.disconnect()
})

test('a list that keeps a toast past its time is asked once', (t) => {
  const clock = scheduler(t), { viewport } = page(), proposals = []
  const toast = createToast({ root: viewport, items: [{ id: 'a', title: 'A', durationMs: 100 }], onItemsChange: (items) => { proposals.push(items) } })
  clock.advance(100)
  clock.callback()()
  assert.deepEqual([lefts(toast), clock.intervals.size, proposals], [[0], 0, [[]]])
  toast.syncControlledValues({ items: [{ id: 'a', title: 'A', durationMs: 200 }] })
  assert.deepEqual([lefts(toast), clock.intervals.size], [[200], 1])
  toast.syncControlledValues({ items: [] })
  assert.equal(clock.intervals.size, 0)
  toast.destroy()
})

test('a change is shown before it is told, and it is told completely', (t) => {
  const clock = scheduler(t), { viewport } = page(), trace = []
  const failures = [new Error('items'), new Error('dismiss')]
  const toast = createToast({
    root: viewport, defaultItems: [{ id: 'a', title: 'A', durationMs: 100 }],
    onItemsChange: () => { trace.push(`items ${item.dataset.state} ${clock.intervals.size}`); throw failures[0] },
    onDismiss: () => { trace.push(`dismiss ${close.disabled}`); throw failures[1] },
    onUpdate: () => { trace.push('update') },
  })
  const [{ item, close }] = fill(toast, viewport, ['a'])
  clock.advance(100)
  assert.throws(() => { clock.callback()() }, (error) => { assert.deepEqual(error.errors, failures); return true })
  assert.deepEqual(trace, ['items closed 0', 'dismiss true', 'update'])
  toast.destroy()

  const ended = createToast({
    root: viewport, onItemsChange: () => { ended.destroy(); trace.push('ended') },
    onAnnounce: () => { trace.push('announce') }, onUpdate: () => { trace.push('late') },
  })
  assert.equal(ended.push({ id: 'a', title: 'A' }), true)
  assert.deepEqual([trace.slice(3), clock.intervals.size], [['ended', 'announce'], 0])
  assert.equal(ended.handleEvent({ type: 'push', toast: { id: 'b', title: 'B' } }), false)
})

test('other names and rules leave the time and the authored names alone', (t) => {
  const clock = scheduler(t), { viewport } = page(), left = []
  const toast = createToast({ root: viewport, defaultItems: list('a', 'b'), onDismiss: (id, reason) => { left.push([id, reason]) } })
  const [a, b] = fill(toast, viewport, ['a', 'b'])
  b.close.setAttribute('aria-label', 'Close b')
  const counted = clock.callback()
  clock.advance(1000)
  counted()
  assert.equal(toast.configure({ closeLabel: '닫기', label: '알림', swipeDirection: 'up' }).ok, true)
  assert.deepEqual([a.close, b.close, viewport].map((element) => element.getAttribute('aria-label')), ['닫기', 'Close b', '알림'])
  assert.deepEqual([a.item.style.touchAction, clock.callback(), lefts(toast)], ['pan-x', counted, [4000, 4000]])
  assert.equal(toast.configure({ closeLabel: 'Refused', maxVisible: 0 }).ok, false)
  assert.equal(a.close.getAttribute('aria-label'), '닫기')
  toast.configure({ maxVisible: 1 })
  assert.deepEqual([a.item.hidden, a.close.getAttribute('aria-label'), left], [true, 'Dismiss notification', [['a', 'overflow']]])
  toast.destroy()
})

test('a schedule that no browser can keep is refused', (t) => {
  const clock = scheduler(t), { viewport } = page()
  for (const tickIntervalMs of [0, -1, NaN, Infinity, 2147483648]) {
    assert.equal(tryCreateToast({ root: viewport, tickIntervalMs }).error.code, 'dom.toast-interval-invalid')
  }
  const toast = createToast({ root: viewport, tickIntervalMs: 1.5, defaultItems: list('a') })
  assert.equal([...clock.intervals.values()][0].delay, 1.5)
  toast.destroy()
})

test('a connection that ends leaves no listener anywhere', (t) => {
  scheduler(t)
  const { window, document, viewport } = page(), listeners = new Map()
  for (const target of [window, document, viewport]) for (const [method, change] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const native = target[method]
    target[method] = (type, ...rest) => { listeners.set(type, (listeners.get(type) ?? 0) + change); native.call(target, type, ...rest) }
  }
  const toast = createToast({ root: viewport, defaultItems: list('a') })
  assert.ok(['blur', 'focus', 'keydown', 'pointerenter', 'pointerdown', 'focusin'].every((type) => listeners.get(type) > 0))
  toast.destroy()
  assert.deepEqual([...listeners.values()].filter((count) => count !== 0), [])
})

test('toasts that outlive their viewport hold no element of it', { skip: typeof global.gc !== 'function' }, async () => {
  const { document } = page(), { value: controller } = createToastController({ defaultItems: list('a') })
  let elements
  await new Promise((resolve) => {
    setImmediate(() => {
      const root = document.createElement('section'), item = document.createElement('div'), toast = connectToast({ controller, root })
      toast.setToastAttributes(item, 'a')
      elements = [new WeakRef(root), new WeakRef(item)]
      toast.disconnect()
      resolve()
    })
  })
  for (let turn = 0; turn < 20; turn += 1) {
    await new Promise((resolve) => { setImmediate(resolve) })
    global.gc()
  }
  assert.equal(controller.getSnapshot().state.items.length, 1)
  assert.deepEqual(elements.map((element) => element.deref()), [undefined, undefined])
})
