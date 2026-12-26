/** What a calendar lets a person pick, as a day or as the week, month or year that a day stands for. */
import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import {
  addDateDays,
  addDateMonths,
  addDateYears,
  compareDateValues,
  dateDayOfWeek,
  type DateRange,
  type DateValue,
  tryCreateDateValue,
} from '../values/date.js'
import { LAST_DATE, type CalendarUnit } from './calendar-search.js'
import { fail, ok } from './foundation.js'

export interface CalendarPaddingValue extends DateValue {
  readonly outsideSupportedRange: true
}

export type CalendarDateValue = DateValue | CalendarPaddingValue

export interface CalendarPolicies {
  readonly min?: DateValue
  readonly max?: DateValue
  readonly required?: boolean
  readonly unavailable?: (value: DateValue) => boolean
  readonly weekStartsOn?: 1 | 2 | 3 | 4 | 5 | 6 | 7
  /** The most dates that one move may ask about. Defaults to 366. */
  readonly maxScan?: number
}

export type CalendarUnavailablePredicate = NonNullable<CalendarPolicies['unavailable']>
export type WeekStart = NonNullable<CalendarPolicies['weekStartsOn']>

export type CalendarPeriodUnit = Exclude<CalendarUnit, 'day'>

export interface CalendarPeriodDetails {
  readonly unit: CalendarPeriodUnit
  /** ISO weekday a week starts on; used only by the week unit, defaults to 1. */
  readonly weekStartsOn?: WeekStart
}

export function isCalendarValueAvailable(value: CalendarDateValue, policies: CalendarPolicies = {}): boolean {
  if (value.year < 1 || value.year > 9_999) return false
  return !(policies.min !== undefined && compareDateValues(value, policies.min) < 0)
    && !(policies.max !== undefined && compareDateValues(value, policies.max) > 0)
    && policies.unavailable?.(value) !== true
}

/** The first day of the period that contains the value; weeks start on `weekStartsOn`. */
export function createDatePeriodStart(value: DateValue, details: CalendarPeriodDetails): DateValue {
  return unwrap(tryCreateDatePeriodStart(value, details))
}

export function tryCreateDatePeriodStart(value: DateValue, details: CalendarPeriodDetails): TemporalResult<DateValue> {
  const valid = tryCreateDateValue(value.year, value.month, value.day)
  if (!valid.ok) return valid
  if (details.unit === 'year') return tryCreateDateValue(valid.value.year, 1, 1)
  if (details.unit === 'month') return tryCreateDateValue(valid.value.year, valid.value.month, 1)
  const weekStartsOn = details.weekStartsOn ?? 1
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  return addDateDays(valid.value, -((dateDayOfWeek(valid.value) - weekStartsOn + 7) % 7))
}

/**
 * The inclusive day range covered by a period, or by the periods from the first to the last of a range.
 * A range end names the first day of its last period, so the result runs to the end of that period.
 */
export function createDatePeriodRange(value: DateValue | DateRange, details: CalendarPeriodDetails): DateRange {
  return unwrap(tryCreateDatePeriodRange(value, details))
}

export function tryCreateDatePeriodRange(value: DateValue | DateRange, details: CalendarPeriodDetails): TemporalResult<DateRange> {
  const first = 'start' in value ? value.start : value
  const last = 'start' in value ? value.end : value
  const start = tryCreateDatePeriodStart(first, details)
  if (!start.ok) return start
  const lastStart = tryCreateDatePeriodStart(last, details)
  if (!lastStart.ok) return lastStart
  if (compareDateValues(start.value, lastStart.value) > 0) return fail('construction', 'inverted-date-range', 'Date range start must not follow its end.')
  const next = details.unit === 'year' ? addDateYears(lastStart.value, 1)
    : details.unit === 'month' ? addDateMonths(lastStart.value, 1)
      : addDateDays(lastStart.value, 7)
  const end = next.ok ? addDateDays(next.value, -1) : ok(LAST_DATE)
  return end.ok ? ok(Object.freeze({ start: start.value, end: end.value })) : end
}

/**
 * The policies of a picker of periods, asked about any day: a day passes when the period it stands for can be picked.
 * A period can be picked when it overlaps [min, max] and `unavailable` lets its first day pass.
 */
export function createCalendarPeriodPolicies<Policies extends CalendarPolicies>(policies: Policies, details: CalendarPeriodDetails): Policies {
  const { min, max, unavailable } = policies
  // Bounds that contradict each other stay as given, for the validation that rejects them.
  if (min !== undefined && max !== undefined && compareDateValues(min, max) > 0) return policies
  const period: CalendarPeriodDetails = { ...details, ...policies.weekStartsOn === undefined ? {} : { weekStartsOn: policies.weekStartsOn } }
  const first = min === undefined ? undefined : tryCreateDatePeriodStart(min, period)
  const last = max === undefined ? undefined : tryCreateDatePeriodRange(max, period)
  return {
    ...policies,
    ...first?.ok === true ? { min: first.value } : {},
    ...last?.ok === true ? { max: last.value.end } : {},
    ...typeof unavailable === 'function' ? {
      unavailable: (value: DateValue) => {
        const start = tryCreateDatePeriodStart(value, period)
        return !start.ok || unavailable(start.value)
      },
    } : {},
  }
}

export function isCalendarPeriodAvailable(value: DateValue, details: CalendarPeriodDetails & { readonly policies?: CalendarPolicies }): boolean {
  const { policies = {}, ...period } = details
  const start = tryCreateDatePeriodStart(value, { ...period, weekStartsOn: policies.weekStartsOn ?? period.weekStartsOn ?? 1 })
  return start.ok && isCalendarValueAvailable(start.value, createCalendarPeriodPolicies(policies, period))
}

export function validateCalendarPolicies(policies: CalendarPolicies): TemporalResult<true> {
  const { unavailable, min, max, maxScan, weekStartsOn } = policies
  if (unavailable !== undefined && typeof unavailable !== 'function') return fail('construction', 'invalid-calendar-unavailable-policy', 'Calendar unavailable policy must be a function.')
  if (min !== undefined) { const valid = tryCreateDateValue(min.year, min.month, min.day); if (!valid.ok) return valid }
  if (max !== undefined) { const valid = tryCreateDateValue(max.year, max.month, max.day); if (!valid.ok) return valid }
  if (min !== undefined && max !== undefined && compareDateValues(min, max) > 0) return fail('construction', 'inverted-calendar-bounds', 'Calendar minimum must not follow its maximum.')
  if (maxScan !== undefined && (!Number.isSafeInteger(maxScan) || maxScan < 1)) return fail('construction', 'invalid-calendar-max-scan', 'Calendar max scan must be a positive safe integer.')
  return weekStartsOn === undefined || isWeekStart(weekStartsOn) ? ok(true) : invalidWeekStart()
}

export function isWeekStart(value: number): value is WeekStart { return Number.isSafeInteger(value) && value >= 1 && value <= 7 }
export function invalidWeekStart(): TemporalResult<never> { return fail('construction', 'invalid-week-start', 'Week start must be an ISO weekday from 1 through 7.') }
