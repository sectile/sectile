import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDateValue } from '@sectile/temporal/date-field'
import {
  connectCalendar, createCalendar, createCalendarController, getCalendarCellAttributes, getCalendarGridAttributes,
} from '../.verification-dist/temporal/calendar.js'
import { createMonthCalendarController } from '../.verification-dist/temporal/month-picker.js'
import { createMonthRangeCalendarController } from '../.verification-dist/temporal/month-range-picker.js'
import { createYearCalendarController } from '../.verification-dist/temporal/year-picker.js'
import { createYearRangeCalendarController } from '../.verification-dist/temporal/year-range-picker.js'

test('calendar grid attributes carry read-only state beside disabled state', () => {
  const attributes = (options) => getCalendarGridAttributes(createCalendarController({ referenceDate: date(2026, 8, 1), ...options }).value)
  assert.deepEqual(
    [attributes({ readOnly: true })['aria-readonly'], attributes({})['aria-readonly'], attributes({ disabled: true })['aria-disabled']],
    ['true', undefined, 'true'],
  )
})

test('the attributes for a server say what the connection writes', () => {
  const { value: controller } = createCalendarController({ defaultValue: date(2026, 8, 12), label: 'Dates' })
  const grid = new FakeElement(), cell = new FakeElement(), connection = connectCalendar({ controller, grid })
  try {
    connection.setCellAttributes(cell, date(2026, 8, 12))
    for (const [element, { tabindex, ...attributes }] of [
      [grid, getCalendarGridAttributes(controller)], [cell, getCalendarCellAttributes(controller, date(2026, 8, 12))],
    ]) {
      for (const [name, value] of Object.entries(attributes)) assert.equal(element.getAttribute(name) ?? undefined, value, name)
      assert.equal(element.tabIndex, tabindex)
    }
  } finally { connection.disconnect() }
})

test('a calendar keeps its view while its grid comes and goes, and a highlight of its owner brings its own', () => {
  const { value: controller } = createCalendarController({ referenceDate: date(2026, 8, 1) })
  let calendar = connectCalendar({ controller, grid: new FakeElement() })
  calendar.handleEvent('next-month'); calendar.handleEvent({ type: 'set-view-mode', value: 'year' })
  const { state } = calendar.getSnapshot(); calendar.disconnect()
  calendar = connectCalendar({ controller, grid: new FakeElement() })
  try {
    assert.equal(calendar.getSnapshot().state, state)
    assert.deepEqual([state.view, state.viewMode], [{ year: 2026, month: 9 }, 'year'])
    assert.equal(calendar.configure({}, { highlightedValue: date(2027, 2, 1) }).ok, true)
    assert.deepEqual(calendar.getSnapshot().state.view, { year: 2027, month: 2 })
    assert.equal(calendar.configure({}, { highlightedValue: date(2026, 13, 1) }).ok, false)
    assert.throws(() => createCalendar({ grid: new FakeElement(), highlightedValue: date(2026, 13, 1) }))
  } finally { calendar.disconnect() }
})

test('a calendar hears nothing of a grid that it has left and does not catch up on an old focus', async () => {
  const grid = new FakeElement(); let failUpdate = false; const failure = new Error('Calendar projection failed')
  grid.querySelector = () => grid
  const { value: controller } = createCalendarController({ referenceDate: date(2026, 1, 1) })
  const connect = () => connectCalendar({ controller, grid, onUpdate: () => { if (failUpdate) throw failure } })
  let calendar = connect()
  const attached = listenersOf(grid)
  try {
    calendar.handleKeyboardEvent(keyboardEvent('ArrowRight')); const snapshot = calendar.getSnapshot()
    calendar.disconnect(); calendar.disconnect(); await Promise.resolve(); assert.equal(grid.focusCount, 0)
    assert.equal(listenersOf(grid), 0)
    assert.equal(calendar.handleKeyboardEvent(keyboardEvent('ArrowRight')), false); calendar.focusCurrent()
    assert.equal(calendar.handleEvent('next-day'), false)
    assert.equal(grid.focusCount, 0); assert.equal(controller.getSnapshot(), snapshot)
    calendar = connect(); assert.equal(listenersOf(grid), attached)
    failUpdate = true; assert.throws(() => calendar.handleEvent('next-day'), error => error === failure)
    calendar.disconnect(); calendar.refresh(); assert.equal(listenersOf(grid), 0)
  } finally { calendar.disconnect() }
})

