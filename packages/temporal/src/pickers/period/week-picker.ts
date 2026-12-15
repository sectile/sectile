import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import { createCalendarPeriodPolicies, tryCreateDatePeriodStart, type CalendarPolicies } from '../../calendar.js'
import type { DateValue } from '../../values/date.js'
import {
  applyDatePickerEvent,
  tryCreateDatePickerState,
  type DatePickerCommand,
  type DatePickerEvent,
  type DatePickerPolicies,
  type DatePickerState,
  type DatePickerStateInput,
  type DatePickerUpdate,
} from '../date-picker.js'

/** A week is named by its first day, which follows the `weekStartsOn` policy. */
export type WeekPickerValue = DateValue
export type WeekPickerState = DatePickerState
export interface WeekPickerStateInput extends DatePickerStateInput {
  /** ISO weekday a week starts on; a value is normalized to the start of its week. Defaults to 1. */
  readonly weekStartsOn?: NonNullable<CalendarPolicies['weekStartsOn']>
}
export type WeekPickerEvent = DatePickerEvent
export type WeekPickerCommand = DatePickerCommand
export type WeekPickerPolicies = DatePickerPolicies
export type WeekPickerUpdate = DatePickerUpdate

export function createWeekPickerValue(value: DateValue, weekStartsOn: NonNullable<CalendarPolicies['weekStartsOn']> = 1): WeekPickerValue {
  return unwrap(tryCreateWeekPickerValue(value, weekStartsOn))
}

export function tryCreateWeekPickerValue(value: DateValue, weekStartsOn: NonNullable<CalendarPolicies['weekStartsOn']> = 1): TemporalResult<WeekPickerValue> {
  return tryCreateDatePeriodStart(value, { unit: 'week', weekStartsOn })
}

export function createWeekPickerState(input: WeekPickerStateInput = {}): WeekPickerState {
  return unwrap(tryCreateWeekPickerState(input))
}

export function tryCreateWeekPickerState(input: WeekPickerStateInput = {}): TemporalResult<WeekPickerState> {
  const { weekStartsOn, ...state } = input
  if (state.value === undefined || state.value === null) return tryCreateDatePickerState(state)
  const value = tryCreateWeekPickerValue(state.value, weekStartsOn)
  return value.ok ? tryCreateDatePickerState({ ...state, value: value.value }) : value
}

export function applyWeekPickerEvent(state: WeekPickerState, event: WeekPickerEvent, requested: WeekPickerPolicies = {}): TemporalResult<WeekPickerUpdate> {
  const weekStartsOn = requested.weekStartsOn ?? 1
  const policies = createCalendarPeriodPolicies(requested, { unit: 'week', weekStartsOn })
  const valid = tryCreateWeekPickerState({ ...state, weekStartsOn })
  if (!valid.ok) return { ok: false, error: { ...valid.error, class: 'transition-rejection' } }
  const picked = event === 'select-highlighted' ? valid.value.highlighted
    : typeof event === 'object' && (event.type === 'select' || event.type === 'set-value') ? event.value
      : undefined
  if (picked === undefined || picked === null) return applyDatePickerEvent(valid.value, event, policies)
  const value = tryCreateWeekPickerValue(picked, weekStartsOn)
  if (!value.ok) return { ok: false, error: { ...value.error, class: 'transition-rejection' } }
  return applyDatePickerEvent(valid.value, typeof event === 'object' && event.type === 'set-value' ? { ...event, value: value.value } : { type: 'select', value: value.value }, policies)
}
