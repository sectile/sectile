import assert from 'node:assert/strict'
import test from 'node:test'
import { createTextEditingState } from '@sectile/core/text'
import {
  addDateDays,
  applyDateFieldEvent,
  createDateFieldFormat,
  createDateFieldState,
  createDateValue,
  formatDateFieldValue,
  formatDateValue,
  parseDateFieldValue,
} from '../../.verification-dist/fields/date-field.js'
import { applyDateRangeFieldEvent, createDateRangeFieldState } from '../../.verification-dist/fields/date-range-field.js'
import {
  applyTimeFieldEvent,
  createTimeFieldFormat,
  createTimeFieldState,
  createTimeValue,
  formatTimeFieldValue,
  formatTimeValue,
  parseTimeFieldValue,
} from '../../.verification-dist/fields/time-field.js'
import {
  applyDateTimeFieldEvent,
  createDateTimeFieldFormat,
  createDateTimeFieldState,
  createDateTimeValue,
  formatDateTimeFieldValue,
  formatDateTimeValue,
  parseDateTimeFieldValue,
} from '../../.verification-dist/fields/date-time-field.js'

const date = (year, month, day) => createDateValue(year, month, day)
const time = (hour, minute, second = 0, millisecond = 0) => createTimeValue(hour, minute, second, millisecond)
const typed = (text, anchor = text.length, focus = anchor) => createTextEditingState(text, { anchorCodeUnitOffset: anchor, focusCodeUnitOffset: focus })
const accepted = result => { assert.equal(result.ok, true, result.error?.message); return result.value.state }
const code = result => { assert.equal(result.ok, false); return result.error.code }
const text = state => state.inputState.snapshot.text
const selection = ({ inputState: { snapshot: { selection: { anchorCodeUnitOffset, focusCodeUnitOffset } } } }) => [anchorCodeUnitOffset, focusCodeUnitOffset]
const composing = { type: 'text', event: { type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: 0, text: '', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 } } }

const dmy = createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] })
const half = createTimeFieldFormat({ precision: 'minute', hourCycle: 'h12' })
const fields = [
  { create: createDateFieldState, apply: applyDateFieldEvent, value: date(2026, 1, 5), other: date(2026, 1, 6) },
  { create: createTimeFieldState, apply: applyTimeFieldEvent, value: time(9, 30), other: time(9, 31) },
  { create: createDateTimeFieldState, apply: applyDateTimeFieldEvent, value: createDateTimeValue(date(2026, 1, 5), time(9, 30)), other: createDateTimeValue(date(2026, 1, 6), time(9, 30)) },
]

test('an event that changes nothing leaves the state of a field as it is', () => {
  for (const { create, apply, value } of fields) {
    const state = create({ value })
    for (const event of ['commit', 'cancel', { type: 'set-value', value: structuredClone(value) }]) {
      assert.equal(accepted(apply(state, event)), state)
    }
    const empty = create()
    for (const event of ['commit', 'cancel', { type: 'set-value', value: null }]) assert.equal(accepted(apply(empty, event)), empty)
  }
  // A text that names the held value again changes the text alone.
  const state = createTimeFieldState({ value: time(9, 30), inputState: typed(' 9:30 ') })
  const retyped = accepted(applyTimeFieldEvent(state, 'commit'))
  assert.equal(text(retyped), '09:30')
  assert.equal(retyped.value, state.value)
})

