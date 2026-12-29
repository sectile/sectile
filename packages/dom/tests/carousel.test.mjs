import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { connectCarousel, createCarousel, createCarouselController } from '../.verification-dist/carousel.js'

test('DOM carousel projects current slide and pause-independent movement', () => {
  const root = new FakeElement()
  const a = new FakeElement()
  const b = new FakeElement()
  const carousel = createCarousel({ root, slides: ['a', 'b'] })
  carousel.setSlideAttributes(a, 'a')
  carousel.setSlideAttributes(b, 'b')
  carousel.handleEvent('pause')
  carousel.handleEvent('next')
  assert.equal(carousel.getSnapshot().state.paused, true)
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.deepEqual(carousel.getPosition(), { index: 1, count: 2, visible: 1 })
  assert.equal(a.hidden, true)
  assert.equal(b.hidden, false)
})

test('DOM carousel can leave slide visibility under renderer ownership', () => {
  const root = new FakeElement()
  const a = new FakeElement()
  const b = new FakeElement()
  a.hidden = true
  b.hidden = false
  const carousel = createCarousel({ root, slides: ['a', 'b'], manageVisibility: false })
  carousel.setSlideAttributes(a, 'a')
  carousel.setSlideAttributes(b, 'b')
  assert.equal(a.hidden, true)
  assert.equal(b.hidden, false)
  carousel.handleEvent('next')
  assert.equal(a.hidden, true)
  assert.equal(b.hidden, false)
  carousel.disconnect()
})

test('DOM carousel wires controls and preserves controlled ownership', () => {
  const root = new FakeElement()
  const previous = new FakeElement()
  const next = new FakeElement()
  const pause = new FakeElement()
  const changes = []
  const carousel = createCarousel({
    root,
    previousButton: previous,
    nextButton: next,
    pauseButton: pause,
    slides: ['a', 'b'],
    value: 'a',
    paused: false,
    onValueChange: (value) => changes.push(['value', value]),
    onPausedChange: (value) => changes.push(['paused', value]),
  })
  next.emit('click')
  pause.emit('click')
  assert.deepEqual(changes, [['value', 'b'], ['paused', true]])
  assert.equal(carousel.getSnapshot().state.cursor.current, 'a')
  unwrap(carousel.syncControlledValues({ value: 'b', paused: true }))
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(pause.attributes.get('aria-label'), 'Resume automatic rotation')
  assert.equal(carousel.syncControlledValues({ value: 'a' }).ok, false)
})

test('DOM carousel exposes accessible direct indicators and bounded controls', () => {
  const root = new FakeElement()
  const previous = new FakeElement()
  const next = new FakeElement()
  const indicators = new FakeElement()
  const indicatorA = new FakeElement()
  const indicatorB = new FakeElement()
  const carousel = createCarousel({
    root,
    previousButton: previous,
    nextButton: next,
    indicatorGroup: indicators,
    slides: ['a', 'b'],
    policies: { wrap: false },
  })
  carousel.setIndicatorAttributes(indicatorA, 'a')
  carousel.setIndicatorAttributes(indicatorB, 'b')
  assert.equal(indicators.attributes.get('role'), 'tablist')
  assert.equal(indicatorA.attributes.get('aria-selected'), 'true')
  assert.equal(previous.attributes.get('aria-disabled'), 'true')
  indicatorB.emit('click')
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(indicatorB.attributes.get('aria-selected'), 'true')
  assert.equal(indicatorB.attributes.get('aria-controls'), `${root.id}-slide-2`)
  assert.equal(next.attributes.get('aria-disabled'), 'true')
  assert.equal(next.disabled, false, 'a natively disabled button would drop the focus of the person who pressed it')
  next.emit('click')
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
})

test('DOM disabled carousel keeps its movement controls unavailable', () => {
  const root = new FakeElement()
  const previous = new FakeElement()
  const next = new FakeElement()
  createCarousel({ root, previousButton: previous, nextButton: next, slides: ['a', 'b', 'c'], defaultValue: 'b', disabled: true })
  for (const control of [previous, next]) {
    assert.equal(control.disabled, true)
    assert.equal(control.attributes.get('aria-disabled'), 'true')
  }
})

