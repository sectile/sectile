import assert from 'node:assert/strict'
import test from 'node:test'
import { createTextEditingState } from '@sectile/core/text'
import { createCalendarController } from '../../.verification-dist/calendar.js'
import { createDateFieldFormat } from '../../.verification-dist/fields/date-field.js'
import { createDateTimeFieldFormat } from '../../.verification-dist/fields/date-time-field.js'
import { createTimeFieldFormat } from '../../.verification-dist/fields/time-field.js'
import { createDatePickerController } from '../../.verification-dist/pickers/date-picker.js'
import { createDateRangePickerController } from '../../.verification-dist/pickers/date-range-picker.js'
import { createDateTimePickerController } from '../../.verification-dist/pickers/date-time-picker.js'
import { createDateTimeRangePickerController } from '../../.verification-dist/pickers/date-time-range-picker.js'
import { createMonthCalendarController, createMonthPickerController } from '../../.verification-dist/pickers/period/month-picker.js'
import { createMonthRangeCalendarController, createMonthRangePickerController } from '../../.verification-dist/pickers/period/month-range-picker.js'
import { createWeekCalendarController, createWeekPickerController } from '../../.verification-dist/pickers/period/week-picker.js'
import { createWeekRangeCalendarController, createWeekRangePickerController } from '../../.verification-dist/pickers/period/week-range-picker.js'
import { createYearCalendarController, createYearPickerController } from '../../.verification-dist/pickers/period/year-picker.js'
import { createYearRangeCalendarController, createYearRangePickerController } from '../../.verification-dist/pickers/period/year-range-picker.js'
import { createRangeCalendarController } from '../../.verification-dist/pickers/range-calendar.js'

