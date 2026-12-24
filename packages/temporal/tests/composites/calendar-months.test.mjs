import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCalendarMonthList, createCalendarMonthWeeks, createCalendarYear, createCalendarYearList,
  tryCreateCalendarMonthList, tryCreateCalendarMonthWeeks, tryCreateCalendarYearList,
} from '../../.verification-dist/calendar.js'
import { createYearPickerPage, createYearPickerPageList, tryCreateYearPickerPageList } from '../../.verification-dist/pickers/period/year-picker.js'

const weekStarts = [1, 2, 3, 4, 5, 6, 7]
const weekday = ({ year, month, day }) => {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return date.getUTCDay() || 7
}

test('the weeks of a month hold each of its days once, in the column of its weekday', () => {
  const counts = new Set()
  for (const weekStartsOn of weekStarts) {
    for (const [year, month] of [[1, 1], [2024, 2], [2026, 2], [2026, 8], [2027, 2], [9999, 12]]) {
      const weeks = createCalendarMonthWeeks({ year, month }, weekStartsOn), days = weeks.flat().filter(Boolean)
      counts.add(weeks.length)
      const last = new Date(Date.UTC(2000, 0, 1)); last.setUTCFullYear(year, month, 0)
      assert.deepEqual(days.map(value => value.day), Array.from({ length: last.getUTCDate() }, (_, index) => index + 1))
      assert.ok(days.every(value => value.year === year && value.month === month))
      for (const week of weeks) {
        assert.equal(week.length, 7)
        assert.ok(week.some(Boolean), 'no week is empty')
        week.forEach((value, column) => { if (value) assert.equal((weekStartsOn - 1 + column) % 7 + 1, weekday(value)) })
      }
    }
  }
  assert.deepEqual([...counts].sort(), [4, 5, 6])
  assert.equal(tryCreateCalendarMonthWeeks({ year: 2026, month: 13 }).ok, false)
  assert.equal(tryCreateCalendarMonthWeeks({ year: 2026, month: 1 }, 8).ok, false)
})

test('a list of months counts the weeks before each month', () => {
  for (const weekStartsOn of weekStarts) {
    const list = createCalendarMonthList({ around: { year: 2026, month: 5 }, min: { year: 2023, month: 12, day: 31 }, max: { year: 2028, month: 3, day: 1 }, weekStartsOn })
    assert.deepEqual([list.at(0), list.at(list.size - 1), list.size], [{ year: 2023, month: 12 }, { year: 2028, month: 3 }, 52])
    assert.deepEqual(list.at(list.around), { year: 2026, month: 5 })
    let weeks = 0
    for (let index = 0; index < list.size; index += 1) {
      assert.equal(list.rowsBefore(index), weeks)
      assert.equal(list.indexOf(list.at(index)), index)
      const rows = createCalendarMonthWeeks(list.at(index), weekStartsOn)
      weeks += rows.length
      rows.forEach((days, row) => { for (const day of days) if (day !== null) assert.equal(list.rowOf(day), row) })
    }
    assert.equal(list.rowsBefore(list.size), weeks)
  }
})

test('a distance finds the month that covers it', () => {
  const list = createCalendarMonthList({ around: { year: 2026, month: 5 } }), sizes = { row: 41.4, title: 37.25 }
  const start = index => list.rowsBefore(index) * sizes.row + index * sizes.title
  for (const index of [1, 2, 700, list.size - 1]) {
    assert.equal(list.indexAt(start(index), sizes), index)
    assert.equal(list.indexAt(start(index) - 0.01, sizes), index - 1)
  }
  assert.equal(list.indexAt(-50, sizes), 0)
  assert.equal(list.indexAt(Number.MAX_SAFE_INTEGER, sizes), list.size - 1)
})