test('DOM carousel autoplay pauses independently for hover and cleans up its timer', () => {
  const scheduler = new FakeScheduler()
  const root = new FakeElement()
  const carousel = createCarousel({
    root,
    slides: ['a', 'b'],
    autoplay: { delayMs: 2400, pauseOnFocus: false, stopOnInteraction: false, scheduler },
  })
  assert.equal(scheduler.pending, 1)
  root.emit('pointerenter')
  assert.deepEqual(carousel.getSnapshot().state.pauseReasons, ['hover'])
  assert.equal(scheduler.pending, 0)
  root.emit('pointerleave')
  assert.equal(scheduler.pending, 1)
  scheduler.flush()
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(scheduler.pending, 1)
  carousel.disconnect()
  assert.equal(scheduler.pending, 0)
})

test('DOM carousel localizes group and pause names through the attribute owner', () => {
  const root = new FakeElement(), group = new FakeElement(), pause = new FakeElement()
  const carousel = createCarousel({ root, slides: ['a', 'b'], indicatorGroup: group, pauseButton: pause,
    indicatorGroupLabel: '슬라이드 선택', getPauseLabel: paused => paused ? '자동 재생' : '일시 정지' })
  assert.equal(group.attributes.get('aria-label'), '슬라이드 선택')
  assert.equal(pause.attributes.get('aria-label'), '일시 정지')
  pause.emit('click')
  assert.equal(pause.attributes.get('aria-label'), '자동 재생')
  assert.equal(pause.attributes.get('data-state'), 'paused')
  assert.equal(pause.attributes.has('aria-pressed'), false, 'a name that changes tells the state already')
  carousel.disconnect()
  pause.emit('click')
  assert.equal(pause.attributes.get('aria-label'), '자동 재생')
  assert.equal([...root.listeners.values(), ...pause.listeners.values()].every(set => set.size === 0), true)
})

test('DOM carousel updates generated indicator names and preserves authored name sources', () => {
  const root = new FakeElement(), first = new FakeElement(), second = new FakeElement()
  let prefix = 'Show'
  first.setAttribute('aria-label', 'First authored')
  const carousel = createCarousel({ root, slides: ['a', 'b'], getIndicatorLabel: (id, index, count) => `${prefix} ${id} ${index + 1}/${count}` })
  carousel.setIndicatorAttributes(first, 'a')
  carousel.setIndicatorAttributes(second, 'b')
  assert.equal(first.getAttribute('aria-label'), 'First authored')
  assert.equal(second.getAttribute('aria-label'), 'Show b 2/2')
  prefix = 'Open'
  carousel.handleEvent('next')
  assert.equal(second.getAttribute('aria-label'), 'Open b 2/2')
  second.setAttribute('aria-labelledby', 'second-label')
  carousel.handleEvent('previous')
  assert.equal(second.getAttribute('aria-label'), null)
  carousel.disconnect()
  assert.equal(first.getAttribute('aria-label'), 'First authored')
  assert.equal(second.getAttribute('aria-labelledby'), 'second-label')
})

test('DOM carousel rejects a custom scheduler callback that races disconnect', () => {
  let scheduled
  const scheduler = {
    schedule(callback) { scheduled = callback; return 1 },
    cancel() {},
  }
  const carousel = createCarousel({
    root: new FakeElement(),
    slides: ['a', 'b'],
    autoplay: { scheduler },
  })
  const before = carousel.getSnapshot()
  carousel.disconnect()
  scheduled()
  assert.equal(carousel.getSnapshot(), before)
})

test('DOM carousel explicit resume overrides its existing focus pause', () => {
  const scheduler = new FakeScheduler()
  const root = new FakeElement()
  const pause = new FakeElement()
  const carousel = createCarousel({ root, pauseButton: pause, slides: ['a', 'b'], autoplay: { scheduler } })
  root.emit('focusin')
  pause.emit('click')
  assert.equal(carousel.getSnapshot().state.paused, true)
  pause.emit('click')
  assert.equal(carousel.getSnapshot().state.paused, false)
  assert.deepEqual(carousel.getSnapshot().state.pauseReasons, [])
  assert.equal(scheduler.pending, 1)
  carousel.disconnect()
})

