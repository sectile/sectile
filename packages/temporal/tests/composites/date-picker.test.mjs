import test from 'node:test'
import assert from 'node:assert/strict'
import { createDateValue, formatDateValue } from '../../.verification-dist/fields/date-field.js'
import { createDateTimeValue, formatDateTimeRange, formatDateTimeValue } from '../../.verification-dist/fields/date-time-field.js'
import { applyCalendarEvent, createCalendarMonth, createCalendarState, createCalendarWeek, createCalendarYear, findCalendarPeriodTarget } from '../../.verification-dist/calendar.js'
import { applyDatePickerEvent, createDatePickerState } from '../../.verification-dist/pickers/date-picker.js'
import { applyDateRangePickerEvent, createDateRangePickerState } from '../../.verification-dist/pickers/date-range-picker.js'
import { applyMonthPickerEvent, createMonthPickerState, createMonthPickerValue, tryCreateMonthPickerState, tryCreateMonthPickerValue } from '../../.verification-dist/pickers/period/month-picker.js'
import { applyMonthRangePickerEvent, createMonthRangePickerState, tryCreateMonthRangePickerState } from '../../.verification-dist/pickers/period/month-range-picker.js'
import { applyYearPickerEvent, createYearPickerPage, createYearPickerState, createYearPickerValue, tryCreateYearPickerPage, tryCreateYearPickerState, tryCreateYearPickerValue, MAX_YEAR_PICKER_PAGE_SIZE } from '../../.verification-dist/pickers/period/year-picker.js'
import { applyYearRangePickerEvent, createYearRangePickerState, tryCreateYearRangePickerState } from '../../.verification-dist/pickers/period/year-range-picker.js'
import { applyDateTimePickerEvent, createDateTimePickerState, dateTimeCalendarPolicies, dateTimeChoiceInterval } from '../../.verification-dist/pickers/date-time-picker.js'
import { applyDateTimeRangePickerEvent, createDateTimeRangePickerState } from '../../.verification-dist/pickers/date-time-range-picker.js'
import { createTimeValue } from '../../.verification-dist/fields/time-field.js'

const date = (year, month, day) => createDateValue(year, month, day)

test('calendar period browsing uses the displayed boundary and preserves the selected value', () => {
  const april = date(2026, 4, 30), may = date(2026, 5, 1)
  const state = createCalendarState({ value: april })
  const policies = { min: april, max: date(2026, 5, 31), unavailable: value => value.month === 5 && value.day !== 1 }
  assert.deepEqual(findCalendarPeriodTarget(state, 'month', 1, policies), { ok: true, value: may })
  const update = applyCalendarEvent(state, { type: 'browse-period', unit: 'month', direction: 1 }, policies)
  assert.equal(update.ok, true)
  assert.deepEqual(update.value.state.highlighted, may)
  assert.deepEqual(update.value.state.view, { year: 2026, month: 5 })
  assert.equal(update.value.state.value, state.value)
  assert.deepEqual(update.value.commands, [{ type: 'highlight-changed', value: may }])
  assert.equal(applyCalendarEvent(state, 'next-month', policies).error.code, 'calendar-scan-exhausted')
})

test('calendar period search skips blocked periods and stops at the domain or work limit', () => {
  const june = date(2026, 6, 1), april = date(2026, 4, 30)
  const state = createCalendarState({ highlighted: june })
  assert.deepEqual(findCalendarPeriodTarget(state, 'month', -1, { unavailable: value => value.month === 5 }), { ok: true, value: april })
  let examined = 0
  const unavailable = () => { examined += 1; return true }
  const bounded = findCalendarPeriodTarget(state, 'month', -1, { min: date(2026, 5, 29), unavailable, maxScan: 3 })
  assert.deepEqual(bounded, { ok: true, value: null })
  assert.equal(examined, 3)
  examined = 0
  const exhausted = findCalendarPeriodTarget(state, 'month', -1, { unavailable, maxScan: 3 })
  assert.equal(exhausted.error.code, 'calendar-scan-exhausted')
  assert.equal(examined, 3)
  assert.deepEqual(findCalendarPeriodTarget(state, 'month', -1, { max: date(1900, 1, 1), maxScan: 1 }), { ok: true, value: date(1900, 1, 1) })
})

