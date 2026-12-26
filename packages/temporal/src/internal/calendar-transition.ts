/** The one machine behind every calendar: it moves the highlight, turns the view and picks a day or a period of days. */
import type { MachineUpdate } from '@sectile/core/revision'
import type { TemporalResult } from '../error.js'
import {
  addDateDays,
  addDateMonths,
  addDateYears,
  compareDateValues,
  dateDayOfWeek,
  daysInMonth,
  type DateValue,
  tryCreateDateValue,
} from '../values/date.js'
import {
  createCalendarPeriodPolicies,
  isCalendarValueAvailable,
  tryCreateDatePeriodStart,
  validateCalendarPolicies,
  type CalendarPolicies,
  type WeekStart,
} from './calendar-policies.js'
import { findCalendarDate, FIRST_DATE, LAST_DATE, type CalendarSearch, type CalendarUnit } from './calendar-search.js'
import { fail, ok, transitionFailure } from './foundation.js'
import { createMachineUpdate } from './machine.js'

export interface CalendarView {
  readonly year: number
  readonly month: number
}

export type CalendarViewMode = 'week' | 'month' | 'year'

export interface CalendarMonthValue {
  readonly year: number
  readonly month: number
}

export interface CalendarState {
  readonly value: DateValue | null
  readonly highlighted: DateValue
  readonly view: CalendarView
  readonly viewMode: CalendarViewMode
}

/** A move in a grid of months, three in a row, or of years, four in a row. */
export interface PeriodPickerNavigationEvent {
  readonly type: 'navigate-period'
  readonly unit: 'month' | 'year'
  readonly direction: 'previous' | 'next' | 'above' | 'below' | 'previous-page' | 'next-page' | 'start' | 'end'
  /** Initial highlighted year anchoring twelve-cell pages; defaults to 7 for pages starting at years 1, 13, 25, and so on. */
  readonly referenceYear?: number
}

export type CalendarEvent =
  | 'previous-month'
  | 'next-month'
  | 'previous-year'
  | 'next-year'
  | 'previous-day'
  | 'next-day'
  | 'previous-week'
  | 'next-week'
  | 'start-of-week'
  | 'end-of-week'
  | 'select-highlighted'
  | PeriodPickerNavigationEvent
  | { readonly type: 'browse-period'; readonly unit: CalendarViewMode; readonly direction: -1 | 1 }
  /** Goes to a day, or to a month or a year when less is named, and leaves the view mode as it is. */
  | { readonly type: 'browse-to'; readonly value: CalendarPlace }
  | { readonly type: 'set-view-mode'; readonly value: CalendarViewMode }
  | { readonly type: 'select-month'; readonly value: CalendarMonthValue }
  | { readonly type: 'select'; readonly value: DateValue }
  | { readonly type: 'set-value'; readonly value: DateValue | null }

/** Where a calendar can go. A day that cannot be picked stands for the nearest one of its month that can. */
export interface CalendarPlace {
  readonly year: number
  readonly month?: number
  /** Counts together with a month. */
  readonly day?: number
}

export interface SelectYearEvent {
  readonly type: 'select-year'
  readonly value: { readonly year: number }
}

export type CalendarUpdate = MachineUpdate<CalendarState, never>

export interface CalendarStateInput {
  readonly value?: DateValue | null
  readonly highlighted?: DateValue
  readonly referenceDate?: DateValue
  readonly view?: CalendarView
  readonly viewMode?: CalendarViewMode
}

export type CalendarPosition = Pick<CalendarState, 'highlighted' | 'view'>

/** The day that a value stands for in a calendar of this unit: the day itself, or the first day of its period. */
export function calendarUnitValue(value: DateValue, unit: CalendarUnit, weekStartsOn: WeekStart = 1): TemporalResult<DateValue> {
  return unit === 'day' ? tryCreateDateValue(value.year, value.month, value.day) : tryCreateDatePeriodStart(value, { unit, weekStartsOn })
}

/** The policies of a calendar of this unit, asked about any day. */
export function calendarUnitPolicies<Policies extends CalendarPolicies>(policies: Policies, unit: CalendarUnit): Policies {
  return unit === 'day' ? policies : createCalendarPeriodPolicies(policies, { unit })
}