test('DOM calendar names its grid with its label, and leaves a name that the page gave it', () => {
  for (const [authored, label, expected] of [['Delivery', undefined, 'Delivery'], ['Delivery', 'Dates', 'Delivery'], [undefined, 'Dates', 'Dates']]) {
    const grid = new FakeElement()
    if (authored !== undefined) grid.setAttribute('aria-label', authored)
    const calendar = createCalendar({ grid, referenceDate: date(2026, 10, 3), ...(label === undefined ? {} : { label }) })
    try {
      calendar.refresh()
      assert.equal(grid.attributes.get('aria-label'), expected)
    } finally { calendar.disconnect() }
  }
})

test('DOM calendar owns date navigation, selection, and ARIA projection', () => {
  const grid = new FakeElement()
  const connection = createCalendar({
    grid,
    defaultHighlightedValue: date(2024, 1, 31),
    label: 'Dates',
  })
  assert.equal(grid.attributes.get('role'), 'grid')
  assert.equal(grid.attributes.get('aria-label'), 'Dates')
  assert.equal(connection.getMonth().length, 6)

  const cell = new FakeElement()
  connection.setCellAttributes(cell, date(2024, 2, 1))
  assert.equal(cell.attributes.get('role'), 'gridcell')
  assert.equal(cell.attributes.get('aria-selected'), 'false')

  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowRight')), true)
  assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), '2024-02-01')
  assert.equal(connection.handleKeyboardEvent(keyboardEvent('Enter')), true)
  assert.equal(formatDateValue(connection.getSnapshot().state.value), '2024-02-01')
  connection.disconnect()
})

test('ISSUE-138: unavailable highlighted dates use the grid as the keyboard entry', () => {
  const grid = new FakeElement()
  const blocked = date(2026, 9, 15)
  const available = date(2026, 9, 16)
  const connection = createCalendar({
    grid,
    defaultHighlightedValue: blocked,
    policies: { unavailable: (value) => formatDateValue(value) === '2026-09-15' },
  })
  const blockedCell = new FakeElement()
  const availableCell = new FakeElement()
  connection.setCellAttributes(blockedCell, blocked)
  connection.setCellAttributes(availableCell, available)

  assert.deepEqual([grid.tabIndex, blockedCell.tabIndex, availableCell.tabIndex], [0, -1, -1])
  assert.equal(blockedCell.disabled, true)
  connection.focusCurrent()
  assert.equal(grid.focusCount, 1)

  assert.equal(connection.handleKeyboardEvent(keyboardEvent('ArrowRight')), true)
  assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), '2026-09-16')
  connection.setCellAttributes(availableCell, available)
  assert.deepEqual([grid.tabIndex, availableCell.tabIndex], [-1, 0])
  connection.disconnect()
})

test('DOM keys move by calendar units including week edges and shifted years, and leave shortcuts to the page', () => {
  for (const [key, expected] of [
    [['ArrowLeft'], '2026-08-11'], [['ArrowRight'], '2026-08-13'], [['ArrowUp'], '2026-08-05'], [['ArrowDown'], '2026-08-19'],
    [['Home'], '2026-08-10'], [['End'], '2026-08-16'], [['PageUp'], '2026-07-12'], [['PageDown'], '2026-09-12'],
    [['PageUp', true], '2025-08-12'], [['PageDown', true], '2027-08-12'], [['ArrowRight', false, true], '2026-08-12'], [['Tab'], '2026-08-12'],
  ]) {
    const calendar = createCalendar({ grid: new FakeElement(), defaultHighlightedValue: date(2026, 8, 12) })
    try {
      assert.equal(calendar.handleKeyboardEvent(keyboardEvent(...key)), expected !== '2026-08-12', key.join())
      assert.equal(formatDateValue(calendar.getSnapshot().state.highlighted), expected, key.join())
    } finally { calendar.disconnect() }
  }
})

