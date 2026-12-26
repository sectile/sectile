import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateTimeFieldController,
  type DateTimeFieldConfiguration as PortableDateTimeFieldConfiguration,
  type DateTimeFieldControlledValues,
  type DateTimeFieldControllerOptions,
  type DateTimeFieldEvent,
  type DateTimeFieldState,
  type DateTimeValue,
} from '@sectile/temporal/date-time-field'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import { createSegmentField, type TerminalSegmentConnection } from './internal/segment-field.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { DateTimeFieldControlledValues } from '@sectile/temporal/date-time-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateTimeFieldConfiguration extends PortableDateTimeFieldConfiguration, RequiredConfiguration {}

export interface DateTimeFieldOptions extends DateTimeFieldConfiguration, Omit<DateTimeFieldControllerOptions, keyof PortableDateTimeFieldConfiguration> {
  readonly onUpdate?: () => void
}

export type DateTimeFieldValueChangeHandler = NonNullable<DateTimeFieldOptions['onValueChange']>
export type DateTimeFieldInputStateChangeHandler = NonNullable<DateTimeFieldOptions['onInputStateChange']>
export type DateTimeFieldUpdateHandler = NonNullable<DateTimeFieldOptions['onUpdate']>

export interface DateTimeFieldConnection
  extends TerminalSegmentConnection<
    DateTimeValue, DateTimeFieldEvent, DateTimeFieldState, DateTimeFieldConfiguration, DateTimeFieldControlledValues
  > {}

export function createDateTimeField(options: DateTimeFieldOptions = {}): FacadeConnection<DateTimeFieldConnection> {
  return unwrap(tryCreateDateTimeField(options))
}

export function tryCreateDateTimeField(options: DateTimeFieldOptions = {}): TerminalTemporalResult<FacadeConnection<DateTimeFieldConnection>> {
  return createSegmentField(options, createDateTimeFieldController<TerminalKeyboardInput>)
}
