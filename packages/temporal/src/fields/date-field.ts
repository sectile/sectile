import type { InteractionStateInput } from '@sectile/core/interaction'
import { unwrap } from '@sectile/core/result'
import type { TextEditingState, TextEvent } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import { createFieldController, type FieldControlledValues, type FieldController, type FieldControllerListeners, type FieldHost } from '../internal/field-controller.js'
import { applyFieldEvent, tryCreateFieldState } from '../internal/field-transition.js'
import type { DateValue } from '../values/date.js'
import { dateField, type DateFieldStyle } from './date-format.js'

export { createDateFieldFormat, tryCreateDateFieldFormat, formatDateFieldValue, parseDateFieldValue, parseLenientDateFieldValue } from './date-format.js'
export type { DateFieldFormatOptions, DateFieldFormat, DateFieldGranularity, DateFieldStyle, DateSegment } from './date-format.js'
export type {
  DateValue,
  DateRange,
} from '../values/date.js'
export {
  createDateValue,
  tryCreateDateValue,
  parseDateValue,
  formatDateValue,
  compareDateValues,
  differenceInDateDays,
  dateDayOfWeek,
  addDateDays,
  addDateMonths,
  addDateYears,
  createDateRange,
  tryCreateDateRange,
  dateRangeContains,
  daysInMonth,
  isLeapYear,
} from '../values/date.js'

export interface DateFieldState extends DateFieldStyle {
  readonly value: DateValue | null
  readonly inputState: TextEditingState
}

export interface DateFieldStateInput extends DateFieldStyle {
  readonly value?: DateValue | null
  /** What the field shows. Without it the field shows the value. */
  readonly inputState?: TextEditingState
}

export type DateFieldEvent =
  | { readonly type: 'text'; readonly event: TextEvent }
  | { readonly type: 'set-value'; readonly value: DateValue | null }
  /** Changes the part at the caret by one. */
  | 'increment-segment'
  | 'decrement-segment'
  /** Takes the typed text as the value. */
  | 'commit'
  /** Shows the value again. */
  | 'cancel'

export interface DateFieldPolicies {
  readonly min?: DateValue
  readonly max?: DateValue
  readonly required?: boolean
  readonly unavailable?: (value: DateValue) => boolean
}

export type DateFieldUnavailablePredicate = NonNullable<DateFieldPolicies['unavailable']>

export interface DateFieldUpdate {
  readonly state: DateFieldState
  readonly commands: readonly never[]
}

export function createDateFieldState(input: DateFieldStateInput = {}): DateFieldState {
  return unwrap(tryCreateDateFieldState(input))
}

export function tryCreateDateFieldState(input: DateFieldStateInput = {}): TemporalResult<DateFieldState> {
  return tryCreateFieldState(dateField, input)
}

export function applyDateFieldEvent(state: DateFieldState, event: DateFieldEvent, policies: DateFieldPolicies = {}): TemporalResult<DateFieldUpdate> {
  return applyFieldEvent(dateField, state, event, policies)
}

/** What an application can change while the field is in use. What it leaves out takes its default. */
export interface DateFieldConfiguration extends InteractionStateInput, DateFieldStyle {
  readonly policies?: DateFieldPolicies
}

/** What the owner holds now. Each value is given exactly when the field was created with it. */
export type DateFieldControlledValues = FieldControlledValues<DateValue>
export interface DateFieldControllerOptions extends DateFieldConfiguration, DateFieldControlledValues, FieldControllerListeners<DateValue> {}

/** A date field without a screen. */
export type DateFieldController<Input> = FieldController<DateValue, DateFieldConfiguration, DateFieldState, DateFieldEvent, Input>

export function createDateFieldController<Input>(
  options: DateFieldControllerOptions, host: FieldHost<Input, DateFieldEvent, DateFieldState>,
): TemporalResult<DateFieldController<Input>> {
  return createFieldController(dateField, options, host)
}
