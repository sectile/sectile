import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '../../.verification-dist/structures/sequence.js'
import {
  applyCarouselEvent,
  canMoveCarousel,
  createCarouselController,
  createCarouselRotation,
  createCarouselState,
  getCarouselPosition,
  isCarouselRotationPaused,
  synchronizeCarouselState,
  tryCreateCarouselState,
} from '../../.verification-dist/carousel.js'
import {
  applyReferenceCarouselEvent,
  createReferenceCarouselState,
  synchronizeReferenceCarousel,
} from '../../.verification-dist/internal/reference/composites/carousel.reference.js'
import { powerset, unwrap } from '../support.mjs'

const REASONS = ['focus', 'hover', 'visibility']
const MOVES = ['next', 'previous', 'first', 'last', ...['a', 'c', 'missing'].map((id) => ({ type: 'focus', id }))]
const EVENTS = [
  ...MOVES, ...MOVES.map((move) => ({ type: 'interact', move })), 'pause', 'resume', 'toggle-pause',
  ...REASONS.flatMap((reason) => ['pause-for', 'resume-for'].map((type) => ({ type, reason }))),
]
const SLIDES = [[], ['a'], ['a', 'b'], ['a', 'b', 'c']]

function* states(ids) {
  for (const current of [null, ...ids]) {
    for (const paused of [false, true]) {
      for (const pauseReasons of powerset(REASONS)) yield [current, paused, pauseReasons]
    }
  }
}

test('every event of a carousel matches an independent reference', () => {
  let transitions = 0
  for (const ids of SLIDES) {
    const slides = createSequence(ids)
    for (const [current, paused, pauseReasons] of states(ids)) {
      const state = createCarouselState(slides, { current, paused, pauseReasons })
      for (const wrap of [undefined, true, false]) {
        for (const stopOnInteraction of [undefined, true, false]) {
          for (const event of EVENTS) {
            const policies = { wrap, stopOnInteraction }
            const actual = applyCarouselEvent(slides, state, event, policies)
            const expected = applyReferenceCarouselEvent(ids, createReferenceCarouselState(current, paused, pauseReasons), event, policies)
            if (!actual.ok) {
              assert.deepEqual({ ok: false, errorClass: actual.error.class, errorCode: actual.error.code }, expected)
            } else {
              assert.deepEqual(actual.value.state, expected.value, JSON.stringify({ ids, state, event, policies }))
              assert.deepEqual(actual.value.commands, [])
              // Hosts compare the state itself to find out whether there is anything to show.
              assert.equal(actual.value.state === state, same(actual.value.state, state))
            }
            transitions += 1
          }
        }
      }
    }
  }
  assert.equal(transitions, 10 * 16 * 9 * EVENTS.length)
})

test('every change of the owner matches an independent reference', () => {
  let changes = 0
  for (const previousIDs of SLIDES) {
    const previousSlides = createSequence(previousIDs)
    for (const ids of [...powerset(['a', 'b', 'c', 'd']), ['c', 'a', 'b']]) {
      const slides = createSequence(ids)
      for (const [shown, paused, pauseReasons] of states(previousIDs)) {
        const state = createCarouselState(previousSlides, { current: shown, paused, pauseReasons })
        for (const owner of [{}, { current: null }, { current: 'b' }, { current: 'gone' }, { paused: true }, { current: 'c', paused: false }]) {
          const next = unwrap(synchronizeCarouselState(slides, state, { ...owner, previousSlides }))
          assert.deepEqual(next, synchronizeReferenceCarousel(previousIDs, ids, state, owner), JSON.stringify({ previousIDs, ids, state, owner }))
          assert.equal(next === state, same(next, state))
          assert.equal(next.cursor.current === null || slides.contains(next.cursor.current), true)
          changes += 1
        }
      }
    }
  }
  assert.equal(changes, 10 * 16 * 17 * 6)
})

