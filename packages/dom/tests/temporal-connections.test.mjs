import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { formatDateValue } from '@sectile/temporal/date-field'
import { formatDateTimeValue } from '@sectile/temporal/date-time-field'
import { connectCalendar, createCalendarController } from '../.verification-dist/temporal/calendar.js'
import { connectDateField, createDateField } from '../.verification-dist/temporal/date-field.js'
import { connectDatePicker, createDatePicker, createDatePickerController } from '../.verification-dist/temporal/date-picker.js'
import { createDateRangeField } from '../.verification-dist/temporal/date-range-field.js'
import { createDateRangePicker } from '../.verification-dist/temporal/date-range-picker.js'
import { createDateTimeField } from '../.verification-dist/temporal/date-time-field.js'
import { createDateTimePicker } from '../.verification-dist/temporal/date-time-picker.js'
import { createDateTimeRangeField } from '../.verification-dist/temporal/date-time-range-field.js'
import { createDateTimeRangePicker } from '../.verification-dist/temporal/date-time-range-picker.js'
import { createTemporalFormatter } from '../.verification-dist/temporal/format.js'
import { createMonthPicker } from '../.verification-dist/temporal/month-picker.js'
import { createMonthRangePicker } from '../.verification-dist/temporal/month-range-picker.js'
import { createTimeField } from '../.verification-dist/temporal/time-field.js'
import { createTimeRangeField } from '../.verification-dist/temporal/time-range-field.js'
import { createWeekCalendarController, createWeekPicker } from '../.verification-dist/temporal/week-picker.js'
import { createWeekRangeCalendarController } from '../.verification-dist/temporal/week-range-picker.js'
import { createYearPicker } from '../.verification-dist/temporal/year-picker.js'
import { formPage, selection } from './support/form-page.mjs'

const date = (year, month, day) => ({ year, month, day })
const time = (hour, minute, second = 0) => ({ hour, minute, second, millisecond: 0 })
const at = (month, day, hour, minute) => ({ date: date(2026, month, day), time: time(hour, minute) })
const formatter = createTemporalFormatter({ locale: 'en-US', timeZone: 'UTC' })
const formats = {
  date: formatter.dateFieldFormat().value, time: formatter.timeFieldFormat().value, dateTime: formatter.dateTimeFieldFormat().value,
}
const settle = async () => { for (let turn = 0; turn < 4; turn++) await new Promise((resolve) => { setTimeout(resolve, 0) }) }

/** Runs with a page that has the elements of a popup and one named input for every name. */
async function withPage(names, run) {
  const page = formPage(), { document, addInput } = page, connections = []
  const add = (tag, parent) => { const element = document.createElement(tag); parent.append(element); return element }
  const trigger = add('button', document.body), root = add('div', document.body), grid = add('div', root)
  const inputs = names.map((name) => addInput({ name }))
  const cell = (picker, value) => { const element = add('button', grid); picker.setCellAttributes(element, value); return element }
  const keep = (connection) => { connections.push(connection); return connection }
  try { await run({ ...page, popup: { root, trigger, grid, position: false }, root, trigger, grid, inputs, cell, keep }) }
  finally { for (const connection of connections) connection.disconnect(); page.close() }
}

