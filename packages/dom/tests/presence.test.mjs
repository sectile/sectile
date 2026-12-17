import assert from 'node:assert/strict'
import test from 'node:test'
import { createPresence, retainExitPresence } from '../.verification-dist/presence.js'

test('presence is SSR-safe and an initially closed surface does not start an exit generation', () => {
  const element = new FakeElement(style({ transitionDuration: '100ms' }))
  const changes = []
  const presence = createPresence({ open: false, element, onPresentChange: (present) => changes.push(present) })

  assert.equal(presence.getPresent(), false)
  assert.equal(presence.update(false, element), false)
  assert.equal(element.listenerCount(), 0)
  assert.deepEqual(changes, [])
  presence.disconnect()
})

test('suspended presence cancels work without closure and resumes current state without stale motion', () => {
  const first = new FakeElement(style({ transitionDuration: '100ms' }))
  const second = new FakeElement(style({ transitionDuration: '100ms' }))
  const changes = [], timers = new Map(); let nextTimer = 0
  const originalSetTimeout = globalThis.setTimeout, originalClearTimeout = globalThis.clearTimeout
  globalThis.setTimeout = callback => { const id = ++nextTimer; timers.set(id, callback); return id }
  globalThis.clearTimeout = id => { timers.delete(id) }
  const presence = createPresence({ open: true, element: first, onPresentChange: value => changes.push(value) })
  try {
    for (let turn = 0; turn < 3; turn++) {
      presence.update(false, first)
      const stale = [...timers.values(), ...(first.listeners.get('transitionend') ?? [])]
      assert.equal(timers.size, 1); assert.equal(first.listenerCount(), 4)
      presence.suspend(); presence.suspend()
      assert.equal(timers.size, 0); assert.equal(first.listenerCount(), 0)
      assert.equal(presence.getPresent(), true); assert.deepEqual(changes, [])
      presence.update(false, second); presence.update(true, second)
      assert.equal(second.listenerCount(), 0); assert.equal(timers.size, 0)
      assert.equal(presence.resume(true, second), true)
      for (const finish of stale) finish({ target: first })
      presence.resume(true, first)
      assert.equal(presence.getPresent(), true); assert.deepEqual(changes, [])
    }
    presence.update(false, first); presence.suspend()
    assert.equal(presence.resume(false, second), false, 'a discarded exit is not replayed')
    assert.deepEqual(changes, [false]); assert.equal(timers.size, 0); assert.equal(second.listenerCount(), 0)
    presence.update(true, second); presence.update(false, second)
    assert.equal(timers.size, 1); assert.equal(second.listenerCount(), 4, 'future normal exits still own motion')
    presence.suspend(); presence.disconnect()
    presence.update(true, first); presence.resume(true, first); presence.suspend()
    assert.equal(timers.size, 0); assert.equal(first.listenerCount() + second.listenerCount(), 0)
    assert.deepEqual(changes, [false, true], 'terminal disposal cannot resume or publish')
  } finally {
    presence.disconnect(); globalThis.setTimeout = originalSetTimeout; globalThis.clearTimeout = originalClearTimeout
  }
})

test('presence does not hold an element for transitions the stylesheet marks as not leaving', () => {
  const ignore = ' Background-Color, color ,border-color, box-shadow'
  const feedback = style({
    transitionProperty: 'background-color, color, border-color, box-shadow',
    transitionDuration: '140ms',
    transitionDelay: '0ms',
    getPropertyValue: name => name === '--sectile-presence-ignore' ? ignore : '',
  })
  const plain = new FakeElement(new FakeView(feedback))
  const changes = []
  const closing = createPresence({ open: true, element: plain, onPresentChange: (present) => changes.push(present) })
  assert.equal(closing.update(false, plain), false)
  assert.equal(plain.listenerCount(), 0)
  assert.deepEqual(changes, [false])

  // Without the list, the same colour transitions are exit motion like any other.
  const unmarked = new FakeElement(new FakeView(style({
    transitionProperty: 'background-color, color',
    transitionDuration: '140ms',
    transitionDelay: '0ms',
  })))
  const holding = createPresence({ open: true, element: unmarked })
  assert.equal(holding.update(false, unmarked), true)
  holding.disconnect()

  const view = new FakeView(style({
    transitionProperty: 'background-color, opacity',
    transitionDuration: '140ms, 40ms',
    transitionDelay: '0ms',
    getPropertyValue: name => name === '--sectile-presence-ignore' ? ignore : '',
  }))
  const fading = new FakeElement(view)
  const leaving = createPresence({ open: true, element: fading })
  assert.equal(leaving.update(false, fading), true)
  view.now = 40
  fading.emit('transitionend')
  assert.equal(leaving.getPresent(), false)
})

