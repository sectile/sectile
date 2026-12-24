import type { DateValue } from '../values/date.js'

/** The space one row and the title of a period take, in any one unit. */
export interface CalendarListSizes {
  readonly row: number
  readonly title: number
}

/** Where each period of a list lies, from the rows it has. A list without titles has a title size of 0. */
export interface CalendarListLayout {
  readonly size: number
  /** The index of the period the list was made around. */
  readonly around: number
  /** The rows of all periods before `index`, which may be `size` for the rows of the whole list. */
  rowsBefore(index: number): number
  /** The period that covers a distance from the start of the list; the first or last one beyond its ends. */
  indexAt(distance: number, sizes: CalendarListSizes): number
}

/** Periods one after another, each a title above its own rows, such as months above their weeks. */
export interface CalendarList<Period> extends CalendarListLayout {
  at(index: number): Period
  /** The index of a period, or -1 when the list does not reach it. */
  indexOf(period: Period): number
  /** The row of a date inside its period, counted from 0. */
  rowOf(date: DateValue): number
}

/** Finds a period by distance in logarithmic time, so a list only states the rows before each one. */
export function createCalendarList<Period>(list: Omit<CalendarList<Period>, 'indexAt'>): CalendarList<Period> {
  return Object.freeze({
    ...list,
    indexAt: (distance: number, { row, title }: CalendarListSizes) => {
      let low = 0, high = list.size - 1
      while (low < high) {
        const middle = Math.ceil((low + high) / 2)
        if (list.rowsBefore(middle) * row + middle * title <= distance) low = middle
        else high = middle - 1
      }
      return low
    },
  })
}

// An open side ends after a lifetime, and a bound is followed further. Beyond that the list would be longer than a browser can lay out.
const OPEN_YEARS = 100
const BOUND_YEARS = 500

/** Numbers of the first and last period of a list and of the one it is made around, counted from 0 at year 1. */
export function calendarListReach(around: number, perYear: 1 | 12, { min, max }: { readonly min?: number | undefined; readonly max?: number | undefined }): readonly [first: number, last: number, around: number] {
  const lowest = min ?? 0, highest = max ?? 9_999 * perYear - 1
  const center = Math.min(Math.max(around, lowest), highest)
  return [
    Math.max(lowest, center - perYear * (min === undefined ? OPEN_YEARS : BOUND_YEARS)),
    Math.min(highest, center + perYear * (max === undefined ? OPEN_YEARS : BOUND_YEARS)),
    center,
  ]
}