const value = result => { assert.equal(result.ok, true, result.error?.message); return result.value }
const code = result => { assert.equal(result.ok, false); return result.error.code }
const host = { toKey: key => key, toFieldEvent: event => event, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-key', message: 'Unknown input.' }) }
const create = (construct, options = {}, added = {}) => value(construct(options, { ...host, ...added }))
const day = (date, month = 10, year = 2026) => ({ year, month, day: date })
const time = (hour, minute = 0, second = 0) => ({ hour, minute, second, millisecond: 0 })
const at = (date, hour, minute = 0) => ({ date: day(date), time: time(hour, minute) })
const span = (start, end) => ({ start: day(start), end: day(end) })
const stateOf = controller => controller.getSnapshot().state
const calendarOf = controller => stateOf(controller).calendar ?? stateOf(controller)
const highlightOf = controller => calendarOf(controller).highlighted
const viewOf = controller => ({ ...calendarOf(controller).view })
const textOf = state => state.inputState.snapshot.text
const shown = field => textOf(stateOf(field))
const ends = field => [textOf(stateOf(field).start), textOf(stateOf(field).end)]
const write = (held, text) => ({ type: 'text', event: {
  type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: textOf(held).length, text,
  selection: { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length },
} })
const type = (field, text) => { assert.equal(field.handleEvent(write(stateOf(field), text)).ok, true) }
const typeEnd = (field, endpoint, text) => { assert.equal(field.handleEvent({ type: 'field', endpoint, event: write(stateOf(field)[endpoint], text) }).ok, true) }
const commitEnd = (field, endpoint) => field.handleEvent({ type: 'field', endpoint, event: 'commit' })
const compose = { type: 'text', event: { type: 'composition-start', startCodeUnitOffset: 0, endCodeUnitOffset: 1, text: 'ㅎ', selection: { anchorCodeUnitOffset: 1, focusCodeUnitOffset: 1 } } }
/** Options that write down in their order what an owner is told. */
const told = () => {
  const heard = []
  return { heard, listeners: {
    onValueChange: next => { heard.push(['value', next]) },
    onHighlightedValueChange: next => { heard.push(['highlight', next]) },
    onOpenChange: next => { heard.push(['open', next]) },
  } }
}

test('the keys of a calendar move by days, weeks, months and years, and pick', () => {
  const { heard, listeners } = told()
  const calendar = create(createCalendarController, { referenceDate: day(14), ...listeners })
  for (const [key, expected] of [
    ['right', day(15)], ['left', day(14)], ['down', day(21)], ['up', day(14)], ['start', day(12)], ['end', day(18)],
    ['page-down', day(18, 11)], ['page-up', day(18)], ['shift-page-down', day(18, 10, 2027)], ['shift-page-up', day(18)],
  ]) {
    assert.equal(calendar.handleKeyboardInput(key).ok, true, key)
    assert.deepEqual(highlightOf(calendar), expected, key)
    assert.deepEqual(heard.pop(), ['highlight', expected])
  }
  assert.equal(calendar.handleKeyboardInput('select').ok, true)
  assert.deepEqual(heard, [['value', day(18)]])
  assert.equal(code(calendar.handleKeyboardInput(null)), 'unsupported-key')
})

test('a calendar of months goes from month to month, and its select key shows the days of one', () => {
  const calendar = create(createCalendarController, { referenceDate: day(14), defaultViewMode: 'year' })
  for (const [key, expected] of [['right', 11], ['left', 10], ['down', 1], ['up', 10]]) {
    calendar.handleKeyboardInput(key)
    assert.equal(highlightOf(calendar).month, expected, key)
  }
  assert.equal(calendar.handleKeyboardInput('page-down').ok, true)
  assert.deepEqual(viewOf(calendar), { year: 2027, month: 10 })
  assert.equal(calendar.handleKeyboardInput('select').ok, true)
  assert.equal(stateOf(calendar).viewMode, 'month')
  assert.deepEqual(viewOf(calendar), { year: 2027, month: 10 })
  assert.equal(stateOf(calendar).value, null, 'a month is no day')
})

for (const [name, construct, expected] of [['month', createMonthPickerController, day(1)], ['year', createYearPickerController, day(1, 1)]]) {
  test(`the select key picks the highlighted ${name}`, () => {
    const picker = create(construct, { referenceDate: day(14), defaultOpen: true })
    assert.equal(picker.handleKeyboardInput('select').ok, true)
    assert.deepEqual([stateOf(picker).value, stateOf(picker).open], [expected, false])
  })
}

test('a year picker turns its pages around the year it was created with', () => {
  const picker = create(createYearPickerController, { defaultValue: day(1, 1) })
  assert.equal(picker.referenceYear, 2026)
  picker.handleKeyboardInput('right')
  assert.deepEqual(highlightOf(picker), day(1, 1, 2027))
  picker.handleKeyboardInput('end')
  assert.deepEqual(highlightOf(picker), day(1, 1, 2027), 'the last year of a row')
  picker.handleKeyboardInput('page-down')
  assert.deepEqual(highlightOf(picker), day(1, 1, 2039))
  picker.handleKeyboardInput('down')
  assert.deepEqual(highlightOf(picker), day(1, 1, 2043))
  assert.equal(picker.referenceYear, 2026)
})

test('an owner of the highlight decides whether it moves', () => {
  const { heard, listeners } = told()
  const calendar = create(createCalendarController, { highlightedValue: day(31), ...listeners })
  assert.equal(calendar.handleKeyboardInput('right').ok, true)
  assert.deepEqual(heard, [['highlight', day(1, 11)]])
  assert.deepEqual(highlightOf(calendar), day(31)); assert.deepEqual(viewOf(calendar), { year: 2026, month: 10 }, 'the view stays with the highlight')
  value(calendar.syncControlledValues({ highlightedValue: day(1, 11) }))
  assert.deepEqual(highlightOf(calendar), day(1, 11)); assert.deepEqual(viewOf(calendar), { year: 2026, month: 11 })
  assert.equal(heard.length, 1)
  assert.equal(code(calendar.syncControlledValues({ value: null })), 'controlled-shape-mismatch')
  assert.equal(code(calendar.syncControlledValues({ highlightedValue: day(31, 11) })), 'invalid-date-day')
  assert.deepEqual(highlightOf(calendar), day(1, 11))
})

test('a pick that the owner takes leaves the calendar where the person is', () => {
  const { heard, listeners } = told()
  const calendar = create(createCalendarController, { value: day(14), ...listeners })
  calendar.handleEvent({ type: 'select', value: day(20) })
  assert.deepEqual(heard, [['highlight', day(20)], ['value', day(20)]].reverse())
  assert.deepEqual(stateOf(calendar).value, day(14), 'the owner has not answered')
  assert.deepEqual(highlightOf(calendar), day(20))
  calendar.handleKeyboardInput('right')
  value(calendar.syncControlledValues({ value: day(20) }))
  assert.deepEqual(stateOf(calendar).value, day(20)); assert.deepEqual(highlightOf(calendar), day(21))
})

test('a value that the owner chooses takes the calendar along', () => {
  const { heard, listeners } = told()
  const calendar = create(createCalendarController, { value: day(14), ...listeners })
  value(calendar.syncControlledValues({ value: day(3, 12) }))
  assert.deepEqual(highlightOf(calendar), day(3, 12)); assert.deepEqual(viewOf(calendar), { year: 2026, month: 12 })
  assert.deepEqual(heard, [['highlight', day(3, 12)]])
  calendar.handleEvent({ type: 'browse', unit: 'month', direction: 1 })
  const browsed = viewOf(calendar), before = calendar.getSnapshot()
  value(calendar.syncControlledValues({ value: day(3, 12) }))
  assert.equal(calendar.getSnapshot(), before, 'the same value again changes nothing')
  value(calendar.syncControlledValues({ value: null }))
  assert.deepEqual(viewOf(calendar), browsed, 'nor does a value that is taken away')
})

test('an owner that keeps its value after a pick changes nothing, and one that takes another moves there', () => {
  const calendar = create(createCalendarController, { value: day(14) })
  calendar.handleEvent({ type: 'select', value: day(20) })
  value(calendar.syncControlledValues({ value: day(14) }))
  assert.deepEqual([stateOf(calendar).value, highlightOf(calendar)], [day(14), day(20)])
  calendar.handleEvent({ type: 'select', value: day(20) })
  value(calendar.syncControlledValues({ value: day(5) }))
  assert.deepEqual([stateOf(calendar).value, highlightOf(calendar)], [day(5), day(5)])
  calendar.handleKeyboardInput('right')
  value(calendar.syncControlledValues({ value: day(20) }))
  assert.deepEqual(highlightOf(calendar), day(20), 'a pick that was answered long ago says nothing about this value')
})

test('an owner hears of a text that goes back to its value while it has not answered the one before', () => {
  const asked = [], picker = create(createDatePickerController, { value: day(14), onValueChange: next => { asked.push(next) } }), { date } = picker.fields
  type(date, '2026-10-20'); date.handleEvent('commit')
  type(date, '2026-10-14'); date.handleEvent('commit')
  assert.deepEqual(asked, [day(20), day(14)])
  value(picker.syncControlledValues({ value: day(20) }))
  assert.deepEqual([shown(date), highlightOf(picker)], ['2026-10-20', day(20)], 'this value is not the one that was asked for last')
})

test('an owner of a value and a highlight decides about both', () => {
  const calendar = create(createCalendarController, { value: day(14), highlightedValue: day(14) })
  value(calendar.syncControlledValues({ value: day(3, 12), highlightedValue: day(14) }))
  assert.deepEqual([stateOf(calendar).value, highlightOf(calendar)], [day(3, 12), day(14)])
  assert.equal(code(calendar.syncControlledValues({ value: day(3, 12) })), 'controlled-shape-mismatch')
})

test('a read-only calendar lets a person look around, and a disabled one does not', () => {
  const calendar = create(createCalendarController, { defaultValue: day(14), readOnly: true })
  assert.equal(calendar.handleKeyboardInput('right').ok, true)
  assert.equal(code(calendar.handleKeyboardInput('select')), 'interaction-read-only')
  value(calendar.configure({ disabled: true }))
  assert.equal(code(calendar.handleKeyboardInput('right')), 'interaction-disabled')
  assert.deepEqual([stateOf(calendar).value, highlightOf(calendar)], [day(14), day(15)])
})

test('rules that contradict each other are refused as a whole', () => {
  assert.equal(code(createCalendarController({ policies: { min: day(20), max: day(10) } }, host)), 'inverted-calendar-bounds')
  assert.equal(code(createCalendarController({}, host)), 'calendar-reference-date-required')
  const calendar = create(createCalendarController, { defaultValue: day(14), policies: { max: day(20) } })
  assert.equal(code(calendar.configure({ policies: { min: day(20), max: day(10) } })), 'inverted-calendar-bounds')
  assert.equal(calendar.readCell(day(21)).available, false, 'the rules from before stay')
  value(calendar.configure({ policies: { max: day(21) } }))
  assert.equal(calendar.readCell(day(21)).available, true)
})

test('the cells of a calendar say what is picked, highlighted and offered', () => {
  const calendar = create(createCalendarController, { defaultValue: day(14), policies: { min: day(5), max: day(20, 11), unavailable: date => date.month === 11 } })
  assert.deepEqual(calendar.readCell(day(14)), { selected: true, inRange: false, highlighted: true, available: true })
  assert.deepEqual(calendar.readCell(day(4)), { selected: false, inRange: false, highlighted: false, available: false })
  assert.deepEqual(calendar.readCell(day(1), 'month'), { selected: true, inRange: false, highlighted: true, available: true })
  assert.equal(calendar.readCell(day(1, 11), 'month').available, false, 'a month without a day to pick')
  assert.equal(calendar.readCell(day(1, 1, 2027), 'year').available, false)
  assert.equal(calendar.readCell(day(1, 1), 'year').available, true)
  assert.equal(calendar.readCell({ year: 10_000, month: 1, day: 1, outsideSupportedRange: true }).available, false)
})

test('a longer cell is offered while one of its days is, however far it is from the first', () => {
  const late = create(createCalendarController, { referenceDate: day(14), policies: { unavailable: ({ month }) => month < 12 } })
  assert.equal(late.readCell(day(1, 1), 'year').available, true)
  const bounded = create(createCalendarController, { referenceDate: day(14), policies: { min: day(20), maxScan: 3 } })
  assert.equal(bounded.readCell(day(1), 'month').available, true, 'the search begins at the first day that the bounds allow')
})

test('a cell of a month picker is a month, whatever day of it is given', () => {
  const picker = create(createMonthRangePickerController, {
    defaultValue: { start: day(1), end: day(1, 12) }, policies: { unavailable: ({ month }) => month === 9 },
  })
  assert.deepEqual(picker.readCell(day(15, 11)), { selected: false, inRange: true, highlighted: false, available: true })
  assert.deepEqual(picker.readCell(day(15, 9)), { selected: false, inRange: false, highlighted: false, available: false })
  assert.equal(picker.readCell(day(1, 1), 'year').inRange, true, 'the range lies inside this cell')
  assert.equal(create(createMonthPickerController, { referenceDate: day(1), policies: { unavailable: date => date.day !== 1 } }).readCell(day(15)).available, true)
  assert.equal(picker.readCell(day(15)).highlighted, true)
})

test('a calendar reads and presses the cells that it shows now', () => {
  const calendar = create(createCalendarController, { defaultValue: day(14) })
  assert.deepEqual(calendar.cellEvent(day(15)), { type: 'select', value: day(15) })
  assert.equal(calendar.readCell(day(1)).selected, false)
  assert.equal(calendar.getCellUnit(), 'day')
  value(calendar.handleEvent({ type: 'set-view-mode', value: 'year' }))
  assert.equal(calendar.getCellUnit(), 'month')
  assert.equal(calendar.readCell(day(1)).selected, true, 'its cells are months now')
  assert.deepEqual(calendar.cellEvent(day(1, 12)), { type: 'select-month', value: { year: 2026, month: 12 } })
  value(calendar.handleEvent(calendar.cellEvent(day(1, 12))))
  assert.deepEqual([calendar.getCalendar().viewMode, viewOf(calendar)], ['month', { year: 2026, month: 12 }])
  assert.equal(calendar.getCalendar().open, undefined, 'a calendar has nothing to open')

  const months = create(createMonthPickerController, { referenceDate: day(1), defaultViewMode: 'year' })
  assert.deepEqual(months.cellEvent(day(1, 12)), { type: 'select', value: day(1, 12) }, 'a month is a value here')
  assert.equal(months.getCalendar().open, false)
  const days = create(createDateTimePickerController, { referenceDate: day(14) })
  assert.deepEqual(days.cellEvent(day(15)), { type: 'select-date', value: day(15) })
  assert.deepEqual(days.getCalendar().highlighted, day(14))
  assert.deepEqual(create(createWeekPickerController, { referenceDate: day(14) }).cellEvent(day(15)), { type: 'select', value: day(15) })
})

test('every day of a picked week belongs to it', () => {
  const calendar = create(createWeekCalendarController, { defaultValue: day(14) })
  assert.deepEqual(stateOf(calendar).value, day(12))
  assert.deepEqual([11, 12, 15, 18, 19].map(date => calendar.readCell(day(date)).selected), [false, true, true, true, false])
  assert.deepEqual([12, 14].map(date => calendar.readCell(day(date)).highlighted), [true, false])
})

test('a week gets another name when the weeks start on another day, and its owner hears of it', () => {
  const { heard, listeners } = told()
  const picker = create(createWeekPickerController, { defaultValue: day(14), ...listeners })
  value(picker.configure({ policies: { weekStartsOn: 7 } }))
  assert.deepEqual(stateOf(picker).value, day(11)); assert.deepEqual(heard, [['value', day(11)]])
  assert.equal(shown(picker.fields.date), '2026-10-11')
})

test('a host asks a calendar for the day that its weeks start on, wherever the rule is given', () => {
  for (const [construct, configuration] of [
    [createCalendarController, { policies: { weekStartsOn: 7 } }],
    [createRangeCalendarController, { policies: { weekStartsOn: 7 } }],
    [createWeekRangePickerController, { policies: { weekStartsOn: 7 } }],
    [createDateTimePickerController, { policies: { date: { weekStartsOn: 7 } } }],
    [createDateTimeRangePickerController, { policies: { date: { weekStartsOn: 7 } } }],
  ]) {
    const controller = create(construct, { referenceDate: day(14), ...configuration })
    assert.equal(controller.getWeekStart(), 7)
    value(controller.configure({}))
    assert.equal(controller.getWeekStart(), 1)
  }
})

test('a calendar of months or years picks them, for one value or for a range', () => {
  const months = create(createMonthCalendarController, { referenceDate: day(14) })
  months.handleKeyboardInput('right'); months.handleKeyboardInput('select')
  assert.deepEqual(stateOf(months).value, day(1, 11))
  const years = create(createYearCalendarController, { defaultValue: day(14) })
  years.handleKeyboardInput('down'); years.handleKeyboardInput('select')
  assert.deepEqual(stateOf(years).value, day(1, 1, 2030), 'a row of years has four of them')
  for (const [construct, first, last] of [
    [createMonthRangeCalendarController, day(1, 9), day(1, 12)], [createYearRangeCalendarController, day(1, 1, 2025), day(1, 1, 2027)],
  ]) {
    const range = create(construct, { referenceDate: day(14) })
    range.handleEvent(range.cellEvent(last)); range.handleEvent(range.cellEvent(first))
    assert.deepEqual(stateOf(range).value, { start: first, end: last })
    assert.equal(range.readCell(day(1)).inRange, true)
    assert.equal(range.getCalendar().open, false, 'its page has nothing to open')
  }
})

test('a range calendar shows the days between two picks', () => {
  const { heard, listeners } = told()
  const calendar = create(createRangeCalendarController, { referenceDate: day(14), ...listeners })
  calendar.handleEvent({ type: 'select', value: day(14) })
  assert.deepEqual(heard, [], 'one day is no range')
  assert.equal(code(calendar.handleKeyboardInput('close')), 'unsupported-key', 'a calendar of a page has nothing to close')
  assert.equal(calendar.readCell(day(14)).selected, true)
  calendar.handleEvent({ type: 'select', value: day(10) })
  assert.deepEqual(heard, [['highlight', day(10)], ['value', span(10, 14)]].reverse())
  const cells = [9, 10, 12, 14, 15].map(date => calendar.readCell(day(date)))
  assert.deepEqual(cells.map(cell => cell.selected), [false, true, false, true, false])
  assert.deepEqual(cells.map(cell => cell.inRange), [false, true, true, true, false])
})

test('an owner that has not answered a range sees the first pick go', () => {
  const calendar = create(createRangeCalendarController, { value: span(1, 3) })
  calendar.handleEvent({ type: 'select', value: day(14) })
  assert.deepEqual([stateOf(calendar).value, stateOf(calendar).anchor], [span(1, 3), day(14)])
  value(calendar.syncControlledValues({ value: span(1, 3) }))
  assert.deepEqual(stateOf(calendar).anchor, day(14), 'the owner has said nothing about the pick')
  calendar.handleEvent({ type: 'select', value: day(20) })
  assert.deepEqual([stateOf(calendar).value, stateOf(calendar).anchor], [span(1, 3), null])
  value(calendar.syncControlledValues({ value: span(14, 20) }))
  assert.deepEqual([stateOf(calendar).value, highlightOf(calendar)], [span(14, 20), day(20)])
})

test('a value that an owner sets while a range is being picked leaves the calendar where it is', () => {
  const calendar = create(createRangeCalendarController, { value: null, referenceDate: day(14) })
  calendar.handleEvent({ type: 'select', value: day(14) })
  value(calendar.syncControlledValues({ value: { start: day(1, 3), end: day(2, 3) } }))
  assert.deepEqual([stateOf(calendar).anchor, highlightOf(calendar)], [day(14), day(14)])
})

test('week ranges hold whole weeks', () => {
  const calendar = create(createWeekRangeCalendarController, { defaultValue: span(14, 21) })
  assert.deepEqual(stateOf(calendar).value, span(12, 19))
  const cells = [11, 12, 18, 21, 25, 26].map(date => calendar.readCell(day(date)))
  assert.deepEqual(cells.map(cell => cell.inRange), [false, true, true, true, true, false])
})

test('picking closes a picker, and its owner hears of the value first', () => {
  const { heard, listeners } = told()
  const picker = create(createDatePickerController, { defaultValue: day(14), ...listeners })
  assert.equal(picker.handleEvent('open').ok, true); assert.equal(stateOf(picker).open, true)
  picker.handleEvent({ type: 'select', value: day(20) })
  assert.equal(stateOf(picker).open, false)
  assert.deepEqual(heard, [['open', true], ['value', day(20)], ['highlight', day(20)], ['open', false]])
})

test('an owner of the open state decides whether the popup goes', () => {
  const { heard, listeners } = told()
  const picker = create(createDatePickerController, { open: true, defaultValue: day(14), ...listeners })
  picker.handleKeyboardInput('close')
  assert.equal(stateOf(picker).open, true); assert.deepEqual(heard, [['open', false]])
  value(picker.syncControlledValues({ open: false }))
  assert.equal(stateOf(picker).open, false); assert.equal(heard.length, 1)
  assert.equal(code(picker.handleKeyboardInput('close')), 'unsupported-key', 'the key is left to what is around a closed picker')
  assert.equal(picker.handleEvent('close').ok, true, 'a caller may close it twice')
})

test('a host may keep the popup open while the pick counts', () => {
  const { heard, listeners } = told()
  let keeps = false
  const picker = create(createDatePickerController, { defaultOpen: true, referenceDate: day(14), ...listeners }, { keepsOpen: () => keeps })
  keeps = true
  picker.handleEvent({ type: 'select', value: day(20) })
  assert.deepEqual([stateOf(picker).open, stateOf(picker).value], [true, day(20)])
  assert.deepEqual(heard, [['value', day(20)], ['highlight', day(20)]])
  const asked = [], owned = create(createDatePickerController, { open: true, referenceDate: day(14), onOpenChange: open => { asked.push(open) } }, { keepsOpen: () => keeps })
  owned.handleEvent({ type: 'select', value: day(20) })
  assert.deepEqual([asked, stateOf(owned).value], [[], day(20)], 'nobody asks the owner for what the host has refused')
})

test('a host refuses an open state that it has no room for', () => {
  const refusal = { ok: false, error: { class: 'transition-rejection', code: 'interaction-disabled', message: 'No room.' } }
  let room = false
  const admit = open => open && !room ? refusal : { ok: true, value: true }
  assert.equal(code(createDatePickerController({ defaultOpen: true, referenceDate: day(14) }, { ...host, admit })), 'interaction-disabled')
  const picker = create(createDatePickerController, { referenceDate: day(14) }, { admit })
  assert.equal(code(picker.handleEvent('open')), 'interaction-disabled'); assert.equal(stateOf(picker).open, false)
  const owned = create(createDatePickerController, { open: false, referenceDate: day(14) }, { admit })
  assert.equal(code(owned.syncControlledValues({ open: true })), 'interaction-disabled'); assert.equal(stateOf(owned).open, false)
  room = true
  assert.equal(picker.handleEvent('open').ok, true)
  value(owned.syncControlledValues({ open: true })); assert.equal(stateOf(owned).open, true)
})

test('a disabled picker closes, and a read-only one opens and shows its months', () => {
  const picker = create(createDatePickerController, { defaultOpen: true, defaultValue: day(14), disabled: true })
  assert.equal(picker.handleEvent('close').ok, true); assert.equal(stateOf(picker).open, false)
  assert.equal(code(picker.handleEvent('open')), 'interaction-disabled')
  value(picker.configure({ readOnly: true }))
  assert.equal(picker.handleEvent('open').ok, true); assert.equal(picker.handleKeyboardInput('page-down').ok, true)
  assert.equal(code(picker.handleKeyboardInput('select')), 'interaction-read-only')
  const { date } = picker.fields
  for (const event of [write(stateOf(date), '2026-10-2'), { type: 'set-value', value: day(20) }]) assert.equal(code(date.handleEvent(event)), 'interaction-read-only')
})

test('the first pick of a range opens a closed picker, and the second leaves it open', () => {
  const { heard, listeners } = told()
  const picker = create(createDateRangePickerController, { referenceDate: day(1), ...listeners })
  picker.handleEvent({ type: 'select', value: day(14) })
  assert.deepEqual(heard, [['highlight', day(14)], ['open', true]])
  picker.handleEvent({ type: 'select', value: day(16) })
  assert.equal(calendarOf(picker).open, true)
})

const singles = [
  { name: 'date', construct: createDatePickerController, given: day(14), text: '2026-10-14', typed: '2026-10-20', taken: day(20), next: '2026-10-20' },
  { name: 'week', construct: createWeekPickerController, given: day(14), text: '2026-10-12', typed: '2026-10-22', taken: day(19), next: '2026-10-19' },
  { name: 'month', construct: createMonthPickerController, given: day(14), text: '2026-10', typed: '2026-12', taken: day(1, 12), next: '2026-12' },
  { name: 'year', construct: createYearPickerController, given: day(14), text: '2026', typed: '2030', taken: day(1, 1, 2030), next: '2030' },
]

for (const { name, construct, given, text, typed, taken, next } of singles) {
  test(`a ${name} that is typed goes through the picker`, () => {
    const { heard, listeners } = told()
    const picker = create(construct, { defaultValue: given, ...listeners }), { date } = picker.fields
    assert.equal(shown(date), text)
    type(date, typed)
    assert.deepEqual(heard, [], 'typing alone says nothing')
    assert.equal(date.handleEvent('commit').ok, true)
    assert.deepEqual(stateOf(picker).value, taken); assert.deepEqual(highlightOf(picker), taken)
    assert.equal(shown(date), next, 'the field names it as the picker does'); assert.equal(date.readDraft(), null)
    assert.deepEqual(heard, [['value', taken], ['highlight', taken]])
  })

  test(`an owner of a ${name} answers a typed text`, () => {
    const asked = [], picker = create(construct, { value: given, onValueChange: next => { asked.push(next) } }), { date } = picker.fields
    type(date, typed); date.handleEvent('commit')
    assert.deepEqual(asked, [taken])
    assert.equal(shown(date), typed, 'the text stays until the owner answers')
    value(picker.syncControlledValues({ value: given }))
    assert.equal(shown(date), text, 'the owner keeps its value')
    type(date, typed); date.handleEvent('commit')
    value(picker.syncControlledValues({ value: taken }))
    assert.equal(shown(date), next); assert.deepEqual(stateOf(date).value, taken)
  })
}

test('a field is created once somebody asks for it, and follows the picker from there', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) })
  picker.handleEvent({ type: 'select', value: day(20) })
  const { date } = picker.fields
  assert.equal(picker.fields.date, date)
  assert.equal(shown(date), '2026-10-20')
  picker.handleEvent({ type: 'select', value: day(21) })
  assert.equal(shown(date), '2026-10-21')
})

