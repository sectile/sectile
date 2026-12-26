/** What the pickers of a date with a time allow: the times of a day, the days of a calendar and whole moments. */
import type { TemporalResult } from '../error.js'
import type { TimeFieldPolicies } from '../fields/time-field.js'
import { compareDateTimeValues, tryCreateDateTimeValue, type DateTimeValue } from '../values/date-time.js'
import { compareDateValues, type DateValue } from '../values/date.js'
import { compareTimeValues, createTimeValue, timeToMilliseconds, tryCreateTimeValue, type TimeValue } from '../values/time.js'
import { isCalendarValueAvailable, validateCalendarPolicies } from './calendar-policies.js'
import { fail, ok, transitionFailure } from './foundation.js'
import type { DatePickerPolicies } from './picker-transition.js'

interface Bounds<Value> {
  readonly min?: Value
  readonly max?: Value
}

export interface DateTimeChoiceLimits extends Pick<TimeFieldPolicies, 'min' | 'max'> {
  readonly date: DateValue | null
  readonly dateTimeMin?: DateTimeValue
  readonly dateTimeMax?: DateTimeValue
  readonly opposite?: DateTimeValue
  readonly endpoint?: 'start' | 'end'
}

export interface TimeChoiceInterval extends Pick<TimeFieldPolicies, 'min' | 'max'> {
  readonly empty: boolean
}

/** Intersect the numeric limits of a time choice for one civil date. */
export function dateTimeChoiceInterval(limits: DateTimeChoiceLimits): TimeChoiceInterval {
  const { date, opposite, endpoint } = limits
  let { min, max, dateTimeMin: lower, dateTimeMax: upper } = limits
  if (date !== null) {
    if (opposite !== undefined) {
      if (endpoint === 'end' && (lower === undefined || compareDateTimeValues(opposite, lower) > 0)) lower = opposite
      if (endpoint === 'start' && (upper === undefined || compareDateTimeValues(opposite, upper) < 0)) upper = opposite
    }
    if (lower !== undefined) {
      const order = compareDateValues(date, lower.date)
      if (order < 0) return { empty: true }
      if (order === 0 && (min === undefined || compareTimeValues(min, lower.time) < 0)) min = lower.time
    }
    if (upper !== undefined) {
      const order = compareDateValues(date, upper.date)
      if (order > 0) return { empty: true }
      if (order === 0 && (max === undefined || compareTimeValues(max, upper.time) > 0)) max = upper.time
    }
  }
  return { empty: min !== undefined && max !== undefined && compareTimeValues(min, max) > 0,
    ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) }
}

/** The limits of the time on one day, from the time bounds and the date-time bounds of a picker. */
export function timeLimits(date: DateValue, time: Bounds<TimeValue> | undefined, { min, max }: Bounds<DateTimeValue>): DateTimeChoiceLimits {
  return { ...boundsOf(time), date, ...(min === undefined ? {} : { dateTimeMin: min }), ...(max === undefined ? {} : { dateTimeMax: max }) }
}

export function boundsOf<Value>({ min, max }: Bounds<Value> = {}): Bounds<Value> {
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) }
}

const MINUTE = 60_000

/**
 * The time a picked day takes: `time` itself when the day allows it, or else the nearest one the day does.
 * A bound such as "now" carries seconds, so the nearest whole minute is preferred while one lies inside the bounds.
 */
export function nearestTime(time: TimeValue, { empty, min, max }: TimeChoiceInterval): TimeValue {
  if (empty) return time
  const ticks = timeToMilliseconds(time)
  const lower = min === undefined ? 0 : timeToMilliseconds(min)
  const upper = max === undefined ? Infinity : timeToMilliseconds(max)
  if (ticks >= lower && ticks <= upper) return time
  const minute = ticks < lower ? Math.ceil(lower / MINUTE) : Math.floor(upper / MINUTE)
  return minute * MINUTE >= lower && minute * MINUTE <= upper && minute < 24 * 60
    ? createTimeValue(Math.floor(minute / 60), minute % 60)
    : (ticks < lower ? min : max) ?? time
}

const noDate = (): boolean => true

/**
 * The calendar policies of a date-time picker: its date policies narrowed to the dates its `min` and `max` reach.
 * Returns `policies.date` itself when neither bound is set.
 */