/** Every control that shows a value as text, with what it shows and what a form reads. */
const written = {
  date: [['a'], ([input], options) => createDateField({ input, ...options }), date(2026, 10, 14), 'date', ['10/14/2026'], ['2026-10-14']],
  time: [['a'], ([input], options) => createTimeField({ input, ...options }), time(15, 24), 'time', ['03:24 PM'], ['15:24']],
  dateTime: [['a'], ([input], options) => createDateTimeField({ input, ...options }), at(10, 14, 15, 24), 'dateTime', ['10/14/2026, 03:24 PM'], ['2026-10-14T15:24']],
  dateRange: [['a', 'b'], ([startInput, endInput], options) => createDateRangeField({ startInput, endInput, ...options }),
    { start: date(2026, 10, 14), end: date(2026, 11, 2) }, 'date', ['10/14/2026', '11/02/2026'], ['2026-10-14', '2026-11-02']],
  timeRange: [['a', 'b'], ([startInput, endInput], options) => createTimeRangeField({ startInput, endInput, ...options }),
    { start: time(9, 30), end: time(17, 45) }, 'time', ['09:30 AM', '05:45 PM'], ['09:30', '17:45']],
  dateTimeRange: [['a', 'b'], ([startInput, endInput], options) => createDateTimeRangeField({ startInput, endInput, ...options }),
    { start: at(10, 14, 9, 30), end: at(10, 15, 17, 45) }, 'dateTime', ['10/14/2026, 09:30 AM', '10/15/2026, 05:45 PM'], ['2026-10-14T09:30', '2026-10-15T17:45']],
  datePicker: [['a'], ([input], options, popup) => createDatePicker({ ...popup, input, ...options }), date(2026, 10, 14), 'date', ['10/14/2026'], ['2026-10-14']],
  dateRangePicker: [['a', 'b'], ([startInput, endInput], options, popup) => createDateRangePicker({ ...popup, startInput, endInput, ...options }),
    { start: date(2026, 10, 14), end: date(2026, 11, 2) }, 'date', ['10/14/2026', '11/02/2026'], ['2026-10-14', '2026-11-02']],
  dateTimePicker: [['a'], ([dateTimeInput], options, popup) => createDateTimePicker({ ...popup, dateTimeInput, ...options }),
    at(10, 14, 15, 24), 'dateTime', ['10/14/2026, 03:24 PM'], ['2026-10-14T15:24']],
  dateTimeRangePicker: [['a', 'b'],
    ([startDateTimeInput, endDateTimeInput], options, popup) => createDateTimeRangePicker({ ...popup, startDateTimeInput, endDateTimeInput, ...options }),
    { start: at(10, 14, 9, 30), end: at(10, 15, 17, 45) }, 'dateTime', ['10/14/2026, 09:30 AM', '10/15/2026, 05:45 PM'], ['2026-10-14T09:30', '2026-10-15T17:45']],
}

test('a form reads ISO 8601 whatever a person sees, also from a hidden input', async () => {
  for (const [name, [names, create, defaultValue, kind, shown, sent]] of Object.entries(written)) {
    for (const hidden of [false, true]) {
      await withPage(names, ({ inputs, popup, submitted, keep }) => {
        if (hidden) for (const input of inputs) input.type = 'hidden'
        keep(create(inputs, { defaultValue, format: formats[kind] }, popup))
        assert.deepEqual(inputs.map((input) => input.value), hidden ? sent : shown, name)
        assert.deepEqual(submitted(), names.map((key, index) => [key, sent[index]]), `${name}, hidden ${hidden}`)
      })
    }
  }
})

test('pickers of weeks, months and years submit their value as their field writes it', async () => {
  for (const [create, options, sent] of [
    [createWeekPicker, {}, '2026-10-12'], [createMonthPicker, {}, '2026-10'], [createYearPicker, {}, '2026'],
    [createMonthPicker, { input: undefined }, undefined],
  ]) {
    await withPage(['a'], ({ inputs: [input], popup, submitted, keep }) => {
      const picker = keep(create({ ...popup, input, defaultOpen: true, referenceDate: date(2026, 10, 14), ...options }))
      picker.handleEvent({ type: 'select', value: date(2026, 10, 14) })
      assert.deepEqual(submitted(), [['a', sent ?? '']], create.name)
    })
  }
  await withPage(['a', 'b'], ({ inputs: [startInput, endInput], popup, submitted, keep }) => {
    startInput.type = endInput.type = 'hidden'
    keep(createMonthRangePicker({ ...popup, startInput, endInput, defaultValue: { start: date(2026, 10, 14), end: date(2027, 1, 5) } }))
    assert.deepEqual(submitted(), [['a', '2026-10'], ['b', '2027-01']])
  })
})

test('a field follows other rules in place, and an input that the page took out of a picker stays read-only', async () => {
  for (const [name, [names, create, defaultValue]] of Object.entries(written)) {
    if (name === 'dateTimeRangePicker') continue
    for (const authored of name.endsWith('Picker') ? [false, true] : [false]) {
      await withPage(names, ({ inputs, popup, type, press, keep }) => {
        const [input] = inputs
        if (authored) input.readOnly = true
        const field = keep(create(inputs, { defaultValue, readOnly: true }, popup)), before = input.value
        assert.equal(input.readOnly, true, name)
        assert.equal(field.configure({ required: true }).ok, true)
        assert.deepEqual([input.readOnly, input.required], [authored, true], `${name}, authored ${authored}`)
        assert.equal(field.configure({ disabled: true }).ok, true)
        assert.deepEqual([input.disabled, input.required], [true, false], name)
        assert.equal(field.configure({}).ok, true)
        assert.equal(input.disabled, false, name)
        if (!authored) { type(input, 'x'); assert.equal(input.value, 'x'); press(input, 'Escape') }
        assert.equal(input.value, before, name)
      })
    }
  }
})

