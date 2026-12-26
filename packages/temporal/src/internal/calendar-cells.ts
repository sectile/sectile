/** What a calendar says about one of its cells: a day, or a month or a year that it shows instead of days. */
import { compareDateValues, daysInMonth, type DateValue } from '../values/date.js'
import { isCalendarValueAvailable, type CalendarDateValue, type CalendarPolicies, type WeekStart } from './calendar-policies.js'
import { findCalendarDate, type CalendarUnit } from './calendar-search.js'
import { calendarUnitValue, type CalendarViewMode } from './calendar-transition.js'

export type CalendarCellUnit = 'day' | 'month' | 'year'

/** The cells that a calendar shows: what it picks, or the months of a year that lead to its days. */
export function shownCellUnit(unit: CalendarUnit, viewMode: CalendarViewMode): CalendarCellUnit {
  return unit === 'month' || unit === 'year' ? unit : viewMode === 'year' ? 'month' : 'day'
}

export interface CalendarCell {
  /** Whether the value, an end of the range or the first end of a range being picked lies here. */
  readonly selected: boolean
  /** Whether the range reaches over the cell, from its first to its last one. Never true for a value that is no range. */
  readonly inRange: boolean
  readonly highlighted: boolean
  /** Whether something in the cell can be picked. */
  readonly available: boolean
}

export interface CalendarCellState {
  /** The value as the calendar names it: one day or the first day of a period, or both ends of a range. */
  readonly days: readonly DateValue[]
  readonly anchor: DateValue | null
  readonly highlighted: DateValue
}

export interface CalendarCellRules {
  readonly unit: CalendarUnit
  readonly weekStartsOn: WeekStart
  /** The rules of the calendar, asked about any day. */
  readonly offered: CalendarPolicies
}

export function readCalendarCell(
  date: CalendarDateValue, cell: CalendarCellUnit, { state: { days, anchor, highlighted }, rules }: {
    readonly state: CalendarCellState
    readonly rules: CalendarCellRules
  },
): CalendarCell {
  // A day belongs to the week that is picked. A longer cell holds the days that name what is picked.
  const day = cell === 'day' ? calendarUnitValue(date, rules.unit, rules.weekStartsOn) : null
  const [first, last] = day === null ? spanOf(date, cell) : day.ok ? [day.value, day.value] : [date, date]
  const holds = (named: DateValue): boolean => compareDateValues(first, named) <= 0 && compareDateValues(named, last) <= 0
  const [start, end] = days
  return {
    selected: days.some(holds) || (anchor !== null && holds(anchor)),
    inRange: end !== undefined && compareDateValues(start!, last) <= 0 && compareDateValues(first, end) <= 0,
    highlighted: day === null ? holds(highlighted) : compareDateValues(date, highlighted) === 0,
    available: day === null && cell !== rules.unit ? offers([first, last], rules) : isCalendarValueAvailable(date, rules.offered),
  }
}

/** Whether a day of a cell that is longer than what is picked can be picked. */
function offers([first, last]: readonly [DateValue, DateValue], { unit, weekStartsOn, offered }: CalendarCellRules): boolean {
  const { min = first, max = last, maxScan: limit = 366 } = offered
  const found = findCalendarDate({
    target: first, first: compareDateValues(first, min) < 0 ? min : first, last: compareDateValues(last, max) > 0 ? max : last, direction: 1,
  }, { unit, weekStartsOn, limit, allows: day => isCalendarValueAvailable(day, offered) })
  return found.ok && found.value !== null
}

function spanOf({ year, month }: DateValue, cell: CalendarCellUnit): readonly [DateValue, DateValue] {
  const [from, to] = cell === 'year' ? [1, 12] : [month, month]
  return [{ year, month: from, day: 1 }, { year, month: to, day: daysInMonth(year, to) }]
}