test('a step goes on from what was typed, however it was written', () => {
  const cases = [
    [applyDateFieldEvent, createDateFieldState, { value: date(2020, 1, 1) }, '2026.1.5', undefined, '2026-01-06'],
    [applyDateFieldEvent, createDateFieldState, { value: date(2020, 1, 1) }, '2026.1.5', 6, '2026-02-05'],
    [applyDateFieldEvent, createDateFieldState, { value: date(2020, 1, 1) }, '2026/1/5', 2, '2027-01-05'],
    [applyDateFieldEvent, createDateFieldState, {}, '20260105', undefined, '2026-01-06'],
    [applyDateFieldEvent, createDateFieldState, { format: dmy }, '2026-1-5', undefined, '06/01/2026'],
    [applyTimeFieldEvent, createTimeFieldState, {}, '9:30', undefined, '09:31'],
    [applyTimeFieldEvent, createTimeFieldState, {}, '9:30', 1, '10:30'],
    [applyTimeFieldEvent, createTimeFieldState, {}, '930', undefined, '09:31'],
    [applyTimeFieldEvent, createTimeFieldState, {}, '9:30:0', undefined, '09:30:01'],
    [applyTimeFieldEvent, createTimeFieldState, {}, '9:30:15', undefined, '09:30:16'],
    [applyTimeFieldEvent, createTimeFieldState, { format: half }, '21:30', undefined, '09:31 PM'],
    [applyDateTimeFieldEvent, createDateTimeFieldState, {}, '2026.1.5 9:30', undefined, '2026-01-05T09:31'],
    [applyDateTimeFieldEvent, createDateTimeFieldState, {}, '2026.1.5 9:30', 8, '2026-01-06T09:30'],
    [applyDateTimeFieldEvent, createDateTimeFieldState, {}, '202601050930', undefined, '2026-01-05T09:31'],
  ]
  for (const [apply, create, input, draft, caret, expected] of cases) {
    const state = accepted(apply(create({ ...input, inputState: typed(draft, caret) }), 'increment-segment'))
    assert.equal(text(state), expected, draft)
    assert.ok(selection(state)[0] < selection(state)[1], `${draft} selects the changed part`)
  }
  // Spaces around a text of the field move no part.
  assert.equal(text(accepted(applyTimeFieldEvent(createTimeFieldState({ inputState: typed('  09:30', 4) }), 'increment-segment'))), '10:30')
})

test('a value that was typed in another way is refused for its own reason', () => {
  const policies = { min: date(2026, 2, 1) }
  assert.equal(code(applyDateFieldEvent(createDateFieldState({ inputState: typed('2026.1.5') }), 'commit', policies)), 'date-field-value-below-minimum')
  assert.equal(code(applyTimeFieldEvent(createTimeFieldState({ inputState: typed('930') }), 'commit', { max: time(9, 0) })), 'time-field-value-above-maximum')
  // The held value answers for itself as well when the rules have changed since.
  assert.equal(code(applyDateFieldEvent(createDateFieldState({ value: date(2026, 1, 5) }), 'commit', policies)), 'date-field-value-below-minimum')
  assert.equal(code(applyDateFieldEvent(createDateFieldState({ inputState: typed('  ') }), 'commit', { required: true })), 'date-field-value-required')
  assert.equal(accepted(applyDateFieldEvent(createDateFieldState({ value: date(2026, 1, 5), inputState: typed('  ') }), 'commit')).value, null)
})

test('a composition is ended by its owner before a field takes a value', () => {
  for (const { create, apply, value, other } of fields) {
    const state = accepted(apply(create({ value }), composing))
    for (const event of ['commit', 'increment-segment', 'decrement-segment', { type: 'set-value', value: other }]) {
      assert.match(code(apply(state, event)), /-field-composition-active$/u)
    }
    const given = accepted(apply(state, 'cancel'))
    assert.equal(given.inputState.composition, null)
    assert.equal(given.value, state.value)
  }
})

test('every step of a field is checked, also one that is not used', () => {
  const state = createTimeFieldState({ value: time(9, 30) })
  for (const step of [{ second: 0 }, { hour: 1.5 }, { minute: Infinity }]) {
    assert.equal(code(applyTimeFieldEvent(state, 'commit', { step })), 'invalid-time-field-step')
  }
})

test('an event that a field does not know is refused', () => {
  for (const { create, apply, value } of fields) {
    for (const event of ['select', { type: 'open' }, 1]) assert.match(code(apply(create({ value }), event)), /^unsupported-.*-field-event$/u)
  }
  for (const event of ['open', { type: 'open', endpoint: 'start' }]) assert.equal(code(applyDateRangeFieldEvent(createDateRangeFieldState(), event)), 'unsupported-date-field-event')
  for (const event of [{ type: 'focus', endpoint: 'middle' }, { type: 'field', endpoint: 'middle', event: 'commit' }]) {
    assert.equal(code(applyDateRangeFieldEvent(createDateRangeFieldState(), event)), 'invalid-date-range-field-endpoint')
  }
})

