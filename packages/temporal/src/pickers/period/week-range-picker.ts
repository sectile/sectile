import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import type { CalendarPolicies } from '../../calendar.js'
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

/** A range of weeks: both ends are week starts and the last week is included whole. */
export type WeekRangePickerValue = DateRange
export type WeekRangePickerEvent = DateRangePickerEvent
export type WeekRangePickerState = DateRangePickerState
export interface WeekRangePickerStateInput extends DateRangePickerStateInput {
  /** ISO weekday a week starts on; values and the anchor are normalized to week starts. Defaults to 1. */
  readonly weekStartsOn?: NonNullable<CalendarPolicies['weekStartsOn']>
}
export type WeekRangePickerUpdate = DateRangePickerUpdate

export function createWeekRangePickerState(input: WeekRangePickerStateInput = {}): WeekRangePickerState { return unwrap(tryCreateWeekRangePickerState(input)) }

export function tryCreateWeekRangePickerState({ weekStartsOn, ...input }: WeekRangePickerStateInput = {}): TemporalResult<WeekRangePickerState> {
  return tryCreateRangePickerUnitState(input, 'week', weekStartsOn)
}

export function applyWeekRangePickerEvent(
  state: WeekRangePickerState, event: WeekRangePickerEvent, policies: DatePickerPolicies = {},
): TemporalResult<WeekRangePickerUpdate> {
  return applyRangePickerUnitEvent(state, event, policies, 'week')
}

export type WeekRangePickerControllerOptions = UnitPickerOptions<WeekRangePickerValue>
/** A picker of a range of weeks without a screen. */
export type WeekRangePickerController<Input> = UnitRangePickerController<WeekRangePickerEvent, Input>

export function createWeekRangePickerController<Input>(
  options: WeekRangePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<WeekRangePickerController<Input>> {
  return createUnitRangePickerController('week', options, host)
}

export type WeekRangeCalendarControllerOptions = UnitCalendarOptions<WeekRangePickerValue>
/** A calendar for a range of weeks without a screen. */
export type WeekRangeCalendarController<Input> = UnitRangeCalendarController<WeekRangePickerEvent, Input>

export function createWeekRangeCalendarController<Input>(
  options: WeekRangeCalendarControllerOptions, host: CalendarHost<Input>,
): TemporalResult<WeekRangeCalendarController<Input>> {
  return createUnitRangeCalendarController('week', options, host)
}
