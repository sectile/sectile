import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from './error.js'
import { calendarListReach, createCalendarList, type CalendarList } from './internal/calendar-list.js'
import { invalidWeekStart, isWeekStart, validateCalendarPolicies, type CalendarDateValue, type CalendarPolicies, type WeekStart } from './internal/calendar-policies.js'
import {
  applyCalendarUnitEvent,
  calendarPeriodTarget,
  tryCreateCalendarUnitState,
  type CalendarEvent,
  type CalendarMonthValue,
  type CalendarPosition,
  type CalendarState,
  type CalendarStateInput,
  type CalendarUpdate,
  type CalendarView,
  type CalendarViewMode,
} from './internal/calendar-transition.js'
import { createUnitCalendarController, type UnitCalendarController, type UnitCalendarOptions } from './internal/date-picker-controller.js'
import { freezeArray, ok } from './internal/foundation.js'
import type { CalendarHost, CalendarValues } from './internal/picker-controller.js'
import { dateDayOfWeek, dateToOrdinal, daysInMonth, formatDateValue, ordinalToDate, tryCreateDateValue, type DateValue } from './values/date.js'

export type { CalendarCell, CalendarCellUnit } from './internal/calendar-cells.js'
export type { CalendarKey } from './internal/calendar-keys.js'
export type { CalendarList, CalendarListLayout, CalendarListSizes } from './internal/calendar-list.js'
export {
  createCalendarPeriodPolicies,
  createDatePeriodRange,
  createDatePeriodStart,
  isCalendarPeriodAvailable,
  isCalendarValueAvailable,
  tryCreateDatePeriodRange,
  tryCreateDatePeriodStart,
} from './internal/calendar-policies.js'
export type {
  CalendarDateValue,
  CalendarPaddingValue,
  CalendarPeriodDetails,
  CalendarPeriodUnit,
  CalendarPolicies,
  CalendarUnavailablePredicate,
} from './internal/calendar-policies.js'
export type {
  CalendarEvent,
  CalendarMonthValue,
  CalendarPlace,
  CalendarState,
  CalendarStateInput,
  CalendarUpdate,
  CalendarView,
  CalendarViewMode,
  PeriodPickerNavigationEvent,
} from './internal/calendar-transition.js'
export type { CalendarConfiguration } from './internal/date-picker-controller.js'
export type { CalendarCellEvent, CalendarHost, PickerCalendar } from './internal/picker-controller.js'

export function createCalendarState(input: CalendarStateInput = {}): CalendarState { return unwrap(tryCreateCalendarState(input)) }

export function tryCreateCalendarState(input: CalendarStateInput = {}): TemporalResult<CalendarState> {
  return tryCreateCalendarUnitState(input, 'day')
}

/**
 * Moves the highlight, turns the view or picks a day. A move goes to the nearest day that can be picked, first between
 * the bounds and in the month it asks for, and leaves the state as it is when there is no such day on its way.
 */
export function applyCalendarEvent(state: CalendarState, event: CalendarEvent, policies: CalendarPolicies = {}): TemporalResult<CalendarUpdate> {
  return applyCalendarUnitEvent(state, event, policies, 'day')
}

/** What the owner holds now. Each value is given exactly when the calendar was created with it. */
export type CalendarControlledValues = CalendarValues<DateValue>
export type CalendarControllerOptions = UnitCalendarOptions<DateValue>
/** A calendar for a day without a screen. */
export type CalendarController<Input> = UnitCalendarController<CalendarEvent, Input>

export function createCalendarController<Input>(options: CalendarControllerOptions, host: CalendarHost<Input>): TemporalResult<CalendarController<Input>> {
  return createUnitCalendarController('day', options, host)
}

/** Find the nearest selectable date beyond the displayed period in the requested direction. */
export function findCalendarPeriodTarget(
  position: CalendarPosition, unit: CalendarViewMode, direction: -1 | 1, policies: CalendarPolicies = {},
): TemporalResult<DateValue | null> {
  const policy = validateCalendarPolicies(policies)
  return policy.ok ? calendarPeriodTarget(position, unit, direction, policies) : policy
}

export function createCalendarWeek(value: DateValue, weekStartsOn: WeekStart = 1): readonly CalendarDateValue[] {
  return unwrap(tryCreateCalendarWeek(value, weekStartsOn))
}

export function tryCreateCalendarWeek(value: DateValue, weekStartsOn: WeekStart = 1): TemporalResult<readonly CalendarDateValue[]> {
  const valid = tryCreateDateValue(value.year, value.month, value.day)
  if (!valid.ok) return valid
  return isWeekStart(weekStartsOn) ? ok(weekFrom(weekStart(valid.value, weekStartsOn))) : invalidWeekStart()
}

export function createCalendarMonth(view: CalendarView, weekStartsOn: WeekStart = 1): readonly (readonly CalendarDateValue[])[] {
  return unwrap(tryCreateCalendarMonth(view, weekStartsOn))
}

export function tryCreateCalendarMonth(view: CalendarView, weekStartsOn: WeekStart = 1): TemporalResult<readonly (readonly CalendarDateValue[])[]> {
  const first = tryCreateDateValue(view.year, view.month, 1)
  if (!first.ok) return first
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  const start = weekStart(first.value, weekStartsOn)
  return ok(Object.freeze(Array.from({ length: 6 }, (_, row) => weekFrom(start + row * 7))))
}

/** The weeks a month has, 4 to 6 of them; `null` stands where a week belongs to a neighboring month. */
export function createCalendarMonthWeeks(view: CalendarView, weekStartsOn: WeekStart = 1): readonly (readonly (DateValue | null)[])[] {
  return unwrap(tryCreateCalendarMonthWeeks(view, weekStartsOn))
}

