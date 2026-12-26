import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCalendarEvent, createCalendarState, createDatePeriodStart, isCalendarPeriodAvailable } from '../../.verification-dist/calendar.js'
import { addDateDays, addDateMonths, addDateYears, compareDateValues, createDateValue, dateDayOfWeek, differenceInDateDays, formatDateValue } from '../../.verification-dist/fields/date-field.js'
import { createDateTimeValue, formatDateTimeRange } from '../../.verification-dist/fields/date-time-field.js'
import { compareTimeValues, createTimeValue } from '../../.verification-dist/fields/time-field.js'
import { applyDatePickerEvent, createDatePickerState } from '../../.verification-dist/pickers/date-picker.js'
import { applyDateRangePickerEvent, createDateRangePickerState } from '../../.verification-dist/pickers/date-range-picker.js'
import { applyDateTimePickerEvent, createDateTimePickerState, dateTimePickerTimeInterval } from '../../.verification-dist/pickers/date-time-picker.js'
import { applyDateTimeRangePickerEvent, createDateTimeRangePickerState, dateTimeRangePickerTimeInterval } from '../../.verification-dist/pickers/date-time-range-picker.js'
import { applyMonthPickerEvent, createMonthPickerState } from '../../.verification-dist/pickers/period/month-picker.js'
import { applyWeekPickerEvent, createWeekPickerState } from '../../.verification-dist/pickers/period/week-picker.js'
import { applyYearPickerEvent, createYearPickerState } from '../../.verification-dist/pickers/period/year-picker.js'

const date = (year, month, day) => createDateValue(year, month, day)
const plus = (value, days) => addDateDays(value, days).value
const from = ({ seed }) => () => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return seed / 2_147_483_648 }

const steps = {
  'previous-day': ['day', -1], 'next-day': ['day', 1], 'previous-week': ['week', -1], 'next-week': ['week', 1],
  'previous-month': ['month', -1], 'next-month': ['month', 1], 'previous-year': ['year', -1], 'next-year': ['year', 1],
}
const add = { day: plus, week: (value, amount) => plus(value, amount * 7), month: (value, amount) => addDateMonths(value, amount).value, year: (value, amount) => addDateYears(value, amount).value }

/**
 * Where a move leads, told by its rule alone: the days on the way are put in order and the first open one is taken. First
 * come the days of the target's own week or month, then those of its year, each by the distance from the target, then the
 * days further on, and last the days between.
 */
function expectedMove(highlighted, event, { min, max, open, weekStartsOn }) {
  const [unit, direction] = steps[event], wished = add[unit](highlighted, direction)
  const target = compareDateValues(wished, min) < 0 ? min : compareDateValues(wished, max) > 0 ? max : wished
  const week = value => formatDateValue(createDatePeriodStart(value, { unit: 'week', weekStartsOn }))
  const near = day => {
    if (unit === 'week' && week(day) === week(target)) return 0
    const sameYear = day.year === target.year
    if ((unit === 'month' || unit === 'year') && sameYear && day.month === target.month) return 0
    return unit === 'year' && sameYear ? 1 : 2
  }
  const candidates = []
  for (let day = min; compareDateValues(day, max) <= 0; day = plus(day, 1)) {
    if (open(day) && compareDateValues(day, highlighted) === direction) candidates.push(day)
  }
  const key = day => {
    const distance = differenceInDateDays(day, target) * direction, group = near(day)
    return group === 2 ? [distance >= 0 ? 2 : 3, Math.abs(distance), 0] : [group, Math.abs(distance), distance >= 0 ? 0 : 1]
  }
  candidates.sort((left, right) => key(left).map((part, index) => part - key(right)[index]).find(difference => difference !== 0) ?? 0)
  return candidates[0] ?? highlighted
}

