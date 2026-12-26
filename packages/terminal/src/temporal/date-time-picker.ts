import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateTimePickerController,
  type DateTimePickerConfiguration as PortableDateTimePickerConfiguration,
  type DateTimePickerControlledValues,
  type DateTimePickerControllerOptions,
  type DateTimePickerEvent,
  type DateTimePickerState,
} from '@sectile/temporal/date-time-picker'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { createTerminalCalendar, type TerminalCalendarConnection } from './internal/calendar-control.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'
import { steppedTime } from './internal/time-step.js'

export type { DateTimePickerControlledValues } from '@sectile/temporal/date-time-picker'

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimePickerConfiguration extends PortableDateTimePickerConfiguration, RequiredConfiguration {}

export interface DateTimePickerOptions
  extends DateTimePickerConfiguration, Omit<DateTimePickerControllerOptions, keyof PortableDateTimePickerConfiguration> {
  readonly onUpdate?: () => void
}

export type DateTimePickerValueChangeHandler = NonNullable<DateTimePickerOptions['onValueChange']>
export type DateTimePickerHighlightedValueChangeHandler = NonNullable<DateTimePickerOptions['onHighlightedValueChange']>
export type DateTimePickerOpenChangeHandler = NonNullable<DateTimePickerOptions['onOpenChange']>
export type DateTimePickerUpdateHandler = NonNullable<DateTimePickerOptions['onUpdate']>

export interface DateTimePickerConnection
  extends TerminalCalendarConnection<DateTimePickerState, DateTimePickerEvent, DateTimePickerConfiguration, DateTimePickerControlledValues> {}

export function createDateTimePicker(options: DateTimePickerOptions = {}): FacadeConnection<DateTimePickerConnection> {
  return unwrap(tryCreateDateTimePicker(options))
}

export function tryCreateDateTimePicker(options: DateTimePickerOptions = {}): TerminalTemporalResult<FacadeConnection<DateTimePickerConnection>> {
  return createTerminalCalendar(options, createDateTimePickerController<TerminalKeyboardInput>, (input, { time }, { policies }) => {
    const value = steppedTime(input, time, policies?.time)
    return value && { type: 'set-time', value }
  })
}
