import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../../error.js'
import { applyPeriodPickerNavigation, type PeriodPickerNavigationEvent } from './period.navigation.js'
export type {
  PeriodPickerNavigationEvent,
} from './period.navigation.js'
import { createDateValue, tryCreateDateValue, type DateValue } from '../../values/date.js'
import { fail, freezeArray, ok } from '../../internal/foundation.js'
import { createCalendarPeriodPolicies, tryCreateCalendarYearList, type CalendarYearListOptions } from '../../calendar.js'
import { createCalendarList, type CalendarList } from '../../internal/calendar-list.js'
import {
  applyDatePickerEvent,
  tryCreateDatePickerState,
  type DatePickerCommand,
  type DatePickerEvent,
  type DatePickerPolicies,
  type DatePickerState,
  type DatePickerStateInput,
  type DatePickerUpdate,
} from '../date-picker.js'

export type YearPickerValue = DateValue
export interface YearPickerCellValue { readonly year: number }
export type YearPickerState = DatePickerState
export type YearPickerStateInput = DatePickerStateInput
export type YearPickerEvent = DatePickerEvent | PeriodPickerNavigationEvent | { readonly type: 'select-year'; readonly value: YearPickerCellValue }
export type YearPickerCommand = DatePickerCommand
export type YearPickerPolicies = DatePickerPolicies
export type YearPickerUpdate = DatePickerUpdate

export function createYearPickerValue(year: number): YearPickerValue {
  return createDateValue(year, 1, 1)
}

export function tryCreateYearPickerValue(year: number): TemporalResult<YearPickerValue> {
  return tryCreateDateValue(year, 1, 1)
}

/** Maximum cells per year page, equal to the supported civil-year domain cardinality. */
export const MAX_YEAR_PICKER_PAGE_SIZE = 9_999

/** Creates at most MAX_YEAR_PICKER_PAGE_SIZE cells; the default page contains 12. */
export function createYearPickerPage(year: number, pageSize = 12): readonly (readonly YearPickerCellValue[])[] {
  return unwrap(tryCreateYearPickerPage(year, pageSize))
}

/** Rejects sizes above MAX_YEAR_PICKER_PAGE_SIZE before allocating projection rows or cells. */
export function tryCreateYearPickerPage(year: number, pageSize = 12): TemporalResult<readonly (readonly YearPickerCellValue[])[]> {
  if (!Number.isSafeInteger(year)) return fail('construction', 'invalid-year-picker-year', 'Year picker year must be a safe integer.')
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) return fail('construction', 'invalid-year-picker-page-size', 'Year picker page size must be a positive safe integer.')
  if (pageSize > MAX_YEAR_PICKER_PAGE_SIZE) return fail('resource-rejection', 'year-picker-page-size-exceeded', 'Year picker page size exceeds its supported cell ceiling.', { pageSize, ceiling: MAX_YEAR_PICKER_PAGE_SIZE })
  const columns = 4
  const before = Math.floor(pageSize / 2)
  const after = pageSize - before - 1
  if (year < Number.MIN_SAFE_INTEGER + before || year > Number.MAX_SAFE_INTEGER - after) {
    return fail('construction', 'invalid-year-picker-year', 'Year picker page must contain only safe-integer years.', { year, pageSize })
  }
  const start = year - before
  const rows: YearPickerCellValue[][] = []
  for (let row = 0; row < Math.ceil(pageSize / columns); row += 1) {
    const values: YearPickerCellValue[] = []
    for (let column = 0; column < columns; column += 1) {
      const offset = row * columns + column
      if (offset < pageSize) values.push(Object.freeze({ year: start + offset }))
    }
    rows.push(values)
  }
  return ok(freezeArray(rows.map((values) => freezeArray(values))))
}

export interface YearPickerPageListOptions extends CalendarYearListOptions {
  /** The year that `navigate-period` events count their pages from. Default is `around`. */
  readonly referenceYear?: number
}

export function createYearPickerPageList(options: YearPickerPageListOptions): CalendarList<YearPickerCellValue> { return unwrap(tryCreateYearPickerPageList(options)) }

/**
 * The pages of twelve years one after another. A period is the year its page is made around, for `createYearPickerPage`,
 * and any year of a page finds it. Pages at a bound also hold the years beyond it.
 */
export function tryCreateYearPickerPageList({ referenceYear, ...options }: YearPickerPageListOptions): TemporalResult<CalendarList<YearPickerCellValue>> {
  const years = tryCreateCalendarYearList(options)
  if (!years.ok) return years
  const { size, around, at } = years.value, reference = referenceYear ?? at(around).year
  if (!Number.isSafeInteger(reference)) return fail('construction', 'invalid-year-picker-year', 'Year picker year must be a safe integer.')
  const page = ({ year }: YearPickerCellValue): number => Math.floor((year - reference + 6) / 12)
  const first = page(at(0)), last = page(at(size - 1))
  return ok(createCalendarList({
    size: last - first + 1, around: page(at(around)) - first, rowsBefore: index => index * 3,
    at: index => Object.freeze({ year: reference + (first + index) * 12 }),
    indexOf: year => { const index = page(year); return index >= first && index <= last ? index - first : -1 },
    rowOf: date => Math.floor((date.year - reference + 6 - page(date) * 12) / 4),
  }))
}

export function createYearPickerState(input: YearPickerStateInput = {}): YearPickerState {
  return unwrap(tryCreateYearPickerState(input))
}

export function tryCreateYearPickerState(input: YearPickerStateInput = {}): TemporalResult<YearPickerState> {
  if (input.value === undefined || input.value === null) return tryCreateDatePickerState(input)
  const value = tryCreateYearPickerValue(input.value.year)
  return value.ok ? tryCreateDatePickerState({ ...input, value: value.value }) : value
}

export function applyYearPickerEvent(state: YearPickerState, event: YearPickerEvent, requested: YearPickerPolicies = {}): TemporalResult<YearPickerUpdate> {
  const policies = createCalendarPeriodPolicies(requested, { unit: 'year' })
  const valid = tryCreateYearPickerState(state)
  if (!valid.ok) return { ok: false, error: { ...valid.error, class: 'transition-rejection' } }
  if (typeof event === 'object' && event.type === 'navigate-period') return applyPeriodPickerNavigation(valid.value, event, policies)
  if (event === 'select-highlighted' || (typeof event === 'object' && event.type === 'select-year')) {
    const requested = event === 'select-highlighted' ? valid.value.highlighted : event.value
    const value = tryCreateYearPickerValue(requested.year)
    if (!value.ok) return { ok: false, error: { ...value.error, class: 'transition-rejection' } }
    return applyDatePickerEvent(valid.value, { type: 'select', value: value.value }, policies)
  }
  if (typeof event === 'object' && (event.type === 'select' || event.type === 'set-value') && event.value !== null) {
    const value = tryCreateYearPickerValue(event.value.year)
    if (!value.ok) return { ok: false, error: { ...value.error, class: 'transition-rejection' } }
    return applyDatePickerEvent(valid.value, { ...event, value: value.value }, policies)
  }
  return applyDatePickerEvent(valid.value, event, policies)
}