test('every move of a calendar goes where its rule says, for any bounds and closed days', () => {
  const random = from({ seed: 11 }), pick = count => Math.floor(random() * count)
  let moved = 0
  for (let round = 0; round < 400; round += 1) {
    const min = plus(date(2026, 1, 1), pick(120)), max = plus(min, pick(420)), highlighted = plus(min, pick(differenceInDateDays(max, min) + 1))
    const closed = new Set(Array.from({ length: pick(4) * 40 }, () => formatDateValue(plus(min, pick(420)))))
    const everyWeekday = pick(3) === 0 ? pick(7) + 1 : 0, closedMonth = pick(3) === 0 ? pick(12) + 1 : 0
    const open = value => !closed.has(formatDateValue(value)) && dateDayOfWeek(value) !== everyWeekday && value.month !== closedMonth
    const weekStartsOn = pick(7) + 1, policies = { min, max, weekStartsOn, maxScan: 1000, unavailable: value => !open(value) }
    const state = createCalendarState({ highlighted })
    for (const event of Object.keys(steps)) {
      const result = applyCalendarEvent(state, event, policies)
      assert.ok(result.ok, result.error?.code)
      const expected = expectedMove(highlighted, event, { min, max, open, weekStartsOn })
      assert.equal(formatDateValue(result.value.state.highlighted), formatDateValue(expected), `${event} from ${formatDateValue(highlighted)} in ${formatDateValue(min)}..${formatDateValue(max)}`)
      assert.deepEqual(result.value.state.view, compareDateValues(expected, highlighted) === 0 ? state.view : { year: expected.year, month: expected.month })
      if (result.value.state === state) assert.deepEqual(expected, highlighted)
      else moved += 1
    }
  }
  assert.ok(moved > 1000, 'the model moved')
})

test('a move past a bound stops at it, and one without a day to go to changes nothing', () => {
  const highlighted = date(2026, 3, 20), state = createCalendarState({ highlighted })
  const move = (event, policies) => formatDateValue(applyCalendarEvent(state, event, policies).value.state.highlighted)
  assert.equal(move('next-month', { max: date(2026, 4, 10) }), '2026-04-10')
  assert.equal(move('next-year', { max: date(2026, 4, 10) }), '2026-04-10')
  assert.equal(move('previous-month', { min: date(2026, 2, 25) }), '2026-02-25')
  assert.equal(move('next-month', { max: highlighted }), '2026-03-20')
  assert.equal(applyCalendarEvent(state, 'next-week', { max: highlighted }).value.state, state)
  const last = createCalendarState({ highlighted: date(9999, 12, 31) })
  assert.equal(applyCalendarEvent(last, 'next-year').value.state, last)
})

test('the next month is not passed by when the same day of it is closed', () => {
  const state = createCalendarState({ highlighted: date(2026, 1, 31) })
  const move = unavailable => formatDateValue(applyCalendarEvent(state, 'next-month', { unavailable }).value.state.highlighted)
  assert.equal(move(({ month, day }) => month === 2 && day > 25), '2026-02-25')
  assert.equal(move(({ month }) => month === 2), '2026-03-01', 'a month without an open day gives way to the next one')
})

test('a year of months is walked by the calendar, and Home and End stay in the year', () => {
  const state = createCalendarState({ highlighted: date(2026, 5, 31), viewMode: 'year' })
  const move = (direction, policies, start = state) => {
    const { highlighted, viewMode } = applyCalendarEvent(start, { type: 'navigate-period', unit: 'month', direction }, policies).value.state
    assert.equal(viewMode, 'year')
    return formatDateValue(highlighted)
  }
  assert.deepEqual(['previous', 'next', 'above', 'below'].map(direction => move(direction)), ['2026-04-30', '2026-06-30', '2026-02-28', '2026-08-31'])
  assert.deepEqual([move('start'), move('end')], ['2026-01-31', '2026-12-31'])
  assert.deepEqual([move('start', { min: date(2026, 3, 20) }), move('end', { max: date(2026, 9, 10) })], ['2026-03-20', '2026-09-10'])
  assert.equal(move('end', { unavailable: ({ month }) => month > 10 }), '2026-10-31')
  assert.equal(move('below', { unavailable: ({ month }) => month === 8 }), '2026-09-01')
  assert.equal(move('start', {}, createCalendarState({ highlighted: date(2026, 1, 9), viewMode: 'year' })), '2026-01-09')
})

test('going to a month or a year keeps the view and lands on a day that can be picked', () => {
  const state = createCalendarState({ highlighted: date(2026, 5, 31), viewMode: 'week' })
  const go = (value, policies) => applyCalendarEvent(state, { type: 'browse-to', value }, policies)
  const landed = go({ year: 2027, month: 2 }, { unavailable: ({ day }) => day === 1 || day > 20 }).value.state
  assert.deepEqual([formatDateValue(landed.highlighted), landed.view, landed.viewMode], ['2027-02-20', { year: 2027, month: 2 }, 'week'])
  assert.equal(formatDateValue(go({ year: 2028 }).value.state.highlighted), '2028-05-31')
  assert.equal(formatDateValue(go({ year: 2028 }, { max: date(2028, 3, 4) }).value.state.highlighted), '2028-03-04')
  assert.equal(go({ year: 2028, month: 5 }, { max: date(2028, 3, 4) }).error.code, 'calendar-month-unavailable')
  assert.equal(go({ year: 2028, month: 13 }).error.code, 'invalid-date-month')
  assert.equal(formatDateValue(go(date(2027, 3, 9)).value.state.highlighted), '2027-03-09')
  assert.equal(formatDateValue(go(date(2027, 3, 1), { unavailable: ({ day }) => day < 8 }).value.state.highlighted), '2027-03-08')
  assert.equal(go({ year: 2027, month: 3, day: 0 }).error.code, 'invalid-date-day')
})

