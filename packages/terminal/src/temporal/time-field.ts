import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createTimeFieldController,
  type TimeFieldConfiguration as PortableTimeFieldConfiguration,
  type TimeFieldControlledValues,
  type TimeFieldControllerOptions,
  type TimeFieldEvent,
  type TimeFieldState,
  type TimeValue,
} from '@sectile/temporal/time-field'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import { createSegmentField, type TerminalSegmentConnection } from './internal/segment-field.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { TimeFieldControlledValues } from '@sectile/temporal/time-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeFieldConfiguration extends PortableTimeFieldConfiguration, RequiredConfiguration {}

export interface TimeFieldOptions extends TimeFieldConfiguration, Omit<TimeFieldControllerOptions, keyof PortableTimeFieldConfiguration> {
  readonly onUpdate?: () => void
}

export type TimeFieldValueChangeHandler = NonNullable<TimeFieldOptions['onValueChange']>
export type TimeFieldInputStateChangeHandler = NonNullable<TimeFieldOptions['onInputStateChange']>
export type TimeFieldUpdateHandler = NonNullable<TimeFieldOptions['onUpdate']>

export interface TimeFieldConnection
  extends TerminalSegmentConnection<TimeValue, TimeFieldEvent, TimeFieldState, TimeFieldConfiguration, TimeFieldControlledValues> {}

export function createTimeField(options: TimeFieldOptions = {}): FacadeConnection<TimeFieldConnection> { return unwrap(tryCreateTimeField(options)) }

export function tryCreateTimeField(options: TimeFieldOptions = {}): TerminalTemporalResult<FacadeConnection<TimeFieldConnection>> {
  return createSegmentField(options, createTimeFieldController<TerminalKeyboardInput>)
}
