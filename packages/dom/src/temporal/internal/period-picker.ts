import type { PeriodPickerNavigationEvent, MonthPickerEvent } from '@sectile/temporal/month-picker'
import { compareDateValues, dateRangeContains, type DateValue } from '@sectile/temporal/date-field'
import { calendarID, createCalendarPeriodPolicies, isCalendarPeriodAvailable, tryCreateDatePeriodRange, tryCreateDatePeriodStart } from '@sectile/temporal/calendar'
import type { DatePickerPolicies, DatePickerState } from '@sectile/temporal/date-picker'
import type { DateRangePickerState } from '@sectile/temporal/date-range-picker'
import type { DOMTemporalResult } from './temporal.result.js'
import { setDatePickerCellAttributes, setDatePickerCellAvailability } from './date-picker-cell.js'

interface PeriodCellOptions { readonly policies?: DatePickerPolicies | undefined; readonly disabled?: boolean | undefined }

/** Private host capabilities supplied only by period entrypoints. */
export interface PeriodPickerHost<State> {
  readonly createKeyEvent: (referenceYear: number) => (input: KeyboardEvent, key: string) => MonthPickerEvent | null
  readonly projectCell: (element: HTMLElement, value: DateValue, state: State, options: PeriodCellOptions) => void
  /** Whether the period that holds a day can be picked, so its cell can take focus. */
  readonly isPeriodAvailable: (value: DateValue, policies?: DatePickerPolicies) => boolean
  /** One selected period covers several day cells. */
  readonly multiselectable?: boolean
  /** The canonical value of a typed day, and the policies its editor validates against. */
  readonly normalizeValue?: (value: DateValue, policies?: DatePickerPolicies) => DateValue
  readonly fieldPolicies?: (policies: DatePickerPolicies) => DatePickerPolicies
}

export function createPeriodPickerHost(
  unit: 'month' | 'year',
  normalize: (value: DateValue) => DOMTemporalResult<DateValue>,
): PeriodPickerHost<DatePickerState | DateRangePickerState> {
  const isPeriodAvailable = (value: DateValue, policies?: DatePickerPolicies): boolean =>
    isCalendarPeriodAvailable(value, { unit, ...policies === undefined ? {} : { policies } })
  return {
    createKeyEvent: (referenceYear) => (input, key) => toPeriodPickerEvent(input, { key, unit, referenceYear }),
    isPeriodAvailable,
    projectCell: (element, value, state, { policies, disabled }) => {
      const canonical = normalize(value)
      if (!canonical.ok) {
        element.setAttribute('role', 'gridcell')
        element.removeAttribute('data-date-picker-id')
        element.setAttribute('aria-selected', 'false')
        setDatePickerCellAvailability(element, false)
        element.tabIndex = -1
        return
      }
      const range = 'calendar' in state
      const calendar = range ? state.calendar : state
      const highlighted = normalize(calendar.highlighted)
      const selected = range
        ? (state.value !== null && dateRangeContains(state.value, canonical.value))
          || (state.anchor !== null && compareDateValues(state.anchor, canonical.value) === 0)
        : state.value !== null && compareDateValues(state.value, canonical.value) === 0
      element.dataset['datePickerId'] = calendarID(canonical.value)
      setDatePickerCellAttributes(element, {
        selected, highlighted: highlighted.ok && compareDateValues(highlighted.value, canonical.value) === 0,
        available: isPeriodAvailable(canonical.value, policies), rootDisabled: disabled,
      })
    },
  }
}

/**
 * Private host capability of the week entrypoints: day cells keep the day grid and its keys, and every cell of a
 * selected week (or of the weeks of a range) is selected. Temporal owns week normalization and availability.
 */
export function createWeekPickerHost(): Omit<PeriodPickerHost<DatePickerState | DateRangePickerState>, 'createKeyEvent'> {
  const week = (policies?: DatePickerPolicies) => ({ unit: 'week', weekStartsOn: policies?.weekStartsOn ?? 1 }) as const
  const isPeriodAvailable = (value: DateValue, policies?: DatePickerPolicies): boolean =>
    isCalendarPeriodAvailable(value, { ...week(policies), ...policies === undefined ? {} : { policies } })
  return {
    multiselectable: true,
    isPeriodAvailable,
    normalizeValue: (value, policies) => {
      const start = tryCreateDatePeriodStart(value, week(policies))
      return start.ok ? start.value : value
    },
    fieldPolicies: policies => createCalendarPeriodPolicies(policies, week(policies)),
    projectCell: (element, value, state, { policies, disabled }) => {
      const details = week(policies)
      const range = 'calendar' in state
      const calendar = range ? state.calendar : state
      const start = tryCreateDatePeriodStart(value, details)
      let selected = false
      if (start.ok) {
        if (range) {
          const covered = state.value === null ? null : tryCreateDatePeriodRange(state.value, details)
          selected = (covered !== null && covered.ok && dateRangeContains(covered.value, value))
            || (state.anchor !== null && compareDateValues(state.anchor, start.value) === 0)
        } else {
          selected = state.value !== null && compareDateValues(state.value, start.value) === 0
        }
      }
      element.dataset['datePickerId'] = calendarID(value)
      setDatePickerCellAttributes(element, {
        selected, highlighted: compareDateValues(calendar.highlighted, value) === 0,
        available: isPeriodAvailable(value, policies), rootDisabled: disabled,
      })
    },
  }
}

export type { MonthPickerEvent as PeriodPickerEvent } from '@sectile/temporal/month-picker'

/** Translate browser keys; Temporal owns cell strides, page bounds and eligibility. */
function toPeriodPickerEvent(
  input: KeyboardEvent, { key, unit, referenceYear }: { readonly key: string; readonly unit: 'month' | 'year'; readonly referenceYear: number },
): MonthPickerEvent | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  const direction: PeriodPickerNavigationEvent['direction'] | null =
    key === 'ArrowLeft' ? 'previous' : key === 'ArrowRight' ? 'next'
      : key === 'ArrowUp' ? 'above' : key === 'ArrowDown' ? 'below'
        : key === 'PageUp' ? 'previous-page' : key === 'PageDown' ? 'next-page'
          : key === 'Home' ? 'start' : key === 'End' ? 'end' : null
  if (direction !== null) return { type: 'navigate-period', unit, direction, referenceYear }
  if (key === 'Enter' || key === ' ') return 'select-highlighted'
  if (key === 'Escape') return 'close'
  return null
}
