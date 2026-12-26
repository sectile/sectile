import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import { createUnitRangePickerController, type UnitPickerOptions, type UnitRangePickerController } from '../internal/date-picker-controller.js'
import type { PickerHost, PickerValues } from '../internal/picker-controller.js'
import type { DatePickerPolicies } from '../internal/picker-transition.js'
import {
  applyRangePickerUnitEvent,
  tryCreateRangePickerUnitState,
  type DateRangePickerEvent,
  type DateRangePickerState,
  type DateRangePickerStateInput,
  type DateRangePickerUpdate,
} from '../internal/range-picker-transition.js'
import type { DateRange } from '../values/date.js'

export type { DateRangePickerEvent, DateRangePickerState, DateRangePickerStateInput, DateRangePickerUpdate } from '../internal/range-picker-transition.js'

export function createDateRangePickerState(input: DateRangePickerStateInput = {}): DateRangePickerState { return unwrap(tryCreateDateRangePickerState(input)) }

export function tryCreateDateRangePickerState(input: DateRangePickerStateInput = {}): TemporalResult<DateRangePickerState> {
  return tryCreateRangePickerUnitState(input, 'day')
}

/** Two picks make a range, in either order. The committed range stays until the second one. */
export function applyDateRangePickerEvent(
  state: DateRangePickerState, event: DateRangePickerEvent, policies: DatePickerPolicies = {},
): TemporalResult<DateRangePickerUpdate> {
  return applyRangePickerUnitEvent(state, event, policies, 'day')
}

/** What the owner holds now. Each value is given exactly when the picker was created with it. */
export type DateRangePickerControlledValues = PickerValues<DateRange>
export type DateRangePickerControllerOptions = UnitPickerOptions<DateRange>
/** A picker of a range of days without a screen. */
export type DateRangePickerController<Input> = UnitRangePickerController<DateRangePickerEvent, Input>

export function createDateRangePickerController<Input>(
  options: DateRangePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<DateRangePickerController<Input>> {
  return createUnitRangePickerController('day', options, host)
}