export function tryCreateCalendarUnitState(input: CalendarStateInput, unit: CalendarUnit, weekStartsOn?: WeekStart): TemporalResult<CalendarState> {
  let value: DateValue | null = null
  if (input.value !== undefined && input.value !== null) {
    const valid = calendarUnitValue(input.value, unit, weekStartsOn)
    if (!valid.ok) return valid
    value = valid.value
  }
  const position = input.highlighted ?? value ?? input.referenceDate
  if (position === undefined) {
    return fail('construction', 'calendar-reference-date-required', 'Calendar requires a value, highlighted date, or referenceDate.')
  }
  const highlighted = tryCreateDateValue(position.year, position.month, position.day)
  if (!highlighted.ok) return highlighted
  const view = input.view ?? highlighted.value
  const month = tryCreateDateValue(view.year, view.month, 1)
  if (!month.ok) return month
  const viewMode = input.viewMode ?? 'month'
  return isCalendarViewMode(viewMode) ? ok(calendarState(value, highlighted.value, month.value, viewMode)) : invalidViewMode('construction')
}

export function applyCalendarUnitEvent(
  state: CalendarState, event: CalendarEvent | SelectYearEvent, requested: CalendarPolicies, unit: CalendarUnit,
): TemporalResult<CalendarUpdate> {
  const checked = validateCalendarPolicies(requested)
  if (!checked.ok) return checked
  const valid = tryCreateCalendarUnitState(state, unit, requested.weekStartsOn)
  if (!valid.ok) return transitionFailure(valid)
  const policies = calendarUnitPolicies(requested, unit)
  // Another first day of the week gives a week another name.
  const current = sameDate(state.value, valid.value.value) ? state : valid.value
  const { highlighted } = valid.value
  const move = (wish: CalendarSearch): TemporalResult<CalendarUpdate> => {
    const found = search(wish, policies, unit)
    return found.ok ? createMachineUpdate(show(current, found.value)) : found
  }
  const visit = ({ year, month, day: wish = highlighted.day }: CalendarPlace, viewMode: CalendarViewMode): TemporalResult<CalendarUpdate> => {
    const first = tryCreateDateValue(year, month ?? 1, 1)
    if (!first.ok) return transitionFailure(first)
    if (!Number.isSafeInteger(wish) || wish < 1) return fail('transition-rejection', 'invalid-date-day', 'Date day must exist in its Gregorian month.')
    const at = month ?? highlighted.month
    const found = search({
      target: day(year, at, Math.min(month === undefined ? highlighted.day : wish, daysInMonth(year, at))),
      ...between(first.value, day(year, month ?? 12, daysInMonth(year, month ?? 12)), policies), direction: 1, within: ['month'],
    }, policies, unit)
    if (!found.ok) return found
    return found.value === null
      ? fail('transition-rejection', 'calendar-month-unavailable', 'Calendar has no available date in the requested month or year.')
      : createMachineUpdate(show(current, found.value, viewMode))
  }

  if (typeof event === 'string') {
    if (event === 'select-highlighted') return commit(current, highlighted, policies, unit)
    if (event === 'start-of-week' || event === 'end-of-week') {
      // A month and a year are more than a row of days.
      return unit === 'month' || unit === 'year' ? createMachineUpdate(current) : move(edgeOfWeek(highlighted, event === 'start-of-week', policies))
    }
    return Object.hasOwn(STEPS, event) ? move(stepFrom(highlighted, STEPS[event], { policies, unit })) : unsupported()
  }
  switch (event?.type) {
    case 'navigate-period': {
      const wish = navigation(highlighted, event, policies)
      return wish.ok ? move(wish.value) : wish
    }
    case 'browse-period': {
      const target = calendarPeriodTarget(current, event.unit, event.direction, policies, unit)
      return target.ok ? createMachineUpdate(show(current, target.value)) : target
    }
    case 'browse-to': return visit(event.value, current.viewMode)
    case 'select-month': return unit === 'month' ? commit(current, { ...event.value, day: 1 }, policies, unit)
      : visit({ year: event.value.year, month: event.value.month }, 'month')
    case 'select-year': return unit === 'year' ? commit(current, { ...event.value, month: 1, day: 1 }, policies, unit) : unsupported()
    case 'set-view-mode': return !isCalendarViewMode(event.value) ? invalidViewMode('transition-rejection')
      : createMachineUpdate(event.value === current.viewMode ? current : calendarState(current.value, current.highlighted, current.view, event.value))
    case 'select':
    case 'set-value': return commit(current, event.value, policies, unit)
    default: return unsupported()
  }
}