test('calendar period targets keep their accepted date after the caller changes the bound', () => {
  for (const direction of [-1, 1]) {
    const state = createCalendarState({ highlighted: date(2026, 5, 4) })
    const expected = date(2026, direction < 0 ? 3 : 7, 1)
    const bound = { ...expected }
    const policies = direction < 0 ? { max: bound } : { min: bound }
    const target = findCalendarPeriodTarget(state, 'month', direction, policies)
    const transition = applyCalendarEvent(state, { type: 'browse-period', unit: 'month', direction }, policies)
    bound.month += 1

    assert.deepEqual(target, { ok: true, value: expected })
    assert.ok(Object.isFrozen(target.value))
    assert.deepEqual(transition.value.state.highlighted, expected)
    assert.deepEqual(transition.value.state.view, { year: expected.year, month: expected.month })
  }
})

test('calendar period targets read a single displayed view', () => {
  let reads = 0
  const position = {
    highlighted: date(2026, 3, 4),
    get view() { return ++reads === 1 ? { year: 2026, month: 3 } : { year: 2028, month: 9 } },
  }
  assert.deepEqual(findCalendarPeriodTarget(position, 'month', 1), { ok: true, value: date(2026, 4, 1) })
  assert.equal(reads, 1)
})

test('week and year browsing respect week start and supported civil-date boundaries', () => {
  const position = createCalendarState({ highlighted: date(2026, 5, 4) })
  assert.deepEqual(findCalendarPeriodTarget(position, 'week', -1, { weekStartsOn: 7 }), { ok: true, value: date(2026, 5, 2) })
  assert.deepEqual(findCalendarPeriodTarget(position, 'year', 1), { ok: true, value: date(2027, 1, 1) })
  const upperEdge = createCalendarState({ highlighted: date(9999, 12, 31) })
  assert.deepEqual(findCalendarPeriodTarget(upperEdge, 'week', 1), { ok: true, value: null })
  assert.deepEqual(findCalendarPeriodTarget(upperEdge, 'year', 1), { ok: true, value: null })
})

test('date-time choices enforce the closest same-day policy and opposing endpoint bounds', () => {
  const day = date(2026, 8, 22), nextDay = date(2026, 8, 23)
  const at = (day, hour) => createDateTimeValue(day, createTimeValue(hour))
  const limits = { date: day, min: createTimeValue(9), max: createTimeValue(18),
    dateTimeMin: at(day, 10), dateTimeMax: at(nextDay, 12), opposite: at(day, 16) }
  assert.deepEqual(dateTimeChoiceInterval({ ...limits, endpoint: 'start' }),
    { empty: false, min: createTimeValue(10), max: createTimeValue(16) })
  assert.deepEqual(dateTimeChoiceInterval({ ...limits, endpoint: 'end' }),
    { empty: false, min: createTimeValue(16), max: createTimeValue(18) })
  assert.deepEqual(dateTimeChoiceInterval({ ...limits, date: nextDay, endpoint: 'start' }), { empty: true })
  assert.equal(dateTimeChoiceInterval({ ...limits, min: createTimeValue(17), endpoint: 'start' }).empty, true)
  assert.deepEqual(dateTimeChoiceInterval({ ...limits, date: null, endpoint: 'end' }),
    { empty: false, min: createTimeValue(9), max: createTimeValue(18) })
})

test('date picker moves by semantic calendar units and selects atomically', () => {
  let state = createDatePickerState({ highlighted: date(2024, 1, 31), open: true })
  state = applyDatePickerEvent(state, 'next-month').value.state
  assert.equal(formatDateValue(state.highlighted), '2024-02-29')
  const selected = applyDatePickerEvent(state, 'select-highlighted')
  assert.equal(formatDateValue(selected.value.state.value), '2024-02-29')
  assert.equal(selected.value.state.open, false)
  assert.deepEqual(selected.value.commands.map(({ type }) => type), ['value-committed', 'highlight-changed', 'open-changed'])
})