test('a pick replaces what is typed, also when it is the value from before', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) }), { date } = picker.fields
  type(date, '2026-1')
  picker.handleEvent({ type: 'select', value: day(14) })
  assert.equal(shown(date), '2026-10-14')
  type(date, '2026-1')
  picker.handleKeyboardInput('right'); picker.handleEvent('open'); picker.handleEvent('close')
  assert.equal(shown(date), '2026-1', 'looking around leaves the text alone')
})

test('a pick replaces only what was typed before it', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) }), { date } = picker.fields
  picker.handleEvent({ type: 'select', value: day(20) }); type(date, '2026-1')
  value(picker.configure({ policies: { max: day(30) } }))
  assert.equal(shown(date), '2026-1')
})

test('a pick leaves a text that is being composed to the input method, and a reset does not', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) }), { date } = picker.fields
  assert.equal(date.handleEvent(compose).ok, true)
  const composed = shown(date)
  picker.handleEvent({ type: 'select', value: day(14) })
  assert.equal(shown(date), composed)
  value(picker.reset()); assert.equal(shown(date), '2026-10-14')
  const { fields: { range }, ...ranged } = create(createDateRangePickerController, { defaultValue: span(14, 16) })
  assert.equal(range.handleEvent({ type: 'field', endpoint: 'end', event: compose }).ok, true)
  const texts = ends(range)
  for (const date of [14, 16]) ranged.handleEvent({ type: 'select', value: day(date) })
  assert.deepEqual(ends(range), texts)
  value(ranged.reset()); assert.deepEqual(ends(range), ['2026-10-14', '2026-10-16'])
})

