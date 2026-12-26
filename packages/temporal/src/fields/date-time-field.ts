import type { InteractionStateInput } from '@sectile/core/interaction'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createFieldController, type FieldControlledValues, type FieldController, type FieldControllerListeners, type FieldHost } from '../internal/field-controller.js'
import { applyFieldEvent, tryCreateFieldState } from '../internal/field-transition.js'
import type { DateTimeValue } from '../values/date-time.js'
import type { DateSegment } from './date-format.js'
import { dateTimeField, type DateTimeFieldStyle } from './date-time-format.js'
import type { TimeSegment } from './time-field.js'

export { createDateTimeFieldFormat, tryCreateDateTimeFieldFormat, formatDateTimeFieldValue, parseDateTimeFieldValue, parseLenientDateTimeFieldValue } from './date-time-format.js'
export type { DateTimeFieldFormat, DateTimeFieldFormatOptions, DateTimeFieldFormatPart, DateTimeFieldStyle } from './date-time-format.js'
export type {
  DateTimeValue,
  DateTimeRange,
} from '../values/date-time.js'
export {
  createDateTimeValue,
  tryCreateDateTimeValue,
  parseDateTimeValue,
  formatDateTimeValue,
  compareDateTimeValues,
  createDateTimeRange,
  tryCreateDateTimeRange,
  formatDateTimeRange,
  addDateTimeMilliseconds,
} from '../values/date-time.js'

export type DateTimeSegment = DateSegment | TimeSegment

export interface DateTimeFieldState extends DateTimeFieldStyle {
  readonly value: DateTimeValue | null
  readonly inputState: TextEditingState
}

export interface DateTimeFieldStateInput extends DateTimeFieldStyle {
  readonly value?: DateTimeValue | null
  /** What the field shows. Without it the field shows the value. */
  readonly inputState?: TextEditingState
}

export type DateTimeFieldEvent =
  | { readonly type: 'text'; readonly event: TextEvent }
  | { readonly type: 'set-value'; readonly value: DateTimeValue | null }
  /** Changes the part at the caret by its step. A part of the time may take the date along. */
  | 'increment-segment'
  | 'decrement-segment'
  /** Takes the typed text as the value. */
  | 'commit'
  /** Shows the value again. */
  | 'cancel'

export interface DateTimeFieldPolicies {
  readonly min?: DateTimeValue
  readonly max?: DateTimeValue
  readonly required?: boolean
  readonly unavailable?: (value: DateTimeValue) => boolean
  readonly step?: Partial<Record<DateTimeSegment, number>>
}

export type DateTimeFieldUnavailablePredicate = NonNullable<DateTimeFieldPolicies['unavailable']>

export interface DateTimeFieldUpdate {
  readonly state: DateTimeFieldState
  readonly commands: readonly never[]
}

export function createDateTimeFieldState(input: DateTimeFieldStateInput = {}): DateTimeFieldState {
  return unwrap(tryCreateDateTimeFieldState(input))
}

export function tryCreateDateTimeFieldState(input: DateTimeFieldStateInput = {}): TemporalResult<DateTimeFieldState> {
  return tryCreateFieldState(dateTimeField, input)
}

export function applyDateTimeFieldEvent(
  state: DateTimeFieldState, event: DateTimeFieldEvent, policies: DateTimeFieldPolicies = {},
): TemporalResult<DateTimeFieldUpdate> {
  return applyFieldEvent(dateTimeField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateTimeFieldConfiguration extends InteractionStateInput, DateTimeFieldStyle {
  readonly policies?: DateTimeFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type DateTimeFieldControlledValues = FieldControlledValues<DateTimeValue>
export interface DateTimeFieldControllerOptions
  extends DateTimeFieldConfiguration, DateTimeFieldControlledValues, FieldControllerListeners<DateTimeValue> {}

/** A field for a date with a time, without a screen. */
export type DateTimeFieldController<Input> = FieldController<DateTimeValue, DateTimeFieldConfiguration, DateTimeFieldState, DateTimeFieldEvent, Input>

export function createDateTimeFieldController<Input>(
  options: DateTimeFieldControllerOptions, host: FieldHost<Input, DateTimeFieldEvent, DateTimeFieldState>,
): TemporalResult<DateTimeFieldController<Input>> {
  return createFieldController(dateTimeField, options, host)
}