test('DOM carousel goes on when the focused control of a slide is removed', async (t) => {
  const { document, happyDOM } = new Window()
  t.after(() => happyDOM.close())
  const root = document.createElement('div'), button = document.createElement('button')
  root.append(button)
  document.body.append(root)
  const carousel = createCarousel({ root, slides: ['a', 'b'], autoplay: { scheduler: new FakeScheduler() } })
  button.focus()
  assert.deepEqual(carousel.getSnapshot().state.pauseReasons, ['focus'])
  // As in Firefox, no event tells that the focus is gone.
  root.addEventListener('focusout', (event) => event.stopImmediatePropagation(), true)
  button.remove()
  await happyDOM.waitUntilComplete()
  assert.deepEqual(carousel.getSnapshot().state.pauseReasons, [])
  carousel.disconnect()
})

test('DOM carousel leaves Space activation on nested controls to the browser', () => {
  const root = new FakeElement()
  const pause = new FakeElement()
  const carousel = createCarousel({ root, pauseButton: pause, slides: ['a', 'b'] })
  root.emit('keydown', { key: ' ', target: pause })
  assert.equal(carousel.getSnapshot().state.paused, false)
  pause.emit('click')
  assert.equal(carousel.getSnapshot().state.paused, true)
})

test('DOM carousel follows RTL reading order for horizontal arrow keys', () => {
  const root = new FakeElement()
  const carousel = createCarousel({
    root,
    slides: ['a', 'b'],
    direction: 'rtl',
  })

  root.emit('keydown', { key: 'ArrowLeft', target: root })

  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(root.attributes.get('dir'), 'rtl')
})

/** A carousel on a page, with every part and an indicator for each slide. */
function onPage(t, options) {
  const window = new Window({ url: 'https://sectile.dev/carousel' }), { document } = window
  t.after(() => window.happyDOM.close())
  const add = (tag, parent) => {
    const element = document.createElement(tag)
    parent.append(element)
    return element
  }
  const outside = add('button', document.body), root = add('section', document.body)
  const parts = {
    viewport: add('div', root), previousButton: add('button', root), nextButton: add('button', root),
    pauseButton: add('button', root), indicatorGroup: add('div', root),
  }
  const indicators = new Map(), scheduler = new FakeScheduler()
  const connect = (controller) => {
    const carousel = controller === undefined
      ? createCarousel({ root, ...parts, autoplay: { scheduler }, ...options })
      : connectCarousel({ controller, root, ...parts })
    for (const id of ['a', 'b', 'c']) {
      if (!indicators.has(id)) indicators.set(id, add('button', parts.indicatorGroup))
      carousel.setIndicatorAttributes(indicators.get(id), id)
    }
    return carousel
  }
  const press = (target, key) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { window, document, outside, root, ...parts, indicators, scheduler, connect, press }
}

const current = (carousel) => carousel.getSnapshot().state.cursor.current
const settle = async () => { for (let turn = 0; turn < 6; turn++) await Promise.resolve() }

test('DOM carousel tells of its slides only while they do not turn by themselves', (t) => {
  const { viewport, pauseButton, connect } = onPage(t, { slides: ['a', 'b', 'c'] })
  const carousel = connect()
  assert.equal(viewport.getAttribute('aria-live'), 'off')
  pauseButton.click()
  assert.equal(viewport.getAttribute('aria-live'), 'polite')
  pauseButton.click()
  assert.equal(viewport.getAttribute('aria-live'), 'off')
  carousel.disconnect()
})

test('DOM carousel stops once a person moves, and turns again only when asked', (t) => {
  const { nextButton, pauseButton, scheduler, connect } = onPage(t, { slides: ['a', 'b', 'c'] })
  const carousel = connect()
  nextButton.click()
  assert.equal(current(carousel), 'b')
  assert.equal(carousel.getSnapshot().state.paused, true)
  assert.equal(scheduler.pending, 0)
  pauseButton.click()
  assert.equal(scheduler.pending, 1)
  scheduler.flush()
  assert.equal(current(carousel), 'c')
  carousel.disconnect()
})