test('a field tells a person what the picker refuses', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14), policies: { max: day(20), required: true } }), { date } = picker.fields
  type(date, '2026-10-21')
  assert.equal(code(date.handleEvent('commit')), 'date-field-value-above-maximum')
  assert.equal(shown(date), '2026-10-21'); assert.deepEqual(stateOf(picker).value, day(14))
  type(date, '')
  assert.equal(code(date.handleEvent('commit')), 'date-field-value-required')
  assert.equal(date.handleEvent('cancel').ok, true); assert.equal(shown(date), '2026-10-14')
})

test('the rules and the format of a picker reach its field', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) }), { date } = picker.fields
  value(picker.configure({ format: createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] }), policies: { max: day(20) }, readOnly: true }))
  assert.equal(shown(date), '14/10/2026')
  assert.deepEqual(date.getInteraction(), { disabled: false, readOnly: true })
  value(picker.configure({ policies: { max: day(20) } }))
  assert.equal(shown(date), '2026-10-14')
  type(date, '2026-10-21')
  assert.equal(code(date.handleEvent('commit')), 'date-field-value-above-maximum')
})

test('keys in the field of a picker are read by the host', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14) }), { date } = picker.fields
  date.handleEvent({ type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset: 10, focusCodeUnitOffset: 10 } } })
  assert.equal(date.handleKeyboardInput('increment-segment').ok, true)
  assert.deepEqual(stateOf(picker).value, day(15)); assert.equal(shown(date), '2026-10-15')
  assert.equal(date.handleKeyboardInput('cancel').ok, false, 'there is no text to give up')
  const { fields: { range }, ...ranged } = create(createDateRangePickerController, { defaultValue: span(14, 16) })
  range.handleEvent({ type: 'focus', endpoint: 'end' })
  range.handleEvent({ type: 'field', endpoint: 'end', event: { type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset: 10, focusCodeUnitOffset: 10 } } } })
  assert.equal(range.handleKeyboardInput('increment-segment').ok, true)
  assert.deepEqual(stateOf(ranged).value, span(14, 17))
})