test('pickers of weeks, months and years stop only at a period that can be picked', () => {
  const random = from({ seed: 5 }), pick = count => Math.floor(random() * count)
  const pickers = [
    ['week', applyWeekPickerEvent, createWeekPickerState], ['month', applyMonthPickerEvent, createMonthPickerState], ['year', applyYearPickerEvent, createYearPickerState],
  ]
  for (const [unit, apply, create] of pickers) {
    for (let round = 0; round < 150; round += 1) {
      const highlighted = date(2026, pick(12) + 1, pick(28) + 1), closed = pick(3) + 2
      const policies = {
        min: plus(highlighted, -pick(700)), max: plus(highlighted, pick(700)), weekStartsOn: pick(7) + 1,
        unavailable: value => (value.year * 400 + value.month * 31 + value.day) % closed === 0,
      }
      const state = create({ highlighted, open: true })
      for (const event of [...Object.keys(steps), ...['previous', 'next', 'above', 'below', 'start', 'end'].map(direction => ({ type: 'navigate-period', unit: unit === 'year' ? 'year' : 'month', direction }))]) {
        const result = apply(state, event, policies)
        assert.ok(result.ok, result.error?.code)
        if (result.value.state === state) continue
        const reached = result.value.state.highlighted
        assert.equal(isCalendarPeriodAvailable(reached, { unit, policies }), true, `${unit} ${JSON.stringify(event)}`)
        const chosen = apply(result.value.state, 'select-highlighted', policies)
        assert.deepEqual(chosen.value?.state.value, createDatePeriodStart(reached, { unit, weekStartsOn: policies.weekStartsOn }), 'what is highlighted can be picked')
        assert.equal(chosen.value.state.open, false)
      }
    }
  }
})

test('a week picker leaves a closed week out and moves on to the next one', () => {
  // Monday the 24th stands for a closed week.
  const policies = { unavailable: ({ month, day }) => month === 8 && day === 24 }
  const state = createWeekPickerState({ highlighted: date(2026, 8, 23) })
  assert.equal(formatDateValue(applyWeekPickerEvent(state, 'next-day', policies).value.state.highlighted), '2026-08-31')
  assert.equal(formatDateValue(applyWeekPickerEvent(state, 'next-week', policies).value.state.highlighted), '2026-08-31')
})

test('an event that changes nothing leaves the state as it is', () => {
  const value = date(2026, 8, 20)
  const state = createDatePickerState({ value })
  for (const event of ['close', { type: 'set-value', value }, { type: 'set-view-mode', value: 'month' }, { type: 'browse-to', value: { year: 2026, month: 8 } }, 'select-highlighted']) {
    assert.equal(applyDatePickerEvent(state, event).value.state, state, JSON.stringify(event))
  }
  const empty = createDatePickerState({ referenceDate: value })
  assert.equal(applyDatePickerEvent(empty, { type: 'set-value', value: null }).value.state, empty)
  for (const event of ['unknown', 'constructor', { type: 'unknown' }]) assert.equal(applyDatePickerEvent(state, event).error.code, 'unsupported-calendar-event')
  assert.equal(applyDateTimePickerEvent(createDateTimePickerState({ referenceDate: value }), { type: 'select', value }).error.code, 'unsupported-calendar-event')
})

test('a first day that the rules refuse by the time of the second pick is no end of the range', () => {
  const day = number => date(2026, 8, number), refused = { unavailable: value => value.day === 10 }
  const started = applyDateRangePickerEvent(createDateRangePickerState({ referenceDate: day(1) }), { type: 'select', value: day(10) }).value.state
  const again = applyDateRangePickerEvent(started, { type: 'select', value: day(12) }, refused).value.state
  assert.deepEqual([again.value, again.anchor], [null, day(12)], 'the second pick starts the range anew')
  assert.deepEqual(applyDateRangePickerEvent(again, { type: 'select', value: day(14) }, refused).value.state.value, { start: day(12), end: day(14) })

  const timed = applyDateTimeRangePickerEvent(createDateTimeRangePickerState({ referenceDate: day(1) }), { type: 'select-date', value: day(10) }).value.state
  const retimed = applyDateTimeRangePickerEvent(timed, { type: 'select-date', value: day(12) }, { date: refused }).value.state
  assert.deepEqual([retimed.value, retimed.anchor], [null, day(12)])
})

