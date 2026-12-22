import type { DateValue } from '../values/date.js'
import type { DateTimeValue } from '../values/date-time.js'
import { createTimeValue, timeToMilliseconds, type TimeValue } from '../values/time.js'

interface Bounds<Value> {
  readonly min?: Value
  readonly max?: Value
}

const MINUTE = 60_000

interface TimeLimits extends Bounds<TimeValue> {
  readonly date: DateValue
  readonly dateTimeMin?: DateTimeValue
  readonly dateTimeMax?: DateTimeValue
}

/** The limits of the time on one day, from the time bounds and the date-time bounds of a picker. */
export function timeLimits(date: DateValue, time: Bounds<TimeValue> | undefined, { min, max }: Bounds<DateTimeValue>): TimeLimits {
  return { ...time, date, ...(min === undefined ? {} : { dateTimeMin: min }), ...(max === undefined ? {} : { dateTimeMax: max }) }
}

/**
 * The time a picked day takes: `time` itself when the day allows it, or else the nearest one the day does.
 * A bound such as "now" carries seconds, so the nearest whole minute is preferred while one lies inside the bounds.
 */
export function nearestTime(time: TimeValue, { empty, min, max }: Bounds<TimeValue> & { readonly empty: boolean }): TimeValue {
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
