/** What the keys of a calendar do. A host only names the key, so every host moves through a calendar in the same way. */
import { shownCellUnit } from './calendar-cells.js'
import type { CalendarUnit } from './calendar-search.js'
import type { CalendarEvent, CalendarState, PeriodPickerNavigationEvent } from './calendar-transition.js'

/** A key of a calendar. `left` and `right` are what the arrows mean in a text that runs from left to right. */
export type CalendarKey =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'start'
  | 'end'
  | 'page-up'
  | 'page-down'
  | 'shift-page-up'
  | 'shift-page-down'
  | 'select'

export type CalendarKeyEvent = Exclude<CalendarEvent, { readonly type: 'select' | 'set-value' }>

const AMONG_DAYS: Readonly<Record<CalendarKey, Extract<CalendarEvent, string>>> = {
  left: 'previous-day', right: 'next-day', up: 'previous-week', down: 'next-week', start: 'start-of-week', end: 'end-of-week',
  'page-up': 'previous-month', 'page-down': 'next-month', 'shift-page-up': 'previous-year', 'shift-page-down': 'next-year',
  select: 'select-highlighted',
}
const AMONG_PERIODS: Readonly<Record<Exclude<CalendarKey, 'select'>, PeriodPickerNavigationEvent['direction']>> = {
  left: 'previous', right: 'next', up: 'above', down: 'below', start: 'start', end: 'end',
  'page-up': 'previous-page', 'page-down': 'next-page', 'shift-page-up': 'previous-page', 'shift-page-down': 'next-page',
}

/** The event of a key in the view that a calendar shows. The months of a year are walked through as months. */
export function calendarKeyEvent(
  key: CalendarKey,
  { viewMode, highlighted: { year, month } }: Pick<CalendarState, 'viewMode' | 'highlighted'>,
  { unit, referenceYear }: { readonly unit: CalendarUnit; readonly referenceYear: number },
): CalendarKeyEvent {
  const cell = shownCellUnit(unit, viewMode)
  if (cell === 'day') return AMONG_DAYS[key]
  if (key === 'select') return cell === unit ? 'select-highlighted' : { type: 'select-month', value: { year, month } }
  return { type: 'navigate-period', unit: cell, direction: AMONG_PERIODS[key], ...(cell === 'year' && { referenceYear }) }
}