test('a state or an event that a carousel does not know is refused', () => {
  const slides = createSequence(['a', 'b'])
  for (const input of [{ paused: 'no' }, { paused: null }, { pauseReasons: ['tired'] }, { pauseReasons: 'focus' }]) {
    assert.equal(tryCreateCarouselState(slides, input).error.code, 'invalid-carousel-pause')
  }
  assert.equal(tryCreateCarouselState(slides, { current: 'c' }).error.code, 'carousel-cursor-outside-slides')
  const state = createCarouselState(slides, { current: 'a' })
  for (const event of [
    'announce', null, undefined, 1, {}, { type: 'focus' }, { type: 'pause-for' }, { type: 'resume-for', reason: 'tired' },
    { type: 'interact' }, { type: 'interact', move: 'pause' }, { type: 'interact', move: { type: 'interact', move: 'next' } },
  ]) {
    const { error } = applyCarouselEvent(slides, state, event)
    assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-carousel-event'], JSON.stringify(event))
  }
  const { error } = applyCarouselEvent(slides, { ...state, paused: 'no' }, 'next')
  assert.deepEqual([error.class, error.code], ['transition-rejection', 'invalid-carousel-pause'])
})

test('a carousel tells its position, and whether anything follows', () => {
  const slides = createSequence(['a', 'b', 'c'])
  const positions = [null, 'a', 'b', 'c'].map((current) => getCarouselPosition(slides, createCarouselState(slides, { current })))
  assert.deepEqual(positions, [null, 0, 1, 2].map((index) => ({ index, count: 3 })))
  const open = (position, wrap) => ['previous', 'next'].map((move) => canMoveCarousel(position, move, { wrap }))
  assert.deepEqual(positions.map((position) => open(position, false)), [[true, true], [false, true], [true, true], [true, false]])
  assert.deepEqual(positions.map((position) => open(position, true)), Array(4).fill([true, true]))
  assert.deepEqual([0, 1].map((count) => open({ index: count === 0 ? null : 0, count })), [[false, false], [false, false]])
  assert.equal(isCarouselRotationPaused(createCarouselState(slides, { pauseReasons: ['hover', 'hover'] })), true)
  assert.equal(isCarouselRotationPaused(createCarouselState(slides)), false)
})

const host = {
  toEvent: (input) => (input === '?' ? null : { type: 'interact', move: input }),
  toEffect: () => { throw new Error('A carousel asks its host for nothing.') },
  unsupported: (input, name) => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: `${name} has no use for ${input}.` }),
}

/** A carousel with the values that its owner holds, which are set when the owner accepts. */
function owned({ held = {}, accepts = true, ...options }) {
  const values = { ...held }, heard = []
  const controller = unwrap(createCarouselController({
    slides: ['a', 'b', 'c'], ...options, ...held,
    onValueChange: (value) => { heard.push(['value', value]); if ('value' in held && accepts) values.value = value },
    onPausedChange: (paused) => { heard.push(['paused', paused]); if ('paused' in held && accepts) values.paused = paused },
  }, host))
  return { controller, values, heard, answer: () => unwrap(controller.syncControlledValues(values)) }
}
const read = (controller) => {
  const { cursor, paused, pauseReasons } = controller.getSnapshot().state
  return [cursor.current, paused, ...pauseReasons]
}

test('a carousel starts with its first slide and turns only when it is told to', () => {
  const still = owned({}).controller
  assert.deepEqual([read(still), still.getRotationDelay()], [['a', false], null])
  assert.equal(owned({ autoplay: true }).controller.getRotationDelay(), 5000)
  assert.equal(owned({ autoplay: { delayMs: 20 }, defaultValue: 'c' }).controller.getRotationDelay(), 20)
  assert.equal(owned({ autoplay: { delayMs: 20 }, defaultValue: 'c', policies: { wrap: false } }).controller.getRotationDelay(), null)
  for (const options of [{ slides: ['a'] }, { slides: [] }, { disabled: true }, { defaultPaused: true }, { held: { value: null } }]) {
    assert.equal(owned({ autoplay: true, ...options }).controller.getRotationDelay(), null, JSON.stringify(options))
  }
  for (const delayMs of [0, -1, NaN, Infinity]) {
    const { error } = createCarouselController({ slides: ['a'], autoplay: { delayMs } }, host)
    assert.equal(error.code, 'carousel-autoplay-delay-invalid')
  }
  assert.equal(createCarouselController({ slides: ['a'], defaultValue: 'b' }, host).error.code, 'carousel-cursor-outside-slides')
})

