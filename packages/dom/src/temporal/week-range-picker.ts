import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createWeekRangeCalendarController as createPortableWeekRangeCalendarController,
  createWeekRangePickerController as createPortableWeekRangePickerController,
  type WeekRangeCalendarController as PortableWeekRangeCalendarController,
  type WeekRangePickerController as PortableWeekRangePickerController,
  type WeekRangePickerEvent,
} from '@sectile/temporal/week-range-picker'
import type { DateRangePickerConfiguration, DateRangePickerControlledValues, DateRangePickerControllerOptions, DateRangePickerOptions } from './date-range-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeRangePicker, createRangePicker, type RangePicker, type RangePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RangeCalendarConfiguration, RangeCalendarControllerOptions } from './range-calendar.js'

export type { WeekRangePickerEvent, WeekRangePickerValue } from '@sectile/temporal/week-range-picker'

export type WeekRangePickerConfiguration = DateRangePickerConfiguration
export type WeekRangePickerControlledValues = DateRangePickerControlledValues
export type WeekRangePickerControllerOptions = DateRangePickerControllerOptions
/** A picker of a range of weeks, before it has elements. The two ends of its value are the first days of weeks. */
export interface WeekRangePickerController extends RangePicker<PortableWeekRangePickerController<CalendarKeyInput>> {}

export type WeekRangePickerConnectionOptions = PickerConnectionOptions<WeekRangePickerController>
export type WeekRangePickerOptions = DateRangePickerOptions
export type WeekRangePickerConnection = RangePickerConnection<WeekRangePickerEvent>

export function createWeekRangePickerController(options: WeekRangePickerControllerOptions): DOMTemporalResult<WeekRangePickerController> {
  return createRangePicker(options, createPortableWeekRangePickerController<CalendarKeyInput>)
}

/** Connects a week range picker to the elements of its popup. Its text fields are connected with `connectDateRangeField`. */
export function connectWeekRangePicker(options: WeekRangePickerConnectionOptions): WeekRangePickerConnection { return connectPickerPopup(options) }

/** A day-grid range picker whose ends are the first days of weeks; the last week is included whole. */
export function createWeekRangePicker(options: WeekRangePickerOptions): FacadeConnection<WeekRangePickerConnection & PickerSubmission> {
  return unwrap(tryCreateWeekRangePicker(options))
}

export function tryCreateWeekRangePicker(options: WeekRangePickerOptions): DOMTemporalResult<FacadeConnection<WeekRangePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: WeekRangePickerOptions) => connectWholeRangePicker<WeekRangePickerEvent, WeekRangePickerController>(given, createWeekRangePickerController))
}

/** A calendar for a range of weeks that is part of its page, for `connectCalendar`. */
export interface WeekRangeCalendarController extends PageCalendar<PortableWeekRangeCalendarController<CalendarKeyInput>, RangeCalendarConfiguration> {}

export function createWeekRangeCalendarController(options: RangeCalendarControllerOptions): DOMTemporalResult<WeekRangeCalendarController> {
  return createPageCalendar(options, createPortableWeekRangeCalendarController<CalendarKeyInput>, true)
}
