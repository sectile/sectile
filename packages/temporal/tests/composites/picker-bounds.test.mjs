import test from 'node:test'
import assert from 'node:assert/strict'
import { applyDateFieldEvent, createDateFieldFormat, createDateFieldState, createDateValue, formatDateValue } from '../../.verification-dist/fields/date-field.js'
import {
  createDateTimeFieldFormat, createDateTimeValue, formatDateTimeRange, formatDateTimeValue, parseLenientDateTimeFieldValue,
} from '../../.verification-dist/fields/date-time-field.js'
import { createTimeFieldFormat, createTimeValue } from '../../.verification-dist/fields/time-field.js'
import { applyCalendarEvent, createCalendarState, isCalendarPeriodAvailable } from '../../.verification-dist/calendar.js'
import { applyDateRangePickerEvent, createDateRangePickerState } from '../../.verification-dist/pickers/date-range-picker.js'
import { applyDateTimePickerEvent, createDateTimePickerState } from '../../.verification-dist/pickers/date-time-picker.js'
import { applyDateTimeRangePickerEvent, createDateTimeRangePickerState } from '../../.verification-dist/pickers/date-time-range-picker.js'
import { applyMonthPickerEvent, createMonthPickerState, isMonthPickerValueAvailable } from '../../.verification-dist/pickers/period/month-picker.js'
import { applyMonthRangePickerEvent, createMonthRangePickerState } from '../../.verification-dist/pickers/period/month-range-picker.js'
import { applyWeekRangePickerEvent, createWeekRangePickerState } from '../../.verification-dist/pickers/period/week-range-picker.js'
import { applyYearPickerEvent, createYearPickerState } from '../../.verification-dist/pickers/period/year-picker.js'
import { applyYearRangePickerEvent, createYearRangePickerState } from '../../.verification-dist/pickers/period/year-range-picker.js'

const date = (year, month, day) => createDateValue(year, month, day)
const at = (day, hour, minute = 0) => createDateTimeValue(day, createTimeValue(hour, minute))
const isWeekend = value => [0, 6].includes(new Date(Date.UTC(value.year, value.month - 1, value.day)).getUTCDay())

test('the edges of a week stay in the week and stop at its nearest available day', () => {
  // 2026-08-19 is a Wednesday, in the week of Monday the 17th through Sunday the 23rd.
  const move = (event, policies, day = 19) => {
    const result = applyCalendarEvent(createCalendarState({ highlighted: date(2026, 8, day) }), event, policies)
    assert.ok(result.ok, result.error?.code)
    return result.value.state.highlighted.day
  }
  assert.deepEqual([move('start-of-week'), move('end-of-week')], [17, 23])
  assert.equal(move('start-of-week', { weekStartsOn: 7 }), 16)
  assert.equal(move('end-of-week', { unavailable: isWeekend }), 21)
  assert.equal(move('start-of-week', { min: date(2026, 8, 18) }), 18)
  assert.equal(move('end-of-week', { max: date(2026, 8, 21) }), 21)
  assert.equal(move('end-of-week', { unavailable: value => value.day > 19 }), 19)
  assert.equal(move('end-of-week', {}, 23), 23)
})

test('a committed range of periods names each period by its first day', () => {
  const event = value => ({ type: 'commit-range', value })
  const range = { start: date(2026, 8, 15), end: date(2026, 10, 20) }
  const input = { referenceDate: date(2026, 1, 1) }
  for (const [result, start, end] of [
    [applyMonthRangePickerEvent(createMonthRangePickerState(input), event(range), { max: date(2026, 10, 18) }), '2026-08-01', '2026-10-01'],
    [applyYearRangePickerEvent(createYearRangePickerState(input), event(range)), '2026-01-01', '2026-01-01'],
    [applyWeekRangePickerEvent(createWeekRangePickerState(input), event(range)), '2026-08-10', '2026-10-19'],
  ]) {
    assert.deepEqual([result.value.state.value.start, result.value.state.value.end].map(formatDateValue), [start, end])
    assert.deepEqual(result.value.commands[0].value, result.value.state.value)
  }
})

