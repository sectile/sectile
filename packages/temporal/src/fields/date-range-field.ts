import type { InteractionStateInput } from '@sectile/core/interaction'
import type { ControlHost } from '@sectile/core/owned-controller'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createRangeFieldController, type RangeFieldControlledValues, type RangeFieldController, type RangeFieldControllerListeners } from '../internal/range-field-controller.js'
import { applyRangeFieldEvent, tryCreateRangeFieldState } from '../internal/range-field.js'
import type { DateRange, DateValue } from '../values/date.js'
import type { DateFieldEvent, DateFieldPolicies, DateFieldState } from './date-field.js'
import { dateField, type DateFieldFormat, type DateFieldGranularity, type DateFieldStyle } from './date-format.js'

export type DateRangeFieldEndpoint = 'start' | 'end'

export interface DateRangeFieldState {
  /** The range, or null while an end is empty. */
  readonly value: DateRange | null
  readonly start: DateFieldState
  readonly end: DateFieldState
  /** The end that a person is in. */
  readonly active: DateRangeFieldEndpoint
}

export interface DateRangeFieldStateInput {
  readonly value?: DateRange | null
  readonly startValue?: DateValue | null
  readonly endValue?: DateValue | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  readonly startFormat?: DateFieldFormat
  readonly endFormat?: DateFieldFormat
  readonly active?: DateRangeFieldEndpoint
  readonly granularity?: DateFieldGranularity
}

export type DateRangeFieldEvent =
  | { readonly type: 'field'; readonly endpoint: DateRangeFieldEndpoint; readonly event: DateFieldEvent }
  | { readonly type: 'focus'; readonly endpoint: DateRangeFieldEndpoint }
  /** Takes both typed texts together, so that a later range may be typed over an earlier one. */
  | 'commit'
  | 'cancel'

export interface DateRangeFieldCommand {
  readonly type: 'focus-endpoint'
  readonly endpoint: DateRangeFieldEndpoint
}

/** `required` counts for the range: one end may still be empty while the other is typed. */
export interface DateRangeFieldPolicies extends DateFieldPolicies {}

export interface DateRangeFieldUpdate {
  readonly state: DateRangeFieldState
  readonly commands: readonly DateRangeFieldCommand[]
}

export function createDateRangeFieldState(input: DateRangeFieldStateInput = {}): DateRangeFieldState {
  return unwrap(tryCreateDateRangeFieldState(input))
}

export function tryCreateDateRangeFieldState(input: DateRangeFieldStateInput = {}): TemporalResult<DateRangeFieldState> {
  return tryCreateRangeFieldState(dateField, input, granularityOf(input))
}

export function applyDateRangeFieldEvent(
  state: DateRangeFieldState, event: DateRangeFieldEvent, policies: DateRangeFieldPolicies = {},
): TemporalResult<DateRangeFieldUpdate> {
  return applyRangeFieldEvent(dateField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateRangeFieldConfiguration extends InteractionStateInput, DateFieldStyle {
  readonly policies?: DateRangeFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type DateRangeFieldControlledValues = RangeFieldControlledValues<DateValue>
export interface DateRangeFieldControllerOptions
  extends DateRangeFieldConfiguration, DateRangeFieldControlledValues, RangeFieldControllerListeners<DateValue> {}

/** The two fields of a date range, without a screen. */
export type DateRangeFieldController<Input, Effect> =
  RangeFieldController<DateValue, DateRangeFieldConfiguration, DateRangeFieldState, DateRangeFieldEvent, Input, Effect>

export function createDateRangeFieldController<Input, Effect>(
  options: DateRangeFieldControllerOptions, host: ControlHost<Input, DateRangeFieldEvent, DateRangeFieldCommand, Effect, DateRangeFieldState>,
): TemporalResult<DateRangeFieldController<Input, Effect>> {
  return createRangeFieldController(dateField, options, host)
}

function granularityOf({ granularity }: { readonly granularity?: DateFieldGranularity }): { readonly granularity?: DateFieldGranularity } {
  return granularity === undefined ? {} : { granularity }
}
