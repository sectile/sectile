import type { InteractionStateInput } from '@sectile/core/interaction'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createFieldController, type FieldControlledValues, type FieldController, type FieldControllerListeners, type FieldHost } from '../internal/field-controller.js'
import { applyFieldEvent, tryCreateFieldState } from '../internal/field-transition.js'
import type { TimeValue } from '../values/time.js'
import { timeField, type TimeFieldStyle } from './time-format.js'

export { createTimeFieldFormat, tryCreateTimeFieldFormat, formatTimeFieldValue, parseTimeFieldValue, parseLenientTimeFieldValue } from './time-format.js'
export type { TimeFieldFormat, TimeFieldFormatOptions, TimeFieldPrecision, TimeFieldHourCycle, TimeFieldFormatPart, TimeFieldStyle } from './time-format.js'
export type {
  TimeValue,
} from '../values/time.js'
export {
  createTimeValue,
  tryCreateTimeValue,
  parseTimeValue,
  formatTimeValue,
  compareTimeValues,
  addTimeMilliseconds,
} from '../values/time.js'

export type TimeSegment = 'hour' | 'minute' | 'second' | 'millisecond'

export interface TimeFieldState extends TimeFieldStyle {
  readonly value: TimeValue | null
  readonly inputState: TextEditingState
}

export interface TimeFieldStateInput extends TimeFieldStyle {
  readonly value?: TimeValue | null
  /** What the field shows. Without it the field shows the value. */
  readonly inputState?: TextEditingState
}

export type TimeFieldEvent =
  | { readonly type: 'text'; readonly event: TextEvent }
  | { readonly type: 'set-value'; readonly value: TimeValue | null }
  /** Changes the part at the caret by its step. A day goes round. */
  | 'increment-segment'
  | 'decrement-segment'
  /** Takes the typed text as the value. */
  | 'commit'
  /** Shows the value again. */
  | 'cancel'

export interface TimeFieldPolicies {
  readonly min?: TimeValue
  readonly max?: TimeValue
  readonly required?: boolean
  readonly step?: Partial<Record<TimeSegment, number>>
}

export interface TimeFieldUpdate {
  readonly state: TimeFieldState
  readonly commands: readonly never[]
}

export function createTimeFieldState(input: TimeFieldStateInput = {}): TimeFieldState {
  return unwrap(tryCreateTimeFieldState(input))
}

export function tryCreateTimeFieldState(input: TimeFieldStateInput = {}): TemporalResult<TimeFieldState> {
  return tryCreateFieldState(timeField, input)
}

export function applyTimeFieldEvent(state: TimeFieldState, event: TimeFieldEvent, policies: TimeFieldPolicies = {}): TemporalResult<TimeFieldUpdate> {
  return applyFieldEvent(timeField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface TimeFieldConfiguration extends InteractionStateInput, TimeFieldStyle {
  readonly policies?: TimeFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type TimeFieldControlledValues = FieldControlledValues<TimeValue>
export interface TimeFieldControllerOptions extends TimeFieldConfiguration, TimeFieldControlledValues, FieldControllerListeners<TimeValue> {}

/** A time field without a screen. */
export type TimeFieldController<Input> = FieldController<TimeValue, TimeFieldConfiguration, TimeFieldState, TimeFieldEvent, Input>

export function createTimeFieldController<Input>(
  options: TimeFieldControllerOptions, host: FieldHost<Input, TimeFieldEvent, TimeFieldState>,
): TemporalResult<TimeFieldController<Input>> {
  return createFieldController(timeField, options, host)
}