test('typing a month or a year admits the period a minimum cuts, as picking it does', () => {
  const min = date(2026, 9, 15)
  for (const [granularity, text, expected] of [['month', '2026-09', '2026-09-01'], ['year', '2026', '2026-01-01']]) {
    const state = createDateFieldState(null, undefined, undefined, granularity)
    const result = applyDateFieldEvent(state, { type: 'set-value', value: date(2026, 9, 1) }, { min })
    assert.ok(result.ok, text)
    assert.equal(formatDateValue(result.value.state.value), expected)
    assert.equal(applyDateFieldEvent(state, { type: 'set-value', value: date(granularity === 'month' ? 2026 : 2025, 8, 1) }, { min }).error.code, 'date-field-value-below-minimum')
  }
  assert.equal(isMonthPickerValueAvailable(date(2026, 9, 1), { min }), true)
  assert.equal(isMonthPickerValueAvailable(date(2026, 8, 1), { min }), false)
  assert.equal(isCalendarPeriodAvailable(date(2026, 12, 13), { unit: 'week', policies: { weekStartsOn: 7, min: date(2026, 12, 16) } }), true)
  const inverted = applyMonthPickerEvent(createMonthPickerState({ highlighted: date(2026, 9, 1) }), 'select-highlighted', { min, max: date(2026, 9, 10) })
  assert.equal(inverted.error.code, 'inverted-calendar-bounds')
})

test('a row of years ends at the supported years', () => {
  for (const [year, direction, expected] of [[3, 'start', 1], [9998, 'end', 9999]]) {
    const result = applyYearPickerEvent(createYearPickerState({ highlighted: date(year, 1, 1) }), { type: 'navigate-period', unit: 'year', direction, referenceYear: 2026 })
    assert.equal(result.value?.state.highlighted.year, expected)
  }
})

test('committing a range shows its end and starting one reports the popup it opens', () => {
  const committed = applyDateRangePickerEvent(createDateRangePickerState({ referenceDate: date(2026, 8, 1) }), {
    type: 'commit-range', value: { start: date(2027, 3, 1), end: date(2027, 3, 5) },
  })
  assert.deepEqual(committed.value.state.calendar.view, { year: 2027, month: 3 })
  assert.deepEqual(committed.value.commands.at(-1), { type: 'highlight-changed', value: date(2027, 3, 5) })
  for (const [apply, state, event] of [
    [applyDateRangePickerEvent, createDateRangePickerState({ referenceDate: date(2026, 8, 1) }), { type: 'select', value: date(2026, 8, 3) }],
    [applyDateTimeRangePickerEvent, createDateTimeRangePickerState({ referenceDate: date(2026, 8, 1) }), { type: 'select-date', value: date(2026, 8, 3) }],
  ]) {
    const first = apply(state, event).value
    assert.deepEqual(first.commands.at(-1), { type: 'open-changed', open: true })
    assert.equal(first.commands.filter(command => command.type === 'open-changed').length, 1)
  }
})

test('a time chosen while a range is being picked belongs to the new range', () => {
  const value = { start: at(date(2026, 8, 1), 9), end: at(date(2026, 8, 3), 18) }
  let state = createDateTimeRangePickerState({ value })
  const apply = event => { const result = applyDateTimeRangePickerEvent(state, event); assert.ok(result.ok); state = result.value.state; return result.value.commands }
  apply({ type: 'select-date', value: date(2026, 8, 20) })
  assert.deepEqual(apply({ type: 'set-start-time', value: createTimeValue(10, 0) }).map(command => command.type), ['start-time-changed'])
  assert.deepEqual([state.anchor, state.value], [date(2026, 8, 20), value])
  apply({ type: 'select-date', value: date(2026, 8, 22) })
  assert.equal(formatDateTimeRange(state.value), '2026-08-20T10:00/2026-08-22T18:00')
})

test('a start entered before its end keeps what was entered, and a chosen end stays', () => {
  let state = createDateTimeRangePickerState({ referenceDate: date(2026, 8, 1) })
  const enter = (type, value) => {
    const result = applyDateTimeRangePickerEvent(state, { type, value })
    if (!result.ok) return result.error.code
    state = result.value.state
    return formatDateTimeRange(state.value)
  }
  assert.equal(enter('set-start-date', date(2026, 8, 20)), '2026-08-20T00:00/2026-08-20T00:00')
  assert.equal(enter('set-start-date', date(2026, 8, 21)), '2026-08-21T00:00/2026-08-21T00:00')
  assert.equal(enter('set-start-time', createTimeValue(9)), '2026-08-21T09:00/2026-08-21T09:00')
  assert.equal(enter('set-end-time', createTimeValue(8)), 'inverted-date-time-range', 'an end before the start is a mistake')
  assert.equal(enter('set-end-date', date(2026, 8, 22)), '2026-08-21T09:00/2026-08-22T09:00')
  assert.equal(enter('set-end-time', createTimeValue(18)), '2026-08-21T09:00/2026-08-22T18:00')
  assert.equal(enter('set-start-date', date(2026, 8, 23)), 'inverted-date-time-range', 'an end that was chosen stays')
})

