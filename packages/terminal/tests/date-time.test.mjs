import test from 'node:test'
import assert from 'node:assert/strict'
import { createTimeValue, formatTimeValue } from '@sectile/temporal/time-field'
import { createDateRange, createDateValue, formatDateValue } from '@sectile/temporal/date-field'
import { createDateTimeRange, createDateTimeValue, formatDateTimeRange, formatDateTimeValue } from '@sectile/temporal/date-time-field'
import { createDateField } from '../.verification-dist/temporal/date-field.js'
import { createTimeField } from '../.verification-dist/temporal/time-field.js'
import { createTimeRangeField } from '../.verification-dist/temporal/time-range-field.js'
import { createDateTimeField } from '../.verification-dist/temporal/date-time-field.js'
import { createWeekPicker } from '../.verification-dist/temporal/week-picker.js'
import { createDatePicker } from '../.verification-dist/temporal/date-picker.js'
import { createMonthPicker } from '../.verification-dist/temporal/month-picker.js'
import { createYearPicker } from '../.verification-dist/temporal/year-picker.js'
import { createDateRangePicker } from '../.verification-dist/temporal/date-range-picker.js'
import { createMonthRangePicker } from '../.verification-dist/temporal/month-range-picker.js'
import { createYearRangePicker } from '../.verification-dist/temporal/year-range-picker.js'
import { createDateRangeField } from '../.verification-dist/temporal/date-range-field.js'
import { createDateTimePicker } from '../.verification-dist/temporal/date-time-picker.js'
import { createDateTimeRangePicker } from '../.verification-dist/temporal/date-time-range-picker.js'

test('terminal time field maps vertical keys to the active segment', () => {
  const field = createTimeField({ defaultValue: createTimeValue(10, 30), policies: { step: { minute: 15 } } })
  field.handleKeyboardInput({ key: 'home' })
  field.handleKeyboardInput({ key: 'right' })
  field.handleKeyboardInput({ key: 'right' })
  field.handleKeyboardInput({ key: 'right' })
  field.handleKeyboardInput({ key: 'up' })
  assert.equal(formatTimeValue(field.getValue()), '10:45')
})

