import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateTimeRangePickerController,
  type DateTimeRangePickerConfiguration as PortableDateTimeRangePickerConfiguration,
  type DateTimeRangePickerControlledValues,
  type DateTimeRangePickerControllerOptions,
  type DateTimeRangePickerEvent,
  type DateTimeRangePickerState,
} from '@sectile/temporal/date-time-range-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'
import { steppedTime } from './internal/time-step.js'

export type { DateTimeRangePickerControlledValues } from '@sectile/temporal/date-time-range-picker'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimeRangePickerConfiguration extends PortableDateTimeRangePickerConfiguration, RequiredConfiguration {}

export interface DateTimeRangePickerOptions
  extends DateTimeRangePickerConfiguration, Omit<DateTimeRangePickerControllerOptions, keyof PortableDateTimeRangePickerConfiguration> {
  readonly onUpdate?: () => void
}

export type DateTimeRangePickerValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onValueChange']>
export type DateTimeRangePickerHighlightedValueChangeHandler = NonNullable<DateTimeRangePickerOptions['onHighlightedValueChange']>
export type DateTimeRangePickerOpenChangeHandler = NonNullable<DateTimeRangePickerOptions['onOpenChange']>
export type DateTimeRangePickerUpdateHandler = NonNullable<DateTimeRangePickerOptions['onUpdate']>

export interface DateTimeRangePickerConnection
  extends TerminalCalendarConnection<
    DateTimeRangePickerState, DateTimeRangePickerEvent, DateTimeRangePickerConfiguration, DateTimeRangePickerControlledValues
  > {}

export function createDateTimeRangePicker(options: DateTimeRangePickerOptions = {}): FacadeConnection<DateTimeRangePickerConnection> {
  return unwrap(tryCreateDateTimeRangePicker(options))
}

export function tryCreateDateTimeRangePicker(options: DateTimeRangePickerOptions = {}): TerminalTemporalResult<FacadeConnection<DateTimeRangePickerConnection>> {
  return createTerminalCalendar(options, createDateTimeRangePickerController<TerminalKeyboardInput>, (input, state, { policies }) => {
    // With Shift the keys change the time of the end.
    const endpoint = input.shiftKey === true ? 'end' : 'start'
    const value = steppedTime(input, state[`${endpoint}Time`], policies?.[`${endpoint}Time`])
    return value && { type: `set-${endpoint}-time`, value }
  })
}
