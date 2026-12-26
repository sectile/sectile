import type { TemporalResult } from '../error.js'
import { fail, ok } from './foundation.js'
import { dateDayOfWeek, dateToOrdinal, daysInMonth, ordinalToDate, type DateValue } from '../values/date.js'

/** What a calendar picks: a day, or the week, month or year that a day stands for. */
export type CalendarUnit = 'day' | 'week' | 'month' | 'year'
type CalendarPeriod = Exclude<CalendarUnit, 'day'>

export const FIRST_DATE: DateValue = /* @__PURE__ */ Object.freeze({ year: 1, month: 1, day: 1 })
export const LAST_DATE: DateValue = /* @__PURE__ */ Object.freeze({ year: 9_999, month: 12, day: 31 })

/** Dates as numbers in a row. Weeks count in days, because a highlight keeps its weekday. */
interface Scale { readonly of: (date: DateValue) => number; readonly at: (position: number) => DateValue }
const days: Scale = { of: dateToOrdinal, at: ordinalToDate }
const scales: Readonly<Record<CalendarUnit, Scale>> = {
  day: days,
  week: days,
  month: {
    of: ({ year, month }) => year * 12 + month - 1,
    at: position => Object.freeze({ year: Math.floor(position / 12), month: position % 12 + 1, day: 1 }),
  },
  year: { of: ({ year }) => year, at: year => Object.freeze({ year, month: 1, day: 1 }) },
}

export interface CalendarSearch {
  /** The day a person asks for. The search starts at the nearest day between `first` and `last`. */
  readonly target: DateValue
  readonly first: DateValue
  readonly last: DateValue
  /** The way the search goes on once the periods around the target have no day to offer. */
  readonly direction: -1 | 1
  /** The periods of the target that are looked through first, from the target outwards. */
  readonly within?: readonly CalendarPeriod[]
}

export interface CalendarSearchRules {
  readonly unit: CalendarUnit
  readonly weekStartsOn: number
  readonly allows: (date: DateValue) => boolean
  readonly limit: number
}

/** The nearest date that a search may reach, or null when nothing between its ends can be picked. */
export function findCalendarDate(search: CalendarSearch, rules: CalendarSearchRules): TemporalResult<DateValue | null> {
  const { unit, allows, limit } = rules, scale = scales[unit]
  let examined = 0
  for (const position of positions(search, rules)) {
    if (examined === limit) return fail('resource-rejection', 'calendar-scan-exhausted', 'Calendar did not find an available date within maxScan.', { maxScan: limit })
    examined += 1
    const date = scale.at(position)
    if (allows(date)) return ok(date)
  }
  return ok(null)
}

function* positions({ target, direction, within = [], ...ends }: CalendarSearch, { unit, weekStartsOn }: CalendarSearchRules): Generator<number, void> {
  const { of, at } = scales[unit], first = of(ends.first), last = of(ends.last)
  if (first > last) return
  const start = Math.min(last, Math.max(first, of(target)))
  // Everything from `low` to `high` has been looked at.
  let low = start, high = start
  yield start
  for (const period of within) {
    const [from, to] = periodOf(at(start), period, weekStartsOn, unit)
    const bottom = Math.max(first, from), top = Math.min(last, to)
    while (low > bottom || high < top) {
      const ahead = high < top ? high + 1 - start : Infinity, behind = low > bottom ? start - low + 1 : Infinity
      yield ahead < behind || (ahead === behind && direction > 0) ? high += 1 : low -= 1
    }
  }
  for (const way of [direction, -direction]) {
    if (way > 0) while (high < last) yield high += 1
    else while (low > first) yield low -= 1
  }
}

function periodOf(date: DateValue, period: CalendarPeriod, weekStartsOn: number, unit: CalendarUnit): readonly [number, number] {
  const { of } = scales[unit], { year, month } = date
  if (period === 'week') {
    const day = of(date)
    if (scales[unit] !== days) return [day, day]
    const start = day - (dateDayOfWeek(date) - weekStartsOn + 7) % 7
    return [start, start + 6]
  }
  const [first, last] = period === 'year' ? [1, 12] : [month, month]
  return [of({ year, month: first!, day: 1 }), of({ year, month: last!, day: daysInMonth(year, last!) })]
}
