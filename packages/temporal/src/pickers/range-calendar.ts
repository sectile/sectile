import type { TemporalResult } from '../error.js'
import { createUnitRangeCalendarController, type UnitCalendarOptions, type UnitRangeCalendarController } from '../internal/date-picker-controller.js'
import type { CalendarHost, CalendarValues } from '../internal/picker-controller.js'
import type { DateRange } from '../values/date.js'
import type { DateRangePickerEvent } from './date-range-picker.js'

export {
  createCalendarMonth as createRangeCalendarMonth,
  tryCreateCalendarMonth as tryCreateRangeCalendarMonth,
} from '../calendar.js'
export {
  applyDateRangePickerEvent as applyRangeCalendarEvent,
  createDateRangePickerState as createRangeCalendarState,
  tryCreateDateRangePickerState as tryCreateRangeCalendarState,
} from './date-range-picker.js'
export type {
  DateRangePickerEvent as RangeCalendarEvent,
  DateRangePickerState as RangeCalendarState,
  DateRangePickerStateInput as RangeCalendarStateInput,
  DateRangePickerUpdate as RangeCalendarUpdate,
} from './date-range-picker.js'

/** What the owner holds now. Each value is given exactly when the calendar was created with it. */
export type RangeCalendarControlledValues = CalendarValues<DateRange>
export type RangeCalendarControllerOptions = UnitCalendarOptions<DateRange>
/** A calendar for a range of days without a screen. */
export type RangeCalendarController<Input> = UnitRangeCalendarController<DateRangePickerEvent, Input>

export function createRangeCalendarController<Input>(
  options: RangeCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<RangeCalendarController<Input>> {
  return createUnitRangeCalendarController('day', options, host)
}
