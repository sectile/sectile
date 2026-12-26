import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { TimeValue } from '@sectile/temporal/time-field'
import {
  createTimeRangeFieldController,
  type TimeRangeFieldCommand,
  type TimeRangeFieldConfiguration as PortableTimeRangeFieldConfiguration,
  type TimeRangeFieldControlledValues,
  type TimeRangeFieldControllerOptions,
  type TimeRangeFieldEvent,
  type TimeRangeFieldState,
} from '@sectile/temporal/time-range-field'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import { createRangeField, type TerminalRangeConnection } from './internal/segment-field.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { TimeRangeFieldControlledValues } from '@sectile/temporal/time-range-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeRangeFieldConfiguration extends PortableTimeRangeFieldConfiguration, RequiredConfiguration {}

export interface TimeRangeFieldOptions
  extends TimeRangeFieldConfiguration, Omit<TimeRangeFieldControllerOptions, keyof PortableTimeRangeFieldConfiguration> {
  readonly onUpdate?: () => void
}

export type TimeRangeFieldValueChangeHandler = NonNullable<TimeRangeFieldOptions['onValueChange']>
export type TimeRangeFieldStartInputStateChangeHandler = NonNullable<TimeRangeFieldOptions['onStartInputStateChange']>
export type TimeRangeFieldEndInputStateChangeHandler = NonNullable<TimeRangeFieldOptions['onEndInputStateChange']>
export type TimeRangeFieldUpdateHandler = NonNullable<TimeRangeFieldOptions['onUpdate']>

export interface TimeRangeFieldConnection
  extends TerminalRangeConnection<
    TimeValue, TimeRangeFieldEvent, TimeRangeFieldState, TimeRangeFieldConfiguration, TimeRangeFieldControlledValues
  > {}

export function createTimeRangeField(options: TimeRangeFieldOptions = {}): FacadeConnection<TimeRangeFieldConnection> {
  return unwrap(tryCreateTimeRangeField(options))
}

export function tryCreateTimeRangeField(options: TimeRangeFieldOptions = {}): TerminalTemporalResult<FacadeConnection<TimeRangeFieldConnection>> {
  return createRangeField(options, createTimeRangeFieldController<TerminalKeyboardInput, TimeRangeFieldCommand>)
}
