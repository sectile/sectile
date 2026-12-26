import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { YearPickerCellValue, YearPickerValue } from '@sectile/temporal/year-picker'
import {
  createYearRangeCalendarController as createPortableYearRangeCalendarController,
  createYearRangePickerController as createPortableYearRangePickerController,
  type YearRangeCalendarController as PortableYearRangeCalendarController,
  type YearRangePickerController as PortableYearRangePickerController,
  type YearRangePickerEvent,
} from '@sectile/temporal/year-range-picker'
import type { DateRangePickerConfiguration, DateRangePickerControlledValues, DateRangePickerControllerOptions, DateRangePickerOptions } from './date-range-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeRangePicker, createRangePicker, type RangePicker, type RangePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RangeCalendarConfiguration, RangeCalendarControllerOptions } from './range-calendar.js'

export type { YearPickerCellValue } from '@sectile/temporal/year-picker'
export type { YearRangePickerEvent, YearRangePickerValue } from '@sectile/temporal/year-range-picker'

export type YearRangePickerConfiguration = DateRangePickerConfiguration
export type YearRangePickerControlledValues = DateRangePickerControlledValues
export type YearRangePickerControllerOptions = DateRangePickerControllerOptions
/** A picker of a range of years, before it has elements. The two ends of its value are the first days of years. */
export interface YearRangePickerController extends RangePicker<PortableYearRangePickerController<CalendarKeyInput>> {}

export type YearRangePickerConnectionOptions = PickerConnectionOptions<YearRangePickerController>
export type YearRangePickerOptions = DateRangePickerOptions
export type YearRangePickerConnection = RangePickerConnection<YearRangePickerEvent, YearPickerCellValue | YearPickerValue>

export function createYearRangePickerController(options: YearRangePickerControllerOptions): DOMTemporalResult<YearRangePickerController> {
  return createRangePicker(options, createPortableYearRangePickerController<CalendarKeyInput>)
}

/** Connects a year range picker to the elements of its popup. Its text fields are connected with `connectDateRangeField`. */
export function connectYearRangePicker(options: YearRangePickerConnectionOptions): YearRangePickerConnection { return connectPickerPopup(options) }

export function createYearRangePicker(options: YearRangePickerOptions): FacadeConnection<YearRangePickerConnection & PickerSubmission> {
  return unwrap(tryCreateYearRangePicker(options))
}

export function tryCreateYearRangePicker(options: YearRangePickerOptions): DOMTemporalResult<FacadeConnection<YearRangePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: YearRangePickerOptions) => connectWholeRangePicker<YearRangePickerEvent, YearRangePickerController>(given, createYearRangePickerController))
}

/** A calendar for a range of years that is part of its page, for `connectCalendar`. */
export interface YearRangeCalendarController extends PageCalendar<PortableYearRangeCalendarController<CalendarKeyInput>, RangeCalendarConfiguration> {}

export function createYearRangeCalendarController(options: RangeCalendarControllerOptions): DOMTemporalResult<YearRangeCalendarController> {
  return createPageCalendar(options, createPortableYearRangeCalendarController<CalendarKeyInput>, true)
}