test('month and year pickers normalize committed values in Temporal', () => {
  assert.deepEqual(createMonthPickerValue(2026, 9), date(2026, 9, 1))
  let month = createMonthPickerState({ value: date(2026, 8, 15), highlighted: date(2026, 8, 15), open: true })
  assert.equal(formatDateValue(month.value), '2026-08-01')
  const selectedMonth = applyMonthPickerEvent(month, { type: 'select-month', value: { year: 2026, month: 9 } })
  assert.equal(formatDateValue(selectedMonth.value.state.value), '2026-09-01')
  assert.equal(selectedMonth.value.commands.some(({ type }) => type === 'value-committed'), true)

  assert.deepEqual(createYearPickerValue(2026), date(2026, 1, 1))
  let year = createYearPickerState({ value: date(2026, 8, 15), highlighted: date(2026, 8, 15), open: true })
  assert.equal(formatDateValue(year.value), '2026-01-01')
  const selectedYear = applyYearPickerEvent(year, { type: 'select-year', value: { year: 2027 } })
  assert.equal(formatDateValue(selectedYear.value.state.value), '2027-01-01')
  assert.equal(selectedYear.value.commands.some(({ type }) => type === 'value-committed'), true)
})

test('month and year range pickers normalize both committed endpoints', () => {
  let month = createMonthRangePickerState({ calendar: { highlighted: date(2026, 8, 15), open: true } })
  month = applyMonthRangePickerEvent(month, { type: 'select-month', value: { year: 2026, month: 8 } }).value.state
  const monthRange = applyMonthRangePickerEvent(month, { type: 'select-month', value: { year: 2026, month: 10 } })
  assert.equal(formatDateValue(monthRange.value.state.value.start), '2026-08-01')
  assert.equal(formatDateValue(monthRange.value.state.value.end), '2026-10-01')

  let year = createYearRangePickerState({ calendar: { highlighted: date(2026, 8, 15), open: true } })
  year = applyYearRangePickerEvent(year, { type: 'select-year', value: { year: 2025 } }).value.state
  const yearRange = applyYearRangePickerEvent(year, { type: 'select-year', value: { year: 2027 } })
  assert.equal(formatDateValue(yearRange.value.state.value.start), '2025-01-01')
  assert.equal(formatDateValue(yearRange.value.state.value.end), '2027-01-01')
})

test('period Result boundaries preserve canonical errors and atomic state for invalid values', () => {
  const reference = date(2026, 8, 15)
  for (const [unit, create, tryCreate, apply, createRange, tryRange, applyRange, normalize] of [
    ['month', createMonthPickerState, tryCreateMonthPickerState, applyMonthPickerEvent, createMonthRangePickerState, tryCreateMonthRangePickerState, applyMonthRangePickerEvent, (value) => tryCreateMonthPickerValue(value.year, value.month)],
    ['year', createYearPickerState, tryCreateYearPickerState, applyYearPickerEvent, createYearRangePickerState, tryCreateYearRangePickerState, applyYearRangePickerEvent, (value) => tryCreateYearPickerValue(value.year)],
  ]) {
    const invalid = [0, 10_000, NaN, Infinity, 2026.5].map((year) => ({ year, month: 1, day: 1 }))
    if (unit === 'month') invalid.push(...[0, 13, NaN, Infinity, 1.5].map((month) => ({ year: 2026, month, day: 1 })))
    const state = create({ value: reference, highlighted: reference, open: true })
    const range = createRange({ value: { start: reference, end: reference }, anchor: reference, calendar: { highlighted: reference, open: true } })
    const before = structuredClone(state)
    const beforeRange = structuredClone(range)
    for (const value of invalid) {
      const failure = normalize(value)
      assert.equal(failure.ok, false)
      const transitionFailure = { ok: false, error: { ...failure.error, class: 'transition-rejection' } }
      assert.deepEqual(tryCreate({ value, highlighted: reference }), failure)
      for (const type of [`select-${unit}`, 'select', 'set-value']) {
        const cell = type === 'select-year' ? { year: value.year } : type === 'select-month' ? { year: value.year, month: value.month } : value
        assert.deepEqual(apply(state, { type, value: cell }), transitionFailure, `${unit} ${type}`)
        if (type !== 'set-value') assert.deepEqual(applyRange(range, { type, value: cell }), transitionFailure, `${unit} range ${type}`)
      }
      for (const input of [
        { value: { start: value, end: reference } },
        { value: { start: reference, end: value } },
        { anchor: value },
      ]) {
        assert.deepEqual(tryRange({ ...input, calendar: { highlighted: reference } }), failure, `${unit} range constructor`)
        const invalidState = { ...range, ...input }
        const previous = structuredClone(invalidState)
        assert.deepEqual(applyRange(invalidState, 'select-highlighted'), transitionFailure)
        assert.deepEqual(invalidState, previous)
      }
      const invalidState = { ...state, value }
      assert.deepEqual(apply(invalidState, 'select-highlighted'), transitionFailure)
      assert.deepEqual(invalidState, { ...state, value })
      assert.deepEqual(state, before)
      assert.deepEqual(range, beforeRange)
    }
    // Construction and successful updates keep the same first-day / January-1 values.
    const canonical = normalize(reference).value
    assert.deepEqual(range.value, { start: canonical, end: canonical })
    assert.deepEqual(range.anchor, canonical)
    assert.deepEqual(apply(state, 'select-highlighted').value.state.value, canonical)
    assert.deepEqual(apply(state, { type: 'set-value', value: reference }).value.state.value, canonical)
    assert.equal(apply(state, { type: 'set-value', value: null }).value.state.value, null)
    assert.deepEqual(applyRange(range, 'select-highlighted').value.state.value, { start: canonical, end: canonical })
    assert.equal(tryRange({ value: null, anchor: null, referenceDate: reference }).ok, true)
  }
})