test('terminal time field keeps repeated vertical adjustment on seconds when zero becomes explicit editing text', () => {
  const field = createTimeField({ defaultValue: createTimeValue(10, 30, 1) })
  field.handleKeyboardInput({ key: 'home' })
  for (let index = 0; index < 6; index += 1) field.handleKeyboardInput({ key: 'right' })

  assert.equal(field.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(field.getText(), '10:30:00')
  assert.equal(field.getCaret(), 8)
  assert.equal(formatTimeValue(field.getValue()), '10:30')

  assert.equal(field.handleKeyboardInput({ key: 'down' }), true)
  assert.equal(formatTimeValue(field.getValue()), '10:29:59')
})

test('terminal date range field switches endpoints and commits a complete range', () => {
  const field = createDateRangeField()
  field.handleEvent({ type: 'field', endpoint: 'start', event: { type: 'set-value', value: createDateValue(2026, 8, 22) } })
  assert.equal(field.getValue(), null)
  field.handleKeyboardInput({ key: 'tab' })
  field.handleEvent({ type: 'field', endpoint: 'end', event: { type: 'set-value', value: createDateValue(2026, 8, 28) } })
  assert.equal(formatDateValue(field.getValue().start), '2026-08-22')
  assert.equal(formatDateValue(field.getValue().end), '2026-08-28')
  assert.equal(field.getSnapshot().state.active, 'end')
})

test('terminal time range field switches endpoints and commits a complete range', () => {
  const field = createTimeRangeField()
  field.handleEvent({ type: 'field', endpoint: 'start', event: { type: 'set-value', value: createTimeValue(9, 30) } })
  field.handleKeyboardInput({ key: 'tab' })
  field.handleEvent({ type: 'field', endpoint: 'end', event: { type: 'set-value', value: createTimeValue(17, 45) } })
  assert.equal(formatTimeValue(field.getValue().start), '09:30')
  assert.equal(formatTimeValue(field.getValue().end), '17:45')
})

test('terminal required ranges keep the first endpoint when the controlled value remains null', () => {
  for (const [create, start, end] of [
    [createDateRangeField, createDateValue(2026, 8, 22), createDateValue(2026, 8, 28)],
    [createTimeRangeField, createTimeValue(9, 30), createTimeValue(17, 45)],
  ]) {
    const proposals = []
    const field = create({ value: null, required: true, onValueChange: value => proposals.push(value) })
    assert.equal(field.handleEvent({ type: 'field', endpoint: 'start', event: { type: 'set-value', value: start } }), true)
    assert.equal(field.syncControlledValues({ value: null }).ok, true)
    assert.deepEqual(field.getSnapshot().state.start.value, start)
    assert.deepEqual(proposals, [])
    assert.equal(field.handleEvent({ type: 'field', endpoint: 'end', event: { type: 'set-value', value: end } }), true)
    assert.deepEqual(proposals, [{ start, end }])
  }
})

const january = createDateValue(2026, 1, 5), february = createDateValue(2026, 2, 6)
const morning = createTimeValue(9, 0), noon = createTimeValue(12, 0)

test('the text of a terminal field follows the value that its owner gives it, and Enter does not take that back', () => {
  for (const [create, before, after, text] of [
    [createDateField, january, february, '2026-02-06'],
    [createTimeField, morning, noon, '12:00'],
    [createDateTimeField, createDateTimeValue(january, morning), createDateTimeValue(february, noon), '2026-02-06T12:00'],
  ]) {
    const told = []
    const field = create({ value: before, onValueChange: (value) => told.push(value) })
    field.update({ value: after })
    assert.equal(field.getText(), text)
    assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
    assert.deepEqual(told, [])
    field.update({ value: null })
    assert.equal(field.getText(), '')
    assert.equal(field.getCaret(), 0)
  }
  for (const [create, before, after, texts] of [
    [createDateRangeField, { start: january, end: january }, { start: january, end: february }, ['2026-01-05', '2026-02-06']],
    [createTimeRangeField, { start: morning, end: morning }, { start: morning, end: noon }, ['09:00', '12:00']],
  ]) {
    const told = []
    const field = create({ value: before, onValueChange: (value) => told.push(value) })
    field.update({ value: after })
    assert.deepEqual([field.getText('start'), field.getText('end')], texts)
    assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
    assert.deepEqual(told, [])
  }
})

test('Tab goes from one end of a terminal range to the other, and on from the last one', () => {
  for (const field of [createDateRangeField(), createTimeRangeField()]) {
    const active = () => field.getSnapshot().state.active
    assert.equal(field.handleKeyboardInput({ key: 'tab', shiftKey: true }), false)
    assert.equal(field.handleKeyboardInput({ key: 'tab' }), true)
    assert.equal(active(), 'end')
    assert.equal(field.handleKeyboardInput({ key: 'tab' }), false, 'the key is for what follows the field')
    assert.equal(field.handleKeyboardInput({ key: 'tab', shiftKey: true }), true)
    assert.equal(active(), 'start')
  }
})

test('Enter takes both typed ends of a terminal range together, and Escape gives up only the own one', () => {
  const told = []
  const field = createDateRangeField({ defaultValue: { start: january, end: january }, onValueChange: (value) => told.push(value) })
  const type = (text) => {
    field.handleKeyboardInput({ key: 'home' })
    field.handleKeyboardInput({ key: 'end', shiftKey: true })
    return field.handleTextInput(text)
  }
  assert.equal(type('2026-03-01'), true)
  field.handleKeyboardInput({ key: 'tab' })
  assert.equal(type('2026-03-09'), true)
  assert.equal(field.getCaret('end'), 10)
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
  assert.deepEqual(told, [{ start: createDateValue(2026, 3, 1), end: createDateValue(2026, 3, 9) }])

  type('2026-03-0')
  field.handleKeyboardInput({ key: 'tab', shiftKey: true })
  type('2026-02-0')
  assert.equal(field.handleKeyboardInput({ key: 'escape' }), true)
  assert.deepEqual([field.getText('start'), field.getText('end')], ['2026-03-01', '2026-03-0'])
})

test('a terminal field takes new rules while it is in use', () => {
  const field = createDateField({ defaultValue: january, required: true })
  field.handleKeyboardInput({ key: 'home' })
  field.handleKeyboardInput({ key: 'end', shiftKey: true })
  field.handleKeyboardInput({ key: 'delete' })
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), false)
  assert.equal(field.configure({}).ok, true)
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
  assert.equal(field.getValue(), null)
  assert.equal(field.handleTextInput('2026-01-05'), true)
  assert.equal(field.handleKeyboardInput({ key: 'enter' }), true)
  assert.equal(field.configure({ granularity: 'month', readOnly: true }).ok, true)
  assert.equal(field.getText(), '2026-01')
  assert.equal(field.handleKeyboardInput({ key: 'up' }), false)
  assert.equal(field.handleKeyboardInput({ key: 'left' }), true, 'a read-only text can be walked through')
})

