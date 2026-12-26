import test from 'node:test'
import assert from 'node:assert/strict'
import { createDateValue } from '@sectile/temporal/date-field'
import { createTimeValue } from '@sectile/temporal/time-field'
import { createDateTimeRange, createDateTimeValue } from '@sectile/temporal/date-time-field'
import { createDateField as createDOMDateField } from '@sectile/dom/temporal/date-field'
import { createDateTimeField as createDOMDateTimeField } from '@sectile/dom/temporal/date-time-field'
import { createTimeField as createDOMTimeField } from '@sectile/dom/temporal/time-field'
import { createDatePicker as createDOMDatePicker } from '@sectile/dom/temporal/date-picker'
import { createDateTimePicker as createDOMDateTimePicker } from '@sectile/dom/temporal/date-time-picker'
import { createDateTimeRangePicker as createDOMDateTimeRangePicker } from '@sectile/dom/temporal/date-time-range-picker'
import { createDateField as createTerminalDateField } from '@sectile/terminal/date-field'
import { createDateTimeField as createTerminalDateTimeField } from '@sectile/terminal/date-time-field'
import { createTimeField as createTerminalTimeField } from '@sectile/terminal/time-field'
import { createDatePicker as createTerminalDatePicker } from '@sectile/terminal/date-picker'
import { createDateTimePicker as createTerminalDateTimePicker } from '@sectile/terminal/date-time-picker'
import { createDateTimeRangePicker as createTerminalDateTimeRangePicker } from '@sectile/terminal/date-time-range-picker'
import { createDateRangeField as createDOMDateRangeField } from '@sectile/dom/temporal/date-range-field'
import { createTimeRangeField as createDOMTimeRangeField } from '@sectile/dom/temporal/time-range-field'
import { createDateRangeField as createTerminalDateRangeField } from '@sectile/terminal/date-range-field'
import { createTimeRangeField as createTerminalTimeRangeField } from '@sectile/terminal/time-range-field'

const date = (year, month, day) => createDateValue(year, month, day)
const time = (hour, minute) => createTimeValue(hour, minute)
test('controlled required ranges stage the first endpoint before an owner accepts both', () => {
  for (const create of [createDOMDateRangeField, createTerminalDateRangeField]) {
    const starts = date(2026, 8, 22), ends = date(2026, 8, 24), proposals = []
    const field = create({ startInput: new FakeInput(), endInput: new FakeInput(), value: null, required: true,
      onValueChange: value => proposals.push(value) })
    try {
      assert.equal(field.handleEvent({ type: 'field', endpoint: 'start', event: { type: 'set-value', value: starts } }), true)
      assert.equal(field.getValue(), null)
      assert.deepEqual(proposals, [])
      assert.equal(field.handleEvent({ type: 'field', endpoint: 'end', event: { type: 'set-value', value: ends } }), true)
      assert.deepEqual(proposals, [{ start: starts, end: ends }])
      assert.equal(field.syncControlledValues({ value: proposals[0] }).ok, true)
      assert.deepEqual(field.getValue(), proposals[0])
    } finally { field.destroy() }
  }
})
const dateTime = (year, month, day, hour, minute) => createDateTimeValue(
  date(year, month, day),
  time(hour, minute),
)

test('DOM and terminal date fields preserve date drafts and segment adjustment', () => {
  const DOM = createDOMDateField({ input: new FakeInput(), defaultValue: date(2024, 1, 31) })
  const terminal = createTerminalDateField({ defaultValue: date(2024, 1, 31) })
  assertTrace(DOM, terminal, [moveCaret(5), 'increment-segment', moveCaret(8), 'decrement-segment'])
})

test('DOM and terminal time fields preserve wall-clock segment adjustment', () => {
  const DOM = createDOMTimeField({ input: new FakeInput(), defaultValue: time(10, 30), policies: { step: { minute: 15 } } })
  const terminal = createTerminalTimeField({ defaultValue: time(10, 30), policies: { step: { minute: 15 } } })
  assertTrace(DOM, terminal, [moveCaret(3), 'increment-segment', moveCaret(0), 'decrement-segment'])
})

test('DOM and terminal date-time fields preserve segment carry', () => {
  const options = {
    defaultValue: dateTime(2024, 1, 31, 23, 45),
    policies: { step: { minute: 30 } },
  }
  const DOM = createDOMDateTimeField({ ...options, input: new FakeInput() })
  const terminal = createTerminalDateTimeField(options)
  assertTrace(DOM, terminal, [moveCaret(14), 'increment-segment', moveCaret(8), 'decrement-segment'])
})