test('both typed ends of a range are taken together', () => {
  const value = { start: date(2026, 1, 5), end: date(2026, 1, 9) }
  const state = createDateRangeFieldState({ value, startInputState: typed('2026-02-01'), endInputState: typed('2026-02-03'), active: 'end' })
  // One end alone would come after the other one.
  const alone = applyDateRangeFieldEvent(state, { type: 'field', endpoint: 'start', event: 'commit' })
  assert.equal(code(alone), 'inverted-date-range-field')
  assert.equal(alone.error.details.endpoint, 'start')
  const both = accepted(applyDateRangeFieldEvent(state, 'commit'))
  assert.deepEqual([both.value.start, both.value.end].map(formatDateValue), ['2026-02-01', '2026-02-03'])
  assert.equal(both.active, 'end')
  assert.equal(accepted(applyDateRangeFieldEvent(both, 'commit')), both)

  const unreadable = applyDateRangeFieldEvent(createDateRangeFieldState({ value, endInputState: typed('2026-') }), 'commit')
  assert.equal(code(unreadable), 'invalid-date-format')
  assert.equal(unreadable.error.details.endpoint, 'end')
  const open = createDateRangeFieldState({ startValue: value.start })
  const incomplete = applyDateRangeFieldEvent(open, 'commit', { required: true })
  assert.equal(code(incomplete), 'date-range-field-value-required')
  assert.equal(incomplete.error.details.endpoint, 'end')
  assert.equal(accepted(applyDateRangeFieldEvent(open, 'commit')).value, null)
})

test('a range that stays the same stays the same object', () => {
  const state = createDateRangeFieldState({ value: { start: date(2026, 1, 5), end: date(2026, 1, 9) } })
  const focused = accepted(applyDateRangeFieldEvent(state, { type: 'focus', endpoint: 'end' }))
  assert.equal(focused.value, state.value)
  assert.equal(accepted(applyDateRangeFieldEvent(focused, { type: 'focus', endpoint: 'end' })), focused)
  assert.equal(accepted(applyDateRangeFieldEvent(state, 'cancel')), state)
  // A state with a range that its ends do not have is put right.
  const foreign = { ...state, value: { start: date(2020, 1, 1), end: date(2020, 1, 2) } }
  assert.deepEqual(accepted(applyDateRangeFieldEvent(foreign, 'cancel')).value, state.value)
})

const marks = /[\u061c\u200e\u200f]/gu
const digitSets = [undefined, [...'٠١٢٣٤٥٦٧٨٩'], [...'𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗']]
const dateFormats = digitSets.flatMap(digits => [
  createDateFieldFormat({ order: ['year', 'month', 'day'], ...(digits && { digits }) }),
  createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['\u200f', '/\u200f', '/\u200f', '\u00a0г.'], ...(digits && { digits }) }),
  createDateFieldFormat({ order: ['year', 'month', 'day'], literals: ['', '.\u202f', '.\u202f', '.'], ...(digits && { digits }) }),
])
const timeFormats = digitSets.flatMap(digits => ['h11', 'h12', 'h23', 'h24'].flatMap(hourCycle => ['minute', 'second', 'millisecond'].map(precision => createTimeFieldFormat({
  precision, hourCycle, ...(digits && { digits }), ...(hourCycle < 'h2' && { dayPeriods: ['a.\u00a0m.', '\u200fp.\u202fm.'] }),
}))))