test('the rules and the format of a picker of ranges reach both of its fields', () => {
  const picker = create(createDateRangePickerController, { defaultValue: span(14, 16) }), { range } = picker.fields
  value(picker.configure({ format: createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] }), policies: { max: day(20) } }))
  assert.deepEqual(ends(range), ['14/10/2026', '16/10/2026'])
  typeEnd(range, 'end', '21/10/2026')
  assert.equal(commitEnd(range, 'end').ok, false)
})

const ranges = [
  { name: 'days', construct: createDateRangePickerController, given: span(14, 16), texts: ['2026-10-14', '2026-10-16'], typed: ['2026-10-20', '2026-10-22'], taken: span(20, 22) },
  { name: 'weeks', construct: createWeekRangePickerController, given: span(12, 19), texts: ['2026-10-12', '2026-10-19'], typed: ['2026-10-20', '2026-10-29'], taken: span(19, 26), next: ['2026-10-19', '2026-10-26'] },
  { name: 'months', construct: createMonthRangePickerController, given: { start: day(1), end: day(1, 11) }, texts: ['2026-10', '2026-11'], typed: ['2026-12', '2027-01'], taken: { start: day(1, 12), end: day(1, 1, 2027) } },
  { name: 'years', construct: createYearRangePickerController, given: { start: day(1, 1), end: day(1, 1, 2027) }, texts: ['2026', '2027'], typed: ['2028', '2029'], taken: { start: day(1, 1, 2028), end: day(1, 1, 2029) } },
]