test('a read-only terminal picker opens, browses and closes, and takes nothing', () => {
  for (const create of [
    createDatePicker, createWeekPicker, createMonthPicker, createYearPicker,
    createDateRangePicker, createMonthRangePicker, createYearRangePicker, createDateTimePicker, createDateTimeRangePicker,
  ]) {
    const told = []
    const picker = create({ readOnly: true, referenceDate: january, onValueChange: (value) => told.push(value) })
    assert.equal(picker.handleEvent('open'), true)
    assert.equal(picker.handleKeyboardInput({ key: 'right' }), true)
    assert.equal(picker.handleKeyboardInput({ key: 'enter' }), false)
    assert.equal(picker.handleKeyboardInput({ key: 'up', altKey: true }), false)
    assert.equal(picker.handleKeyboardInput({ key: 'escape' }), true)
    assert.deepEqual(told, [])
  }
})

test('the keys for the time of a terminal picker follow the step that it has now', () => {
  const picker = createDateTimePicker({ defaultValue: createDateTimeValue(january, morning), policies: { time: { step: { minute: 15 } } } })
  const time = () => formatTimeValue(picker.getSnapshot().state.time)
  assert.equal(picker.handleKeyboardInput({ key: 'up', altKey: true }), true)
  assert.equal(time(), '09:15')
  assert.equal(picker.configure({ policies: { time: { step: { minute: 5 } } } }).ok, true)
  assert.equal(picker.handleKeyboardInput({ key: 'down', altKey: true }), true)
  assert.equal(time(), '09:10')
  assert.equal(picker.handleKeyboardInput({ key: 'down', altKey: true, ctrlKey: true }), false)
})

test('terminal date-time field carries time segments across civil day boundaries', () => {
  const field = createDateTimeField({
    defaultValue: createDateTimeValue(
      createDateValue(2024, 1, 31),
      createTimeValue(23, 45),
    ),
    policies: { step: { minute: 30 } },
  })
  field.handleKeyboardInput({ key: 'home' })
  for (let index = 0; index < 14; index += 1) field.handleKeyboardInput({ key: 'right' })
  field.handleKeyboardInput({ key: 'up' })
  assert.equal(formatDateTimeValue(field.getValue()), '2024-02-01T00:15')
})

test('terminal date picker projects supported boundary months without throwing', () => {
  for (const [value, weekStartsOn] of [[createDateValue(1, 1, 1), 7], [createDateValue(9_999, 12, 31), 1]]) {
    const picker = createDatePicker({ defaultValue: value, defaultHighlightedValue: value, defaultOpen: true, policies: { weekStartsOn } })
    const month = picker.getMonth().flat()
    assert.equal(month.length, 42)
    assert.equal(month.some((cell) => cell.year === value.year && cell.month === value.month && cell.day === value.day), true)
    assert.equal(month.some((cell) => cell.outsideSupportedRange === true), true)
  }
})

test('terminal period picker keyboards navigate cells and commit canonical values', () => {
  for (const [create, unit, range] of [
    [createMonthPicker, 'month', false], [createYearPicker, 'year', false],
    [createMonthRangePicker, 'month', true], [createYearRangePicker, 'year', true],
  ]) {
    const changes = []
    const picker = create({ defaultHighlightedValue: createDateValue(2026, 8, 15), defaultOpen: true, onValueChange: (value) => changes.push(value) })
    assert.equal(picker.handleKeyboardInput({ key: 'right' }), true)
    let snapshot = picker.getSnapshot().state
    const next = unit === 'month' ? createDateValue(2026, 9, 1) : createDateValue(2027, 1, 1)
    assert.deepEqual((range ? snapshot.calendar : snapshot).highlighted, next)
    assert.equal(picker.handleKeyboardInput({ key: 'enter' }), true)
    if (range) assert.equal(picker.handleKeyboardInput({ key: 'space' }), true)
    assert.deepEqual(changes.at(-1), range ? { start: next, end: next } : next)
    assert.equal(picker.handleKeyboardInput({ key: 'down' }), true)
    snapshot = picker.getSnapshot().state
    assert.deepEqual((range ? snapshot.calendar : snapshot).highlighted, unit === 'month' ? createDateValue(2026, 12, 1) : createDateValue(2031, 1, 1))
  }
})

