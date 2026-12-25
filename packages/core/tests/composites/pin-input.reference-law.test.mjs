/* Composite evidence: a code without gaps, the place of the person in it, grouped texts, refused moves and the owner's answers */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyPinInputEvent, createPinInputController, createPinInputState, tryCreatePinInputState,
} from '../../.verification-dist/pin-input.js'
import { unwrap } from '../support.mjs'

const DIGITS = { accept: (character) => /^\d$/.test(character) }
const HOST = { toEvent: (input) => input, toEffect: (command) => command, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-key', message: '' }) }
const typed = (text) => Array.from(text, (value) => ({ type: 'input', value }))
const focus = (index) => ({ type: 'focus', index })
const text = ({ values }) => values.join('')
const read = ({ current, inserting, ...state }) => [text(state), current, inserting]
const run = (state, events, policies) => events.reduce((held, event) => {
  const result = applyPinInputEvent(held, event, policies)
  return result.ok ? result.value.state : held
}, state)

/** The same rules on one string, as a text field with a caret would have them. Null is a refusal. */
function step(count, [code, place, inserting], event, accept = () => true) {
  const end = code.length, at = Math.min(place, end)
  const settle = (next, position, insert) => {
    const allowed = [...next].every((character, index) => character === code[index] || accept(character, index))
    return allowed ? [next, Math.min(position, count - 1), insert && next.length < count && position < next.length] : null
  }
  if (event === 'next') return place < end && place < count - 1 ? [code, place + 1, false] : [code, place, inserting]
  if (event === 'previous') return place === 0 ? [code, place, inserting] : [code, place > end ? end : place - 1, false]
  if (event.type === 'focus') return event.index === place ? [code, place, inserting] : [code, event.index, false]
  if (event === 'delete') return at < end ? settle(code.slice(0, at) + code.slice(at + 1), at, true) : [code, place, inserting]
  if (event === 'backspace') {
    const from = inserting || at === end ? at - 1 : at
    return from < 0 ? [code, place, inserting] : settle(code.slice(0, from) + code.slice(from + 1), from, true)
  }
  const added = event.value.replace(/[\s-]/g, '')
  if (added === '') return null
  if (added.length >= count) return settle(added.slice(0, count), count, false)
  let next = code, position = at
  for (const character of added.slice(0, count - at)) {
    next = next.slice(0, position) + character + next.slice(inserting && next.length < count ? position : position + 1)
    position += 1
  }
  return settle(next, position, inserting)
}

test('a pin input matches one text with a caret over every short run of events', () => {
  const events = [
    'next', 'previous', 'backspace', 'delete', ...[0, 1, 2, 3].map(focus), ...typed('1x- '),
    ...['pq', 'p-q', 'pqr', 'pq rs', 'pqrst', ''].map((value) => ({ type: 'input', value })),
  ]
  // The first cell takes a letter and the others anything but `x`, so a removal can be refused.
  for (const accept of [undefined, (character, index) => index === 0 ? /[a-z]/.test(character) : character !== 'x' && character !== '-']) {
    const seen = new Map(), queue = [createPinInputState(4)]
    while (queue.length > 0) {
      const state = queue.pop(), key = JSON.stringify(read(state))
      if (seen.has(key)) continue
      seen.set(key, state)
      for (const event of events) {
        const result = applyPinInputEvent(state, event, accept === undefined ? {} : { accept }), expected = step(4, read(state), event, accept)
        const label = `${key} ${JSON.stringify(event)}`
        if (expected === null) { assert.equal(result.error?.code, 'pin-input-value-rejected', label); continue }
        const { state: next, commands } = unwrap(result)
        assert.deepEqual(read(next), expected, label)
        assert.equal(next === state, JSON.stringify(expected) === key, label)
        assert.deepEqual(commands, [
          ...(next.current === state.current ? [] : [{ type: 'focus-cell', index: next.current }]),
          ...(event.type === 'input' && !next.values.includes('') ? [{ type: 'complete', value: text(next) }] : []),
        ], label)
        queue.push(next)
      }
    }
    assert.ok(seen.size > 100, `${seen.size} states`)
  }
})

test('characters that are removed and typed again give the code back', () => {
  for (const key of ['backspace', 'delete']) {
    for (let place = 0; place < 6; place += 1) {
      for (let count = 1; count <= 6; count += 1) {
        const code = 'abcdef', removed = run(createPinInputState(6, code), [focus(place), ...Array(count).fill(key)])
        const lost = code.slice(removed.current, removed.current + code.length - text(removed).length)
        assert.equal(text(run(removed, typed(lost))), code, `${key} ${place} ${count}`)
      }
    }
  }
  const start = (code) => createPinInputState(6, code)
  assert.deepEqual(read(run(start('123456'), [focus(1), 'delete', 'delete', 'delete'])), ['156', 1, true])
  assert.deepEqual(read(run(start('193'), [focus(1), ...typed('2')])), ['123', 2, false])
  assert.deepEqual(read(run(start('193'), [focus(5), ...typed('2')])), ['1932', 4, false])
})

test('a pasted code may be written in groups, and one refused character refuses the text', () => {
  const place = (value, policies, state = createPinInputState(6, '9')) => {
    const result = applyPinInputEvent(state, { type: 'input', value }, policies)
    return result.ok ? text(result.value.state) : result.error.code
  }
  for (const value of ['123 456', '123-456', '12\u201334\u201356\n', ' 123456 7', '123456x']) assert.equal(place(value, DIGITS), '123456')
  assert.equal(place('123-456', {}), '123456')
  assert.equal(place('12-456', { accept: (character) => /[\d-]/.test(character) }), '12-456')
  for (const value of ['12a', 'a', ' ', '-', '']) assert.equal(place(value, DIGITS), 'pin-input-value-rejected')
  assert.equal(place('99', DIGITS, run(createPinInputState(6, '123456'), [focus(2)])), '129956')
  assert.equal(place('789', DIGITS, run(createPinInputState(6, '123456'), [focus(4)])), '123478')
  const letterFirst = { accept: (character, index) => (index === 0 ? /[a-z]/ : /\d/).test(character) }
  assert.equal(applyPinInputEvent(run(createPinInputState(4, 'a123'), [focus(0)]), 'delete', letterFirst).error.code, 'pin-input-value-rejected')
  assert.equal(text(run(createPinInputState(4, 'a123'), [focus(1), 'delete'], letterFirst)), 'a23')
})

test('a code has a limited count of cells and no gap', () => {
  for (const length of [0, 1.5, -1, 129, 2 ** 53 - 1, '4']) assert.equal(tryCreatePinInputState(length).error.code, 'invalid-pin-input-length')
  assert.equal(createPinInputState(128, '1').values.length, 128)
  assert.deepEqual(read(createPinInputState(4, ['1', '2', '', ''])), ['12', 2, false])
  assert.deepEqual(read(createPinInputState(4, '1234')), ['1234', 3, false])
  assert.deepEqual(createPinInputState(2, '\u{1f511}').values, ['\u{1f511}', ''])
  for (const value of ['12345', ['1', '', '3'], ['12'], [1]]) assert.equal(tryCreatePinInputState(4, value).error.code, 'invalid-pin-input-value')
  const state = createPinInputState(3, '1')
  for (const foreign of [
    null, {}, { ...state, values: [] }, { ...state, values: ['', '1', ''] }, { ...state, values: ['12', '', ''] }, { ...state, current: 3 },
    { ...state, current: 0.5 }, { ...state, inserting: undefined }, { ...state, inserting: true },
  ]) assert.equal(applyPinInputEvent(foreign, 'next').error.code, 'invalid-pin-input-state')
  for (const event of [null, 'paste', 3, { type: 'paste', value: '1' }, { type: 'input', value: 1 }]) {
    assert.equal(applyPinInputEvent(state, event).error.code, 'invalid-pin-input-event')
  }
  assert.equal(applyPinInputEvent(state, focus(0.5)).error.code, 'invalid-pin-input-index')
  assert.equal(applyPinInputEvent(state, focus(9)).value.state.current, 2)
})

/** A controlled pin input whose owner answers each code with `answer(next, held)`. */
function owned(length, initial, answer, options) {
  const told = [], completed = []
  let held = initial
  const controller = unwrap(createPinInputController({
    length, value: initial, onValueChange: (next) => { told.push(next); held = answer(next, held) }, onComplete: (code) => { completed.push(code) }, ...options,
  }, HOST))
  const send = (...events) => {
    for (const event of events) {
      controller.handleEvent(event)
      unwrap(controller.syncControlledValues({ value: held }))
    }
    return read(controller.getSnapshot().state)
  }
  return { controller, told, completed, send }
}

test('an owner that keeps, changes or refuses a code never costs the person a character', () => {
  const free = unwrap(createPinInputController({ length: 6, defaultValue: 'ABCDEF' }, HOST))
  const echo = owned(6, 'ABCDEF', (next) => next)
  for (const event of [focus(2), 'backspace', 'backspace', ...typed('b'), 'previous', 'delete', ...typed('xyz'), focus(5), 'backspace']) {
    free.handleEvent(event)
    assert.deepEqual(echo.send(event), read(free.getSnapshot().state), JSON.stringify(event))
  }

  const upper = owned(6, 'ABCDEF', (next) => next.toUpperCase())
  assert.deepEqual(upper.send(focus(2), 'backspace', 'backspace', ...typed('bc')), ['ABCDEF', 3, false])
  assert.deepEqual(upper.completed, ['ABcDEF'])

  let refusals = 1
  const once = owned(6, 'ABCDEF', (next, held) => next.includes('b') && refusals-- > 0 ? held : next)
  assert.deepEqual(once.send(focus(2), 'backspace', 'backspace'), ['ADEF', 1, true])
  assert.deepEqual(once.send(...typed('b')), ['ADEF', 1, true])
  assert.deepEqual(once.send(...typed('bc')), ['AbcDEF', 3, false])

  const cleared = owned(4, '123', () => '')
  assert.deepEqual(cleared.send(...typed('4')), ['', 0, false])
  assert.deepEqual(cleared.completed, ['1234'])
})

test('the place goes along with the text of its owner', () => {
  const { controller } = owned(4, '', (next) => next)
  const sync = (value) => read(unwrap(controller.syncControlledValues({ value })).state)
  assert.deepEqual(sync('12'), ['12', 2, false])
  assert.deepEqual(sync('1234'), ['1234', 3, false])
  controller.handleEvent(focus(1))
  assert.deepEqual(sync('567'), ['567', 1, false])
  assert.deepEqual(sync(''), ['', 0, false])
  controller.handleEvent(focus(3))
  const { revision } = controller.getSnapshot()
  assert.deepEqual(sync(''), ['', 3, false])
  assert.equal(controller.getSnapshot().revision, revision, 'the same text makes no new revision')

  const late = unwrap(createPinInputController({ length: 4, value: '' }, HOST))
  late.handleEvent(typed('1')[0])
  assert.deepEqual(read(unwrap(late.syncControlledValues({ value: '' })).state), ['', 0, false])
  assert.deepEqual(read(unwrap(late.syncControlledValues({ value: '1' })).state), ['1', 1, false])
})

test('another count of cells or another rule keeps the code and the place', () => {
  const shorter = owned(6, '12345', (next) => next)
  shorter.controller.handleEvent(focus(1))
  const { state } = unwrap(shorter.controller.configure({ length: 4 }, { value: '12345' }))
  assert.deepEqual(read(state), ['1234', 1, false])
  assert.deepEqual([shorter.told, shorter.completed], [['1234'], []])

  const free = unwrap(createPinInputController({ length: 6, defaultValue: '12345', policies: DIGITS }, HOST))
  free.handleEvent(focus(2)); free.handleEvent('delete')
  assert.deepEqual(read(unwrap(free.configure({ length: 6, policies: { ...DIGITS } })).state), ['1245', 2, true])
  assert.deepEqual(read(unwrap(free.configure({ length: 3 })).state), ['124', 2, false])
  assert.equal(free.configure({ length: 0 }).error.code, 'invalid-pin-input-length')
  assert.deepEqual(read(unwrap(free.configure({ length: 8 })).state), ['124', 2, false])
  assert.equal(free.syncControlledValues({ value: '1' }).error.code, 'controlled-shape-mismatch')
  assert.deepEqual(read(unwrap(createPinInputController({ length: 2, value: '123' }, HOST)).getSnapshot().state), ['12', 1, false])
})

test('a read-only code can be walked through and a disabled one cannot', () => {
  const code = unwrap(createPinInputController({ length: 4, defaultValue: '123', readOnly: true }, HOST))
  for (const event of ['backspace', 'delete', ...typed('1')]) assert.equal(code.handleEvent(event).error.code, 'interaction-read-only')
  assert.ok(code.handleKeyboardInput('previous').ok)
  assert.equal(code.getSnapshot().state.current, 2)
  unwrap(code.configure({ length: 4, disabled: true }))
  assert.equal(code.handleEvent(focus(0)).error.code, 'interaction-disabled')
})
