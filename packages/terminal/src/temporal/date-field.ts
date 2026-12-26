import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createDateFieldController,
  type DateFieldConfiguration as PortableDateFieldConfiguration,
  type DateFieldControlledValues,
  type DateFieldControllerOptions,
  type DateFieldEvent,
  type DateFieldState,
  type DateValue,
} from '@sectile/temporal/date-field'
import type { TerminalKeyboardInput } from '../keyboard.js'
import type { RequiredConfiguration } from './internal/required-rule.js'
import { createSegmentField, type TerminalSegmentConnection } from './internal/segment-field.js'
import type { TerminalTemporalResult } from './internal/temporal.result.js'

export type { DateFieldControlledValues } from '@sectile/temporal/date-field'

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateFieldConfiguration extends PortableDateFieldConfiguration, RequiredConfiguration {}

export interface DateFieldOptions extends DateFieldConfiguration, Omit<DateFieldControllerOptions, keyof PortableDateFieldConfiguration> {
  readonly onUpdate?: () => void
}

export type DateFieldValueChangeHandler = NonNullable<DateFieldOptions['onValueChange']>
export type DateFieldInputStateChangeHandler = NonNullable<DateFieldOptions['onInputStateChange']>
export type DateFieldUpdateHandler = NonNullable<DateFieldOptions['onUpdate']>

export interface DateFieldConnection
  extends TerminalSegmentConnection<DateValue, DateFieldEvent, DateFieldState, DateFieldConfiguration, DateFieldControlledValues> {}

export function createDateField(options: DateFieldOptions = {}): FacadeConnection<DateFieldConnection> { return unwrap(tryCreateDateField(options)) }

export function tryCreateDateField(options: DateFieldOptions = {}): TerminalTemporalResult<FacadeConnection<DateFieldConnection>> {
  return createSegmentField(options, createDateFieldController<TerminalKeyboardInput>)
}