export function tryCreateCalendarMonthWeeks(view: CalendarView, weekStartsOn: WeekStart = 1): TemporalResult<readonly (readonly (DateValue | null)[])[]> {
  const first = tryCreateDateValue(view.year, view.month, 1)
  if (!first.ok) return first
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  const offset = (dateDayOfWeek(first.value) - weekStartsOn + 7) % 7, days = daysInMonth(view.year, view.month)
  const rows: (readonly (DateValue | null)[])[] = []
  for (let start = 1 - offset; start <= days; start += 7) {
    const cells: (DateValue | null)[] = []
    for (let day = start; day < start + 7; day += 1) cells.push(day < 1 || day > days ? null : Object.freeze({ year: view.year, month: view.month, day }))
    rows.push(freezeArray(cells))
  }
  return ok(freezeArray(rows))
}

export interface CalendarMonthListOptions {
  /** The month the list is made around; one outside the bounds becomes the nearest month inside. */
  readonly around: CalendarMonthValue
  readonly min?: DateValue
  readonly max?: DateValue
  readonly weekStartsOn?: WeekStart
}

export interface CalendarYearListOptions {
  /** The year the list is made around; one outside the bounds becomes the nearest year inside. */
  readonly around: { readonly year: number }
  readonly min?: DateValue
  readonly max?: DateValue
}

export function createCalendarMonthList(options: CalendarMonthListOptions): CalendarList<CalendarMonthValue> { return unwrap(tryCreateCalendarMonthList(options)) }

/** The months one after another with their weeks as rows. Builds one number per month once. */
export function tryCreateCalendarMonthList({ around, min, max, weekStartsOn = 1 }: CalendarMonthListOptions): TemporalResult<CalendarList<CalendarMonthValue>> {
  const month = tryCreateDateValue(around.year, around.month, 1)
  if (!month.ok) return month
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  const bounds = validateListBounds(min, max)
  if (!bounds.ok) return bounds
  const [first, last, center] = calendarListReach(monthNumber(around), 12, { min: min && monthNumber(min), max: max && monthNumber(max) })
  const size = last - first + 1, before = new Uint32Array(size + 1)
  const at = (index: number): CalendarMonthValue => Object.freeze({ year: Math.floor((first + index) / 12) + 1, month: (first + index) % 12 + 1 })
  let offset = (dateDayOfWeek({ ...at(0), day: 1 }) - weekStartsOn + 7) % 7
  for (let index = 0; index < size; index += 1) {
    const { year, month } = at(index), end = offset + daysInMonth(year, month)
    before[index + 1] = before[index]! + Math.ceil(end / 7)
    offset = end % 7
  }
  return ok(createCalendarList({
    size, around: center - first, at, rowsBefore: index => before[index]!,
    indexOf: month => { const index = monthNumber(month) - first; return index >= 0 && index < size ? index : -1 },
    rowOf: date => Math.floor(((dateDayOfWeek({ ...date, day: 1 }) - weekStartsOn + 7) % 7 + date.day - 1) / 7),
  }))
}

export function createCalendarYearList(options: CalendarYearListOptions): CalendarList<{ readonly year: number }> { return unwrap(tryCreateCalendarYearList(options)) }

/** The years one after another with the rows of `createCalendarYear`. */
export function tryCreateCalendarYearList({ around, min, max }: CalendarYearListOptions): TemporalResult<CalendarList<{ readonly year: number }>> {
  const year = tryCreateDateValue(around.year, 1, 1)
  if (!year.ok) return year
  const bounds = validateListBounds(min, max)
  if (!bounds.ok) return bounds
  const [first, last, center] = calendarListReach(around.year - 1, 1, { min: min && min.year - 1, max: max && max.year - 1 })
  return ok(createCalendarList({
    size: last - first + 1, around: center - first, at: index => Object.freeze({ year: first + index + 1 }), rowsBefore: index => index * 4,
    indexOf: ({ year }) => year > first && year <= last + 1 ? year - first - 1 : -1,
    rowOf: ({ month }) => Math.floor((month - 1) / 3),
  }))
}

export function createCalendarYear(year: number): readonly (readonly CalendarMonthValue[])[] {
  return unwrap(tryCreateCalendarYear(year))
}

export function tryCreateCalendarYear(year: number): TemporalResult<readonly (readonly CalendarMonthValue[])[]> {
  const valid = tryCreateDateValue(year, 1, 1)
  if (!valid.ok) return valid
  const rows: CalendarMonthValue[][] = []
  for (let row = 0; row < 4; row += 1) {
    const months: CalendarMonthValue[] = []
    for (let column = 0; column < 3; column += 1) months.push(Object.freeze({ year, month: row * 3 + column + 1 }))
    rows.push(months)
  }
  return ok(freezeArray(rows.map((row) => freezeArray(row))))
}

export function calendarID(value: CalendarDateValue): string { return formatDateValue(value) }

/** The number of the first day of the week around a day, which may lie before the supported years. */
function weekStart(date: DateValue, weekStartsOn: WeekStart): number {
  return dateToOrdinal(date) - (dateDayOfWeek(date) - weekStartsOn + 7) % 7
}

function weekFrom(start: number): readonly CalendarDateValue[] {
  return Object.freeze(Array.from({ length: 7 }, (_, index): CalendarDateValue => {
    const date = ordinalToDate(start + index)
    return date.year >= 1 && date.year <= 9_999 ? date : Object.freeze({ ...date, outsideSupportedRange: true })
  }))
}

function validateListBounds(min: DateValue | undefined, max: DateValue | undefined): TemporalResult<true> {
  return validateCalendarPolicies({ ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) })
}

function monthNumber({ year, month }: CalendarMonthValue): number { return (year - 1) * 12 + month - 1 }