test('presence waits for the longest transition on the owner element', () => {
  const view = new FakeView(style({
    transitionProperty: 'opacity, transform',
    transitionDuration: '5ms, 40ms',
    transitionDelay: '0ms',
  }))
  const element = new FakeElement(view)
  const changes = []
  const presence = createPresence({ open: true, element, onPresentChange: (present) => changes.push(present) })

  assert.equal(presence.update(false, element), true)
  assert.equal(element.listenerCount(), 4)
  view.now = 5
  element.emit('transitionend')
  assert.equal(presence.getPresent(), true)
  view.now = 40
  element.emit('transitionend')
  assert.equal(presence.getPresent(), false)
  assert.equal(element.listenerCount(), 0)
  assert.deepEqual(changes, [false])
  presence.disconnect()
})

test('presence normalizes animation lists and ignores non-finite iterations', () => {
  const view = new FakeView(style({
    animationName: 'fade, pulse, hold',
    animationDuration: '10ms, 20ms',
    animationDelay: '0ms, -5ms',
    animationIterationCount: '2, 3, infinite',
  }))
  const element = new FakeElement(view)
  const presence = createPresence({ open: true, element })

  assert.equal(presence.update(false, element), true)
  view.now = 54
  element.emit('animationend')
  assert.equal(presence.getPresent(), true)
  view.now = 55
  element.emit('animationend')
  assert.equal(presence.getPresent(), false)
  presence.disconnect()
})

test('reopen and element replacement cancel stale exit generations', () => {
  const firstView = new FakeView(style({ transitionDuration: '100ms' }))
  const secondView = new FakeView(style())
  const first = new FakeElement(firstView)
  const second = new FakeElement(secondView)
  const changes = []
  const presence = createPresence({ open: true, element: first, onPresentChange: (present) => changes.push(present) })

  presence.update(false, first)
  assert.equal(first.listenerCount(), 4)
  presence.update(true, first)
  assert.equal(first.listenerCount(), 0)
  firstView.now = 100
  first.emit('transitionend')
  assert.equal(presence.getPresent(), true)

  presence.update(false, first)
  assert.equal(first.listenerCount(), 4)
  assert.equal(presence.update(false, second), false)
  assert.equal(first.listenerCount(), 0)
  assert.equal(second.listenerCount(), 0)
  first.emit('transitionend')
  assert.deepEqual(changes, [false])
  presence.disconnect()
})

test('completion releases resources before a reentrant present-change callback', () => {
  const view = new FakeView(style({ transitionDuration: '10ms' }))
  const element = new FakeElement(view)
  const changes = []
  let presence
  presence = createPresence({
    open: true,
    element,
    onPresentChange: (present) => {
      changes.push(present)
      if (!present) {
        assert.equal(element.listenerCount(), 0)
        presence.update(true, element)
      }
    },
  })

  presence.update(false, element)
  view.now = 10
  element.emit('transitionend')
  assert.equal(presence.getPresent(), true)
  assert.equal(element.listenerCount(), 0)
  assert.deepEqual(changes, [false, true])
  presence.disconnect()
})

test('fallback completion and disconnect both leave zero owned resources', async () => {
  const element = new FakeElement(style({ transitionDuration: '1ms' }))
  const changes = []
  const presence = createPresence({ open: true, element, onPresentChange: (present) => changes.push(present) })

  presence.update(false, element)
  assert.equal(element.listenerCount(), 4)
  await new Promise((resolve) => setTimeout(resolve, 70))
  assert.equal(presence.getPresent(), false)
  assert.equal(element.listenerCount(), 0)
  assert.deepEqual(changes, [false])

  const second = new FakeElement(style({ transitionDuration: '100ms' }))
  const disconnectedChanges = []
  const disconnected = createPresence({ open: true, element: second, onPresentChange: (present) => disconnectedChanges.push(present) })
  disconnected.update(false, second)
  disconnected.disconnect()
  assert.equal(second.listenerCount(), 0)
  second.view.now = 100
  second.emit('transitionend')
  assert.deepEqual(disconnectedChanges, [])
})

