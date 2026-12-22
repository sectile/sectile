import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import { createCalendarPeriodPolicies, type CalendarPolicies } from '../../calendar.js'
import type { DateRange } from '../../values/date.js'
import { tryCreateWeekPickerValue } from './week-picker.js'
import {
  applyDateRangePickerEvent,
  tryCreateDateRangePickerState,
  type DateRangePickerCommand,
  type DateRangePickerEvent,
  type DateRangePickerState,
  type DateRangePickerStateInput,
  type DateRangePickerUpdate,
} from '../date-range-picker.js'
import type { DatePickerPolicies } from '../date-picker.js'

/** A range of weeks: both ends are week starts and the last week is included whole. */
export type WeekRangePickerValue = DateRange
export type WeekRangePickerCommand = DateRangePickerCommand
export type WeekRangePickerEvent = DateRangePickerEvent
export type WeekRangePickerState = DateRangePickerState
export interface WeekRangePickerStateInput extends DateRangePickerStateInput {
  /** ISO weekday a week starts on; values and the anchor are normalized to week starts. Defaults to 1. */
  readonly weekStartsOn?: NonNullable<CalendarPolicies['weekStartsOn']>
}
export type WeekRangePickerUpdate = DateRangePickerUpdate

export function createWeekRangePickerState(input: WeekRangePickerStateInput = {}): WeekRangePickerState { return unwrap(tryCreateWeekRangePickerState(input)) }

export function tryCreateWeekRangePickerState(input: WeekRangePickerStateInput = {}): TemporalResult<WeekRangePickerState> {
  const { weekStartsOn, ...rest } = input
  let value = rest.value
  if (value !== undefined && value !== null) {
    const start = tryCreateWeekPickerValue(value.start, weekStartsOn)
    if (!start.ok) return start
    const end = tryCreateWeekPickerValue(value.end, weekStartsOn)
    if (!end.ok) return end
    value = { start: start.value, end: end.value }
  }
  let anchor = rest.anchor
  if (anchor !== undefined && anchor !== null) {
    const valid = tryCreateWeekPickerValue(anchor, weekStartsOn)
    if (!valid.ok) return valid
    anchor = valid.value
  }
  return tryCreateDateRangePickerState({ ...rest, ...(value === undefined ? {} : { value }), ...(anchor === undefined ? {} : { anchor }) })
}

export function applyWeekRangePickerEvent(state: WeekRangePickerState, event: WeekRangePickerEvent, requested: DatePickerPolicies = {}): TemporalResult<WeekRangePickerUpdate> {
  const weekStartsOn = requested.weekStartsOn ?? 1
  const policies = createCalendarPeriodPolicies(requested, { unit: 'week', weekStartsOn })
  const valid = tryCreateWeekRangePickerState({ ...state, weekStartsOn })
  if (!valid.ok) return { ok: false, error: { ...valid.error, class: 'transition-rejection' } }
  if (event === 'select-highlighted' || (typeof event === 'object' && event.type === 'select')) {
    const requestedDay = event === 'select-highlighted' ? valid.value.calendar.highlighted : event.value
    const value = tryCreateWeekPickerValue(requestedDay, weekStartsOn)
    if (!value.ok) return { ok: false, error: { ...value.error, class: 'transition-rejection' } }
    return applyDateRangePickerEvent(valid.value, { type: 'select', value: value.value }, policies)
  }
  if (typeof event === 'object' && event.type === 'commit-range' && event.value !== null) {
    const { start, end } = event.value
    const first = tryCreateWeekPickerValue(start, weekStartsOn)
    if (!first.ok) return { ok: false, error: { ...first.error, class: 'transition-rejection' } }
    const last = tryCreateWeekPickerValue(end, weekStartsOn)
    if (!last.ok) return { ok: false, error: { ...last.error, class: 'transition-rejection' } }
    return applyDateRangePickerEvent(valid.value, { ...event, value: { start: first.value, end: last.value } }, policies)
  }
  return applyDateRangePickerEvent(valid.value, event, policies)
}