test('DOM and terminal date-time fields preserve controlled value ownership', () => {
  const initial = dateTime(2024, 1, 31, 23, 45)
  let DOMProposal = null
  let terminalProposal = null
  const DOM = createDOMDateTimeField({
    input: new FakeInput(),
    value: initial,
    policies: { step: { minute: 30 } },
    onValueChange: (value) => { DOMProposal = value },
  })
  const terminal = createTerminalDateTimeField({
    value: initial,
    policies: { step: { minute: 30 } },
    onValueChange: (value) => { terminalProposal = value },
  })

  assertTrace(DOM, terminal, [moveCaret(14), 'increment-segment'])
  assert.deepEqual(DOMProposal, terminalProposal)
  assert.deepEqual(DOM.getValue(), initial)
  assert.deepEqual(terminal.getValue(), initial)
  assert.equal(DOM.syncControlledValues({ value: DOMProposal }).ok, true)
  assert.equal(terminal.syncControlledValues({ value: terminalProposal }).ok, true)
  assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
})

test('DOM and terminal required ranges preserve committed values and suppress rejected clear callbacks', () => {
  for (const [kind, createDOM, createTerminal, value, textLength] of [
    ['date', createDOMDateRangeField, createTerminalDateRangeField, { start: date(2026, 9, 1), end: date(2026, 9, 2) }, 10],
    ['time', createDOMTimeRangeField, createTerminalTimeRangeField, { start: time(9, 0), end: time(17, 0) }, 5],
  ]) {
    for (const required of [true, false]) {
      for (const endpoint of ['start', 'end']) {
        for (const mode of ['direct', 'commit']) {
          const startInput = new FakeInput()
          const endInput = new FakeInput()
          const DOMChanges = []
          const terminalChanges = []
          const options = { defaultValue: value, required }
          const DOM = createDOM({ ...options, startInput, endInput, onValueChange: (next) => DOMChanges.push(next) })
          const terminal = createTerminal({ ...options, onValueChange: (next) => terminalChanges.push(next) })
          const label = `${kind} ${endpoint} ${mode} required=${required}`
          try {
            assert.equal(startInput.required, required, label)
            assert.equal(endInput.required, required, label)
            if (mode === 'commit') {
              const edit = { type: 'field', endpoint, event: { type: 'text', event: {
                type: 'replace', startCodeUnitOffset: 0, endCodeUnitOffset: textLength,
                text: '', selection: { anchorCodeUnitOffset: 0, focusCodeUnitOffset: 0 },
              } } }
              assert.equal(DOM.handleEvent(edit), true, label)
              assert.equal(terminal.handleEvent(edit), true, label)
              assert.deepEqual(DOMChanges, [], label)
              assert.deepEqual(terminalChanges, [], label)
            }
            const previousDOM = DOM.getSnapshot()
            const previousTerminal = terminal.getSnapshot()
            const clear = { type: 'field', endpoint, event: mode === 'direct' ? { type: 'set-value', value: null } : 'commit' }
            assert.equal(DOM.handleEvent(clear), !required, label)
            assert.equal(terminal.handleEvent(clear), !required, label)
            assert.deepEqual(DOM.getValue(), required ? value : null, label)
            assert.deepEqual(terminal.getValue(), required ? value : null, label)
            assert.deepEqual(DOMChanges, required ? [] : [null], label)
            assert.deepEqual(terminalChanges, required ? [] : [null], label)
            if (required) {
              assert.deepEqual(DOM.getSnapshot(), previousDOM, label)
              assert.deepEqual(terminal.getSnapshot(), previousTerminal, label)
            }
          } finally {
            DOM.disconnect()
          }
        }
      }
    }
  }
})

test('DOM and terminal period hosts reject invalid values without publishing changes', async () => {
  const reference = date(2026, 8, 15)
  const invalid = { year: 0, month: 1, day: 1 }
  for (const host of ['dom', 'terminal']) {
    for (const [family, prefix, unit, range] of [
      ['month-picker', 'MonthPicker', 'month', false], ['year-picker', 'YearPicker', 'year', false],
      ['month-range-picker', 'MonthRangePicker', 'month', true], ['year-range-picker', 'YearRangePicker', 'year', true],
    ]) {
      const exports = await import(`@sectile/${host}/${host === 'dom' ? 'temporal/' : ''}${family}`)
      const value = range ? { start: reference, end: reference } : reference
      const rejectedValue = range ? { start: reference, end: invalid } : invalid
      const notifications = []
      const options = {
        ...(host === 'dom' ? { root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() } : {}),
        value, defaultHighlightedValue: reference, defaultOpen: true,
        onValueChange: (next) => notifications.push(['value', next]),
        onHighlightedValueChange: (next) => notifications.push(['highlight', next]),
        onOpenChange: (next) => notifications.push(['open', next]),
        onUpdate: () => notifications.push(['update']),
      }
      const rejected = exports[`tryCreate${prefix}`]({ ...options, value: rejectedValue })
      assert.equal(rejected.ok, false, `${host} ${family} construction`)
      assert.equal(rejected.error.code, 'invalid-date-year')
      const picker = exports[`create${prefix}`](options)
      try {
        notifications.length = 0
        const before = picker.getSnapshot()
        for (const event of [
          { type: `select-${unit}`, value: unit === 'month' ? { year: 0, month: 1 } : { year: 0 } },
          { type: 'select', value: invalid },
          ...(!range ? [{ type: 'set-value', value: invalid }] : []),
        ]) assert.equal(picker.handleEvent(event), false, `${host} ${family} ${event.type}`)
        const synchronized = picker.syncControlledValues({ value: rejectedValue })
        assert.equal(synchronized.ok, false, `${host} ${family} controlled value`)
        assert.equal(synchronized.error.code, 'invalid-date-year')
        assert.deepEqual(picker.getSnapshot(), before)
        assert.deepEqual(notifications, [])
      } finally {
        if (host === 'dom') picker.disconnect()
      }
    }
  }
})

