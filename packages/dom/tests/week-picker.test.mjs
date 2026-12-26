import assert from 'node:assert/strict'
import test from 'node:test'
import { createDateValue, formatDateValue } from '@sectile/temporal/date-field'
import { createWeekPicker } from '../.verification-dist/temporal/week-picker.js'
import { createWeekRangePicker } from '../.verification-dist/temporal/week-range-picker.js'

class FakeElement {
  attributes = new Map(); listeners = new Map(); dataset = {}; disabled = false; hidden = false; tabIndex = 0
  addEventListener(type, listener) { const values = this.listeners.get(type) ?? new Set(); values.add(listener); this.listeners.set(type, values) }
  removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener) }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  contains() { return false }
  querySelector() { return null }
  querySelectorAll() { return [] }
  focus() {}
}
const host = () => ({ root: new FakeElement(), grid: new FakeElement(), trigger: new FakeElement() })
const date = (year, month, day) => createDateValue(year, month, day)
const cell = (picker, value) => { const element = new FakeElement(); picker.setCellAttributes(element, value); return element }

test('every cell of the selected week is selected and the week value is its first day', () => {
  const changes = []
  const picker = createWeekPicker({ ...host(), defaultOpen: true, defaultHighlightedValue: date(2026, 12, 16), onValueChange: value => changes.push(value) })
  try {
    assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 17) }), true)
    assert.deepEqual(changes.map(formatDateValue), ['2026-12-14'])
    for (let day = 14; day <= 20; day += 1) assert.equal(cell(picker, date(2026, 12, day)).getAttribute('aria-selected'), 'true', `day ${day}`)
    assert.equal(cell(picker, date(2026, 12, 13)).getAttribute('aria-selected'), 'false')
    assert.equal(cell(picker, date(2026, 12, 21)).getAttribute('aria-selected'), 'false')
  } finally { picker.disconnect() }
})

test('a week starting on Sunday selects Sunday through Saturday and a minimum inside the week keeps the week available', () => {
  const picker = createWeekPicker({ ...host(), defaultOpen: true, defaultHighlightedValue: date(2026, 12, 16), policies: { weekStartsOn: 7, min: date(2026, 12, 16) } })
  try {
    assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 15) }), true)
    assert.equal(formatDateValue(picker.getSnapshot().state.value), '2026-12-13')
    assert.equal(cell(picker, date(2026, 12, 13)).getAttribute('aria-selected'), 'true')
    assert.equal(cell(picker, date(2026, 12, 12)).getAttribute('aria-selected'), 'false')
    assert.equal(cell(picker, date(2026, 12, 14)).getAttribute('aria-disabled'), 'false', 'the week overlaps the minimum')
  } finally { picker.disconnect() }
})

test('a week range selects the weeks between the picked weeks, anchor week included before the second pick', () => {
  const picker = createWeekRangePicker({ ...host(), defaultOpen: true, defaultHighlightedValue: date(2026, 12, 9) })
  try {
    assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 9) }), true)
    assert.equal(cell(picker, date(2026, 12, 7)).getAttribute('aria-selected'), 'true', 'the anchor week')
    assert.equal(picker.handleEvent({ type: 'select', value: date(2026, 12, 23) }), true)
    assert.deepEqual(picker.getSnapshot().state.value, { start: date(2026, 12, 7), end: date(2026, 12, 21) })
    for (const day of [7, 13, 14, 20, 21, 27]) assert.equal(cell(picker, date(2026, 12, day)).getAttribute('aria-selected'), 'true', `day ${day}`)
    assert.equal(cell(picker, date(2026, 12, 28)).getAttribute('aria-selected'), 'false')
    assert.equal(cell(picker, date(2026, 12, 6)).getAttribute('aria-selected'), 'false')
  } finally { picker.disconnect() }
})
