import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import { tryCreateDatePeriodStart, type CalendarEvent, type CalendarPolicies } from '../../calendar.js'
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
import type { DateValue } from '../../values/date.js'

/** A week is named by its first day, which follows the `weekStartsOn` policy. */
export type WeekPickerValue = DateValue
export type WeekPickerState = DatePickerState
export interface WeekPickerStateInput extends DatePickerStateInput {
  /** ISO weekday a week starts on; a value is normalized to the start of its week. Defaults to 1. */
  readonly weekStartsOn?: NonNullable<CalendarPolicies['weekStartsOn']>
}
export type WeekPickerEvent = DatePickerEvent
export type WeekPickerPolicies = DatePickerPolicies
export type WeekPickerUpdate = DatePickerUpdate

export function createWeekPickerValue(value: DateValue, weekStartsOn: NonNullable<CalendarPolicies['weekStartsOn']> = 1): WeekPickerValue {
  return unwrap(tryCreateWeekPickerValue(value, weekStartsOn))
}

export function tryCreateWeekPickerValue(value: DateValue, weekStartsOn: NonNullable<CalendarPolicies['weekStartsOn']> = 1): TemporalResult<WeekPickerValue> {
  return tryCreateDatePeriodStart(value, { unit: 'week', weekStartsOn })
}

export function createWeekPickerState(input: WeekPickerStateInput = {}): WeekPickerState { return unwrap(tryCreateWeekPickerState(input)) }

export function tryCreateWeekPickerState({ weekStartsOn, ...input }: WeekPickerStateInput = {}): TemporalResult<WeekPickerState> {
  return tryCreatePickerUnitState(input, 'week', weekStartsOn)
}

/** Moves from day to day and stops only at one whose week can be picked. */
export function applyWeekPickerEvent(state: WeekPickerState, event: WeekPickerEvent, policies: WeekPickerPolicies = {}): TemporalResult<WeekPickerUpdate> {
  return applyPickerUnitEvent(state, event, policies, 'week')
}

export type WeekPickerControllerOptions = UnitPickerOptions<WeekPickerValue>
/** A picker of a week without a screen. A day that is typed or given stands for its week. */
export type WeekPickerController<Input> = UnitPickerController<WeekPickerEvent, Input>

export function createWeekPickerController<Input>(
  options: WeekPickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<WeekPickerController<Input>> {
  return createUnitPickerController('week', options, host)
}

export type WeekCalendarControllerOptions = UnitCalendarOptions<WeekPickerValue>
/** A calendar for a week without a screen. */
export type WeekCalendarController<Input> = UnitCalendarController<CalendarEvent, Input>

export function createWeekCalendarController<Input>(
  options: WeekCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<WeekCalendarController<Input>> {
  return createUnitCalendarController('week', options, host)
}
