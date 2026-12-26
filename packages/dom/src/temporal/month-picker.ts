import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import { createCalendarYear } from '@sectile/temporal/calendar'
import {
  createMonthCalendarController as createPortableMonthCalendarController,
  createMonthPickerController as createPortableMonthPickerController,
  type MonthCalendarController as PortableMonthCalendarController,
  type MonthPickerCellValue,
  type MonthPickerController as PortableMonthPickerController,
  type MonthPickerEvent,
  type MonthPickerValue,
} from '@sectile/temporal/month-picker'
import type { CalendarConfiguration, CalendarControllerOptions } from './calendar.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerControllerOptions, DatePickerOptions } from './date-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeSinglePicker, createSinglePicker, type SinglePicker, type SinglePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type { MonthPickerCellValue, MonthPickerEvent, MonthPickerValue } from '@sectile/temporal/month-picker'

export type MonthPickerConfiguration = DatePickerConfiguration
export type MonthPickerControlledValues = DatePickerControlledValues
export type MonthPickerControllerOptions = DatePickerControllerOptions
/** A picker of a month, before it has elements. Its value is the first day of the month. */
export interface MonthPickerController extends SinglePicker<PortableMonthPickerController<CalendarKeyInput>> {}

export type MonthPickerConnectionOptions = PickerConnectionOptions<MonthPickerController>
export type MonthPickerOptions = DatePickerOptions
export type MonthPickerConnection = SinglePickerConnection<MonthPickerEvent, MonthPickerCellValue | MonthPickerValue>

export function createMonthPickerController(options: MonthPickerControllerOptions): DOMTemporalResult<MonthPickerController> {
  return createSinglePicker(options, createPortableMonthPickerController<CalendarKeyInput>)
}

/** Connects a month picker to the elements of its popup. Its text field is connected with `connectDateField`. */
export function connectMonthPicker(options: MonthPickerConnectionOptions): MonthPickerConnection { return connectPickerPopup(options) }

export function createMonthPicker(options: MonthPickerOptions): FacadeConnection<MonthPickerConnection & PickerSubmission> {
  return unwrap(tryCreateMonthPicker(options))
}

export function tryCreateMonthPicker(options: MonthPickerOptions): DOMTemporalResult<FacadeConnection<MonthPickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: MonthPickerOptions) => connectWholeSinglePicker<MonthPickerEvent, MonthPickerController>(given, createMonthPickerController))
}

/** A calendar of months that is part of its page, for `connectCalendar`. */
export interface MonthCalendarController extends PageCalendar<PortableMonthCalendarController<CalendarKeyInput>, CalendarConfiguration> {}

export function createMonthCalendarController(options: CalendarControllerOptions): DOMTemporalResult<MonthCalendarController> {
  return createPageCalendar(options, createPortableMonthCalendarController<CalendarKeyInput>)
}

export function createMonthPickerYear(year: number): ReturnType<typeof createCalendarYear> { return createCalendarYear(year) }
