import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createCalendarYear } from '@sectile/temporal/calendar'
import type { MonthPickerCellValue, MonthPickerValue } from '@sectile/temporal/month-picker'
import {
  createMonthRangeCalendarController as createPortableMonthRangeCalendarController,
  createMonthRangePickerController as createPortableMonthRangePickerController,
  type MonthRangeCalendarController as PortableMonthRangeCalendarController,
  type MonthRangePickerController as PortableMonthRangePickerController,
  type MonthRangePickerEvent,
} from '@sectile/temporal/month-range-picker'
import type { DateRangePickerConfiguration, DateRangePickerControlledValues, DateRangePickerControllerOptions, DateRangePickerOptions } from './date-range-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeRangePicker, createRangePicker, type RangePicker, type RangePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'
import type { RangeCalendarConfiguration, RangeCalendarControllerOptions } from './range-calendar.js'

export type { MonthPickerCellValue } from '@sectile/temporal/month-picker'
export type { MonthRangePickerEvent, MonthRangePickerValue } from '@sectile/temporal/month-range-picker'

export type MonthRangePickerConfiguration = DateRangePickerConfiguration
export type MonthRangePickerControlledValues = DateRangePickerControlledValues
export type MonthRangePickerControllerOptions = DateRangePickerControllerOptions
/** A picker of a range of months, before it has elements. The two ends of its value are the first days of months. */
export interface MonthRangePickerController extends RangePicker<PortableMonthRangePickerController<CalendarKeyInput>> {}

export type MonthRangePickerConnectionOptions = PickerConnectionOptions<MonthRangePickerController>
export type MonthRangePickerOptions = DateRangePickerOptions
export type MonthRangePickerConnection = RangePickerConnection<MonthRangePickerEvent, MonthPickerCellValue | MonthPickerValue>

export function createMonthRangePickerController(options: MonthRangePickerControllerOptions): DOMTemporalResult<MonthRangePickerController> {
  return createRangePicker(options, createPortableMonthRangePickerController<CalendarKeyInput>)
}

/** Connects a month range picker to the elements of its popup. Its text fields are connected with `connectDateRangeField`. */
export function connectMonthRangePicker(options: MonthRangePickerConnectionOptions): MonthRangePickerConnection { return connectPickerPopup(options) }

export function createMonthRangePicker(options: MonthRangePickerOptions): FacadeConnection<MonthRangePickerConnection & PickerSubmission> {
  return unwrap(tryCreateMonthRangePicker(options))
}

export function tryCreateMonthRangePicker(options: MonthRangePickerOptions): DOMTemporalResult<FacadeConnection<MonthRangePickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: MonthRangePickerOptions) => connectWholeRangePicker<MonthRangePickerEvent, MonthRangePickerController>(given, createMonthRangePickerController))
}

/** A calendar for a range of months that is part of its page, for `connectCalendar`. */
export interface MonthRangeCalendarController extends PageCalendar<PortableMonthRangeCalendarController<CalendarKeyInput>, RangeCalendarConfiguration> {}

export function createMonthRangeCalendarController(options: RangeCalendarControllerOptions): DOMTemporalResult<MonthRangeCalendarController> {
  return createPageCalendar(options, createPortableMonthRangeCalendarController<CalendarKeyInput>, true)
}

export function createMonthRangePickerYear(year: number): ReturnType<typeof createCalendarYear> { return createCalendarYear(year) }
