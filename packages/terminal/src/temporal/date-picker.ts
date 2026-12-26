import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDatePickerController,
  type DatePickerConfiguration as PortableDatePickerConfiguration,
  type DatePickerControlledValues,
  type DatePickerControllerOptions,
  type DatePickerEvent,
  type DatePickerState,
} from '@sectile/temporal/date-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { CalendarConfiguration } from './calendar.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { DatePickerControlledValues } from '@sectile/temporal/date-picker'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export type DatePickerConfiguration = CalendarConfiguration

export interface DatePickerOptions extends DatePickerConfiguration, Omit<DatePickerControllerOptions, keyof PortableDatePickerConfiguration> {
  readonly onUpdate?: () => void
}

export type DatePickerValueChangeHandler = NonNullable<DatePickerOptions['onValueChange']>
export type DatePickerHighlightedValueChangeHandler = NonNullable<DatePickerOptions['onHighlightedValueChange']>
export type DatePickerOpenChangeHandler = NonNullable<DatePickerOptions['onOpenChange']>
export type DatePickerUpdateHandler = NonNullable<DatePickerOptions['onUpdate']>

export interface DatePickerConnection
  extends TerminalCalendarConnection<DatePickerState, DatePickerEvent, DatePickerConfiguration, DatePickerControlledValues> {}

export function createDatePicker(options: DatePickerOptions = {}): FacadeConnection<DatePickerConnection> { return unwrap(tryCreateDatePicker(options)) }

export function tryCreateDatePicker(options: DatePickerOptions = {}): TerminalTemporalResult<FacadeConnection<DatePickerConnection>> {
  return createTerminalCalendar(options, createDatePickerController<TerminalKeyboardInput>)
}
