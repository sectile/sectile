import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { DateValue } from '@sectile/temporal/date-field'
import {
  createDateRangeFieldController,
  type DateRangeFieldCommand,
  type DateRangeFieldConfiguration as PortableDateRangeFieldConfiguration,
  type DateRangeFieldControlledValues,
  type DateRangeFieldControllerOptions,
  type DateRangeFieldEvent,
  type DateRangeFieldState,
} from '@sectile/temporal/date-range-field'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import { createRangeField, type TerminalRangeConnection } from './internal/segment-field.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { DateRangeFieldControlledValues } from '@sectile/temporal/date-range-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateRangeFieldConfiguration extends PortableDateRangeFieldConfiguration, RequiredConfiguration {}

export interface DateRangeFieldOptions
  extends DateRangeFieldConfiguration, Omit<DateRangeFieldControllerOptions, keyof PortableDateRangeFieldConfiguration> {
  readonly onUpdate?: () => void
}

export type DateRangeFieldValueChangeHandler = NonNullable<DateRangeFieldOptions['onValueChange']>
export type DateRangeFieldStartInputStateChangeHandler = NonNullable<DateRangeFieldOptions['onStartInputStateChange']>
export type DateRangeFieldEndInputStateChangeHandler = NonNullable<DateRangeFieldOptions['onEndInputStateChange']>
export type DateRangeFieldUpdateHandler = NonNullable<DateRangeFieldOptions['onUpdate']>

export interface DateRangeFieldConnection
  extends TerminalRangeConnection<
    DateValue, DateRangeFieldEvent, DateRangeFieldState, DateRangeFieldConfiguration, DateRangeFieldControlledValues
  > {}

export function createDateRangeField(options: DateRangeFieldOptions = {}): FacadeConnection<DateRangeFieldConnection> {
  return unwrap(tryCreateDateRangeField(options))
}

export function tryCreateDateRangeField(options: DateRangeFieldOptions = {}): TerminalTemporalResult<FacadeConnection<DateRangeFieldConnection>> {
  return createRangeField(options, createDateRangeFieldController<TerminalKeyboardInput, DateRangeFieldCommand>)
}