test('DOM carousel keeps the time of a slide through other rules and names', (t) => {
  const { pauseButton, scheduler, connect } = onPage(t, { slides: ['a', 'b', 'c'] })
  const carousel = connect(), [running] = scheduler.callbacks.keys()
  for (const label of ['One', 'Two']) {
    unwrap(carousel.configure({ slides: ['a', 'b', 'c'], autoplay: { scheduler }, getPauseLabel: () => label }))
    assert.equal(pauseButton.getAttribute('aria-label'), label)
  }
  assert.deepEqual([...scheduler.callbacks.keys()], [running])
  unwrap(carousel.configure({ slides: ['a', 'b', 'c'], autoplay: false }))
  assert.equal(scheduler.pending, 0)
  assert.equal(carousel.getSnapshot().state.paused, false)
  carousel.disconnect()
})

test('DOM carousel asks an owner that did not go on again after another delay', (t) => {
  const asked = []
  const { scheduler, connect } = onPage(t, { slides: ['a', 'b', 'c'], value: 'a', onValueChange: (id) => asked.push(id) })
  const carousel = connect()
  scheduler.flush()
  scheduler.flush()
  assert.deepEqual(asked, ['b', 'b'])
  assert.equal(current(carousel), 'a')
  assert.equal(scheduler.pending, 1)
  unwrap(carousel.syncControlledValues({ value: 'b' }))
  assert.equal(scheduler.pending, 1)
  scheduler.flush()
  assert.deepEqual(asked, ['b', 'b', 'c'])
  carousel.disconnect()
})

test('DOM carousel moves with the arrows of its indicators, and the focus goes along', async (t) => {
  const { document, indicators, nextButton, connect, press } = onPage(t, { slides: ['a', 'b', 'c'], autoplay: false })
  const carousel = connect()
  indicators.get('a').focus()
  assert.equal(press(indicators.get('a'), 'ArrowRight'), true)
  await settle()
  assert.equal(current(carousel), 'b')
  assert.ok(document.activeElement === indicators.get('b'))
  assert.equal(press(indicators.get('b'), 'End'), true)
  await settle()
  assert.ok(document.activeElement === indicators.get('c'))
  assert.deepEqual([...indicators.values()].map((element) => element.tabIndex), [-1, -1, 0])
  // Another control in the carousel keeps its own keys and its focus.
  nextButton.focus()
  press(nextButton, ' ')
  assert.equal(current(carousel), 'c')
  assert.ok(document.activeElement === nextButton)
  carousel.disconnect()
})

test('DOM carousel waits for the person who is still in it when it is connected again', (t) => {
  const { outside, indicators, scheduler, connect } = onPage(t)
  const controller = unwrap(createCarouselController({ slides: ['a', 'b', 'c'], autoplay: { scheduler } }))
  const first = connect(controller)
  assert.equal(scheduler.pending, 1)
  indicators.get('a').focus()
  assert.equal(scheduler.pending, 0)
  first.disconnect()
  assert.deepEqual(controller.getSnapshot().state.pauseReasons, [], 'nobody can tell a carousel without elements that they left')
  assert.equal(scheduler.pending, 0, 'and nothing turns there')
  const second = connect(controller)
  assert.deepEqual(second.getSnapshot().state.pauseReasons, ['focus'])
  outside.focus()
  assert.deepEqual(second.getSnapshot().state.pauseReasons, [])
  assert.equal(scheduler.pending, 1)
  second.disconnect()
  assert.equal(scheduler.pending, 0)
})

class FakeScheduler {
  callbacks = new Map()
  nextToken = 1
  get pending() { return this.callbacks.size }
  schedule(callback) { const token = this.nextToken++; this.callbacks.set(token, callback); return token }
  cancel(token) { this.callbacks.delete(token) }
  flush() { const callbacks = [...this.callbacks.values()]; this.callbacks.clear(); for (const callback of callbacks) callback() }
}

class FakeElement {
  attributes = new Map()
  listeners = new Map()
  tabIndex = -1
  hidden = false
  disabled = false
  id = ''
  parentNode = null
  ownerDocument = { defaultView: null, activeElement: null, hasFocus: () => true }
  addEventListener(type, listener) { const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  setAttribute(name, value) { this.attributes.set(name, value) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  contains(element) { return element === this }
  emit(type, event = {}) { for (const listener of this.listeners.get(type) ?? []) listener({ target: this, relatedTarget: null, preventDefault() {}, ...event }) }
  focus() {}
}
