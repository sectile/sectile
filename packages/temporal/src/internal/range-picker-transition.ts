/** Two picks in a calendar that make a range, behind the pickers of a range of days, weeks, months and years. */
import type { MachineUpdate } from '@sectile/core/revision'
import type { TemporalResult } from '../error.js'
import { compareDateValues, tryCreateDateRange, type DateRange, type DateValue } from '../values/date.js'
import { isCalendarValueAvailable, validateCalendarPolicies, type CalendarPolicies, type WeekStart } from './calendar-policies.js'
import type { CalendarUnit } from './calendar-search.js'
import { calendarUnitPolicies, calendarUnitValue, sameDate, type SelectYearEvent } from './calendar-transition.js'
import { fail, ok, transitionFailure } from './foundation.js'
import { createMachineUpdate } from './machine.js'
import { applyPickerUnitEvent, picks, showPickerDate, tryCreatePickerUnitState, type DatePickerEvent, type DatePickerState } from './picker-transition.js'

export interface DateRangePickerState {
  readonly value: DateRange | null
  /** The first end of a range that is being picked. The committed range stays until the second pick. */
  readonly anchor: DateValue | null
  readonly calendar: DatePickerState
}

export type DateRangePickerEvent = DatePickerEvent | 'clear' | { readonly type: 'commit-range'; readonly value: DateRange | null }
export type RangePickerEvent = DateRangePickerEvent | SelectYearEvent

export type DateRangePickerUpdate = MachineUpdate<DateRangePickerState, never>

export interface DateRangePickerStateInput {
  readonly value?: DateRange | null
  readonly anchor?: DateValue | null
  readonly referenceDate?: DateValue
  readonly calendar?: Partial<DatePickerState>
}

/** A calendar without a highlight of its own starts at the first pick, or at the start of the range. */
export function tryCreateRangePickerUnitState(input: DateRangePickerStateInput, unit: CalendarUnit, weekStartsOn?: WeekStart): TemporalResult<DateRangePickerState> {
  const value = input.value === undefined || input.value === null ? ok(null) : unitRange(input.value, unit, weekStartsOn)
  if (!value.ok) return value
  const anchor = input.anchor === undefined || input.anchor === null ? ok(null) : calendarUnitValue(input.anchor, unit, weekStartsOn)
  if (!anchor.ok) return anchor
  const start = input.calendar?.highlighted ?? anchor.value ?? value.value?.start
  const calendar = tryCreatePickerUnitState({
    ...input.referenceDate === undefined ? {} : { referenceDate: input.referenceDate },
    ...input.calendar, ...start === undefined ? {} : { highlighted: start }, value: null,
  }, unit, weekStartsOn)
  return calendar.ok ? ok(Object.freeze({ value: value.value, anchor: anchor.value, calendar: calendar.value })) : calendar
}

export function applyRangePickerUnitEvent(
  state: DateRangePickerState, event: RangePickerEvent, requested: CalendarPolicies, unit: CalendarUnit,
): TemporalResult<DateRangePickerUpdate> {
  const checked = validateCalendarPolicies(requested)
  if (!checked.ok) return checked
  const { weekStartsOn } = requested
  const valid = tryCreateRangePickerUnitState(state, unit, weekStartsOn)
  if (!valid.ok) return transitionFailure(valid)
  const { value, anchor } = valid.value, { calendar } = state, policies = calendarUnitPolicies(requested, unit)
  const update = (range: DateRange | null, first: DateValue | null, shown: DatePickerState): TemporalResult<DateRangePickerUpdate> =>
    createMachineUpdate(rangeState(state, { value: range, anchor: first, calendar: shown }))
  if (event === 'clear' || (typeof event === 'object' && event?.type === 'commit-range' && event.value === null)) {
    return policies.required === true
      ? fail('transition-rejection', 'date-range-picker-value-required', 'Date range picker requires a range.')
      : update(null, null, calendar)
  }
  if (typeof event === 'object' && event?.type === 'set-value') {
    return fail('transition-rejection', 'unsupported-date-range-picker-set-value', 'Date range picker values must be synchronized as ranges.')
  }
  if (typeof event === 'object' && event?.type === 'commit-range') {
    const range = unitRange(event.value!, unit, weekStartsOn)
    if (!range.ok) return transitionFailure(range)
    const { start, end } = range.value
    if (!isCalendarValueAvailable(start, policies) || !isCalendarValueAvailable(end, policies)) return unavailable()
    return update(range.value, null, showPickerDate(calendar, start))
  }
  if (!picks(event, unit)) {
    const browsed = applyPickerUnitEvent(calendar, event, requested, unit)
    return browsed.ok ? update(value, anchor, browsed.value.state) : browsed
  }
  // A month and a year are picked by their numbers alone.
  const picked = calendarUnitValue(typeof event === 'string' ? calendar.highlighted : { month: 1, day: 1, ...(event as PickEvent).value }, unit, weekStartsOn)
  if (!picked.ok) return transitionFailure(picked)
  if (!isCalendarValueAvailable(picked.value, policies)) return unavailable()
  // The rules may have changed since the first pick. A first day that they refuse now is no end of a range.
  if (anchor === null || !isCalendarValueAvailable(anchor, policies)) return update(value, picked.value, showPickerDate(calendar, picked.value, true))
  const [start, end] = compareDateValues(anchor, picked.value) <= 0 ? [anchor, picked.value] : [picked.value, anchor]
  return update(Object.freeze({ start, end }), null, showPickerDate(calendar, picked.value))
}
type PickEvent = Extract<RangePickerEvent, { readonly type: 'select' | 'select-month' | 'select-year' }>

export function sameDateRange(left: DateRange | null, right: DateRange | null): boolean {
  return left === right || (left !== null && right !== null
    && compareDateValues(left.start, right.start) === 0 && compareDateValues(left.end, right.end) === 0)
}

function unitRange({ start, end }: DateRange, unit: CalendarUnit, weekStartsOn: WeekStart | undefined): TemporalResult<DateRange> {
  const first = calendarUnitValue(start, unit, weekStartsOn)
  if (!first.ok) return first
  const last = calendarUnitValue(end, unit, weekStartsOn)
  return last.ok ? tryCreateDateRange(first.value, last.value) : last
}

/** The state with these parts. What is the same as before stays the same object. */
function rangeState(previous: DateRangePickerState, next: DateRangePickerState): DateRangePickerState {
  const value = sameDateRange(previous.value, next.value) ? previous.value : next.value
  const anchor = sameDate(previous.anchor, next.anchor) ? previous.anchor : next.anchor
  const { calendar } = next
  return value === previous.value && anchor === previous.anchor && calendar === previous.calendar ? previous : Object.freeze({ value, anchor, calendar })
}

function unavailable(): TemporalResult<never> {
  return fail('transition-rejection', 'date-range-picker-value-unavailable', 'Date range endpoint is outside its selectable domain.')
}
