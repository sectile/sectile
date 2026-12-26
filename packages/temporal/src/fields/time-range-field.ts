import type { InteractionStateInput } from '@sectile/core/interaction'
import type { ControlHost } from '@sectile/core/owned-controller'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createRangeFieldController, type RangeFieldControlledValues, type RangeFieldController, type RangeFieldControllerListeners } from '../internal/range-field-controller.js'
import { applyRangeFieldEvent, tryCreateRangeFieldState } from '../internal/range-field.js'
import type { TimeRange, TimeValue } from '../values/time.js'
import type { TimeFieldEvent, TimeFieldPolicies, TimeFieldState } from './time-field.js'
import { timeField, type TimeFieldFormat, type TimeFieldStyle } from './time-format.js'

export type { TimeRange } from '../values/time.js'
export { createTimeRange, tryCreateTimeRange } from '../values/time.js'

export type TimeRangeFieldEndpoint = 'start' | 'end'

export interface TimeRangeFieldState {
  /** The range, or null while an end is empty. */
  readonly value: TimeRange | null
  readonly start: TimeFieldState
  readonly end: TimeFieldState
  /** The end that a person is in. */
  readonly active: TimeRangeFieldEndpoint
}

export interface TimeRangeFieldStateInput {
  readonly value?: TimeRange | null
  readonly startValue?: TimeValue | null
  readonly endValue?: TimeValue | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  readonly startFormat?: TimeFieldFormat
  readonly endFormat?: TimeFieldFormat
  readonly active?: TimeRangeFieldEndpoint
}

export type TimeRangeFieldEvent =
  | { readonly type: 'field'; readonly endpoint: TimeRangeFieldEndpoint; readonly event: TimeFieldEvent }
  | { readonly type: 'focus'; readonly endpoint: TimeRangeFieldEndpoint }
  /** Takes both typed texts together, so that a later range may be typed over an earlier one. */
  | 'commit'
  | 'cancel'

export interface TimeRangeFieldCommand {
  readonly type: 'focus-endpoint'
  readonly endpoint: TimeRangeFieldEndpoint
}

/** `required` counts for the range: one end may still be empty while the other is typed. */
export interface TimeRangeFieldPolicies extends TimeFieldPolicies {}

export interface TimeRangeFieldUpdate {
  readonly state: TimeRangeFieldState
  readonly commands: readonly TimeRangeFieldCommand[]
}

export function createTimeRangeFieldState(input: TimeRangeFieldStateInput = {}): TimeRangeFieldState {
  return unwrap(tryCreateTimeRangeFieldState(input))
}

export function tryCreateTimeRangeFieldState(input: TimeRangeFieldStateInput = {}): TemporalResult<TimeRangeFieldState> {
  return tryCreateRangeFieldState(timeField, input)
}

export function applyTimeRangeFieldEvent(
  state: TimeRangeFieldState, event: TimeRangeFieldEvent, policies: TimeRangeFieldPolicies = {},
): TemporalResult<TimeRangeFieldUpdate> {
  return applyRangeFieldEvent(timeField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeRangeFieldConfiguration extends InteractionStateInput, TimeFieldStyle {
  readonly policies?: TimeRangeFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type TimeRangeFieldControlledValues = RangeFieldControlledValues<TimeValue>
export interface TimeRangeFieldControllerOptions
  extends TimeRangeFieldConfiguration, TimeRangeFieldControlledValues, RangeFieldControllerListeners<TimeValue> {}

/** The two fields of a time range, without a screen. */
export type TimeRangeFieldController<Input, Effect> =
  RangeFieldController<TimeValue, TimeRangeFieldConfiguration, TimeRangeFieldState, TimeRangeFieldEvent, Input, Effect>

export function createTimeRangeFieldController<Input, Effect>(
  options: TimeRangeFieldControllerOptions, host: ControlHost<Input, TimeRangeFieldEvent, TimeRangeFieldCommand, Effect, TimeRangeFieldState>,
): TemporalResult<TimeRangeFieldController<Input, Effect>> {
  return createRangeFieldController(timeField, options, host)
}