/** The nearest day to offer beyond the displayed period, or null when there is none. */
export function calendarPeriodTarget(
  { highlighted, view }: CalendarPosition, period: CalendarViewMode, direction: -1 | 1, policies: CalendarPolicies, unit: CalendarUnit = 'day',
): TemporalResult<DateValue | null> {
  if (!isCalendarViewMode(period) || (direction !== -1 && direction !== 1)) {
    return fail('transition-rejection', 'unsupported-calendar-event', 'Calendar period navigation requires a week, month or year and a direction of -1 or 1.')
  }
  const shown = period === 'week' ? tryCreateDateValue(highlighted.year, highlighted.month, highlighted.day) : tryCreateDateValue(view.year, view.month, 1)
  if (!shown.ok) return shown
  const [first, last] = edgesOf(shown.value, period, policies)
  const beyond = addDateDays(direction < 0 ? first : last, direction)
  return !beyond.ok ? ok(null) : search({
    target: beyond.value, ...direction < 0 ? between(FIRST_DATE, beyond.value, policies) : between(beyond.value, LAST_DATE, policies), direction,
  }, policies, unit)
}

/** Shows a date that a search found. Nothing changes when it found none, or found what is shown already. */
function show(state: CalendarState, date: DateValue | null, viewMode: CalendarViewMode = state.viewMode): CalendarState {
  if (date === null) return state
  const { value, highlighted, view } = state, still = sameDate(date, highlighted)
  return still && date.year === view.year && date.month === view.month && viewMode === state.viewMode
    ? state : calendarState(value, still ? highlighted : date, date, viewMode)
}

function commit(state: CalendarState, requested: DateValue | null, policies: CalendarPolicies, unit: CalendarUnit): TemporalResult<CalendarUpdate> {
  if (requested === null) {
    if (policies.required === true) return fail('transition-rejection', 'calendar-value-required', 'Calendar requires a value.')
    return createMachineUpdate(state.value === null ? state : calendarState(null, state.highlighted, state.view, state.viewMode))
  }
  const value = calendarUnitValue(requested, unit, policies.weekStartsOn)
  if (!value.ok) return transitionFailure(value)
  if (!isCalendarValueAvailable(value.value, policies)) return fail('transition-rejection', 'calendar-value-unavailable', 'Calendar value is outside its selectable domain.')
  return createMachineUpdate(show(
    sameDate(state.value, value.value) ? state : calendarState(value.value, state.highlighted, state.view, state.viewMode), value.value,
  ))
}

type Step = readonly [unit: CalendarUnit, direction: -1 | 1]
const STEPS = {
  'previous-day': ['day', -1], 'next-day': ['day', 1], 'previous-week': ['week', -1], 'next-week': ['week', 1],
  'previous-month': ['month', -1], 'next-month': ['month', 1], 'previous-year': ['year', -1], 'next-year': ['year', 1],
} as const satisfies Readonly<Record<string, Step>>
/** Where a move looks first, so that it does not pass by a period that has a day to offer. */
const NEAR: Readonly<Record<CalendarUnit, NonNullable<CalendarSearch['within']>>> = { day: [], week: ['week'], month: ['month'], year: ['month', 'year'] }

function stepFrom(from: DateValue, [asked, direction]: Step, { policies, unit }: { readonly policies: CalendarPolicies; readonly unit: CalendarUnit }): CalendarSearch {
  // The days of a week can be walked through. A month or a year is the smallest step among its kind.
  const step = unit === 'year' || (unit === 'month' && asked !== 'year') ? unit : asked
  const [first, last] = unit === 'day' || step === 'day' ? [from, from] : edgesOf(from, unit, policies)
  return {
    target: shift(from, step, direction), direction, within: NEAR[step],
    ...direction < 0 ? between(FIRST_DATE, shift(first, 'day', -1), policies) : between(shift(last, 'day', 1), LAST_DATE, policies),
  }
}

function edgeOfWeek(from: DateValue, start: boolean, policies: CalendarPolicies): CalendarSearch {
  const [first, last] = edgesOf(from, 'week', policies)
  return start ? { target: first, ...between(first, from, policies), direction: 1 } : { target: last, ...between(from, last, policies), direction: -1 }
}

