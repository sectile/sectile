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

test('the week range picker commits normalized week starts on the second pick, in either order', () => {
  const picker = createWeekRangePicker({ defaultHighlightedValue: date(2026, 12, 23) })
  assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 23) }), true)
  assert.deepEqual(picker.getSnapshot().state.anchor, date(2026, 12, 21))
  assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 9) }), true)
  assert.deepEqual(picker.getSnapshot().state.value, { start: date(2026, 12, 7), end: date(2026, 12, 21) })
})
