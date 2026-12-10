import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveCarouselSwipe, resolveCarouselSwipeEnd } from '../../.verification-dist/carousel.js'

const base = { dx: 0, dy: 0, extent: 400, locked: false, canPrevious: true, canNext: true }

test('a carousel swipe locks to the horizontal axis only after a clear horizontal lead', () => {
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: -9 }), { phase: 'pending' })
  // A move inside the axis ratio waits rather than locking either way.
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: -11, dy: 10 }), { phase: 'pending' })
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: -10, dy: 10 }), { phase: 'rejected' })
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: -30, dy: 10 }), { phase: 'dragging', event: 'next', offset: -30 })
  // Once locked, a later vertical drift keeps the swipe.
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: -30, dy: 40, locked: true }), { phase: 'dragging', event: 'next', offset: -30 })
})

test('a carousel swipe follows direction, caps its drag and resists where it cannot move', () => {
  assert.deepEqual(resolveCarouselSwipe({ ...base, dx: 40, direction: 'rtl' }), { phase: 'dragging', event: 'next', offset: 40 })
  assert.equal(resolveCarouselSwipe({ ...base, dx: -500, locked: true }).offset, -180)
  assert.equal(resolveCarouselSwipe({ ...base, dx: 50, locked: true, canPrevious: false }).offset, 10)
})

test('a released carousel swipe commits past a width-scaled threshold', () => {
  const locked = { ...base, locked: true }
  // 16% of 400 is 64, within the 36 to 72 pixel bounds.
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: -63 }), null)
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: -64 }), 'next')
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: 64, direction: 'rtl' }), 'next')
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: 40, extent: 100 }), 'previous')
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: -71, extent: 1000 }), null)
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: -80, dy: 70 }), null)
  assert.equal(resolveCarouselSwipeEnd({ ...base, dx: -80 }), null)
  assert.equal(resolveCarouselSwipeEnd({ ...locked, dx: -80, canNext: false }), null)
})
