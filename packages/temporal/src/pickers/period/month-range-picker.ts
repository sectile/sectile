import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import {
  createUnitRangeCalendarController,
  createUnitRangePickerController,
  type UnitCalendarOptions,
  type UnitPickerOptions,
  type UnitRangeCalendarController,
  type UnitRangePickerController,
} from '../../internal/date-picker-controller.js'
import type { CalendarHost, PickerHost } from '../../internal/picker-controller.js'
import type { DatePickerPolicies } from '../../internal/picker-transition.js'
import {
  applyRangePickerUnitEvent,
  tryCreateRangePickerUnitState,
  type DateRangePickerEvent,
  type DateRangePickerState,
  type DateRangePickerStateInput,
  type DateRangePickerUpdate,
} from '../../internal/range-picker-transition.js'
import type { DateRange } from '../../values/date.js'

export type { PeriodPickerNavigationEvent } from '../../calendar.js'

/** A range of months: both ends are first days and the last month is included whole. */
export type MonthRangePickerValue = DateRange
export type MonthRangePickerEvent = DateRangePickerEvent
export type MonthRangePickerState = DateRangePickerState
export type MonthRangePickerStateInput = DateRangePickerStateInput
export type MonthRangePickerUpdate = DateRangePickerUpdate

export function createMonthRangePickerState(input: MonthRangePickerStateInput = {}): MonthRangePickerState { return unwrap(tryCreateMonthRangePickerState(input)) }

export function tryCreateMonthRangePickerState(input: MonthRangePickerStateInput = {}): TemporalResult<MonthRangePickerState> {
  return tryCreateRangePickerUnitState(input, 'month')
}

export function applyMonthRangePickerEvent(
  state: MonthRangePickerState, event: MonthRangePickerEvent, policies: DatePickerPolicies = {},
): TemporalResult<MonthRangePickerUpdate> {
  return applyRangePickerUnitEvent(state, event, policies, 'month')
}

export type MonthRangePickerControllerOptions = UnitPickerOptions<MonthRangePickerValue>
/** A picker of a range of months without a screen. */
export type MonthRangePickerController<Input> = UnitRangePickerController<MonthRangePickerEvent, Input>

export function createMonthRangePickerController<Input>(
  options: MonthRangePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<MonthRangePickerController<Input>> {
  return createUnitRangePickerController('month', options, host)
}

export type MonthRangeCalendarControllerOptions = UnitCalendarOptions<MonthRangePickerValue>
/** A calendar for a range of months without a screen. */
export type MonthRangeCalendarController<Input> = UnitRangeCalendarController<MonthRangePickerEvent, Input>

export function createMonthRangeCalendarController<Input>(
  options: MonthRangeCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<MonthRangeCalendarController<Input>> {
  return createUnitRangeCalendarController('month', options, host)
}

export {
  createMonthPickerYear as createMonthRangePickerYear,
  tryCreateMonthPickerYear as tryCreateMonthRangePickerYear,
} from './month-picker.js'