test('a person who moves stops the rotation, and only then', () => {
  for (const [autoplay, stops] of [[false, false], [true, true], [{ delayMs: 5 }, true], [{ stopOnInteraction: false }, false]]) {
    const { controller, heard } = owned({ autoplay })
    controller.handleEvent('next')
    assert.deepEqual(read(controller), ['b', false])
    unwrap(controller.handleKeyboardInput('next'))
    assert.deepEqual(read(controller), ['c', stops], JSON.stringify(autoplay))
    assert.deepEqual(heard, [['value', 'b'], ['value', 'c'], ...(stops ? [['paused', true]] : [])])
  }
})

test('an owner that accepts gets the carousel that keeps its values itself, and one that refuses keeps its own', () => {
  const start = { value: 'a', paused: false }
  for (const names of powerset(Object.keys(start))) {
    const held = Object.fromEntries(names.map((name) => [name, start[name]]))
    const free = owned({ autoplay: true }), agreeing = owned({ autoplay: true, held }), refusing = owned({ autoplay: true, held, accepts: false })
    for (const event of EVENTS) {
      free.controller.handleEvent(event)
      agreeing.controller.handleEvent(event)
      agreeing.answer()
      refusing.controller.handleEvent(event)
      refusing.answer()
      assert.deepEqual(read(agreeing.controller), read(free.controller), JSON.stringify({ names, event }))
      const { value, paused } = held, [current, stopped] = read(refusing.controller)
      assert.deepEqual([value ?? current, paused ?? stopped], [current, stopped])
    }
    assert.deepEqual(agreeing.heard, free.heard)
  }
})

test('a disabled carousel still learns who waits for what', () => {
  const { controller } = owned({ autoplay: true, disabled: true })
  assert.equal(controller.handleEvent('next').error.code, 'interaction-disabled')
  assert.equal(controller.handleEvent('toggle-pause').error.code, 'interaction-disabled')
  assert.deepEqual(['next', 'previous'].map(controller.canMove), [false, false])
  unwrap(controller.handleEvent({ type: 'pause-for', reason: 'hover' }))
  unwrap(controller.configure({ slides: ['a', 'b'], autoplay: true }))
  assert.deepEqual([read(controller), controller.getRotationDelay()], [['a', false, 'hover'], null])
  unwrap(controller.handleEvent({ type: 'resume-for', reason: 'hover' }))
  assert.equal(controller.getRotationDelay(), 5000)
})

test('a slide that is gone gives way to the one at its place, and an owner hears of it', () => {
  const free = owned({ defaultValue: 'b' }), held = owned({ held: { value: 'b' } })
  unwrap(free.controller.configure({ slides: ['a', 'c'] }))
  unwrap(held.controller.configure({ slides: ['a', 'c'] }, held.values))
  assert.deepEqual([read(free.controller), read(held.controller)], [['c', false], ['c', false]])
  assert.deepEqual([free.heard, held.heard], [[], [['value', 'c']]])
  unwrap(free.controller.configure({ slides: ['a'] }))
  assert.deepEqual([read(free.controller), free.controller.getPosition()], [['a', false], { index: 0, count: 1 }])
  unwrap(free.controller.configure({ slides: [] }))
  assert.deepEqual(read(free.controller), [null, false])
  unwrap(free.controller.configure({ slides: ['x', 'y'] }))
  assert.deepEqual([read(free.controller), free.controller.slides.ids], [['x', false], ['x', 'y']])
  assert.equal(held.controller.configure({ slides: ['a', 'a'] }, held.values).error.code, 'duplicate-id')
  assert.equal(held.controller.configure({ slides: ['a'] }).error.code, 'controlled-shape-mismatch')
  const none = owned({ held: { value: null } })
  assert.deepEqual([read(none.controller), none.heard], [[null, false], []])
})

