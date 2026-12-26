import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createYearCalendarController as createPortableYearCalendarController,
  createYearPickerController as createPortableYearPickerController,
  type YearCalendarController as PortableYearCalendarController,
  type YearPickerCellValue,
  type YearPickerController as PortableYearPickerController,
  type YearPickerEvent,
  type YearPickerValue,
} from '@sectile/temporal/year-picker'
import type { CalendarConfiguration, CalendarControllerOptions } from './calendar.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerControllerOptions, DatePickerOptions } from './date-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeSinglePicker, createSinglePicker, type SinglePicker, type SinglePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type { YearPickerCellValue, YearPickerEvent, YearPickerValue } from '@sectile/temporal/year-picker'

export type YearPickerConfiguration = DatePickerConfiguration
export type YearPickerControlledValues = DatePickerControlledValues
export type YearPickerControllerOptions = DatePickerControllerOptions
/** A picker of a year, before it has elements. Its value is the first day of the year. */
export interface YearPickerController extends SinglePicker<PortableYearPickerController<CalendarKeyInput>> {}

export type YearPickerConnectionOptions = PickerConnectionOptions<YearPickerController>
export type YearPickerOptions = DatePickerOptions
export type YearPickerConnection = SinglePickerConnection<YearPickerEvent, YearPickerCellValue | YearPickerValue>

export function createYearPickerController(options: YearPickerControllerOptions): DOMTemporalResult<YearPickerController> {
  return createSinglePicker(options, createPortableYearPickerController<CalendarKeyInput>)
}

/** Connects a year picker to the elements of its popup. Its text field is connected with `connectDateField`. */
export function connectYearPicker(options: YearPickerConnectionOptions): YearPickerConnection { return connectPickerPopup(options) }

export function createYearPicker(options: YearPickerOptions): FacadeConnection<YearPickerConnection & PickerSubmission> {
  return unwrap(tryCreateYearPicker(options))
}

export function tryCreateYearPicker(options: YearPickerOptions): DOMTemporalResult<FacadeConnection<YearPickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: YearPickerOptions) => connectWholeSinglePicker<YearPickerEvent, YearPickerController>(given, createYearPickerController))
}

/** A calendar of years that is part of its page, for `connectCalendar`. */
export interface YearCalendarController extends PageCalendar<PortableYearCalendarController<CalendarKeyInput>, CalendarConfiguration> {}

export function createYearCalendarController(options: CalendarControllerOptions): DOMTemporalResult<YearCalendarController> {
  return createPageCalendar(options, createPortableYearCalendarController<CalendarKeyInput>)
}
