import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import type { SelectYearEvent } from '../../internal/calendar-transition.js'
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

/** A range of years: both ends are first days and the last year is included whole. */
export type YearRangePickerValue = DateRange
export type YearRangePickerEvent = DateRangePickerEvent | SelectYearEvent
export type YearRangePickerState = DateRangePickerState
export type YearRangePickerStateInput = DateRangePickerStateInput
export type YearRangePickerUpdate = DateRangePickerUpdate

export function createYearRangePickerState(input: YearRangePickerStateInput = {}): YearRangePickerState { return unwrap(tryCreateYearRangePickerState(input)) }

export function tryCreateYearRangePickerState(input: YearRangePickerStateInput = {}): TemporalResult<YearRangePickerState> {
  return tryCreateRangePickerUnitState(input, 'year')
}

export function applyYearRangePickerEvent(
  state: YearRangePickerState, event: YearRangePickerEvent, policies: DatePickerPolicies = {},
): TemporalResult<YearRangePickerUpdate> {
  return applyRangePickerUnitEvent(state, event, policies, 'year')
}

export type YearRangePickerControllerOptions = UnitPickerOptions<YearRangePickerValue>
/** A picker of a range of years without a screen. */
export type YearRangePickerController<Input> = UnitRangePickerController<YearRangePickerEvent, Input>

export function createYearRangePickerController<Input>(
  options: YearRangePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<YearRangePickerController<Input>> {
  return createUnitRangePickerController('year', options, host)
}

export type YearRangeCalendarControllerOptions = UnitCalendarOptions<YearRangePickerValue>
/** A calendar for a range of years without a screen. */
export type YearRangeCalendarController<Input> = UnitRangeCalendarController<YearRangePickerEvent, Input>

export function createYearRangeCalendarController<Input>(
  options: YearRangeCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<YearRangeCalendarController<Input>> {
  return createUnitRangeCalendarController('year', options, host)
}

export {
  createYearPickerPage as createYearRangePickerPage,
  tryCreateYearPickerPage as tryCreateYearRangePickerPage,
} from './year-picker.js'
