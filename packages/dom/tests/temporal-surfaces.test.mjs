import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { formatDateValue } from '@sectile/temporal/date-field'

const window = new Window({ url: 'http://localhost/' })
const { document } = window
for (const name of ['HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'InputEvent']) globalThis[name] = window[name]
globalThis.document = document

const load = name => import(`../.verification-dist/temporal/${name}.js`)
const { createCalendar } = await load('calendar')
const { createDatePicker } = await load('date-picker')
const { createRangeCalendar } = await load('range-calendar')
const { createDateRangePicker } = await load('date-range-picker')
const { createDateTimeRangePicker } = await load('date-time-range-picker')
const { createDateRangeField } = await load('date-range-field')
const { createWeekPicker } = await load('week-picker')
const { createWeekRangePicker } = await load('week-range-picker')
const { createMonthPicker } = await load('month-picker')

const date = (year, month, day) => ({ year, month, day })
const element = (tag = 'div', parent = document.body) => { const node = document.createElement(tag); parent.append(node); return node }
const host = () => { const trigger = element('button'), root = element(); return { trigger, root, grid: element('div', root), position: false } }
const press = (target, key) => { const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); target.dispatchEvent(event); return event }
const typeText = (input, text) => {
  input.value = text
  input.setSelectionRange(text.length, text.length)
  input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertText', bubbles: true }))
}
const cell = (picker, grid, value) => { const node = element('button', grid); picker.setCellAttributes(node, value); return node }
const highlighted = picker => formatDateValue(picker.getSnapshot().state.calendar?.highlighted ?? picker.getSnapshot().state.highlighted)
const withPicker = (picker, run) => { try { run(picker) } finally { picker.disconnect(); document.body.replaceChildren() } }

test('a calendar that is part of its page answers the keyboard', () => {
  for (const create of [createCalendar, createRangeCalendar]) {
    const { grid } = host()
    withPicker(create({ grid, defaultHighlightedValue: date(2026, 8, 12) }), picker => {
      assert.equal(press(grid, 'ArrowRight').defaultPrevented, true, create.name)
      assert.equal(highlighted(picker), '2026-08-13', create.name)
    })
  }
})

test('Left and Right follow the writing direction of the grid', () => {
  const calendarRoot = element()
  calendarRoot.style.direction = 'rtl'
  withPicker(createCalendar({ grid: calendarRoot, defaultHighlightedValue: date(2026, 8, 12) }), calendar => {
    press(calendarRoot, 'ArrowLeft')
    assert.equal(highlighted(calendar), '2026-08-13')
    press(calendarRoot, 'ArrowRight')
    assert.equal(highlighted(calendar), '2026-08-12')
  })
  const surface = host()
  surface.grid.style.direction = 'rtl'
  withPicker(createDatePicker({ ...surface, defaultOpen: true, defaultHighlightedValue: date(2026, 8, 12) }), picker => {
    press(surface.grid, 'ArrowLeft')
    assert.equal(highlighted(picker), '2026-08-13')
  })
})

test('a grid keeps one Tab entry when its highlighted period cannot be picked', () => {
  const surface = host()
  withPicker(createMonthPicker({ ...surface, defaultOpen: true, defaultHighlightedValue: date(2026, 1, 1), policies: { min: date(2026, 5, 1) } }), picker => {
    const node = cell(picker, surface.grid, date(2026, 1, 1))
    assert.equal(node.getAttribute('aria-disabled'), 'true')
    assert.equal(node.tabIndex, -1)
    assert.equal(surface.grid.tabIndex, 0)
  })
})

test('period cells of a disabled picker are disabled', () => {
  for (const create of [createWeekPicker, createMonthPicker, createWeekRangePicker]) {
    const surface = host()
    withPicker(create({ ...surface, defaultOpen: true, disabled: true, defaultHighlightedValue: date(2026, 8, 3) }), picker => {
      assert.equal(cell(picker, surface.grid, date(2026, 8, 3)).getAttribute('aria-disabled'), 'true', create.name)
    })
  }
})

test('a typed day stands for its week, also when the minimum falls inside that week', () => {
  const surface = host(), input = element('input'), changes = []
  withPicker(createWeekPicker({ ...surface, input, policies: { min: date(2026, 8, 12) }, onValueChange: value => changes.push(formatDateValue(value)) }), picker => {
    typeText(input, '2026-08-13')
    press(input, 'Enter')
    assert.deepEqual(changes, ['2026-08-10'])
    assert.equal(input.value, '2026-08-10')
    assert.equal(input.validationMessage, '')
    assert.equal(picker.prepareSubmission(), true)
  })
})

test('a read-only picker opens, browses and closes but keeps its value', () => {
  const surface = host(), changes = []
  withPicker(createDatePicker({ ...surface, readOnly: true, defaultValue: date(2026, 8, 12), onValueChange: value => changes.push(value) }), picker => {
    surface.trigger.click()
    assert.equal(picker.getSnapshot().state.open, true)
    press(surface.grid, 'ArrowRight')
    assert.equal(highlighted(picker), '2026-08-13')
    press(surface.grid, 'Enter')
    assert.deepEqual(changes, [])
    assert.equal(surface.grid.getAttribute('aria-readonly'), 'true')
    press(surface.grid, 'Escape')
    assert.equal(picker.getSnapshot().state.open, false)
  })
})

test('moving the view from outside the grid leaves the focus where it is', () => {
  const surface = host(), next = element('button', surface.root)
  withPicker(createDatePicker({ ...surface, defaultOpen: true, defaultHighlightedValue: date(2026, 8, 12) }), picker => {
    const first = cell(picker, surface.grid, date(2026, 8, 12)), later = cell(picker, surface.grid, date(2026, 9, 12))
    next.focus()
    picker.handleEvent('next-month')
    picker.setCellAttributes(first, date(2026, 8, 12)); picker.setCellAttributes(later, date(2026, 9, 12))
    assert.equal(document.activeElement, next)
  })
})

test('emptying one date of an optional date-time range empties the range, a required one stays', () => {
  const at = day => ({ date: date(2026, 8, day), time: { hour: 9, minute: 0, second: 0, millisecond: 0 } })
  for (const required of [false, true]) {
    const surface = host(), startDateInput = element('input'), endDateInput = element('input')
    withPicker(createDateTimeRangePicker({ ...surface, startDateInput, endDateInput, required, defaultValue: { start: at(3), end: at(5) } }), picker => {
      typeText(startDateInput, '')
      press(startDateInput, 'Enter')
      assert.equal(picker.getSnapshot().state.value === null, !required, `required ${required}`)
    })
  }
})

test('a hidden input carries the picked value without becoming a field', () => {
  const surface = host(), input = element('input')
  input.type = 'hidden'
  withPicker(createDatePicker({ ...surface, input, defaultOpen: true }), picker => {
    picker.handleEvent({ type: 'select', value: date(2026, 8, 12) })
    assert.equal(input.value, '2026-08-12')
    assert.equal(input.getAttribute('role'), null)
  })
})

test('a calendar whose policies throw leaves no listener behind', () => {
  const root = element(), live = new Set()
  const add = root.addEventListener.bind(root), remove = root.removeEventListener.bind(root)
  root.addEventListener = (type, listener, options) => { live.add(listener); add(type, listener, options) }
  root.removeEventListener = (type, listener, options) => { live.delete(listener); remove(type, listener, options) }
  assert.throws(() => createCalendar({ grid: root, referenceDate: date(2026, 1, 1), policies: { unavailable: () => { throw new Error('policy failed') } } }))
  assert.equal(live.size, 0)
  root.remove()
})

test('Escape in a range field takes back the text and its error', () => {
  const startInput = element('input'), endInput = element('input')
  withPicker(createDateRangeField({ startInput, endInput, defaultValue: { start: date(2026, 8, 1), end: date(2026, 8, 5) } }), () => {
    typeText(startInput, '2026-02-31')
    press(startInput, 'Enter')
    assert.notEqual(startInput.validationMessage, '')
    press(startInput, 'Escape')
    assert.equal(startInput.value, '2026-08-01')
    assert.equal(startInput.validationMessage, '')
  })
})

test('a range field commits drafts for submission and refuses half a range', () => {
  const startInput = element('input'), endInput = element('input')
  startInput.name = 'start'; endInput.name = 'end'
  withPicker(createDateRangeField({ startInput, endInput }), field => {
    typeText(startInput, '2026-08-01')
    assert.equal(field.prepareSubmission(), false)
    typeText(endInput, '2026-08-05')
    assert.equal(field.prepareSubmission(), true)
    const { value } = field.getSnapshot().state
    assert.deepEqual([value.start, value.end].map(formatDateValue), ['2026-08-01', '2026-08-05'])
  })
})

test('a picker surface tells assistive technology what it is', () => {
  const surface = host()
  withPicker(createDateRangePicker({ ...surface, defaultOpen: true, label: 'Delivery' }), () => {
    assert.equal(surface.root.getAttribute('aria-label'), 'Delivery')
    assert.equal(surface.grid.getAttribute('aria-multiselectable'), 'true')
  })
  const named = host()
  named.root.setAttribute('aria-label', 'Chosen by the author')
  withPicker(createDatePicker({ ...named, defaultOpen: true, label: 'Delivery' }), () => {
    assert.equal(named.root.getAttribute('aria-label'), 'Chosen by the author')
    assert.equal(named.grid.getAttribute('aria-multiselectable'), null)
  })
})