test('a picker takes another format, other bounds and another first day of the week while it is in use', async () => {
  await withPage(['a'], ({ inputs: [input], popup, cell, keep }) => {
    const picker = keep(createDatePicker({ ...popup, input, defaultOpen: true, defaultValue: date(2026, 10, 14) })), last = cell(picker, date(2026, 10, 31))
    assert.deepEqual([input.value, input.placeholder, last.getAttribute('aria-disabled')], ['2026-10-14', 'YYYY-MM-DD', 'false'])
    const element = input
    assert.equal(picker.configure({ format: formats.date, policies: { max: date(2026, 10, 20), weekStartsOn: 7 }, label: 'Delivery' }).ok, true)
    assert.ok(element === input)
    assert.deepEqual([input.value, input.placeholder, last.getAttribute('aria-disabled')], ['10/14/2026', 'MM/DD/YYYY', 'true'])
    assert.equal(formatDateValue(picker.getMonth()[0][0]), '2026-09-27')
    assert.deepEqual([popup.root, popup.grid, input].map((each) => each.getAttribute('aria-label')), ['Delivery', 'Delivery', 'Delivery'])
  })
})

test('the weeks of a picker of days with times start on the day that its rules for days name', async () => {
  for (const create of [createDateTimePicker, createDateTimeRangePicker]) {
    await withPage([], ({ popup, keep }) => {
      const picker = keep(create({ ...popup, referenceDate: date(2026, 10, 14), policies: { date: { weekStartsOn: 7 } } }))
      const firstDays = () => [picker.getMonth()[0][0], picker.getWeek()[0]].map(formatDateValue)
      assert.deepEqual(firstDays(), ['2026-09-27', '2026-10-11'])
      assert.equal(picker.configure({}).ok, true)
      assert.deepEqual(firstDays(), ['2026-09-28', '2026-10-12'])
    })
  }
})

test('a field that a picker lends takes its rules and its value from the picker only', () => {
  const { value: controller } = createDatePickerController({ defaultValue: date(2026, 10, 14), disabled: true })
  for (const refused of [controller.fields.date.configure({}), controller.fields.date.syncControlledValues({ value: null })]) {
    assert.deepEqual([refused.ok, refused.error.code], [false, 'controlled-shape-mismatch'])
  }
  assert.equal(controller.configure({}).ok, true)
  assert.equal(controller.fields.date.getInteraction().disabled, false)
})

test('the value of an owner reaches the calendar and every input, and Enter does not take it back', async () => {
  await withPage(['when', 'day', 'hour'], ({ inputs: [dateTimeInput, dateInput, timeInput], popup, grid, press, keep }) => {
    const told = []
    const picker = keep(createDateTimePicker({
      ...popup, dateTimeInput, dateInput, timeInput, defaultOpen: true, value: at(8, 18, 9, 30), onValueChange: (value) => told.push(value && formatDateTimeValue(value)),
    }))
    assert.equal(picker.syncControlledValues({ value: at(11, 3, 16, 5) }).ok, true)
    assert.deepEqual([dateTimeInput, dateInput, timeInput].map((input) => input.value), ['2026-11-03T16:05', '2026-11-03', '16:05'])
    const { view, highlighted } = picker.getSnapshot().state.calendar
    assert.deepEqual([view, formatDateValue(highlighted)], [{ year: 2026, month: 11 }, '2026-11-03'])
    press(grid, 'Enter')
    assert.deepEqual(told, [])
  })
})