for (const { name, construct, given, texts, typed, taken, next = typed } of ranges) {
  test(`a range of ${name} that is typed goes through the picker`, () => {
    const { heard, listeners } = told()
    const picker = create(construct, { ...listeners, referenceDate: day(1) }), { range } = picker.fields
    typeEnd(range, 'start', typed[0]); assert.equal(commitEnd(range, 'start').ok, true)
    assert.deepEqual(heard, [], 'one end is no range'); assert.equal(stateOf(picker).value, null)
    typeEnd(range, 'end', typed[1]); assert.equal(commitEnd(range, 'end').ok, true)
    assert.deepEqual(stateOf(picker).value, taken); assert.deepEqual(ends(range), next)
    assert.deepEqual(heard, [['value', taken], ['highlight', taken.start]])
    value(picker.reset({}))
    assert.deepEqual(ends(range), ['', ''])
  })

  test(`an owner of a range of ${name} answers what is typed`, () => {
    const asked = [], picker = create(construct, { value: given, onValueChange: next => { asked.push(next) } }), { range } = picker.fields
    assert.deepEqual(ends(range), texts)
    typeEnd(range, 'end', typed[1]); commitEnd(range, 'end')
    assert.equal(asked.length, 1); assert.deepEqual(ends(range), [texts[0], typed[1]])
    value(picker.syncControlledValues({ value: given }))
    assert.deepEqual(ends(range), texts)
    value(picker.syncControlledValues({ value: taken }))
    assert.deepEqual(ends(range), next)
  })
}

test('the second pick of a range replaces both texts, and the first none', () => {
  const picker = create(createDateRangePickerController, { defaultValue: span(14, 16) }), { range } = picker.fields
  typeEnd(range, 'start', '2026-1')
  picker.handleEvent({ type: 'select', value: day(14) })
  assert.deepEqual(ends(range), ['2026-1', '2026-10-16'])
  picker.handleEvent({ type: 'select', value: day(16) })
  assert.deepEqual(ends(range), ['2026-10-14', '2026-10-16'], 'also when the range is the one from before')
})

test('a pick replaces an end that was typed alone', () => {
  const picker = create(createDateRangePickerController, { referenceDate: day(1) }), { range } = picker.fields
  typeEnd(range, 'start', '2026-10-20'); commitEnd(range, 'start')
  picker.handleEvent({ type: 'select', value: day(5) }); picker.handleEvent({ type: 'select', value: day(6) })
  assert.deepEqual(ends(range), ['2026-10-05', '2026-10-06'])
  picker.handleEvent('clear')
  assert.deepEqual(ends(range), ['', '']); assert.equal(stateOf(range).start.value, null)
  typeEnd(range, 'end', '2026-10-20'); commitEnd(range, 'end')
  picker.handleEvent('clear')
  assert.deepEqual(ends(range), ['', ''], 'clearing an empty picker clears a lone end as well')
})

test('a range that the picker refuses names the end that was typed', () => {
  const picker = create(createDateRangePickerController, { defaultValue: span(14, 16), policies: { required: true } }), { range } = picker.fields
  typeEnd(range, 'end', '')
  const refused = commitEnd(range, 'end')
  assert.equal(refused.ok, false); assert.equal(refused.error.details.endpoint, 'end')
  assert.deepEqual(stateOf(picker).value, span(14, 16))
})

test('the fields of a date with a time change one value', () => {
  const { heard, listeners } = told()
  const picker = create(createDateTimePickerController, { defaultValue: at(14, 9, 30), ...listeners }), { dateTime, date, time: clock } = picker.fields
  const texts = () => [dateTime, date, clock].map(shown)
  assert.deepEqual(texts(), ['2026-10-14T09:30', '2026-10-14', '09:30'])
  type(date, '2026-10-20'); date.handleEvent('commit')
  assert.deepEqual(texts(), ['2026-10-20T09:30', '2026-10-20', '09:30'])
  type(clock, '18:00'); clock.handleEvent('commit')
  assert.deepEqual(texts(), ['2026-10-20T18:00', '2026-10-20', '18:00'])
  type(dateTime, '2026-10-21T07:15'); dateTime.handleEvent('commit')
  assert.deepEqual(texts(), ['2026-10-21T07:15', '2026-10-21', '07:15'])
  assert.deepEqual(heard.filter(([name]) => name === 'value').map(([, next]) => next), [at(20, 9, 30), at(20, 18), at(21, 7, 15)])
  type(date, ''); date.handleEvent('commit')
  assert.equal(stateOf(picker).value, null)
  assert.deepEqual(texts(), ['', '', '07:15'], 'the time waits for another day')
})

test('a time that is picked first waits for its day', () => {
  const { heard, listeners } = told()
  const picker = create(createDateTimePickerController, { referenceDate: day(14), policies: { defaultTime: time(8) }, ...listeners }), { time: clock } = picker.fields
  assert.equal(shown(clock), '08:00')
  type(clock, ''); clock.handleEvent('commit')
  assert.equal(shown(clock), '08:00', 'without a day an empty time is the one from before')
  type(clock, '09:15'); clock.handleEvent('commit')
  assert.deepEqual(heard, [])
  picker.handleEvent({ type: 'select-date', value: day(20) })
  assert.deepEqual(stateOf(picker).value, at(20, 9, 15))
  type(clock, '')
  assert.equal(code(clock.handleEvent('commit')), 'time-field-value-required')
  value(picker.reset({}))
  assert.deepEqual([stateOf(picker).value, stateOf(picker).time], [null, time(8)]); assert.equal(shown(clock), '08:00')
  value(picker.configure({ policies: { required: true } })); type(clock, '')
  assert.equal(code(clock.handleEvent('commit')), 'time-field-value-required', 'a picker that needs a value needs its time as well')
})