test('year page cells compose with Result transitions at both civil-date boundaries', () => {
  for (const year of [1, 9999]) {
    const reference = date(year, 1, 1)
    const state = createYearPickerState({ value: reference, highlighted: reference })
    const range = createYearRangePickerState({ anchor: reference, calendar: { highlighted: reference } })
    const before = structuredClone(state)
    const beforeRange = structuredClone(range)
    for (const cell of createYearPickerPage(year).flat()) {
      const expected = tryCreateYearPickerValue(cell.year)
      for (const [apply, current] of [[applyYearPickerEvent, state], [applyYearRangePickerEvent, range]]) {
        const result = apply(current, { type: 'select-year', value: cell })
        if (expected.ok) assert.equal(result.ok, true)
        else assert.deepEqual(result, { ok: false, error: { ...expected.error, class: 'transition-rejection' } })
      }
      assert.deepEqual(state, before)
      assert.deepEqual(range, beforeRange)
    }
  }
})

test('period navigation uses canonical month and year grid strides in scalar and range pickers', () => {
  const directions = ['previous', 'next', 'above', 'below', 'previous-page', 'next-page', 'start', 'end']
  for (const [unit, create, apply, range] of [
    ['month', createMonthPickerState, applyMonthPickerEvent, false],
    ['year', createYearPickerState, applyYearPickerEvent, false],
    ['month', createMonthRangePickerState, applyMonthRangePickerEvent, true],
    ['year', createYearRangePickerState, applyYearRangePickerEvent, true],
  ]) {
    const expected = unit === 'month'
      ? [[2026, 7], [2026, 9], [2026, 5], [2026, 11], [2025, 8], [2027, 8], [2026, 1], [2026, 12]]
      : [2025, 2027, 2022, 2030, 2014, 2038, 2024, 2027].map((year) => [year, 1])
    const initial = { highlighted: date(2026, 8, 15), open: true }
    const state = create(range ? { calendar: initial } : initial)
    for (const [index, direction] of directions.entries()) {
      const result = apply(state, { type: 'navigate-period', unit, direction, referenceYear: 2026 })
      assert.equal(result.ok, true, `${unit} ${direction}`)
      const calendar = range ? result.value.state.calendar : result.value.state
      assert.deepEqual(calendar.highlighted, date(...expected[index], 1))
      assert.equal(calendar.open, true)
      assert.equal(result.value.state.value, null)
    }
  }
})

test('period navigation checks canonical availability within maxScan', () => {
  const state = createMonthPickerState({ highlighted: date(2026, 8, 15) })
  const event = { type: 'navigate-period', unit: 'month', direction: 'next' }
  const next = applyMonthPickerEvent(state, event, { min: date(2026, 9, 15) })
  assert.equal(next.ok, true)
  assert.deepEqual(next.value.state.highlighted, date(2026, 9, 1), 'September overlaps a minimum inside it')
  const skipped = applyMonthPickerEvent(state, event, { min: date(2026, 9, 15), unavailable: value => value.month === 9 })
  assert.deepEqual(skipped.value.state.highlighted, date(2026, 10, 1))
  let calls = 0
  const exhausted = applyMonthPickerEvent(state, event, { maxScan: 3, unavailable: () => { calls += 1; return true } })
  assert.equal(exhausted.ok, false)
  assert.equal(exhausted.error.code, 'calendar-scan-exhausted')
  assert.equal(calls, 3)
  assert.deepEqual(state.highlighted, date(2026, 8, 15))
})

