import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createCarousel } from '../.verification-dist/carousel.js'

test('terminal carousel owns movement, position, and pause keys', () => {
  const carousel = createCarousel({ slides: ['a', 'b'] })
  carousel.handleKeyboardInput({ key: 'right' })
  carousel.handleKeyboardInput({ key: 'space' })
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  assert.equal(carousel.getSnapshot().state.paused, true)
  assert.deepEqual(carousel.getPosition(), { index: 1, count: 2, visible: 1 })
})

test('terminal carousel preserves controlled slide and pause values', () => {
  const changes = []
  const carousel = createCarousel({
    slides: ['a', 'b'],
    value: 'a',
    paused: false,
    onValueChange: (value) => changes.push(['value', value]),
    onPausedChange: (value) => changes.push(['paused', value]),
  })
  carousel.handleKeyboardInput({ key: 'right' })
  carousel.handleKeyboardInput({ key: 'space' })
  assert.deepEqual(changes, [['value', 'b'], ['paused', true]])
  assert.equal(carousel.getSnapshot().state.cursor.current, 'a')
  unwrap(carousel.syncControlledValues({ value: 'b', paused: true }))
  assert.equal(carousel.getSnapshot().state.paused, true)
  assert.equal(carousel.syncControlledValues({ value: 'a' }).ok, false)
})

test('terminal carousel autoplay advances, honors orientation, and disconnects', () => {
  const scheduler = new FakeScheduler()
  const carousel = createCarousel({
    slides: ['a', 'b'],
    orientation: 'vertical',
    autoplay: { delayMs: 1200, stopOnInteraction: false, scheduler },
  })
  assert.equal(carousel.handleKeyboardInput({ key: 'right' }), false)
  assert.equal(carousel.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(carousel.getSnapshot().state.cursor.current, 'b')
  scheduler.flush()
  assert.equal(carousel.getSnapshot().state.cursor.current, 'a')
  assert.equal(scheduler.pending, 1)
  carousel.disconnect()
  assert.equal(scheduler.pending, 0)
  carousel.handleKeyboardInput({ key: 'down' })
  carousel.handleEvent('next')
  assert.equal(scheduler.pending, 0, 'nothing turns a carousel that has ended')
})

test('terminal carousel stops for a person who moves, and turns again when asked', () => {
  const scheduler = new FakeScheduler(), pauses = []
  const carousel = createCarousel({
    slides: ['a', 'b', 'c'], autoplay: { scheduler }, onPausedChange: (paused) => pauses.push(paused),
  })
  assert.equal(carousel.handleKeyboardInput({ key: 'right', ctrlKey: true }), false)
  carousel.handleKeyboardInput({ key: 'right' })
  assert.deepEqual(pauses, [true])
  assert.equal(scheduler.pending, 0)
  carousel.handleKeyboardInput({ key: 'space' })
  scheduler.flush()
  assert.equal(carousel.getSnapshot().state.cursor.current, 'c')
  carousel.disconnect()
})

test('terminal carousel takes other slides and rules while it is in use', () => {
  const scheduler = new FakeScheduler()
  const carousel = createCarousel({ slides: ['a', 'b', 'c'], defaultValue: 'b', autoplay: { scheduler } })
  const [running] = scheduler.callbacks.keys()
  unwrap(carousel.configure({ slides: ['z', 'b'], autoplay: { scheduler }, orientation: 'vertical' }))
  assert.deepEqual([...scheduler.callbacks.keys()], [running], 'a slide that stays keeps the time that it has left')
  assert.deepEqual(carousel.getPosition(), { index: 1, count: 2, visible: 1 })
  assert.equal(carousel.handleKeyboardInput({ key: 'right' }), false)
  assert.equal(carousel.configure({ slides: ['z', 'z'] }).ok, false)
  assert.equal(carousel.handleKeyboardInput({ key: 'up' }), true, 'refused rules leave the old ones in place')
  assert.equal(carousel.getSnapshot().state.cursor.current, 'z')
  carousel.disconnect()
})

class FakeScheduler {
  callbacks = new Map()
  nextToken = 1
  get pending() { return this.callbacks.size }
  schedule(callback) { const token = this.nextToken++; this.callbacks.set(token, callback); return token }
  cancel(token) { this.callbacks.delete(token) }
  flush() { const callbacks = [...this.callbacks.values()]; this.callbacks.clear(); for (const callback of callbacks) callback() }
}