test('DOM and terminal date pickers preserve navigation, availability, and selection', () => {
  const value = date(2026, 8, 21)
  const options = { defaultValue: value, defaultHighlightedValue: value, defaultOpen: true, policies: { unavailable: (candidate) => candidate.day === 22 || candidate.day === 23 } }
  const DOM = createDOMDatePicker({ ...options, root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() })
  const terminal = createTerminalDatePicker(options)
  assertTrace(DOM, terminal, ['next-day', 'next-month', 'previous-week', 'select-highlighted'])
})

test('DOM and terminal date-time pickers preserve calendar and wall-clock selection', () => {
  const value = dateTime(2026, 8, 21, 16, 30)
  const options = { defaultValue: value, defaultHighlightedValue: value.date, defaultOpen: true }
  const DOM = createDOMDateTimePicker({ ...options, root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() })
  const terminal = createTerminalDateTimePicker(options)
  assertTrace(DOM, terminal, [
    'next-day',
    { type: 'set-time', value: time(17, 45) },
    'select-highlighted',
    'next-month',
  ])
})

test('DOM and terminal date-time range pickers preserve endpoint times and range anchoring', () => {
  const value = createDateTimeRange(
    dateTime(2026, 8, 21, 9, 0),
    dateTime(2026, 8, 23, 17, 0),
  )
  const options = { defaultValue: value, defaultHighlightedValue: value.end.date, defaultOpen: true }
  const DOM = createDOMDateTimeRangePicker({ ...options, root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() })
  const terminal = createTerminalDateTimeRangePicker(options)
  assertTrace(DOM, terminal, [
    { type: 'set-start-time', value: time(10, 15) },
    { type: 'set-end-time', value: time(18, 45) },
    { type: 'select-date', value: date(2026, 8, 25) },
    { type: 'select-date', value: date(2026, 8, 28) },
  ])
})

test('a controlled empty date-time range stages each time before proposing selected dates', () => {
  const startDate = date(2026, 8, 22), endDate = date(2026, 8, 24)
  const startTime = time(9, 15), endTime = time(17, 45)
  const expected = createDateTimeRange(createDateTimeValue(startDate, startTime), createDateTimeValue(endDate, endTime))
  for (const create of [createDOMDateTimeRangePicker, createTerminalDateTimeRangePicker]) {
    const proposed = []
    const page = create === createDOMDateTimeRangePicker ? { root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() } : {}
    const picker = create({ ...page, value: null, referenceDate: startDate, onValueChange: value => proposed.push(value) })
    try {
      assert.equal(picker.handleEvent({ type: 'set-start-time', value: startTime }), true)
      assert.equal(picker.syncControlledValues({ value: null }).ok, true)
      assert.equal(picker.handleEvent({ type: 'set-end-time', value: endTime }), true)
      assert.deepEqual(picker.getSnapshot().state.startTime, startTime)
      assert.deepEqual(picker.getSnapshot().state.endTime, endTime)
      assert.deepEqual(proposed, [])
      assert.equal(picker.handleEvent({ type: 'select-date', value: startDate }), true)
      assert.equal(picker.handleEvent({ type: 'select-date', value: endDate }), true)
      assert.deepEqual(proposed, [expected])
      assert.equal(picker.getSnapshot().state.value, null)
    } finally { picker.destroy() }
  }
})

function assertTrace(DOM, terminal, events) {
  assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  for (const event of events) {
    assert.equal(DOM.handleEvent(event), terminal.handleEvent(event))
    assert.deepEqual(observe(DOM.getSnapshot()), observe(terminal.getSnapshot()))
  }
}
function observe(value) { return JSON.parse(JSON.stringify(value)) }
function moveCaret(offset) { return { type: 'text', event: { type: 'replace', startCodeUnitOffset: offset, endCodeUnitOffset: offset, text: '', selection: { anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset } } } }
class FakeElement {
  attributes = new Map(); dataset = {}; listeners = new Map(); tabIndex = -1; hidden = false; value = ''; disabled = false; readOnly = false; required = false
  addEventListener(type, listener) { const values = this.listeners.get(type) ?? new Set(); values.add(listener); this.listeners.set(type, values) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  hasAttribute(name) { return this.attributes.has(name) }
  setAttribute(name, value) { this.attributes.set(name, value) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelector() { return null }
  querySelectorAll() { return [] }
  contains() { return true }
  focus() {}
}
class FakeInput extends FakeElement { type = ''; inputMode = ''; placeholder = ''; selectionStart = 0; selectionEnd = 0; selectionDirection = 'none'; setSelectionRange(start, end, direction = 'none') { this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction } }
