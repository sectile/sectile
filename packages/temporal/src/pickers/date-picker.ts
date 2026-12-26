import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import { createUnitPickerController, type UnitPickerController, type UnitPickerOptions } from '../internal/date-picker-controller.js'
import type { PickerHost, PickerValues } from '../internal/picker-controller.js'
import {
  applyPickerUnitEvent,
  tryCreatePickerUnitState,
  type DatePickerEvent,
  type DatePickerPolicies,
  type DatePickerState,
  type DatePickerStateInput,
  type DatePickerUpdate,
} from '../internal/picker-transition.js'
import type { DateValue } from '../values/date.js'

export type { DatePickerConfiguration } from '../internal/date-picker-controller.js'
export type { PickerControl, PickerFieldKeyEvent, PickerHost } from '../internal/picker-controller.js'
export type { PickerField } from '../internal/picker-fields.js'
export type { DatePickerEvent, DatePickerPolicies, DatePickerState, DatePickerStateInput, DatePickerUpdate } from '../internal/picker-transition.js'

export type DatePickerUnavailablePredicate = NonNullable<DatePickerPolicies['unavailable']>

export function createDatePickerState(input: DatePickerStateInput = {}): DatePickerState { return unwrap(tryCreateDatePickerState(input)) }

export function tryCreateDatePickerState(input: DatePickerStateInput = {}): TemporalResult<DatePickerState> {
  return tryCreatePickerUnitState(input, 'day')
}

/** Moves and picks as a calendar does. Picking a day closes the picker. */
export function applyDatePickerEvent(state: DatePickerState, event: DatePickerEvent, policies: DatePickerPolicies = {}): TemporalResult<DatePickerUpdate> {
  return applyPickerUnitEvent(state, event, policies, 'day')
}

/** What the owner holds now. Each value is given exactly when the picker was created with it. */
export type DatePickerControlledValues = PickerValues<DateValue>
export type DatePickerControllerOptions = UnitPickerOptions<DateValue>
/** A picker of a day without a screen. */
export type DatePickerController<Input> = UnitPickerController<DatePickerEvent, Input>

export function createDatePickerController<Input>(
  options: DatePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<DatePickerController<Input>> {
  return createUnitPickerController('day', options, host)
}