test('a start time may be entered before the date, and has a day of its own', () => {
  const day = date(2026, 12, 18)
  const play = (events, policies) => {
    let state = createDateTimeRangePickerState({ referenceDate: day })
    for (const [type, value] of events) {
      const result = applyDateTimeRangePickerEvent(state, { type, value }, policies)
      if (!result.ok) return result.error.code
      state = result.value.state
    }
    return formatDateTimeRange(state.value)
  }
  const nine = ['set-start-time', createTimeValue(9)], ten = ['set-end-time', createTimeValue(10)], start = ['set-start-date', day], picked = ['select-date', day]
  assert.equal(play([nine, start]), '2026-12-18T09:00/2026-12-18T09:00')
  assert.equal(play([nine, picked, picked]), '2026-12-18T09:00/2026-12-18T09:00')
  assert.equal(play([picked, nine, picked]), '2026-12-18T09:00/2026-12-18T09:00')
  assert.equal(play([nine, ten, picked, picked]), '2026-12-18T09:00/2026-12-18T10:00')
  assert.equal(play([start], { startTime: { min: createTimeValue(9) } }), '2026-12-18T09:00/2026-12-18T09:00')
  assert.equal(play([['set-start-time', createTimeValue(20)], picked, picked], { endTime: { max: createTimeValue(17) } }), '2026-12-18T17:00/2026-12-18T17:00')
})

test('the interval of a time says exactly which times are taken', () => {
  const day = number => date(2026, 8, number), at = (number, hour) => createDateTimeValue(day(number), createTimeValue(hour))
  const policies = { min: at(3, 5), max: at(9, 20), startTime: { min: createTimeValue(2), max: createTimeValue(21) }, endTime: { min: createTimeValue(3), max: createTimeValue(22) } }
  const inside = ({ empty, min, max }, time) => !empty && (min === undefined || compareTimeValues(time, min) >= 0) && (max === undefined || compareTimeValues(time, max) <= 0)
  const states = [
    createDateTimeRangePickerState({ referenceDate: day(1) }),
    ...[[3, 5, 3, 5], [3, 9, 3, 9], [3, 8, 3, 15], [4, 8, 9, 20], [9, 6, 9, 20], [5, 10, 7, 4]].map(([a, b, c, d]) => createDateTimeRangePickerState({ value: { start: at(a, b), end: at(c, d) } })),
    createDateTimeRangePickerState({ value: { start: at(3, 8), end: at(3, 15) }, anchor: day(5) }),
  ]
  for (const state of states) {
    for (const endpoint of ['start', 'end']) {
      const interval = dateTimeRangePickerTimeInterval(state, endpoint, policies)
      for (let hour = 0; hour < 24; hour += 1) {
        const taken = applyDateTimeRangePickerEvent(state, { type: `set-${endpoint}-time`, value: createTimeValue(hour) }, policies)
        assert.equal(inside(interval, createTimeValue(hour)), taken.ok, `${endpoint} ${hour} of ${state.value === null ? 'nothing' : formatDateTimeRange(state.value)}`)
      }
    }
  }
  for (const value of [null, at(3, 6), at(5, 6), at(9, 6)]) {
    const state = createDateTimePickerState({ value, referenceDate: day(4) }), single = { min: policies.min, max: policies.max, time: policies.startTime }
    const interval = dateTimePickerTimeInterval(state, single)
    for (let hour = 0; hour < 24; hour += 1) {
      assert.equal(inside(interval, createTimeValue(hour)), applyDateTimePickerEvent(state, { type: 'set-time', value: createTimeValue(hour) }, single).ok, `${hour}`)
    }
  }
})

test('a time chosen for a value leaves the calendar where it was browsed to', () => {
  const value = createDateTimeValue(date(2026, 8, 20), createTimeValue(9))
  const browsed = applyDateTimePickerEvent(createDateTimePickerState({ value }), 'next-month').value.state
  const timed = applyDateTimePickerEvent(browsed, { type: 'set-time', value: createTimeValue(10) }).value.state
  assert.equal(timed.calendar, browsed.calendar)
  assert.equal(timed.value.time.hour, 10)
})