test('a day or a time that a person takes replaces every text of it that was being typed', async () => {
  await withPage(['when', 'day', 'hour'], ({ inputs: [dateTimeInput, dateInput, timeInput], popup, type, keep }) => {
    const picker = keep(createDateTimePicker({ ...popup, dateTimeInput, dateInput, timeInput, defaultOpen: true, defaultValue: at(8, 18, 9, 30) }))
    const texts = () => [dateTimeInput, dateInput, timeInput].map((input) => input.value)
    type(dateTimeInput, '2026-1'); type(dateInput, '2026-0'); type(timeInput, '1')
    picker.handleEvent({ type: 'select-date', value: date(2026, 8, 20) })
    assert.deepEqual(texts(), ['2026-08-20T09:30', '2026-08-20', '1'], 'a day says nothing about the time')
    type(dateTimeInput, '2026-1')
    picker.handleEvent({ type: 'set-time', value: time(10, 15) })
    assert.deepEqual(texts(), ['2026-08-20T10:15', '2026-08-20', '10:15'])
  })
})

test('the parts of a value that is not there yet are submitted empty', async () => {
  await withPage(['day', 'hour'], ({ inputs: [dateInput, timeInput], popup, submitted, press, type, keep }) => {
    keep(createDateTimePicker({ ...popup, dateInput, timeInput, referenceDate: date(2026, 8, 1) }))
    assert.deepEqual(submitted(), [['day', ''], ['hour', '']])
    type(dateInput, '2026-08-20'); press(dateInput, 'Enter')
    assert.deepEqual(submitted(), [['day', '2026-08-20'], ['hour', '00:00']])
  })
})

test('a text that nobody can go on with is not submitted', async () => {
  for (const change of [{ readOnly: true }, { disabled: true }]) {
    await withPage(['a'], ({ inputs: [input], type, keep }) => {
      const field = keep(createDateField({ input, defaultValue: date(2026, 10, 14) }))
      type(input, '2026-1')
      assert.equal(field.configure(change).ok, true)
      assert.deepEqual([input.value, field.getSubmittedText(), field.prepareSubmission()], ['2026-10-14', '2026-10-14', true])
    })
  }
})

test('shortcuts of the browser and keys without a meaning stay with the page', async () => {
  for (const [name, [names, create, defaultValue]] of Object.entries(written)) {
    await withPage(names, ({ inputs: [input], popup, press, keep }) => {
      keep(create([input], { defaultValue }, popup))
      const before = input.value
      for (const [key, init] of [['ArrowUp', { ctrlKey: true }], ['ArrowDown', { altKey: true }], ['ArrowUp', { metaKey: true }], ['PageUp', {}], ['Tab', {}], ['Escape', {}]]) {
        assert.equal(press(input, key, init).defaultPrevented, false, `${name}: ${key}`)
      }
      assert.equal(input.value, before, name)
    })
  }
})

test('a hint that the page wrote stays, and one of the field follows its format', async () => {
  await withPage(['a', 'b'], ({ inputs: [written, plain], keep }) => {
    written.placeholder = 'Delivery day'
    for (const input of [written, plain]) {
      const field = keep(createDateField({ input }))
      assert.equal(field.configure({ format: formats.date }).ok, true)
    }
    assert.deepEqual([written.placeholder, plain.placeholder], ['Delivery day', 'MM/DD/YYYY'])
  })
})

test('Escape in a calendar that is part of its page is left to what is around it', async () => {
  await withPage([], ({ grid, cell, press, keep }) => {
    for (const create of [createCalendarController, createWeekCalendarController, createWeekRangeCalendarController]) {
      const calendar = keep(connectCalendar({ controller: unwrap(create({ referenceDate: date(2026, 8, 12) })), grid })), day = cell(calendar, date(2026, 8, 12))
      assert.deepEqual([press(day, 'Escape').defaultPrevented, press(day, 'PageUp').defaultPrevented], [false, true], create.name)
      calendar.disconnect()
      day.remove()
    }
  })
})

test('a calendar for weeks picks a whole week, and its value is the first day of the week', async () => {
  await withPage([], ({ grid, cell, press, keep }) => {
    const days = [9, 10, 12, 16, 17], selected = (cells) => cells.map((element) => element.getAttribute('aria-selected') === 'true')
    const values = []
    const options = { referenceDate: date(2026, 8, 12), onValueChange: (value) => values.push(value) }
    const week = keep(connectCalendar({ controller: unwrap(createWeekCalendarController(options)), grid }))
    let cells = days.map((day) => cell(week, date(2026, 8, day)))
    press(cells[2], 'Enter')
    assert.deepEqual([formatDateValue(values.pop()), selected(cells), grid.getAttribute('aria-multiselectable')], ['2026-08-10', [false, true, true, true, false], 'true'])
    week.disconnect()
    for (const element of cells) element.remove()
    const range = keep(connectCalendar({ controller: unwrap(createWeekRangeCalendarController(options)), grid }))
    cells = days.map((day) => cell(range, date(2026, 8, day)))
    cells[1].click()
    cells[4].click()
    const { start, end } = values.pop()
    assert.deepEqual([formatDateValue(start), formatDateValue(end), selected(cells)], ['2026-08-10', '2026-08-17', [false, true, true, true, true]])
  })
})

