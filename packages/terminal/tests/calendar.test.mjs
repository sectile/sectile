import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDateValue } from '@sectile/temporal/date-field'
import { createCalendar, toCalendarKey } from '../.verification-dist/temporal/calendar.js'
import { createRangeCalendar } from '../.verification-dist/temporal/range-calendar.js'

test('terminal calendar navigates and selects across month boundaries', () => {
  let updates = 0
  const connection = createCalendar({
    defaultHighlightedValue: date(2024, 1, 31),
    onUpdate: () => { updates += 1 },
  })
  assert.equal(connection.getMonth().length, 6)
  assert.equal(connection.handleKeyboardInput({ key: 'right' }), true)
  assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), '2024-02-01')
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
  assert.equal(formatDateValue(connection.getSnapshot().state.value), '2024-02-01')
  assert.equal(updates, 2)
})

test('terminal keys move by days, weeks, months and years', () => {
  for (const [input, key, day] of [
    [{ key: 'left' }, 'left', '2024-01-30'],
    [{ key: 'down' }, 'down', '2024-02-07'],
    [{ key: 'home' }, 'start', '2024-01-29'],
    [{ key: 'end' }, 'end', '2024-02-04'],
    [{ key: 'page-up' }, 'page-up', '2023-12-31'],
    [{ key: 'page-down', shiftKey: true }, 'shift-page-down', '2025-01-31'],
    [{ key: 'tab' }, null, '2024-01-31'],
    [{ key: 'left', altKey: true }, null, '2024-01-31'],
    [{ key: 'left', ctrlKey: true }, null, '2024-01-31'],
  ]) {
    const connection = createCalendar({ defaultHighlightedValue: date(2024, 1, 31) })
    assert.equal(toCalendarKey(input), key)
    assert.equal(connection.handleKeyboardInput(input), key !== null)
    assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), day)
  }
})

test('a terminal calendar says of a day how to draw it, by the rules that its keys follow', () => {
  const policies = { min: date(2024, 1, 10), unavailable: ({ day }) => day === 20, weekStartsOn: 7 }
  const connection = createCalendar({ value: date(2024, 1, 15), policies, required: true })
  assert.deepEqual(connection.readCell(date(2024, 1, 15)), { selected: true, inRange: false, highlighted: true, available: true })
  assert.equal(connection.readCell(date(2024, 1, 9)).available, false)
  assert.equal(connection.readCell(date(2024, 1, 20)).available, false)
  assert.deepEqual(connection.getWeek()[0], connection.getMonth()[2][0])
  assert.equal(formatDateValue(connection.getWeek()[0]), '2024-01-14')

  assert.equal(connection.configure({ policies: { weekStartsOn: 1 } }, { value: date(2024, 1, 15) }).ok, true)
  assert.equal(connection.readCell(date(2024, 1, 9)).available, true)
  assert.equal(formatDateValue(connection.getWeek()[0]), '2024-01-15')
})

test('a terminal range calendar picks two days and has nothing to close', () => {
  const connection = createRangeCalendar({ defaultHighlightedValue: date(2024, 1, 31) })
  assert.equal(connection.handleKeyboardInput({ key: 'enter' }), true)
  assert.equal(connection.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(connection.getSnapshot().state.value, null)
  assert.equal(connection.handleKeyboardInput({ key: 'space' }), true)
  assert.deepEqual(connection.getSnapshot().state.value, { start: date(2024, 1, 31), end: date(2024, 2, 7) })
  assert.equal(connection.readCell(date(2024, 2, 2)).inRange, true)
  assert.equal(connection.readCell(date(2024, 2, 8)).inRange, false)
  assert.equal(connection.handleKeyboardInput({ key: 'escape' }), false)
})

test('terminal calendar supports mixed controlled state', () => {
  const values = []
  const connection = createCalendar({
    value: null,
    defaultHighlightedValue: date(2024, 1, 31),
    onValueChange: (value) => values.push(value === null ? null : formatDateValue(value)),
  })
  connection.handleKeyboardInput({ key: 'right' })
  assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), '2024-02-01')
  connection.handleKeyboardInput({ key: 'enter' })
  assert.equal(connection.getSnapshot().state.value, null)
  assert.deepEqual(values, ['2024-02-01'])
  connection.update({ value: date(2024, 2, 1) })
  assert.equal(formatDateValue(connection.getSnapshot().state.value), '2024-02-01')
})

function date(year, month, day) { return Object.freeze({ year, month, day }) }
