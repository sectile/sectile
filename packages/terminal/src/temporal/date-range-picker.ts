import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { DatePickerConfiguration as PortableDatePickerConfiguration } from '@sectile/temporal/date-picker'
import {
  createDateRangePickerController,
  type DateRangePickerControlledValues,
  type DateRangePickerControllerOptions,
  type DateRangePickerEvent,
  type DateRangePickerState,
} from '@sectile/temporal/date-range-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { DatePickerConfiguration } from './date-picker.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { DateRangePickerControlledValues } from '@sectile/temporal/date-range-picker'

export interface DateRangePickerOptions extends DatePickerConfiguration, Omit<DateRangePickerControllerOptions, keyof PortableDatePickerConfiguration> {
  readonly onUpdate?: () => void
}

export type DateRangePickerValueChangeHandler = NonNullable<DateRangePickerOptions['onValueChange']>
export type DateRangePickerHighlightedValueChangeHandler = NonNullable<DateRangePickerOptions['onHighlightedValueChange']>
export type DateRangePickerOpenChangeHandler = NonNullable<DateRangePickerOptions['onOpenChange']>
export type DateRangePickerUpdateHandler = NonNullable<DateRangePickerOptions['onUpdate']>

export interface DateRangePickerConnection
  extends TerminalCalendarConnection<DateRangePickerState, DateRangePickerEvent, DatePickerConfiguration, DateRangePickerControlledValues> {}

export function createDateRangePicker(options: DateRangePickerOptions = {}): FacadeConnection<DateRangePickerConnection> {
  return unwrap(tryCreateDateRangePicker(options))
}

export function tryCreateDateRangePicker(options: DateRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<DateRangePickerConnection>> {
  return createTerminalCalendar(options, createDateRangePickerController<TerminalKeyboardInput>)
}
