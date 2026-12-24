import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createCalendarMonthList, createCalendarMonthWeeks, tryCreateCalendarMonthList, tryCreateCalendarMonthWeeks,
} from '../../.verification-dist/calendar.js'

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
      assert.equal(list.weeksBefore(index), weeks)
      assert.equal(list.indexOf(list.at(index)), index)
      weeks += createCalendarMonthWeeks(list.at(index), weekStartsOn).length
    }
    assert.equal(list.weeksBefore(list.size), weeks)
  }
})

test('a distance finds the month that covers it', () => {
  const list = createCalendarMonthList({ around: { year: 2026, month: 5 } }), sizes = { week: 41.4, title: 37.25 }
  const start = index => list.weeksBefore(index) * sizes.week + index * sizes.title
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