test('every day a date-time picker offers can be picked, at the nearest time the day allows', () => {
  const pick = (day, policies, time) => {
    const result = applyDateTimePickerEvent(
      createDateTimePickerState({ referenceDate: date(2026, 8, 1), ...(time === undefined ? {} : { time }) }), { type: 'select-date', value: day }, policies)
    return result.ok ? formatDateTimeValue(result.value.state.value) : result.error.code
  }
  const min = at(date(2026, 8, 20), 10), max = at(date(2026, 8, 25), 12)
  assert.equal(pick(min.date, { min, max }), '2026-08-20T10:00')
  assert.equal(pick(date(2026, 8, 21), { min, max }), '2026-08-21T00:00')
  assert.equal(pick(max.date, { min, max }, createTimeValue(18)), '2026-08-25T12:00')
  assert.equal(pick(date(2026, 8, 21), { min, time: { min: createTimeValue(9), max: createTimeValue(17) } }), '2026-08-21T09:00')
  // A bound with seconds gives way to a whole minute, unless none is left.
  const now = (...time) => ({ min: createDateTimeValue(min.date, createTimeValue(...time)) })
  assert.equal(pick(min.date, now(10, 7, 23, 456)), '2026-08-20T10:08')
  assert.equal(pick(min.date, now(23, 59, 30)), '2026-08-20T23:59:30')
  // A day whose bounds leave no time at all stays refused.
  assert.equal(pick(max.date, { max, time: { min: createTimeValue(13) } }), 'date-time-picker-time-below-minimum')

  let range = createDateTimeRangePickerState({ referenceDate: date(2026, 8, 1) })
  for (const day of [min.date, date(2026, 8, 22)]) range = applyDateTimeRangePickerEvent(range, { type: 'select-date', value: day }, { min, max }).value.state
  assert.equal(formatDateTimeRange(range.value), '2026-08-20T10:00/2026-08-22T00:00')
})

test('a time chosen before the day waits for the day', () => {
  let state = createDateTimePickerState({ referenceDate: date(2026, 8, 1) })
  const apply = event => { const result = applyDateTimePickerEvent(state, event); assert.ok(result.ok); state = result.value.state; return result.value.commands }
  assert.deepEqual(apply({ type: 'set-time', value: createTimeValue(9, 30) }), [{ type: 'time-changed', value: createTimeValue(9, 30) }])
  assert.equal(state.value, null)
  assert.deepEqual(apply({ type: 'set-time', value: createTimeValue(9, 30) }), [])
  apply({ type: 'select-date', value: date(2026, 8, 20) })
  assert.equal(formatDateTimeValue(state.value), '2026-08-20T09:30')
})

test('a state restored with an absent highlight falls back to its value, and a bound that is no date is refused', () => {
  const value = { start: date(2026, 8, 1), end: date(2026, 8, 3) }
  assert.deepEqual(createDateRangePickerState({ value, calendar: { highlighted: undefined } }).calendar.highlighted, value.end)
  const min = { date: { year: 2026, month: 2, day: 31 }, time: createTimeValue(0, 0) }
  const event = { type: 'set-view-mode', value: 'year' }
  assert.equal(applyDateTimePickerEvent(createDateTimePickerState({ referenceDate: value.start }), event, { min }).ok, false)
  assert.equal(applyDateTimeRangePickerEvent(createDateTimeRangePickerState({ referenceDate: value.start }), event, { min }).ok, false)
})

test('lenient date-time text with a day period it cannot read stays unread', () => {
  const korean = createDateTimeFieldFormat({ date: createDateFieldFormat({ order: ['year', 'month', 'day'], literals: ['', '. ', '. ', '.'] }), separator: ' ', time: createTimeFieldFormat({ precision: 'minute', hourCycle: 'h12', order: ['dayPeriod', 'hour', 'minute'], literals: ['', ' ', ':', ''], dayPeriods: ['오전', '오후'] }) })
  for (const [text, format] of [['2026-01-05 PM 3:30'], ['2026-01-05 오후 3:30'], ['2026. 1. 5. 오후 3:30', korean]]) {
    assert.equal(parseLenientDateTimeFieldValue(text, format).ok, false, text)
  }
  for (const text of ['2026-1-5T9:30', '2026년 1월 5일 9:30', '2026/1/5, 9:30']) {
    assert.equal(formatDateTimeValue(parseLenientDateTimeFieldValue(text).value), '2026-01-05T09:30', text)
  }
})
