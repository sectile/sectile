/** A calendar that opens and closes, behind the pickers of a day, a week, a month and a year. */
import type { InteractionIntent } from '@sectile/core/interaction'
import type { MachineUpdate } from '@sectile/core/revision'
import type { TemporalResult } from '../error.js'
import { compareDateValues, type DateValue } from '../values/date.js'
import type { CalendarPolicies, WeekStart } from './calendar-policies.js'
import type { CalendarUnit } from './calendar-search.js'
import {
  applyCalendarUnitEvent,
  tryCreateCalendarUnitState,
  unsupported,
  type CalendarEvent,
  type CalendarState,
  type CalendarStateInput,
  type SelectYearEvent,
} from './calendar-transition.js'
import { fail, ok, transitionFailure } from './foundation.js'
import { createMachineUpdate } from './machine.js'

export interface DatePickerState extends CalendarState {
  readonly open: boolean
}

export type DatePickerEvent = CalendarEvent | 'open' | 'close' | 'toggle'
export type PickerEvent = DatePickerEvent | SelectYearEvent

export interface DatePickerPolicies extends CalendarPolicies {}

export type DatePickerUpdate = MachineUpdate<DatePickerState, never>

export interface DatePickerStateInput extends CalendarStateInput {
  readonly open?: boolean
}

export function tryCreatePickerUnitState(input: DatePickerStateInput, unit: CalendarUnit, weekStartsOn?: WeekStart): TemporalResult<DatePickerState> {
  const calendar = tryCreateCalendarUnitState(input, unit, weekStartsOn)
  if (!calendar.ok) return calendar
  const { open = false } = input
  return typeof open === 'boolean' ? ok(pickerState(calendar.value, open))
    : fail('construction', 'invalid-date-picker-open', 'Date picker open state must be boolean.')
}

/** Picking closes the picker. */
export function applyPickerUnitEvent(
  state: DatePickerState, event: PickerEvent, policies: CalendarPolicies, unit: CalendarUnit,
): TemporalResult<DatePickerUpdate> {
  const valid = tryCreatePickerUnitState(state, unit, policies.weekStartsOn)
  if (!valid.ok) return transitionFailure(valid)
  if (event === 'open' || event === 'close' || event === 'toggle') {
    const open = event === 'toggle' ? !state.open : event === 'open'
    return createMachineUpdate(open === state.open ? state : pickerState(state, open))
  }
  const calendar = applyCalendarUnitEvent(state, event, policies, unit)
  if (!calendar.ok) return calendar
  const next = calendar.value.state as DatePickerState, open = state.open && !picks(event, unit)
  return createMachineUpdate(next === state && open === state.open ? state : pickerState(next, open))
}

/** Opens, closes and moves a calendar of days whose picks go elsewhere, such as into a value with a time. */
export function browsePicker(state: DatePickerState, event: PickerEvent, policies: CalendarPolicies = {}): TemporalResult<DatePickerUpdate> {
  return picks(event, 'day') || (typeof event === 'object' && event?.type === 'set-value') ? unsupported() : applyPickerUnitEvent(state, event, policies, 'day')
}

/** Shows a day in a calendar and puts the highlight on it. */
export function showPickerDate(state: DatePickerState, date: DateValue, open: boolean = state.open): DatePickerState {
  const { highlighted, view, viewMode } = state, still = compareDateValues(highlighted, date) === 0
  return still && view.year === date.year && view.month === date.month && open === state.open ? state : Object.freeze({
    value: state.value, highlighted: still ? highlighted : date, view: Object.freeze({ year: date.year, month: date.month }), viewMode, open,
  })
}

/** Whether an event picks a day, or the period that a calendar of this unit picks. */
export function picks(event: string | { readonly type: string }, unit: CalendarUnit): boolean {
  const type = typeof event === 'string' ? event : event?.type
  return type === 'select' || type === 'select-highlighted' || type === 'select-date'
    || (type === 'select-month' && unit === 'month') || (type === 'select-year' && unit === 'year')
}

/** What an event asks of a picker: a read-only one still opens and turns its pages, and a disabled one only closes. */
export function pickerIntent(event: string | { readonly type: string }, { open }: { readonly open: boolean }, unit: CalendarUnit): InteractionIntent {
  const type = typeof event === 'string' ? event : event?.type
  if (type === 'close' || (type === 'toggle' && open)) return 'configure'
  return picks(event, unit) || type === 'clear' || type === 'commit-range' || (type.startsWith('set-') && type !== 'set-view-mode') ? 'mutate' : 'navigate'
}

function pickerState({ value, highlighted, view, viewMode }: CalendarState, open: boolean): DatePickerState {
  return Object.freeze({ value, highlighted, view, viewMode, open })
}
