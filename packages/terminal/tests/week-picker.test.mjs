import test from 'node:test'
import assert from 'node:assert/strict'
import { createDateValue } from '@sectile/temporal/date-field'
import { createWeekPicker } from '../.verification-dist/temporal/week-picker.js'
import { createWeekRangePicker } from '../.verification-dist/temporal/week-range-picker.js'

const date = (year, month, day) => createDateValue(year, month, day)

test('the week picker selects the whole week of a day and follows the configured week start', () => {
  const picker = createWeekPicker({ defaultHighlightedValue: date(2026, 12, 16), policies: { weekStartsOn: 7 } })
  assert.equal(picker.handleEvent('select-highlighted'), true)
  assert.deepEqual(picker.getSnapshot().state.value, date(2026, 12, 13))
  assert.equal(picker.handleKeyboardInput({ key: 'right' }), true, 'day keys move the highlight inside a week picker')
})

test('a week that its owner holds stays that week, whatever day the weeks start on', () => {
  const told = []
  let value = null
  const picker = createWeekPicker({
    value, defaultHighlightedValue: date(2026, 1, 7), defaultOpen: true, policies: { weekStartsOn: 7 },
    onValueChange: (next) => { value = next; told.push(next) },
  })
  assert.equal(picker.handleKeyboardInput({ key: 'enter' }), true)
  picker.update({ value })
  for (let row = 0; row < 4; row += 1) {
    picker.handleKeyboardInput({ key: 'down' })
    picker.update({ value })
    assert.deepEqual(picker.getSnapshot().state.value, date(2026, 1, 4))
  }
  assert.deepEqual(told, [date(2026, 1, 4)], 'a moved highlight is no choice')
  assert.equal(picker.readCell(date(2026, 1, 10)).selected, true)
  assert.equal(picker.readCell(date(2026, 1, 11)).selected, false)
  assert.deepEqual(picker.getMonth()[0][0], date(2026, 2, 1), 'the shown month begins with the configured day')
})

test('both weeks of a range that its owner holds stay the same', () => {
  const value = { start: date(2026, 1, 4), end: date(2026, 1, 11) }, told = []
  const picker = createWeekRangePicker({ value, defaultOpen: true, policies: { weekStartsOn: 7 }, onValueChange: (next) => told.push(next) })
  picker.update({ value })
  picker.handleKeyboardInput({ key: 'down' })
  picker.update({ value })
  assert.deepEqual(picker.getSnapshot().state.value, value)
  assert.deepEqual(told, [])
})

test('the week range picker commits normalized week starts on the second pick, in either order', () => {
  const picker = createWeekRangePicker({ defaultHighlightedValue: date(2026, 12, 23) })
  assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 23) }), true)
  assert.deepEqual(picker.getSnapshot().state.anchor, date(2026, 12, 21))
  assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 9) }), true)
  assert.deepEqual(picker.getSnapshot().state.value, { start: date(2026, 12, 7), end: date(2026, 12, 21) })
})
