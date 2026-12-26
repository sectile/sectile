import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createWeekCalendarController as createPortableWeekCalendarController,
  createWeekPickerController as createPortableWeekPickerController,
  type WeekCalendarController as PortableWeekCalendarController,
  type WeekPickerController as PortableWeekPickerController,
  type WeekPickerEvent,
} from '@sectile/temporal/week-picker'
import type { CalendarConfiguration, CalendarControllerOptions } from './calendar.js'
import type { DatePickerConfiguration, DatePickerControlledValues, DatePickerControllerOptions, DatePickerOptions } from './date-picker.js'
import { createPageCalendar, type CalendarKeyInput, type PageCalendar } from './internal/calendar-grid.js'
import { connectWholeSinglePicker, createSinglePicker, type SinglePicker, type SinglePickerConnection } from './internal/date-pickers.js'
import type { PickerSubmission } from './internal/picker-fields.js'
import { connectPickerPopup, type PickerConnectionOptions } from './internal/picker-popup.js'
import { createDOMTemporalFacadeConnection, type DOMTemporalResult } from './internal/temporal.result.js'

export type { WeekPickerEvent, WeekPickerValue } from '@sectile/temporal/week-picker'

export type WeekPickerConfiguration = DatePickerConfiguration
export type WeekPickerControlledValues = DatePickerControlledValues
export type WeekPickerControllerOptions = DatePickerControllerOptions
/** A picker of a week, before it has elements. Its value is the first day of the week. */
export interface WeekPickerController extends SinglePicker<PortableWeekPickerController<CalendarKeyInput>> {}

export type WeekPickerConnectionOptions = PickerConnectionOptions<WeekPickerController>
export type WeekPickerOptions = DatePickerOptions
export type WeekPickerConnection = SinglePickerConnection<WeekPickerEvent>

export function createWeekPickerController(options: WeekPickerControllerOptions): DOMTemporalResult<WeekPickerController> {
  return createSinglePicker(options, createPortableWeekPickerController<CalendarKeyInput>, true)
}

/** Connects a week picker to the elements of its popup. Its text field is connected with `connectDateField`. */
export function connectWeekPicker(options: WeekPickerConnectionOptions): WeekPickerConnection { return connectPickerPopup(options) }

/** A day-grid picker whose value is the first day of a week; every cell of the selected week is selected. */
export function createWeekPicker(options: WeekPickerOptions): FacadeConnection<WeekPickerConnection & PickerSubmission> {
  return unwrap(tryCreateWeekPicker(options))
}

export function tryCreateWeekPicker(options: WeekPickerOptions): DOMTemporalResult<FacadeConnection<WeekPickerConnection & PickerSubmission>> {
  return createDOMTemporalFacadeConnection(options, (given: WeekPickerOptions) => connectWholeSinglePicker<WeekPickerEvent, WeekPickerController>(given, createWeekPickerController))
}

/** A calendar for weeks that is part of its page, for `connectCalendar`. Every cell of the selected week is selected. */
export interface WeekCalendarController extends PageCalendar<PortableWeekCalendarController<CalendarKeyInput>, CalendarConfiguration> {}

export function createWeekCalendarController(options: CalendarControllerOptions): DOMTemporalResult<WeekCalendarController> {
  return createPageCalendar(options, createPortableWeekCalendarController<CalendarKeyInput>, true)
}
