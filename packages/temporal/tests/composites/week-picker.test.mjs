import test from 'node:test'
import assert from 'node:assert/strict'
import { createDateValue } from '../../.verification-dist/fields/date-field.js'
import {
  createDatePeriodRange, createDatePeriodStart, isCalendarPeriodAvailable, tryCreateDatePeriodRange, tryCreateDatePeriodStart,
} from '../../.verification-dist/calendar.js'
import { applyWeekPickerEvent, createWeekPickerState, tryCreateWeekPickerState } from '../../.verification-dist/pickers/period/week-picker.js'
import { applyWeekRangePickerEvent, createWeekRangePickerState } from '../../.verification-dist/pickers/period/week-range-picker.js'

const date = (year, month, day) => createDateValue(year, month, day)
// 2026-12-16 is a Wednesday (ISO weekday 3).
const wednesday = date(2026, 12, 16)

test('a week starts on the configured weekday for all seven choices', () => {
  const starts = [date(2026, 12, 14), date(2026, 12, 15), date(2026, 12, 16), date(2026, 12, 10), date(2026, 12, 11), date(2026, 12, 12), date(2026, 12, 13)]
  for (let weekStartsOn = 1; weekStartsOn <= 7; weekStartsOn += 1) {
    const expected = starts[weekStartsOn - 1]
    assert.deepEqual(createDatePeriodStart(wednesday, { unit: 'week', weekStartsOn }), weekStartsOn === 3 ? wednesday : expected, `week start ${weekStartsOn}`)
  }
  assert.equal(tryCreateDatePeriodStart(wednesday, { unit: 'week', weekStartsOn: 8 }).error.code, 'invalid-week-start')
})

test('the period range runs to the end of the last period', () => {
  assert.deepEqual(createDatePeriodRange(wednesday, { unit: 'week' }), { start: date(2026, 12, 14), end: date(2026, 12, 20) })
  assert.deepEqual(createDatePeriodRange(date(2026, 2, 10), { unit: 'month' }), { start: date(2026, 2, 1), end: date(2026, 2, 28) })
  assert.deepEqual(createDatePeriodRange({ start: date(2023, 6, 5), end: date(2025, 3, 9) }, { unit: 'year' }), { start: date(2023, 1, 1), end: date(2025, 12, 31) })
  assert.equal(tryCreateDatePeriodRange({ start: date(2026, 5, 1), end: date(2026, 4, 1) }, { unit: 'month' }).error.code, 'inverted-date-range')
  assert.deepEqual(createDatePeriodRange(date(9999, 12, 31), { unit: 'week' }).end, date(9999, 12, 31), 'the last supported week stops at the supported end')
  assert.equal(tryCreateDatePeriodStart(date(1, 1, 1), { unit: 'week', weekStartsOn: 7 }).ok, false, 'the week containing year 1 starts before the supported range')
})

test('a period is available when it overlaps the bounds and its first day passes the unavailable policy', () => {
  const policies = { min: date(2024, 3, 15), max: date(2024, 5, 10) }
  assert.equal(isCalendarPeriodAvailable(date(2024, 3, 1), { unit: 'month', policies }), true)
  assert.equal(isCalendarPeriodAvailable(date(2024, 2, 1), { unit: 'month', policies }), false)
  assert.equal(isCalendarPeriodAvailable(date(2024, 5, 20), { unit: 'month', policies }), true)
  assert.equal(isCalendarPeriodAvailable(date(2024, 6, 1), { unit: 'month', policies }), false)
  assert.equal(isCalendarPeriodAvailable(date(2024, 8, 1), { unit: 'year', policies }), true)
  assert.equal(isCalendarPeriodAvailable(date(2025, 1, 1), { unit: 'year', policies }), false)
  assert.equal(isCalendarPeriodAvailable(date(2024, 3, 20), { unit: 'week', policies: { ...policies, unavailable: value => value.day === 18 } }), false)
})

test('selecting a day picks its whole week, and the value is normalized when the week start changes', () => {
  const state = createWeekPickerState({ highlighted: wednesday })
  const picked = applyWeekPickerEvent(state, { type: 'select', value: wednesday })
  assert.equal(picked.ok, true)
  assert.deepEqual(picked.value.state.value, date(2026, 12, 14))
  const sunday = applyWeekPickerEvent(picked.value.state, 'select-highlighted', { weekStartsOn: 7 })
  assert.deepEqual(sunday.value.state.value, date(2026, 12, 13))
  assert.deepEqual(tryCreateWeekPickerState({ value: wednesday, weekStartsOn: 7 }).value.value, date(2026, 12, 13))
  assert.deepEqual(applyWeekPickerEvent(state, { type: 'set-value', value: date(2026, 12, 18) }).value.state.value, date(2026, 12, 14))
  assert.equal(applyWeekPickerEvent(state, { type: 'select', value: wednesday }, { min: date(2026, 12, 17) }).ok, true, 'a minimum inside the week admits the week')
  assert.equal(applyWeekPickerEvent(state, { type: 'select', value: wednesday }, { min: date(2026, 12, 21) }).ok, false)
})

test('a week range commits on the second pick with both ends at week starts, whatever the order', () => {
  const state = createWeekRangePickerState({ referenceDate: wednesday })
  const first = applyWeekRangePickerEvent(state, { type: 'select', value: date(2026, 12, 23) })
  assert.deepEqual(first.value.state.anchor, date(2026, 12, 21))
  const second = applyWeekRangePickerEvent(first.value.state, { type: 'select', value: date(2026, 12, 9) })
  assert.deepEqual(second.value.state.value, { start: date(2026, 12, 7), end: date(2026, 12, 21) })
  assert.deepEqual(createDatePeriodRange(second.value.state.value, { unit: 'week' }), { start: date(2026, 12, 7), end: date(2026, 12, 27) })
  assert.equal(second.value.state.anchor, null)
})