test('terminal month and year picker hosts publish Temporal-normalized values', () => {
  const monthChanges = []
  const month = createMonthPicker({ defaultValue: createDateValue(2026, 8, 15), onValueChange: (value) => monthChanges.push(value) })
  assert.equal(formatDateValue(month.getSnapshot().state.value), '2026-08-01')
  assert.equal(month.handleEvent({ type: 'select-month', value: { year: 2026, month: 9 } }), true)
  assert.equal(formatDateValue(month.getSnapshot().state.value), '2026-09-01')
  assert.deepEqual(monthChanges.map(formatDateValue), ['2026-09-01'])

  const yearChanges = []
  const year = createYearPicker({ defaultValue: createDateValue(2026, 8, 15), onValueChange: (value) => yearChanges.push(value) })
  assert.equal(formatDateValue(year.getSnapshot().state.value), '2026-01-01')
  assert.equal(year.handleEvent({ type: 'select', value: createDateValue(2027, 8, 15) }), true)
  assert.equal(formatDateValue(year.getSnapshot().state.value), '2027-01-01')
  assert.deepEqual(yearChanges.map(formatDateValue), ['2027-01-01'])
})

test('terminal month and year range picker hosts publish normalized endpoint ranges', () => {
  const month = createMonthRangePicker({ defaultHighlightedValue: createDateValue(2026, 8, 15) })
  assert.equal(month.handleEvent({ type: 'select-month', value: { year: 2026, month: 8 } }), true)
  assert.equal(month.handleEvent({ type: 'select-month', value: { year: 2026, month: 10 } }), true)
  assert.equal(formatDateValue(month.getSnapshot().state.value.start), '2026-08-01')
  assert.equal(formatDateValue(month.getSnapshot().state.value.end), '2026-10-01')

  const year = createYearRangePicker({ defaultHighlightedValue: createDateValue(2026, 8, 15) })
  assert.equal(year.handleEvent({ type: 'select', value: createDateValue(2025, 8, 15) }), true)
  assert.equal(year.handleEvent({ type: 'select', value: createDateValue(2027, 8, 15) }), true)
  assert.equal(formatDateValue(year.getSnapshot().state.value.start), '2025-01-01')
  assert.equal(formatDateValue(year.getSnapshot().state.value.end), '2027-01-01')
})

test('terminal controlled range picker exposes highlight changes and stays open after commit', () => {
  const initialHighlight = createDateValue(2026, 8, 22)
  let value = createDateRange(
    createDateValue(2026, 8, 18),
    initialHighlight,
  )
  let highlightedValue = initialHighlight
  let open = true
  const picker = createDateRangePicker({
    value,
    highlightedValue,
    open,
    onValueChange: (next) => { value = next },
    onHighlightedValueChange: (next) => { highlightedValue = next },
    onOpenChange: (next) => { open = next },
  })

  picker.handleEvent({ type: 'select', value: createDateValue(2026, 8, 25) })
  picker.syncControlledValues({ value, highlightedValue, open })
  picker.handleEvent({ type: 'select', value: createDateValue(2026, 8, 28) })
  picker.syncControlledValues({ value, highlightedValue, open })

  assert.equal(formatDateValue(picker.getSnapshot().state.value.start), '2026-08-25')
  assert.equal(formatDateValue(picker.getSnapshot().state.value.end), '2026-08-28')
  assert.equal(formatDateValue(picker.getSnapshot().state.calendar.highlighted), '2026-08-28')
  assert.equal(picker.getSnapshot().state.calendar.open, true)
  assert.equal(open, true)
})

test('terminal date-time picker composes calendar and wall-clock selection', () => {
  const picker = createDateTimePicker({
    defaultValue: createDateTimeValue(
      createDateValue(2026, 8, 22),
      createTimeValue(16, 30),
    ),
    defaultOpen: true,
  })
  picker.handleEvent({ type: 'select-date', value: createDateValue(2026, 8, 25) })
  picker.handleEvent({ type: 'set-time', value: createTimeValue(18, 45) })
  picker.handleKeyboardInput({ key: 'up', altKey: true })
  assert.equal(formatDateTimeValue(picker.getSnapshot().state.value), '2026-08-25T18:46')
})

test('terminal date-time range picker updates independent endpoint times', () => {
  const picker = createDateTimeRangePicker({
    defaultValue: createDateTimeRange(
      createDateTimeValue(createDateValue(2026, 8, 25), createTimeValue(9, 0)),
      createDateTimeValue(createDateValue(2026, 8, 28), createTimeValue(17, 0)),
    ),
    defaultOpen: true,
  })
  picker.handleEvent({ type: 'set-start-time', value: createTimeValue(10, 15) })
  picker.handleEvent({ type: 'set-end-time', value: createTimeValue(18, 45) })
  picker.handleKeyboardInput({ key: 'up', altKey: true, shiftKey: true })
  assert.equal(
    formatDateTimeRange(picker.getSnapshot().state.value),
    '2026-08-25T10:15/2026-08-28T18:46',
  )
})