export function dateTimeCalendarPolicies(
  policies: Pick<DateTimePolicies, 'date' | 'min' | 'max'>,
): DatePickerPolicies | undefined {
  const { date, min, max } = policies
  if (min === undefined && max === undefined) return date
  const start = min !== undefined && (date?.min === undefined || compareDateValues(min.date, date.min) > 0) ? min.date : date?.min
  const end = max !== undefined && (date?.max === undefined || compareDateValues(max.date, date.max) < 0) ? max.date : date?.max
  // Disjoint date and date-time bounds leave no selectable day.
  if (start !== undefined && end !== undefined && compareDateValues(start, end) > 0) return { ...date, unavailable: noDate }
  return { ...date, ...(start === undefined ? {} : { min: start }), ...(end === undefined ? {} : { max: end }) }
}

export interface DateTimePolicies extends Bounds<DateTimeValue> {
  readonly date?: DatePickerPolicies
  readonly required?: boolean
  readonly unavailable?: (value: DateTimeValue) => boolean
}

/** The kind of a picker, which its error codes and messages name. */
export type DateTimeKind = 'date-time' | 'date-time-range'

export function validateDateTimePolicies(policies: DateTimePolicies, kind: DateTimeKind): TemporalResult<true> {
  const { min, max, unavailable, date } = policies
  if (unavailable !== undefined && typeof unavailable !== 'function') {
    return fail('construction', `invalid-${kind}-picker-unavailable-policy`, `The unavailable policy of a ${kind} picker must be a function.`)
  }
  for (const bound of [min, max]) {
    const valid = bound === undefined ? undefined : tryCreateDateTimeValue(bound.date, bound.time)
    if (valid?.ok === false) return valid
  }
  if (min !== undefined && max !== undefined && compareDateTimeValues(min, max) > 0) {
    return fail('construction', `inverted-${kind}-picker-bounds`, `The minimum of a ${kind} picker must not follow its maximum.`)
  }
  return date === undefined ? ok(true) : validateCalendarPolicies(date)
}

export function checkTime(value: TimeValue, bounds: Bounds<TimeValue> | undefined, name: Time): TemporalResult<TimeValue> {
  const valid = tryCreateTimeValue(value.hour, value.minute, value.second, value.millisecond)
  if (!valid.ok) return transitionFailure(valid)
  if (bounds?.min !== undefined && compareTimeValues(valid.value, bounds.min) < 0) {
    return fail('transition-rejection', `${name}-below-minimum`, 'The time is below its minimum.')
  }
  if (bounds?.max !== undefined && compareTimeValues(valid.value, bounds.max) > 0) {
    return fail('transition-rejection', `${name}-above-maximum`, 'The time is above its maximum.')
  }
  return valid
}
type Time = 'date-time-picker-time' | 'date-time-range-picker-start-time' | 'date-time-range-picker-end-time'

/** Whether a picker takes a moment: its day, its time and both together. */
export function checkDateTime(
  requested: DateTimeValue, policies: DateTimePolicies & { readonly time?: Bounds<TimeValue> | undefined }, name: Time,
): TemporalResult<DateTimeValue> {
  const value = tryCreateDateTimeValue(requested.date, requested.time)
  if (!value.ok) return transitionFailure(value)
  const kind = name === 'date-time-picker-time' ? 'date-time' : 'date-time-range'
  if (!isCalendarValueAvailable(value.value.date, policies.date)) return dateUnavailable(kind)
  const time = checkTime(value.value.time, policies.time, name)
  if (!time.ok) return time
  if (policies.min !== undefined && compareDateTimeValues(value.value, policies.min) < 0) {
    return fail('transition-rejection', `${kind}-picker-value-below-minimum`, 'The date and time are below their minimum.')
  }
  if (policies.max !== undefined && compareDateTimeValues(value.value, policies.max) > 0) {
    return fail('transition-rejection', `${kind}-picker-value-above-maximum`, 'The date and time are above their maximum.')
  }
  return policies.unavailable?.(value.value) === true
    ? fail('transition-rejection', `${kind}-picker-value-unavailable`, 'The date and time are unavailable.') : value
}

export function dateUnavailable(kind: DateTimeKind): TemporalResult<never> {
  return fail('transition-rejection', `${kind}-picker-date-unavailable`, 'The date is outside its selectable domain.')
}

export function dateTimeRequired(kind: DateTimeKind): TemporalResult<never> {
  return fail('transition-rejection', `${kind}-picker-value-required`, `The ${kind} picker requires a value.`)
}