test('a format has spaces that a keyboard has, and takes a text with others or without direction marks', () => {
  const day = date(2026, 1, 5)
  for (const format of dateFormats) {
    const written = formatDateFieldValue(day, format)
    assert.doesNotMatch(written, /[\u00a0\u202f]/u)
    for (const variant of [written, written.replaceAll(' ', '\u00a0'), written.replaceAll(' ', '\u202f')]) {
      assert.deepEqual(parseDateFieldValue(variant, format).value, day)
    }
    const bare = createDateFieldState({ format, inputState: typed(written.replace(marks, '')) })
    assert.deepEqual(accepted(applyDateFieldEvent(bare, 'commit')).value, day)
    assert.equal(text(accepted(applyDateFieldEvent(bare, 'commit'))), written)
  }
  for (const format of timeFormats) {
    const written = formatTimeFieldValue(time(21, 30), format)
    assert.doesNotMatch(written, /[\u00a0\u202f]/u)
    assert.deepEqual(parseTimeFieldValue(written.replaceAll(' ', '\u202f'), format).value, time(21, 30))
    const bare = createTimeFieldState({ format, inputState: typed(written.replace(marks, '')) })
    assert.deepEqual(accepted(applyTimeFieldEvent(bare, 'commit')).value, time(21, 30))
  }
  const combined = createDateTimeFieldFormat({ date: dateFormats[1], time: timeFormats[0], separator: '،\u200f\u00a0' })
  const value = createDateTimeValue(day, time(21, 30)), written = formatDateTimeFieldValue(value, combined)
  assert.doesNotMatch(written, /[\u00a0\u202f]/u)
  for (const variant of [written, written.replaceAll(' ', '\u00a0')]) assert.deepEqual(parseDateTimeFieldValue(variant, combined).value, value)
  assert.deepEqual(accepted(applyDateTimeFieldEvent(createDateTimeFieldState({ format: combined, inputState: typed(written.replace(marks, '')) }), 'commit')).value, value)
})

test('a step up and a step down of any part give the value back, in every format', () => {
  let seed = 7
  const random = limit => { seed = (seed * 48_271) % 2_147_483_647; return seed % limit }
  const offsets = written => [...written].reduce((places, character) => [...places, places.at(-1) + character.length], [0])
  const days = Array.from({ length: 24 }, () => addDateDays(date(2000, 1, 1), random(20_000)).value)
  const undo = (apply, state, message) => {
    const up = accepted(apply(state, 'increment-segment')), down = accepted(apply(up, 'decrement-segment'))
    // The part stays selected, so that another key goes on with it. AM may be longer than PM.
    assert.equal(selection(down)[0], selection(accepted(apply(state, 'increment-segment')))[0], message)
    assert.notDeepEqual(up.value, state.value, message)
    return down
  }
  for (const [index, day] of days.entries()) {
    // The last days of a month do not come back from a shorter one.
    const value = date(day.year, day.month, Math.min(day.day, 28))
    const clock = time(random(24), random(60))
    for (const format of [undefined, dateFormats[index % dateFormats.length]]) {
      const written = formatDateFieldValue(value, format)
      for (const offset of offsets(written)) {
        const state = createDateFieldState({ value, inputState: typed(written, offset), ...(format && { format }) })
        assert.deepEqual(undo(applyDateFieldEvent, state, `${written} ${offset}`).value, value)
      }
    }
    const format = timeFormats[index % timeFormats.length], written = formatTimeFieldValue(clock, format)
    for (const offset of offsets(written)) {
      assert.deepEqual(undo(applyTimeFieldEvent, createTimeFieldState({ value: clock, inputState: typed(written, offset), format }), `${written} ${offset}`).value, clock)
    }
    for (const order of [['date', 'time'], ['time', 'date']]) {
      const both = createDateTimeFieldFormat({ date: dateFormats[index % dateFormats.length], time: format, order })
      const moment = createDateTimeValue(value, clock), whole = formatDateTimeFieldValue(moment, both)
      for (const offset of offsets(whole)) {
        const state = createDateTimeFieldState({ value: moment, inputState: typed(whole, offset), format: both })
        assert.equal(formatDateTimeValue(undo(applyDateTimeFieldEvent, state, `${whole} ${offset}`).value), formatDateTimeValue(moment))
      }
    }
  }
  assert.equal(formatTimeValue(accepted(applyTimeFieldEvent(createTimeFieldState({ value: time(23, 59), inputState: typed('23:59') }), 'increment-segment')).value), '00:00')
})