test('period navigation validates calendar policies before evaluating candidates', () => {
  for (const [create, apply, range, unit] of [
    [createMonthPickerState, applyMonthPickerEvent, false, 'month'],
    [createYearPickerState, applyYearPickerEvent, false, 'year'],
    [createMonthRangePickerState, applyMonthRangePickerEvent, true, 'month'],
    [createYearRangePickerState, applyYearRangePickerEvent, true, 'year'],
  ]) {
    const initial = { highlighted: date(2026, 8, 15), open: true }
    const state = create(range ? { calendar: initial } : initial)
    const before = structuredClone(state)
    for (const [policies, code] of [
      [{ min: date(2027, 1, 1), max: date(2026, 1, 1) }, 'inverted-calendar-bounds'],
      [{ unavailable: true }, 'invalid-calendar-unavailable-policy'],
      [{ maxScan: 0 }, 'invalid-calendar-max-scan'],
    ]) {
      const result = apply(state, { type: 'navigate-period', unit, direction: 'next' }, policies)
      assert.equal(result.ok, false)
      assert.equal(result.error.code, code)
      assert.deepEqual(state, before)
    }
  }
})

test('period canonical values govern exact and mid-period availability boundaries', () => {
  for (const [create, apply, event, canonical, mid, after] of [
    [createMonthPickerState, applyMonthPickerEvent, { type: 'select-month', value: { year: 2026, month: 9 } }, date(2026, 9, 1), date(2026, 9, 15), date(2026, 10, 1)],
    [createYearPickerState, applyYearPickerEvent, { type: 'select-year', value: { year: 2026 } }, date(2026, 1, 1), date(2026, 7, 1), date(2027, 1, 1)],
  ]) {
    const state = create({ highlighted: date(2026, 8, 15) })
    // A period is selectable when it overlaps the bounds, so a minimum inside it still admits it.
    assert.equal(apply(state, event, { min: mid }).ok, true)
    assert.equal(apply(state, event, { min: after }).ok, false)
    assert.equal(apply(state, event, { unavailable: (value) => value.day === 1 }).ok, false)
    const accepted = apply(state, event, { min: canonical, max: mid })
    assert.equal(accepted.ok, true)
    assert.deepEqual(accepted.value.state.value, canonical)
  }
})

test('year picker projects a compact page around the active year', () => {
  const page = createYearPickerPage(2026)
  assert.equal(page.length, 3)
  assert.deepEqual(page.flat().map(({ year }) => year), [
    2020, 2021, 2022, 2023, 2024, 2025,
    2026, 2027, 2028, 2029, 2030, 2031,
  ])
  assert.equal(tryCreateYearPickerPage(2026, 0).ok, false)
})

test('ISSUE-040: year pages reject excessive cardinality before projection allocation', () => {
  const freeze = Object.freeze
  let projectionFreezes = 0
  Object.freeze = (value) => {
    if (Array.isArray(value) || (value !== null && typeof value === 'object' && Object.hasOwn(value, 'year'))) {
      projectionFreezes += 1
      throw new Error('An excessive year page started building projection output.')
    }
    return freeze(value)
  }
  try {
    for (const size of [MAX_YEAR_PICKER_PAGE_SIZE + 1, 1_000_000, Number.MAX_SAFE_INTEGER]) {
      const rejected = tryCreateYearPickerPage(2026, size)
      assert.equal(rejected.ok, false)
      assert.equal(rejected.error.class, 'resource-rejection')
      assert.equal(rejected.error.code, 'year-picker-page-size-exceeded')
    }
    assert.equal(projectionFreezes, 0)
  } finally { Object.freeze = freeze }
  for (const size of [1, 3, 4, 5, 12, 99, MAX_YEAR_PICKER_PAGE_SIZE]) {
    const result = tryCreateYearPickerPage(2026, size)
    assert.equal(result.ok, true)
    const cells = result.value.flat()
    assert.equal(cells.length, size)
    assert.equal(result.value.length, Math.ceil(size / 4))
    assert.equal(Object.isFrozen(result.value), true)
    assert.equal(result.value.every(Object.isFrozen), true)
    assert.equal(cells.every((value, index) => Object.isFrozen(value) && value.year === 2026 - Math.floor(size / 2) + index), true)
  }
})

