import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { unwrap } from '@sectile/core/result'
import { createCarousel } from '../.verification-dist/carousel.js'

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
  assert.deepEqual(carousel.getPosition(), { index: 1, count: 2 })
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
  assert.equal(previous.disabled, true)
  indicatorB.emit('click')
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(indicatorB.attributes.get('aria-selected'), 'true')
  assert.equal(indicatorB.attributes.get('aria-controls'), `${root.id}-slide-2`)
  assert.equal(next.disabled, true)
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
  root.emit('mouseenter')
  assert.deepEqual(carousel.getSnapshot().state.pauseReasons, ['hover'])
  assert.equal(scheduler.pending, 0)
  root.emit('mouseleave')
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
  assert.equal(pause.attributes.get('aria-pressed'), 'true')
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
