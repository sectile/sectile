import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import { isCalendarPeriodAvailable, type CalendarEvent } from '../../calendar.js'
import {
  createUnitCalendarController,
  createUnitPickerController,
  type UnitCalendarController,
  type UnitCalendarOptions,
  type UnitPickerController,
  type UnitPickerOptions,
} from '../../internal/date-picker-controller.js'
import type { CalendarHost, PickerHost } from '../../internal/picker-controller.js'
import {
  applyPickerUnitEvent,
  tryCreatePickerUnitState,
  type DatePickerEvent,
  type DatePickerPolicies,
  type DatePickerState,
  type DatePickerStateInput,
  type DatePickerUpdate,
} from '../../internal/picker-transition.js'
import { createDateValue, tryCreateDateValue, type DateValue } from '../../values/date.js'

export type { PeriodPickerNavigationEvent } from '../../calendar.js'

/** A month is named by its first day. */
export type MonthPickerValue = DateValue
export type MonthPickerState = DatePickerState
export type MonthPickerStateInput = DatePickerStateInput
export type MonthPickerEvent = DatePickerEvent
export type MonthPickerPolicies = DatePickerPolicies
export type MonthPickerUpdate = DatePickerUpdate

export function createMonthPickerValue(year: number, month: number): MonthPickerValue { return createDateValue(year, month, 1) }

export function tryCreateMonthPickerValue(year: number, month: number): TemporalResult<MonthPickerValue> { return tryCreateDateValue(year, month, 1) }

export function createMonthPickerState(input: MonthPickerStateInput = {}): MonthPickerState { return unwrap(tryCreateMonthPickerState(input)) }

export function tryCreateMonthPickerState(input: MonthPickerStateInput = {}): TemporalResult<MonthPickerState> {
  return tryCreatePickerUnitState(input, 'month')
}

/** Moves from month to month and stops only at one that can be picked. `select-month` picks here instead of browsing. */
export function applyMonthPickerEvent(state: MonthPickerState, event: MonthPickerEvent, policies: MonthPickerPolicies = {}): TemporalResult<MonthPickerUpdate> {
  return applyPickerUnitEvent(state, event, policies, 'month')
}

/** A month is available when it overlaps the bounds and its first day is not refused, as the picker decides. */
export function isMonthPickerValueAvailable(value: MonthPickerValue, policies: MonthPickerPolicies = {}): boolean {
  return isCalendarPeriodAvailable(value, { unit: 'month', policies })
}

export type MonthPickerControllerOptions = UnitPickerOptions<MonthPickerValue>
/** A picker of a month without a screen. */
export type MonthPickerController<Input> = UnitPickerController<MonthPickerEvent, Input>

export function createMonthPickerController<Input>(
  options: MonthPickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<MonthPickerController<Input>> {
  return createUnitPickerController('month', options, host)
}

export type MonthCalendarControllerOptions = UnitCalendarOptions<MonthPickerValue>
/** A calendar for a month without a screen. */
export type MonthCalendarController<Input> = UnitCalendarController<CalendarEvent, Input>

export function createMonthCalendarController<Input>(
  options: MonthCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<MonthCalendarController<Input>> {
  return createUnitCalendarController('month', options, host)
}

export {
  createCalendarYear as createMonthPickerYear,
  tryCreateCalendarYear as tryCreateMonthPickerYear,
} from '../../calendar.js'
export type {
  CalendarMonthValue as MonthPickerCellValue,
} from '../../calendar.js'