test('year pages reject unsafe intervals before allocation and preserve exact boundary cells', async () => {
  const { tryCreateYearRangePickerPage, createYearRangePickerPage } = await import('../../.verification-dist/pickers/period/year-range-picker.js')
  for (const [tryPage, createPage] of [[tryCreateYearPickerPage, createYearPickerPage], [tryCreateYearRangePickerPage, createYearRangePickerPage]]) {
    for (const size of [1, 2, 3, 12, MAX_YEAR_PICKER_PAGE_SIZE]) {
      const before = Math.floor(size / 2)
      const after = size - before - 1
      const firstCenter = Number.MIN_SAFE_INTEGER + before
      const lastCenter = Number.MAX_SAFE_INTEGER - after
      for (const center of [firstCenter, lastCenter, 1, 9999]) {
        const result = tryPage(center, size)
        assert.equal(result.ok, true)
        const years = result.value.flat().map(({ year }) => year)
        assert.equal(years.length, size)
        assert.equal(new Set(years).size, size)
        assert.equal(years.every(Number.isSafeInteger), true)
        assert.equal(years.every((year, index) => year === center - before + index), true)
      }
      for (const center of [firstCenter - 1, lastCenter + 1]) {
        const freeze = Object.freeze
        let allocations = 0
        Object.freeze = (value) => {
          if (Array.isArray(value) || (value !== null && typeof value === 'object' && Object.hasOwn(value, 'year'))) allocations += 1
          return freeze(value)
        }
        let result
        try { result = tryPage(center, size) } finally { Object.freeze = freeze }
        assert.equal(allocations, 0)
        assert.equal(result.ok, false)
        assert.equal(result.error.class, 'construction')
        assert.equal(result.error.code, 'invalid-year-picker-year')
        assert.throws(() => createPage(center, size), { code: 'invalid-year-picker-year' })
      }
    }
  }
})

test('date picker month projection is a stable six by seven grid', () => {
  const month = createCalendarMonth({ year: 2026, month: 8 })
  assert.equal(month.length, 6)
  assert.equal(month.every((row) => row.length === 7), true)
  assert.equal(formatDateValue(month[0][0]), '2026-07-27')
  assert.equal(formatDateValue(month[5][6]), '2026-09-06')
})

test('date picker exposes week and year projections', () => {
  const week = createCalendarWeek(date(2026, 8, 22))
  const year = createCalendarYear(2026)
  assert.deepEqual(week.map(formatDateValue), ['2026-08-17', '2026-08-18', '2026-08-19', '2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23'])
  assert.equal(year.length, 4)
  assert.deepEqual(year.flat(), Array.from({ length: 12 }, (_, index) => ({ year: 2026, month: index + 1 })))
})

test('date picker changes view mode and selects a month without committing a date', () => {
  let state = createDatePickerState({ highlighted: date(2026, 8, 31), viewMode: 'year', open: true })
  const selected = applyDatePickerEvent(state, { type: 'select-month', value: { year: 2026, month: 2 } })
  state = selected.value.state
  assert.equal(state.viewMode, 'month')
  assert.equal(formatDateValue(state.highlighted), '2026-02-28')
  assert.equal(state.value, null)
  assert.deepEqual(selected.value.commands.map(({ type }) => type), ['highlight-changed', 'view-mode-changed'])
  const week = applyDatePickerEvent(state, { type: 'set-view-mode', value: 'week' })
  assert.equal(week.value.state.viewMode, 'week')
})

test('date picker month selection never escapes an unavailable month', () => {
  const state = createDatePickerState({ highlighted: date(2026, 8, 31), viewMode: 'year' })
  const selected = applyDatePickerEvent(state, { type: 'select-month', value: { year: 2026, month: 2 } }, {
    unavailable: (value) => value.year === 2026 && value.month === 2,
  })
  assert.equal(selected.ok, false)
  assert.equal(selected.error.code, 'calendar-month-unavailable')
})

test('date picker skips unavailable dates under a bounded scan', () => {
  const state = createDatePickerState({ highlighted: date(2026, 8, 21) })
  const result = applyDatePickerEvent(state, 'next-day', { unavailable: (value) => value.day === 22 || value.day === 23 })
  assert.equal(formatDateValue(result.value.state.highlighted), '2026-08-24')
})