test('live zero-motion cancellation releases the retained owner exactly once without extending finite tracks', () => {
  for (const event of ['transitioncancel', 'animationcancel']) {
    const view = new FakeView(style({ transitionDuration: '100ms' }))
    const element = new FakeElement(view), changes = []
    const presence = createPresence({ open: true, element, onPresentChange: value => changes.push(value) })
    presence.update(false, element)
    view.computedStyle = style()
    for (const listener of element.listeners.get(event) ?? []) listener({ target: {} })
    assert.equal(presence.getPresent(), true, 'descendant cancellation is not the owner')
    element.emit(event)
    assert.equal(presence.getPresent(), false)
    assert.equal(element.listenerCount(), 0)
    element.emit(event); element.emit('transitionend')
    assert.deepEqual(changes, [false])
    presence.update(true, element)
    view.computedStyle = style({ transitionDuration: '100ms' })
    presence.update(false, element)
    view.now = 60; element.emit(event)
    assert.equal(presence.getPresent(), true, 'another finite track can still own presentation')
    view.now = 100; element.emit('transitionend')
    assert.equal(presence.getPresent(), false, 'cancellation keeps the original completion deadline')
    assert.equal(element.listenerCount(), 0)
    presence.disconnect()
  }
})

test('presence caps consumer-controlled fallback waits at sixty seconds', () => {
  const element = new FakeElement(style({ transitionDuration: '120s' }))
  const originalSetTimeout = globalThis.setTimeout
  const originalClearTimeout = globalThis.clearTimeout
  let capturedDelay
  globalThis.setTimeout = (_callback, delay) => {
    capturedDelay = delay
    return 1
  }
  globalThis.clearTimeout = () => {}
  try {
    const presence = createPresence({ open: true, element })
    presence.update(false, element)
    assert.equal(capturedDelay, 60_000)
    presence.disconnect()
    assert.equal(element.listenerCount(), 0)
  } finally {
    globalThis.setTimeout = originalSetTimeout
    globalThis.clearTimeout = originalClearTimeout
  }
})

test('exit presence completes immediately when no finite browser animation is active', () => {
  const element = new FakeElement(style())
  let completions = 0
  const cancel = retainExitPresence(element, () => { completions += 1 })

  assert.equal(cancel, null)
  assert.equal(completions, 1)
})

test('exit presence waits for every finite browser animation before completing', async () => {
  const first = deferred()
  const second = deferred()
  const element = new FakeElement(style())
  element.animations = [
    fakeAnimation(first.promise, 20),
    fakeAnimation(second.promise, 50),
    fakeAnimation(new Promise(() => {}), Number.POSITIVE_INFINITY),
    fakeAnimation(new Promise(() => {}), 50, 'paused'),
    fakeAnimation(new Promise(() => {}), 50, 'idle'),
  ]
  let completions = 0
  const cancel = retainExitPresence(element, () => { completions += 1 })

  assert.equal(typeof cancel, 'function')
  first.resolve()
  await Promise.resolve()
  assert.equal(completions, 0)
  second.resolve()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(completions, 1)
})

test('cancelled exit presence ignores stale animation completion', async () => {
  const completion = deferred()
  const element = new FakeElement(style())
  element.animations = [fakeAnimation(completion.promise, 100)]
  let completions = 0
  const cancel = retainExitPresence(element, () => { completions += 1 })

  assert.equal(typeof cancel, 'function')
  cancel?.()
  completion.resolve()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(completions, 0)
})

class FakeView {
  constructor(computedStyle) {
    this.computedStyle = computedStyle
    this.now = 0
    this.performance = { now: () => this.now }
  }
  getComputedStyle() { return this.computedStyle }
}

class FakeElement {
  constructor(viewOrStyle) {
    this.view = viewOrStyle instanceof FakeView ? viewOrStyle : new FakeView(viewOrStyle)
    this.ownerDocument = { defaultView: this.view }
    this.listeners = new Map()
    this.animations = []
  }
  getAnimations() { return this.animations }
  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  emit(type) { for (const listener of [...(this.listeners.get(type) ?? [])]) listener({ target: this }) }
  listenerCount() { return [...this.listeners.values()].reduce((total, listeners) => total + listeners.size, 0) }
}

function deferred() {
  let resolve
  const promise = new Promise((next) => { resolve = next })
  return { promise, resolve }
}

function fakeAnimation(finished, endTime, playState = 'running') {
  return { finished, playState, effect: { getComputedTiming: () => ({ endTime }) } }
}

function style(overrides = {}) {
  return {
    transitionProperty: 'all',
    transitionDuration: '0s',
    transitionDelay: '0s',
    animationName: 'none',
    animationDuration: '0s',
    animationDelay: '0s',
    animationIterationCount: '1',
    ...overrides,
  }
}