test('the fields of a date with a time say which rule a text breaks', () => {
  const picker = create(createDateTimePickerController, { defaultValue: at(14, 9, 30), policies: {
    required: true, min: at(10, 9), date: { max: day(20) }, time: { max: time(18), step: { minute: 15 } }, unavailable: ({ date }) => date.day === 13,
  } })
  const { dateTime, date, time: clock } = picker.fields
  for (const [field, text, expected] of [
    [date, '2026-10-21', 'date-field-value-above-maximum'], [date, '2026-10-09', 'date-field-value-below-minimum'], [date, '', 'date-field-value-required'],
    [clock, '18:01', 'time-field-value-above-maximum'], [dateTime, '', 'date-time-field-value-required'], [dateTime, '2026-10-13T09:30', 'date-time-field-value-unavailable'],
    [dateTime, '2026-10-10T08:59', 'date-time-field-value-below-minimum'], [dateTime, '2026-10-21T09:30', 'date-time-picker-date-unavailable'],
  ]) {
    type(field, text)
    assert.equal(code(field.handleEvent('commit')), expected, text)
    assert.equal(shown(field), text); field.handleEvent('cancel')
  }
  const end = { type: 'text', event: { type: 'select', selection: { anchorCodeUnitOffset: 16, focusCodeUnitOffset: 16 } } }
  dateTime.handleEvent(end); dateTime.handleEvent('increment-segment')
  assert.deepEqual(stateOf(picker).value, at(14, 9, 45), 'the combined field takes the steps of the time')
})

test('an owner of a date with a time answers each of its fields', () => {
  const asked = [], picker = create(createDateTimePickerController, { value: at(14, 9, 30), onValueChange: next => { asked.push(next) } })
  const { dateTime, date, time: clock } = picker.fields
  type(clock, '18:00'); clock.handleEvent('commit')
  assert.deepEqual(asked, [at(14, 18)])
  assert.deepEqual([dateTime, date, clock].map(shown), ['2026-10-14T09:30', '2026-10-14', '18:00'])
  assert.deepEqual(stateOf(picker).time, time(9, 30))
  value(picker.syncControlledValues({ value: at(14, 9, 30) }))
  assert.equal(shown(clock), '09:30')
  value(picker.syncControlledValues({ value: at(15, 18) }))
  assert.deepEqual([dateTime, date, clock].map(shown), ['2026-10-15T18:00', '2026-10-15', '18:00'])
})

test('a picked day takes the draft of the texts that name it', () => {
  const picker = create(createDateTimePickerController, { defaultValue: at(14, 9, 30) }), { dateTime, date, time: clock } = picker.fields
  type(dateTime, '2026-1'); type(date, '2026-1'); type(clock, '0')
  picker.handleEvent({ type: 'select-date', value: day(14) })
  assert.deepEqual([dateTime, date, clock].map(shown), ['2026-10-14T09:30', '2026-10-14', '0'], 'the time is another question')
  type(dateTime, '2026-1'); type(date, '2026-1')
  picker.handleEvent({ type: 'set-time', value: time(9, 30) })
  assert.deepEqual([dateTime, date, clock].map(shown), ['2026-10-14T09:30', '2026-1', '09:30'])
})

test('a value that a format of the picker cannot write is refused before it counts', () => {
  const minutes = createTimeFieldFormat({ precision: 'minute' })
  const picker = create(createDateTimePickerController, { defaultValue: at(14, 9, 30), timeFormat: minutes })
  const seconds = { date: day(14), time: time(9, 30, 15) }
  assert.equal(picker.handleEvent({ type: 'set-value', value: seconds }).ok, false)
  assert.deepEqual(stateOf(picker).value, at(14, 9, 30))
  value(picker.configure({}))
  assert.equal(picker.handleEvent({ type: 'set-value', value: seconds }).ok, true)
  assert.equal(picker.configure({ timeFormat: minutes }).ok, false, 'nor does such a format come into place')
  assert.equal(shown(picker.fields.time), '09:30:15')
  assert.equal(createDateTimePickerController({ defaultValue: seconds, timeFormat: minutes }, host).ok, false)
})

test('the rules of a date with a time are checked when the picker is created', () => {
  assert.equal(code(createDateTimePickerController({ policies: { min: at(20, 9), max: at(14, 9) } }, host)), 'inverted-date-time-picker-bounds')
  assert.equal(code(createDateTimePickerController({ referenceDate: day(14), policies: { defaultTime: time(8), time: { min: time(9) } } }, host)), 'date-time-picker-time-below-minimum')
  assert.equal(code(createDateTimeRangePickerController({ referenceDate: day(14), policies: { min: at(20, 9), max: at(14, 9) } }, host)), 'inverted-date-time-range-picker-bounds')
})

test('the fields of a range with times change one range', () => {
  const picker = create(createDateTimeRangePickerController, { defaultValue: { start: at(14, 9), end: at(16, 18) } })
  const { startDate, startTime, endDate, endTime } = picker.fields, texts = () => [startDate, startTime, endDate, endTime].map(shown)
  assert.deepEqual(texts(), ['2026-10-14', '09:00', '2026-10-16', '18:00'])
  type(startDate, '2026-10-15'); startDate.handleEvent('commit')
  type(endTime, '17:30'); endTime.handleEvent('commit')
  assert.deepEqual(stateOf(picker).value, { start: at(15, 9), end: at(16, 17, 30) })
  type(startDate, '2026-10-20')
  assert.equal(startDate.handleEvent('commit').ok, false, 'a start after the end')
  assert.deepEqual(texts(), ['2026-10-20', '09:00', '2026-10-16', '17:30'])
  startDate.handleEvent('cancel')
  type(endDate, '2026-1')
  picker.handleEvent({ type: 'select-date', value: day(1) })
  assert.equal(shown(endDate), '2026-1')
  picker.handleEvent({ type: 'select-date', value: day(2) })
  assert.deepEqual(texts(), ['2026-10-01', '09:00', '2026-10-02', '17:30'])
  picker.handleEvent('clear')
  assert.deepEqual(texts(), ['', '09:00', '', '17:30'])
})

test('a range with times that its owner refuses keeps its times', () => {
  const given = { start: at(14, 9), end: at(16, 18) }, picker = create(createDateTimeRangePickerController, { value: given })
  picker.handleEvent({ type: 'select-date', value: day(1) })
  picker.handleEvent({ type: 'set-start-time', value: time(7) }); picker.handleEvent({ type: 'set-end-time', value: time(20) })
  assert.deepEqual([stateOf(picker).startTime, stateOf(picker).endTime], [time(7), time(20)], 'the times belong to the range that is being picked')
  picker.handleEvent({ type: 'select-date', value: day(2) })
  const { value: held, anchor, startTime, endTime } = stateOf(picker)
  assert.deepEqual([held, anchor, startTime, endTime], [given, null, time(9), time(18)])
})