test('range picker keeps an anchor, normalizes direction, and stays open', () => {
  let state = createDateRangePickerState({ calendar: { highlighted: date(2026, 8, 22), open: true } })
  state = applyDateRangePickerEvent(state, { type: 'select', value: date(2026, 8, 22) }).value.state
  assert.equal(formatDateValue(state.anchor), '2026-08-22')
  const completed = applyDateRangePickerEvent(state, { type: 'select', value: date(2026, 8, 18) })
  assert.equal(formatDateValue(completed.value.state.value.start), '2026-08-18')
  assert.equal(formatDateValue(completed.value.state.value.end), '2026-08-22')
  assert.equal(completed.value.state.calendar.open, true)
  assert.equal(completed.value.commands.some(({ type }) => type === 'open-changed'), false)
})

test('date-time picker combines calendar selection with its wall-clock time', () => {
  let state = createDateTimePickerState({
    value: createDateTimeValue(date(2026, 8, 22), createTimeValue(16, 30)),
    calendar: { open: true },
  })
  state = applyDateTimePickerEvent(state, { type: 'select-date', value: date(2026, 8, 25) }).value.state
  assert.equal(formatDateTimeValue(state.value), '2026-08-25T16:30')
  assert.equal(state.calendar.open, true)
  state = applyDateTimePickerEvent(state, { type: 'set-time', value: createTimeValue(18, 45) }).value.state
  assert.equal(formatDateTimeValue(state.value), '2026-08-25T18:45')
})

test('date-time bounds narrow the days a date-time picker offers', () => {
  const at = (day, hour) => createDateTimeValue(day, createTimeValue(hour))
  const policies = { min: at(date(2026, 8, 20), 10), max: at(date(2026, 8, 26), 12), date: { min: date(2026, 8, 18), max: date(2026, 8, 24) } }
  const calendar = dateTimeCalendarPolicies(policies)
  assert.deepEqual([formatDateValue(calendar.min), formatDateValue(calendar.max)], ['2026-08-20', '2026-08-24'])
  assert.equal(dateTimeCalendarPolicies({ date: policies.date }), policies.date)
  assert.equal(dateTimeCalendarPolicies({ min: at(date(2026, 8, 25), 0), date: policies.date }).unavailable(date(2026, 8, 22)), true)
  const state = createDateTimePickerState({ calendar: { highlighted: date(2026, 8, 20), open: true } })
  assert.equal(applyDateTimePickerEvent(state, { type: 'select-date', value: date(2026, 8, 19) }, policies).error.code, 'date-time-picker-date-unavailable')
  assert.equal(applyDateTimePickerEvent(state, 'previous-day', policies).ok, false)
  assert.equal(formatDateValue(applyDateTimePickerEvent(state, 'next-day', policies).value.state.calendar.highlighted), '2026-08-21')
  const range = createDateTimeRangePickerState({ calendar: { highlighted: date(2026, 8, 20), open: true } })
  assert.equal(applyDateTimeRangePickerEvent(range, { type: 'select-date', value: date(2026, 8, 19) }, policies).error.code, 'date-time-range-picker-date-unavailable')
})

test('date-time range picker owns independent endpoint times', () => {
  let state = createDateTimeRangePickerState({
    startTime: createTimeValue(9, 15),
    endTime: createTimeValue(17, 45),
    calendar: { highlighted: date(2026, 8, 22), open: true },
  })
  state = applyDateTimeRangePickerEvent(state, { type: 'select-date', value: date(2026, 8, 25) }).value.state
  const completed = applyDateTimeRangePickerEvent(state, { type: 'select-date', value: date(2026, 8, 28) })
  assert.equal(formatDateTimeRange(completed.value.state.value), '2026-08-25T09:15/2026-08-28T17:45')
  assert.equal(completed.value.state.calendar.open, true)
})

test('date-time range picker rejects an inverted same-day time range', () => {
  let state = createDateTimeRangePickerState({
    startTime: createTimeValue(18, 0),
    endTime: createTimeValue(9, 0),
    calendar: { highlighted: date(2026, 8, 22), open: true },
  })
  state = applyDateTimeRangePickerEvent(state, 'select-highlighted').value.state
  const rejected = applyDateTimeRangePickerEvent(state, 'select-highlighted')
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'inverted-date-time-range')
})