test('a dialog that became modal in another placement stays so while its calendar changes', async () => {
  await withPage([], ({ root, popup, keep }) => {
    const picker = keep(createDatePicker({ ...popup, defaultOpen: true, referenceDate: date(2026, 8, 12) }))
    assert.equal(root.getAttribute('aria-modal'), 'false')
    root.setAttribute('aria-modal', 'true')
    picker.handleEvent('next-month')
    assert.equal(root.getAttribute('aria-modal'), 'true')
  })
})

test('the calendar takes the focus for a key or a press inside it, and leaves it to a person who types or turns the page', async () => {
  await withPage(['a'], async ({ document, inputs: [input], popup, grid, trigger, cell, press, type, keep }) => {
    const picker = keep(createDatePicker({ ...popup, input, defaultOpen: true, defaultValue: date(2026, 8, 12) }))
    const days = [12, 13, 20].map((day) => cell(picker, date(2026, 8, day))), focused = () => [input, trigger, ...days].indexOf(document.activeElement)
    await settle()
    input.focus(); type(input, '2026-08-20'); press(input, 'Enter'); await settle()
    assert.deepEqual([focused(), days[2].tabIndex], [0, 0], 'typed')
    type(input, '2026-08-12'); press(input, 'Enter'); await settle()
    days[0].focus(); press(days[0], 'ArrowRight'); await settle()
    assert.equal(focused(), 3, 'moved by a key')
    trigger.focus(); picker.handleEvent('next-month'); picker.handleEvent('previous-month'); await settle()
    assert.equal(focused(), 1, 'the page was turned')
    assert.equal(grid.querySelectorAll('[tabindex="0"]').length, 1)
  })
})

test('a step in a localized text keeps the part it changed selected, in an input of any document', async () => {
  await withPage(['a'], ({ document, window, inputs: [input], press, keep }) => {
    const names = ['HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'document'], before = names.map((name) => [name, globalThis[name]])
    // The page of the element is not the page of the script, as in an iframe.
    for (const name of names) delete globalThis[name]
    try {
      assert.ok(input.ownerDocument === document && input instanceof window.HTMLInputElement)
      const field = keep(createDateTimeField({ input, defaultValue: at(10, 14, 23, 59), format: formats.dateTime }))
      input.focus(); input.setSelectionRange(15, 15)
      press(input, 'ArrowUp')
      assert.deepEqual([input.value, selection(input)], ['10/15/2026, 12:00 AM', [15, 17]])
      assert.equal(formatDateTimeValue(field.getValue()), '2026-10-15T00:00')
    } finally { for (const [name, value] of before) if (value !== undefined) globalThis[name] = value }
  })
})

test('an input of a picker can be connected and left on its own', async () => {
  await withPage(['a'], ({ inputs: [input], popup, type, press, keep }) => {
    const { value: controller } = createDatePickerController({ defaultValue: date(2026, 8, 12) })
    const picker = keep(connectDatePicker({ ...popup, controller }))
    let field = connectDateField({ controller: controller.fields.date, input, readOnly: true })
    assert.deepEqual([input.value, input.readOnly, input.getAttribute('aria-readonly')], ['2026-08-12', true, 'true'])
    field.disconnect(); input.readOnly = false
    picker.handleEvent({ type: 'set-value', value: date(2026, 8, 20) })
    assert.equal(input.value, '2026-08-12', 'nobody writes to an input that is left')
    field = keep(connectDateField({ controller: controller.fields.date, input }))
    assert.deepEqual([input.value, input.readOnly], ['2026-08-20', false])
    type(input, '2026-08-25'); press(input, 'Enter')
    assert.equal(formatDateValue(picker.getSnapshot().state.value), '2026-08-25')
  })
})
