import type { InteractionStateInput } from '@sectile/core/interaction'
import type { ControlHost } from '@sectile/core/owned-controller'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createRangeFieldController, type RangeFieldControlledValues, type RangeFieldController, type RangeFieldControllerListeners } from '../internal/range-field-controller.js'
import { applyRangeFieldEvent, tryCreateRangeFieldState } from '../internal/range-field.js'
import type { DateTimeRange, DateTimeValue } from '../values/date-time.js'
import type { DateTimeFieldEvent, DateTimeFieldPolicies, DateTimeFieldState } from './date-time-field.js'
import { dateTimeField, type DateTimeFieldFormat, type DateTimeFieldStyle } from './date-time-format.js'

export type { DateTimeRange, DateTimeValue } from '../values/date-time.js'
export { createDateTimeRange, tryCreateDateTimeRange } from '../values/date-time.js'

export type DateTimeRangeFieldEndpoint = 'start' | 'end'

export interface DateTimeRangeFieldState {
  /** The range, or null while an end is empty. */
  readonly value: DateTimeRange | null
  readonly start: DateTimeFieldState
  readonly end: DateTimeFieldState
  /** The end that a person is in. */
  readonly active: DateTimeRangeFieldEndpoint
}

export interface DateTimeRangeFieldStateInput {
  readonly value?: DateTimeRange | null
  readonly startValue?: DateTimeValue | null
  readonly endValue?: DateTimeValue | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  readonly startFormat?: DateTimeFieldFormat
  readonly endFormat?: DateTimeFieldFormat
  readonly active?: DateTimeRangeFieldEndpoint
}

export type DateTimeRangeFieldEvent =
  | { readonly type: 'field'; readonly endpoint: DateTimeRangeFieldEndpoint; readonly event: DateTimeFieldEvent }
  | { readonly type: 'focus'; readonly endpoint: DateTimeRangeFieldEndpoint }
  /** Takes both typed texts together, so that a later range may be typed over an earlier one. */
  | 'commit'
  | 'cancel'

export interface DateTimeRangeFieldCommand {
  readonly type: 'focus-endpoint'
  readonly endpoint: DateTimeRangeFieldEndpoint
}

/** `required` counts for the range: one end may still be empty while the other is typed. */
export interface DateTimeRangeFieldPolicies extends DateTimeFieldPolicies {}

export interface DateTimeRangeFieldUpdate {
  readonly state: DateTimeRangeFieldState
  readonly commands: readonly DateTimeRangeFieldCommand[]
}

export function createDateTimeRangeFieldState(input: DateTimeRangeFieldStateInput = {}): DateTimeRangeFieldState {
  return unwrap(tryCreateDateTimeRangeFieldState(input))
}

export function tryCreateDateTimeRangeFieldState(input: DateTimeRangeFieldStateInput = {}): TemporalResult<DateTimeRangeFieldState> {
  return tryCreateRangeFieldState(dateTimeField, input)
}

export function applyDateTimeRangeFieldEvent(
  state: DateTimeRangeFieldState, event: DateTimeRangeFieldEvent, policies: DateTimeRangeFieldPolicies = {},
): TemporalResult<DateTimeRangeFieldUpdate> {
  return applyRangeFieldEvent(dateTimeField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateTimeRangeFieldConfiguration extends InteractionStateInput, DateTimeFieldStyle {
  readonly policies?: DateTimeRangeFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type DateTimeRangeFieldControlledValues = RangeFieldControlledValues<DateTimeValue>
export interface DateTimeRangeFieldControllerOptions
  extends DateTimeRangeFieldConfiguration, DateTimeRangeFieldControlledValues, RangeFieldControllerListeners<DateTimeValue> {}

/** The two fields of a range of dates with times, without a screen. */
export type DateTimeRangeFieldController<Input, Effect> =
  RangeFieldController<DateTimeValue, DateTimeRangeFieldConfiguration, DateTimeRangeFieldState, DateTimeRangeFieldEvent, Input, Effect>

export function createDateTimeRangeFieldController<Input, Effect>(
  options: DateTimeRangeFieldControllerOptions,
  host: ControlHost<Input, DateTimeRangeFieldEvent, DateTimeRangeFieldCommand, Effect, DateTimeRangeFieldState>,
): TemporalResult<DateTimeRangeFieldController<Input, Effect>> {
  return createRangeFieldController(dateTimeField, options, host)
}