test('controlled DOM calendar emits proposals until synchronized', () => {
  const values = []
  const highlights = []
  const connection = createCalendar({
    grid: new FakeElement(),
    value: date(2024, 1, 31),
    highlightedValue: date(2024, 1, 31),
    onValueChange: (value) => values.push(value === null ? null : formatDateValue(value)),
    onHighlightedValueChange: (value) => highlights.push(formatDateValue(value)),
  })
  connection.handleKeyboardEvent(keyboardEvent('ArrowRight'))
  assert.equal(formatDateValue(connection.getSnapshot().state.highlighted), '2024-01-31')
  assert.deepEqual(highlights, ['2024-02-01'])
  connection.update({ value: date(2024, 1, 31), highlightedValue: date(2024, 2, 1) })
  connection.handleKeyboardEvent(keyboardEvent('Enter'))
  assert.equal(formatDateValue(connection.getSnapshot().state.value), '2024-01-31')
  assert.deepEqual(values, ['2024-02-01'])
})

test('a calendar takes other rules while it is in use, and its month and its keys follow them', () => {
  const calendar = createCalendar({ grid: new FakeElement(), defaultHighlightedValue: date(2026, 8, 12) })
  try {
    assert.equal(formatDateValue(calendar.getMonth()[0][0]), '2026-07-27')
    assert.equal(calendar.configure({ policies: { weekStartsOn: 7 } }).ok, true)
    assert.equal(formatDateValue(calendar.getMonth()[0][0]), '2026-07-26')
    calendar.handleKeyboardEvent(keyboardEvent('Home'))
    assert.equal(formatDateValue(calendar.getSnapshot().state.highlighted), '2026-08-09')
    assert.equal(calendar.configure({ readOnly: true }).ok, true)
    calendar.handleKeyboardEvent(keyboardEvent('Enter'))
    assert.equal(calendar.getSnapshot().state.value, null)
  } finally { calendar.disconnect() }
})

test('a calendar of months or of years is connected like one of days', () => {
  for (const [create, unit, right, down, picked] of [
    [createMonthCalendarController, 'month', '2026-09-01', '2026-12-01', '2026-12-01'],
    [createYearCalendarController, 'year', '2027-01-01', '2031-01-01', '2031-01-01'],
    [createMonthRangeCalendarController, 'month', '2026-09-01', '2026-12-01', null],
    [createYearRangeCalendarController, 'year', '2027-01-01', '2031-01-01', null],
  ]) {
    const grid = new FakeElement(), { value: controller } = create({ defaultHighlightedValue: date(2026, 8, 12), policies: { min: date(2026, 8, 20) } })
    const calendar = connectCalendar({ controller, grid })
    const highlighted = () => { const { state } = calendar.getSnapshot(); return formatDateValue((state.calendar ?? state).highlighted) }
    try {
      calendar.handleKeyboardEvent(keyboardEvent('ArrowRight')); assert.equal(highlighted(), right, create.name)
      calendar.handleKeyboardEvent(keyboardEvent('ArrowDown')); assert.equal(highlighted(), down, create.name)
      const states = [{ year: 2025, month: 12 }, { year: 2026, month: 8 }].map(({ year, month }) => {
        const cell = new FakeElement()
        calendar.setCellAttributes(cell, unit === 'month' ? { year, month } : { year })
        return cell.getAttribute('aria-disabled')
      })
      assert.deepEqual(states, ['true', 'false'], 'a period with a day after the first one is offered')
      calendar.handleKeyboardEvent(keyboardEvent('Enter'))
      const { value, anchor } = calendar.getSnapshot().state
      assert.equal(value && formatDateValue(value), picked, create.name)
      if (picked === null) assert.equal(formatDateValue(anchor), down, create.name)
    } finally { calendar.disconnect() }
    assert.equal(listenersOf(grid), 0)
  }
})

function date(year, month, day) { return Object.freeze({ year, month, day }) }
function keyboardEvent(key, shiftKey = false, ctrlKey = false) {
  return { key, shiftKey, altKey: false, ctrlKey, metaKey: false, preventDefault() {} }
}
function listenersOf(element) { return [...element.listeners.values()].reduce((sum, values) => sum + values.size, 0) }

class FakeElement {
  attributes = new Map()
  dataset = {}
  disabled = false
  focusCount = 0
  listeners = new Map()
  tabIndex = -1

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) ?? new Set()
    listeners.add(listener)
    this.listeners.set(type, listeners)
  }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  setAttribute(name, value) { this.attributes.set(name, value) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelectorAll() { return [] }
  querySelector() { return null }
  contains() { return true }
  focus() { this.focusCount += 1 }
}
