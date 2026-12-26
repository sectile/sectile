import {
  applyCalendarEvent,
  createCalendarController,
  createCalendarState,
  findCalendarPeriodTarget,
  type CalendarEvent,
  type CalendarHost,
} from '@sectile/temporal/calendar'
import { createDatePickerController, type PickerHost } from '@sectile/temporal/date-picker'
import { createDateRangePickerController } from '@sectile/temporal/date-range-picker'
import { createDateTimePickerController } from '@sectile/temporal/date-time-picker'

const state = createCalendarState({ highlighted: { year: 2026, month: 5, day: 10 } })
findCalendarPeriodTarget(state, 'month', 1, { maxScan: 12 })
const event = { type: 'browse-period', unit: 'week', direction: -1 } satisfies CalendarEvent
applyCalendarEvent(state, event)

// @ts-expect-error Period browsing accepts exactly one direction.
findCalendarPeriodTarget(state, 'month', 0)

const day = { year: 2026, month: 5, day: 10 }
const host: CalendarHost<string> = {
  toKey: (key) => key === 'ArrowLeft' ? 'left' : key === 'Escape' ? 'close' : null,
  unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'Unknown input.' }),
}
const calendar = createCalendarController({ value: day, onHighlightedValueChange: next => { next.day satisfies number } }, host)
if (calendar.ok) {
  calendar.value.handleKeyboardInput('ArrowLeft')
  calendar.value.readCell(day, 'month').available satisfies boolean
  calendar.value.reset({ value: null, referenceDate: day })
  // @ts-expect-error A calendar is part of its page and has no open state.
  calendar.value.syncControlledValues({ value: day, open: true })
}
// @ts-expect-error A host names a key of the calendar, not one of the keyboard.
const forged: CalendarHost<string> = { ...host, toKey: () => 'ArrowLeft' }
void forged

const pickerHost: PickerHost<string> = { ...host, toFieldEvent: (key) => key === 'Enter' ? 'commit' : null }
const picker = createDatePickerController({ defaultValue: day, onOpenChange: open => { open satisfies boolean } }, pickerHost)
if (picker.ok) {
  picker.value.fields.date.handleKeyboardInput('Enter')
  picker.value.preview({ type: 'select', value: day })
  picker.value.configure({ policies: { required: true } }, { open: true })
}
const range = createDateRangePickerController({ defaultValue: { start: day, end: day } }, pickerHost)
if (range.ok) range.value.fields.range.fields.start.getValueText() satisfies string
const moment = createDateTimePickerController({ referenceDate: day }, pickerHost)
if (moment.ok) moment.value.fields.time.getSnapshot().state.value?.hour satisfies number | undefined
// @ts-expect-error A picker of a date takes no time.
createDatePickerController({ defaultValue: { date: day, time: { hour: 1, minute: 0, second: 0, millisecond: 0 } } }, pickerHost)