function navigation(
  from: DateValue, { unit, direction, referenceYear = 7 }: PeriodPickerNavigationEvent, policies: CalendarPolicies,
): TemporalResult<CalendarSearch> {
  if (unit !== 'month' && unit !== 'year') return fail('transition-rejection', 'unsupported-calendar-event', 'Period navigation requires a month or year unit.')
  if (!Number.isSafeInteger(referenceYear) || referenceYear < 1 || referenceYear > 9_999) return fail('construction', 'invalid-year-picker-year', 'Period navigation reference year must be between 1 and 9999.')
  const [first, last] = edgesOf(from, unit, policies), within = NEAR[unit]
  // Home and End stay in the year of a month, and in the row of a year.
  const columns = unit === 'month' ? 3 : 4, edge = unit === 'month' ? 12 : columns
  const column = unit === 'month' ? from.month - 1 : ((from.year - referenceYear + 6) % edge + edge) % edge
  if (direction === 'start') {
    const target = shift(from, unit, -column)
    return ok({ target, ...between(edgesOf(target, unit, policies)[0], shift(first, 'day', -1), policies), direction: 1, within })
  }
  if (direction === 'end') {
    const target = shift(from, unit, edge - 1 - column)
    return ok({ target, ...between(shift(last, 'day', 1), edgesOf(target, unit, policies)[1], policies), direction: -1, within })
  }
  const amount = AMOUNTS[direction]?.(columns)
  if (amount === undefined) return fail('transition-rejection', 'unsupported-calendar-event', 'Period navigation direction is unsupported.')
  return ok({
    target: shift(from, unit, amount), direction: amount < 0 ? -1 : 1, within,
    ...amount < 0 ? between(FIRST_DATE, shift(first, 'day', -1), policies) : between(shift(last, 'day', 1), LAST_DATE, policies),
  })
}
const AMOUNTS: Readonly<Partial<Record<PeriodPickerNavigationEvent['direction'], (columns: number) => number>>> = {
  previous: () => -1, next: () => 1, above: columns => -columns, below: columns => columns, 'previous-page': () => -12, 'next-page': () => 12,
}

function search(wish: CalendarSearch, policies: CalendarPolicies, unit: CalendarUnit): TemporalResult<DateValue | null> {
  return findCalendarDate(wish, {
    unit, weekStartsOn: policies.weekStartsOn ?? 1, limit: policies.maxScan ?? 366, allows: date => isCalendarValueAvailable(date, policies),
  })
}

/** The part of a span of days that lies between the bounds. It is empty when its first day follows its last. */
function between(first: DateValue, last: DateValue, { min = FIRST_DATE, max = LAST_DATE }: CalendarPolicies): Pick<CalendarSearch, 'first' | 'last'> {
  return { first: compareDateValues(first, min) < 0 ? min : first, last: compareDateValues(last, max) > 0 ? max : last }
}

/** The first and the last day of the period around a day, as far as the supported years go. */
function edgesOf(date: DateValue, period: Exclude<CalendarUnit, 'day'>, { weekStartsOn = 1 }: CalendarPolicies): readonly [DateValue, DateValue] {
  if (period === 'week') {
    const offset = (dateDayOfWeek(date) - weekStartsOn + 7) % 7
    return [shift(date, 'day', -offset), shift(date, 'day', 6 - offset)]
  }
  return period === 'year' ? [day(date.year, 1, 1), day(date.year, 12, 31)] : [day(date.year, date.month, 1), day(date.year, date.month, daysInMonth(date.year, date.month))]
}

/** Moves a day by days, weeks, months or years, and stops at the first and the last supported day. */
function shift(date: DateValue, unit: CalendarUnit, amount: number): DateValue {
  const moved = unit === 'year' ? addDateYears(date, amount) : unit === 'month' ? addDateMonths(date, amount) : addDateDays(date, unit === 'week' ? amount * 7 : amount)
  return moved.ok ? moved.value : amount < 0 ? FIRST_DATE : LAST_DATE
}

export function sameDate(left: DateValue | null, right: DateValue | null): boolean {
  return left === null || right === null ? left === right : compareDateValues(left, right) === 0
}
function day(year: number, month: number, date: number): DateValue { return Object.freeze({ year, month, day: date }) }
function calendarState(value: DateValue | null, highlighted: DateValue, { year, month }: CalendarView, viewMode: CalendarViewMode): CalendarState {
  return Object.freeze({ value, highlighted, view: Object.freeze({ year, month }), viewMode })
}
function isCalendarViewMode(value: unknown): value is CalendarViewMode { return value === 'week' || value === 'month' || value === 'year' }
function invalidViewMode(errorClass: 'construction' | 'transition-rejection'): TemporalResult<never> {
  return fail(errorClass, 'invalid-calendar-view-mode', 'Calendar view mode must be week, month, or year.')
}
export function unsupported(): TemporalResult<never> { return fail('transition-rejection', 'unsupported-calendar-event', 'Calendar event is unsupported.') }