/** Counts the time by hand. A late clock still calls what was canceled, as a timer that has already fired does. */
function clock({ late = false } = {}) {
  let next = 0
  const waiting = new Map()
  return {
    waiting,
    schedule: (callback, delayMs) => { next += 1; waiting.set(next, { callback, delayMs }); return next },
    cancel: (token) => { if (!late) waiting.delete(token) },
    elapse: () => { const due = [...waiting.values()]; waiting.clear(); for (const { callback } of due) callback() },
  }
}
function rotating(options, more) {
  const time = clock(more), carousel = owned({ autoplay: { delayMs: 20, stopOnInteraction: false }, ...options })
  const rotation = createCarouselRotation(carousel.controller, () => time, () => { carousel.controller.handleEvent('next') })
  return { ...carousel, time, rotation }
}

test('a rotation keeps the time of a slide that stays, and starts again with another one', () => {
  const { controller, time, rotation } = rotating({})
  rotation.update()
  const [first] = time.waiting.keys()
  // The owner puts the same slides again, renames nothing, and moves nothing.
  unwrap(controller.configure({ slides: ['a', 'b', 'c', 'd'], autoplay: { delayMs: 20 } }))
  rotation.update()
  assert.deepEqual([...time.waiting.keys()], [first])
  controller.handleEvent('next')
  rotation.update()
  assert.equal(time.waiting.size, 1)
  assert.equal(time.waiting.has(first), false)
  unwrap(controller.configure({ slides: ['a', 'b', 'c', 'd'], autoplay: { delayMs: 40 } }))
  rotation.update()
  assert.deepEqual([...time.waiting.values()].map(({ delayMs }) => delayMs), [40])
  time.elapse()
  assert.equal(read(controller)[0], 'c')
  assert.equal(time.waiting.size, 1)
})

test('a rotation waits for a person, goes on after them, and ends at the last slide', () => {
  const { controller, time, rotation } = rotating({ policies: { wrap: false } })
  rotation.update()
  for (const reason of REASONS) {
    controller.handleEvent({ type: 'pause-for', reason })
    rotation.update()
    assert.equal(time.waiting.size, 0)
    controller.handleEvent({ type: 'resume-for', reason })
    rotation.update()
    assert.equal(time.waiting.size, 1)
  }
  for (const shown of ['b', 'c', 'c']) {
    time.elapse()
    assert.equal(read(controller)[0], shown)
  }
  assert.equal(time.waiting.size, 0)
})

test('a rotation asks an owner again that did not go on, also after a callback that failed', () => {
  const { controller, time, rotation, heard } = rotating({ held: { value: 'a' }, accepts: false })
  rotation.update()
  for (let turn = 1; turn <= 3; turn += 1) {
    time.elapse()
    assert.deepEqual([read(controller)[0], heard.length, time.waiting.size], ['a', turn, 1])
  }
  const failing = clock()
  const other = createCarouselRotation(controller, () => failing, () => { throw new Error('refused') })
  other.update()
  assert.throws(failing.elapse, /refused/)
  assert.equal(failing.waiting.size, 1)
})

test('a rotation that has stopped never turns again, whatever its clock still calls', () => {
  const { controller, time, rotation } = rotating({}, { late: true })
  rotation.update()
  controller.handleEvent('next')
  rotation.update()
  assert.equal(time.waiting.size, 2)
  time.elapse()
  assert.equal(read(controller)[0], 'c')
  rotation.stop()
  time.elapse()
  rotation.update()
  assert.deepEqual([read(controller)[0], time.waiting.size], ['c', 0])
})

function same(left, right) {
  return left.cursor.current === right.cursor.current && left.paused === right.paused
    && left.pauseReasons.length === right.pauseReasons.length
    && left.pauseReasons.every((reason, index) => reason === right.pauseReasons[index])
}