test('a list reaches a lifetime on an open side, further to a bound, and stays inside the bounds', () => {
  const around = { year: 2026, month: 5 }
  const open = createCalendarMonthList({ around })
  assert.deepEqual([open.at(0), open.at(open.size - 1)], [{ year: 1926, month: 5 }, { year: 2126, month: 5 }])
  assert.equal(open.indexOf({ year: 1926, month: 4 }), -1)
  const bounded = createCalendarMonthList({ around, min: { year: 1800, month: 1, day: 1 } })
  assert.deepEqual([bounded.at(0), bounded.at(bounded.size - 1)], [{ year: 1800, month: 1 }, { year: 2126, month: 5 }])
  const far = createCalendarMonthList({ around, min: { year: 1, month: 1, day: 1 }, max: { year: 9999, month: 12, day: 31 } })
  assert.equal(far.size, 12_001)
  const early = createCalendarMonthList({ around: { year: 1, month: 2 } }), late = createCalendarMonthList({ around: { year: 9999, month: 11 } })
  assert.deepEqual([early.at(0), late.at(late.size - 1)], [{ year: 1, month: 1 }, { year: 9999, month: 12 }])
  const outside = createCalendarMonthList({ around: { year: 2020, month: 1 }, min: { year: 2026, month: 3, day: 9 }, max: { year: 2026, month: 4, day: 2 } })
  assert.deepEqual([outside.size, outside.around], [2, 0])
  assert.equal(tryCreateCalendarMonthList({ around, min: { year: 2027, month: 1, day: 1 }, max: { year: 2026, month: 1, day: 1 } }).ok, false)
  assert.equal(tryCreateCalendarMonthList({ around, weekStartsOn: 0 }).ok, false)
})

test('a list of years reaches as far as one of months and has the rows of a year', () => {
  const around = { year: 2026 }
  for (const bounds of [{}, { min: { year: 1800, month: 6, day: 1 } }, { max: { year: 2030, month: 2, day: 1 } }, { min: { year: 1, month: 1, day: 1 }, max: { year: 9999, month: 12, day: 31 } }]) {
    const years = createCalendarYearList({ around, ...bounds }), months = createCalendarMonthList({ around: { year: 2026, month: 1 }, ...bounds })
    assert.deepEqual([years.at(0).year, years.at(years.size - 1).year], [months.at(0).year, months.at(months.size - 1).year])
    assert.deepEqual(years.at(years.around), around)
    for (const index of [0, 7, years.size - 1]) assert.equal(years.indexOf(years.at(index)), index)
    assert.deepEqual([years.indexOf({ year: years.at(0).year - 1 }), years.indexOf({ year: years.at(years.size - 1).year + 1 })], [-1, -1])
    assert.equal(years.rowsBefore(years.size), years.size * createCalendarYear(2026).length)
    createCalendarYear(2026).forEach((values, row) => { for (const month of values) assert.equal(years.rowOf({ ...month, day: 1 }), row) })
  }
  assert.equal(tryCreateCalendarYearList({ around: { year: 0 } }).ok, false)
  assert.equal(tryCreateCalendarYearList({ around, min: { year: 2027, month: 1, day: 1 }, max: { year: 2026, month: 1, day: 1 } }).ok, false)
})

test('a list of year pages holds every year once, in the columns of the pages around its reference', () => {
  const bounds = { min: { year: 2020, month: 1, day: 1 }, max: { year: 2040, month: 1, day: 1 } }
  for (const referenceYear of [2026, 2031, undefined]) {
    const list = createYearPickerPageList({ around: { year: 2026 }, ...bounds, ...(referenceYear === undefined ? {} : { referenceYear }) })
    const pages = Array.from({ length: list.size }, (_, index) => createYearPickerPage(list.at(index).year)), years = pages.flat(2).map(({ year }) => year)
    assert.deepEqual(years, Array.from({ length: years.length }, (_, index) => years[0] + index))
    assert.ok(years[0] <= 2020 && years[0] > 2008 && years.at(-1) >= 2040 && years.at(-1) < 2052)
    assert.ok((years[0] - createYearPickerPage(referenceYear ?? 2026)[0][0].year) % 12 === 0)
    pages.forEach((page, index) => { for (const year of page.flat()) assert.equal(list.indexOf(year), index) })
    for (const page of pages) page.forEach((values, row) => { for (const { year } of values) assert.equal(list.rowOf({ year, month: 1, day: 1 }), row) })
    assert.equal(list.rowsBefore(list.size), pages.flat().length)
    assert.equal(list.indexOf({ year: years[0] - 1 }), -1)
  }
  assert.equal(tryCreateYearPickerPageList({ around: { year: 2026 }, referenceYear: 0.5 }).ok, false)
})