test('a range with times refuses an end that its display cannot write', () => {
  const format = createDateTimeFieldFormat({
    date: createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] }), time: createTimeFieldFormat({ precision: 'minute' }),
  })
  const picker = create(createDateTimeRangePickerController, { defaultValue: { start: at(14, 9), end: at(16, 18) }, format })
  for (const endpoint of ['start', 'end']) {
    assert.equal(picker.handleEvent({ type: `set-${endpoint}-time`, value: time(10, 0, 30) }).ok, false)
    assert.equal(picker.handleEvent({ type: `set-${endpoint}-time`, value: time(10, 30) }).ok, true)
  }
})

test('a time that is picked replaces what is typed in its own field', () => {
  const picker = create(createDateTimeRangePickerController, { defaultValue: { start: at(14, 9), end: at(16, 18) } }), { startTime, endTime } = picker.fields
  type(startTime, '0'); type(endTime, '1')
  picker.handleEvent({ type: 'set-start-time', value: time(9) })
  assert.deepEqual([startTime, endTime].map(shown), ['09:00', '1'])
})

test('a reset puts the first values back and gives up every text', () => {
  const { heard, listeners } = told()
  const picker = create(createDatePickerController, { defaultValue: day(14), defaultOpen: true, defaultViewMode: 'year', ...listeners }), { date } = picker.fields
  picker.handleEvent({ type: 'select', value: day(20, 12) }); picker.handleEvent({ type: 'set-view-mode', value: 'month' })
  type(date, '2026-1'); heard.length = 0
  value(picker.reset())
  const { value: held, highlighted, open, viewMode } = stateOf(picker)
  assert.deepEqual([held, highlighted, open, viewMode], [day(14), day(14), true, 'year']); assert.equal(shown(date), '2026-10-14')
  value(picker.reset({ value: null, referenceDate: day(3, 5), open: false }))
  assert.deepEqual([stateOf(picker).value, highlightOf(picker), stateOf(picker).open], [null, day(3, 5), false]); assert.equal(shown(date), '')
  type(date, '2026-1'); picker.handleKeyboardInput('right')
  assert.equal(shown(date), '2026-1', 'the reset is over')
})

test('an owner that answers during a reset starts nothing anew', () => {
  let answers = false
  const picker = create(createDatePickerController, { defaultValue: day(14), highlightedValue: day(14), onValueChange: () => {
    if (!answers) return
    picker.handleEvent({ type: 'set-view-mode', value: 'year' })
    value(picker.syncControlledValues({ highlightedValue: day(3) }))
  } })
  picker.handleEvent({ type: 'select', value: day(20) })
  answers = true
  value(picker.reset({ highlightedValue: day(14) }))
  assert.deepEqual([stateOf(picker).value, highlightOf(picker), stateOf(picker).viewMode], [day(14), day(3), 'year'])
})

test('a reset gives up a range that is being picked', () => {
  const picker = create(createDateRangePickerController, { value: span(14, 16) }), { range } = picker.fields
  picker.handleEvent({ type: 'select', value: day(1) }); typeEnd(range, 'end', '2026-1')
  value(picker.reset({ value: span(14, 16) }))
  assert.equal(stateOf(picker).anchor, null); assert.deepEqual(highlightOf(picker), day(14)); assert.deepEqual(ends(range), ['2026-10-14', '2026-10-16'])
  assert.equal(code(picker.reset({})), 'controlled-shape-mismatch')
  picker.handleEvent({ type: 'select', value: day(1) })
  value(picker.syncControlledValues({ value: span(14, 16) }))
  assert.deepEqual(stateOf(picker).anchor, day(1), 'a reset that failed leaves nothing behind')
})

test('a preview says what an event would do and tells nobody', () => {
  const { heard, listeners } = told()
  const picker = create(createDatePickerController, { defaultValue: day(14), ...listeners }), { date } = picker.fields
  type(date, '2026-1')
  assert.deepEqual(value(picker.preview({ type: 'select', value: day(20) })).value, day(20))
  assert.deepEqual([stateOf(picker).value, shown(date), heard], [day(14), '2026-1', []])
})

test('the text of a picker shows its value while the application hears of it', () => {
  const seen = [], picker = create(createDatePickerController, { defaultValue: day(14), onValueChange: () => { seen.push(shown(picker.fields.date)) } })
  assert.equal(shown(picker.fields.date), '2026-10-14')
  picker.handleEvent({ type: 'select', value: day(20) })
  assert.deepEqual(seen, ['2026-10-20'])
})

test('the fields of a picker show the rules that they have, and take none and no value from others', () => {
  const picker = create(createDatePickerController, { defaultValue: day(14), policies: { max: day(20), required: true } })
  const { date } = picker.fields
  assert.equal(picker.fields.date, date)
  assert.deepEqual([date.configuration.policies.max, date.configuration.policies.required, date.configuration.disabled], [day(20), true, false])
  value(picker.configure({ policies: { max: day(25) }, disabled: true }))
  assert.deepEqual([date.configuration.policies.max, date.configuration.disabled], [day(25), true])
  assert.deepEqual([date.configure, date.syncControlledValues], [undefined, undefined])
  assert.equal(create(createMonthPickerController, { referenceDate: day(14) }).fields.date.configuration.granularity, 'month')
  const { range } = create(createDateRangePickerController, { defaultValue: span(14, 20), readOnly: true }).fields
  assert.deepEqual([range.configuration.readOnly, range.configure, ends(range)], [true, undefined, ['2026-10-14', '2026-10-20']])
})

test('every date control refuses what is no event of it', async () => {
  const root = new URL('../../.verification-dist/', import.meta.url)
  const modules = ['calendar', ...['date', 'time', 'date-time', 'date-range', 'time-range', 'date-time-range'].map((name) => `fields/${name}-field`),
    ...['date', 'date-range', 'date-time', 'date-time-range'].map((name) => `pickers/${name}-picker`),
    ...['week', 'week-range', 'month', 'month-range', 'year', 'year-range'].map((name) => `pickers/period/${name}-picker`)]
  for (const module of modules) {
    const parts = await import(new URL(`${module}.js`, root))
    const [name] = Object.keys(parts).filter((key) => /^apply\w+Event$/u.test(key))
    const state = parts[name.replace('apply', 'create').replace('Event', 'State')]({ referenceDate: day(1) })
    for (const event of [null, undefined, 1, {}, 'other', { type: 'other' }]) {
      assert.equal(parts[name](state, event).error?.class, 'transition-rejection', `${name} ${JSON.stringify(event)}`)
    }
  }
})
