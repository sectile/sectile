import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from './error.js'
import { transitionFailure, fail, freezeArray, ok } from './internal/foundation.js'
import { calendarListReach, createCalendarList, type CalendarList } from './internal/calendar-list.js'
import { createMachineUpdate } from './internal/machine.js'
import {
  addDateDays,
  addDateMonths,
  addDateYears,
  compareDateValues,
  dateDayOfWeek,
  daysInMonth,
  differenceInDateDays,
  formatDateValue,
  type DateRange,
  type DateValue,
  tryCreateDateValue,
} from './values/date.js'

export type { CalendarList, CalendarListLayout, CalendarListSizes } from './internal/calendar-list.js'

export interface CalendarView {
  readonly year: number
  readonly month: number
}

export type CalendarViewMode = 'week' | 'month' | 'year'

export interface CalendarMonthValue {
  readonly year: number
  readonly month: number
}

export interface CalendarPaddingValue extends DateValue {
  readonly outsideSupportedRange: true
}

export type CalendarDateValue = DateValue | CalendarPaddingValue

export interface CalendarState {
  readonly value: DateValue | null
  readonly highlighted: DateValue
  readonly view: CalendarView
  readonly viewMode: CalendarViewMode
}

export type CalendarEvent =
  | 'previous-month'
  | 'next-month'
  | 'previous-year'
  | 'next-year'
  | 'previous-day'
  | 'next-day'
  | 'previous-week'
  | 'next-week'
  | 'start-of-week'
  | 'end-of-week'
  | 'select-highlighted'
  | { readonly type: 'browse-period'; readonly unit: CalendarViewMode; readonly direction: -1 | 1 }
  | { readonly type: 'set-view-mode'; readonly value: CalendarViewMode }
  | { readonly type: 'select-month'; readonly value: CalendarMonthValue }
  | { readonly type: 'select'; readonly value: DateValue }
  | { readonly type: 'set-value'; readonly value: DateValue | null }

export type CalendarCommand =
  | { readonly type: 'value-committed'; readonly value: DateValue | null }
  | { readonly type: 'highlight-changed'; readonly value: DateValue }
  | { readonly type: 'view-mode-changed'; readonly value: CalendarViewMode }

export interface CalendarPolicies {
  readonly min?: DateValue
  readonly max?: DateValue
  readonly required?: boolean
  readonly unavailable?: (value: DateValue) => boolean
  readonly weekStartsOn?: 1 | 2 | 3 | 4 | 5 | 6 | 7
  readonly maxScan?: number
}

export type CalendarUnavailablePredicate = NonNullable<CalendarPolicies['unavailable']>

export interface CalendarUpdate {
  readonly state: CalendarState
  readonly commands: readonly CalendarCommand[]
}

export interface CalendarStateInput {
  readonly value?: DateValue | null
  readonly highlighted?: DateValue
  readonly referenceDate?: DateValue
  readonly view?: CalendarView
  readonly viewMode?: CalendarViewMode
}

export function createCalendarState(input: CalendarStateInput = {}): CalendarState {
  return unwrap(tryCreateCalendarState(input))
}

export function tryCreateCalendarState(input: CalendarStateInput = {}): TemporalResult<CalendarState> {
  const valueInput = input.value
  const referenceInput = input.referenceDate
  const highlightedInput = input.highlighted
  const viewInput = input.view
  const validValue = valueInput === undefined || valueInput === null
    ? ok<DateValue | null>(null)
    : tryCreateDateValue(valueInput.year, valueInput.month, valueInput.day)
  if (!validValue.ok) return validValue
  const value = validValue.value
  const referenceDate = referenceInput === undefined
    ? ok<DateValue | null>(null)
    : tryCreateDateValue(
      referenceInput.year,
      referenceInput.month,
      referenceInput.day,
    )
  if (!referenceDate.ok) return referenceDate
  const fallback = value ?? referenceDate.value
  if (highlightedInput === undefined && fallback === null) {
    return fail(
      'construction',
      'calendar-reference-date-required',
      'Calendar requires a value, highlighted date, or referenceDate.',
    )
  }
  const highlighted = highlightedInput ?? fallback
  if (highlighted === null) {
    return fail(
      'internal-invariant',
      'calendar-reference-date-required',
      'Calendar reference date resolution failed.',
    )
  }
  const validHighlight = tryCreateDateValue(highlighted.year, highlighted.month, highlighted.day)
  if (!validHighlight.ok) return validHighlight
  const view = viewInput ?? validHighlight.value
  const validView = tryCreateDateValue(view.year, view.month, 1)
  if (!validView.ok) return validView
  const viewMode = input.viewMode ?? 'month'
  if (!isCalendarViewMode(viewMode)) return fail('construction', 'invalid-calendar-view-mode', 'Calendar view mode must be week, month, or year.')
  return ok(calendarState(value, validHighlight.value, Object.freeze({ year: validView.value.year, month: validView.value.month }), viewMode))
}

export function applyCalendarEvent(state: CalendarState, event: CalendarEvent, policies: CalendarPolicies = {}): TemporalResult<CalendarUpdate> {
  const valid = tryCreateCalendarState(state)
  if (!valid.ok) return transitionFailure(valid)
  const policy = validateCalendarPolicies(policies)
  if (!policy.ok) return policy
  if (typeof event === 'object' && event.type === 'browse-period') {
    const target = calendarPeriodTarget(valid.value, event.unit, event.direction, policies)
    return target.ok ? moveHighlight(state, target.value, true) : target
  }
  if (typeof event === 'object' && event.type === 'set-view-mode') {
    if (!isCalendarViewMode(event.value)) return fail('transition-rejection', 'invalid-calendar-view-mode', 'Calendar view mode must be week, month, or year.')
    if (event.value === state.viewMode) return createMachineUpdate(state)
    return createMachineUpdate(calendarState(state.value, state.highlighted, state.view, event.value), [{ type: 'view-mode-changed', value: event.value }])
  }
  if (typeof event === 'object' && event.type === 'select-month') {
    const value = event.value
    const month = tryCreateDateValue(value.year, value.month, 1)
    if (!month.ok) return transitionFailure(month)
    const delta = (month.value.year - state.highlighted.year) * 12 + month.value.month - state.highlighted.month
    const highlighted = addDateMonths(state.highlighted, delta)
    if (!highlighted.ok) return highlighted
    const eligible = findEligibleInMonth(highlighted.value, month.value, policies)
    if (!eligible.ok) return eligible
    if (eligible.value === null) return fail('transition-rejection', 'calendar-month-unavailable', 'Calendar month has no available date within maxScan.')
    const view = Object.freeze({ year: eligible.value.year, month: eligible.value.month })
    const commands: CalendarCommand[] = []
    if (compareDateValues(eligible.value, state.highlighted) !== 0) commands.push({ type: 'highlight-changed', value: eligible.value })
    if (state.viewMode !== 'month') commands.push({ type: 'view-mode-changed', value: 'month' })
    return createMachineUpdate(calendarState(state.value, eligible.value, view, 'month'), commands)
  }
  if (typeof event === 'object' && event.type === 'set-value') return commit(event.value, state, policies)
  if (typeof event === 'object' && event.type === 'select') return commit(event.value, state, policies)
  if (event === 'select-highlighted') return commit(state.highlighted, state, policies)

  let moved: TemporalResult<DateValue>
  if (event === 'previous-month' || event === 'next-month') moved = addDateMonths(state.highlighted, event === 'previous-month' ? -1 : 1)
  else if (event === 'previous-year' || event === 'next-year') moved = addDateYears(state.highlighted, event === 'previous-year' ? -1 : 1)
  else if (event === 'previous-day' || event === 'next-day') moved = addDateDays(state.highlighted, event === 'previous-day' ? -1 : 1)
  else if (event === 'previous-week' || event === 'next-week') moved = addDateDays(state.highlighted, event === 'previous-week' ? -7 : 7)
  else if (event === 'start-of-week' || event === 'end-of-week') {
    const start = policies.weekStartsOn ?? 1
    const relative = (dateDayOfWeek(state.highlighted) - start + 7) % 7
    const reach = event === 'start-of-week' ? -relative : 6 - relative
    // The scan runs from the edge of the week back to the highlight, so it never leaves the week.
    for (let offset = reach; offset !== 0; offset -= Math.sign(reach)) {
      const day = addDateDays(state.highlighted, offset)
      if (day.ok && isCalendarValueAvailable(day.value, policies)) return moveHighlight(state, day.value)
    }
    return createMachineUpdate(state)
  } else return fail('transition-rejection', 'unsupported-calendar-event', 'Calendar event is unsupported.')
  if (!moved.ok) return moved
  const direction = compareDateValues(moved.value, state.highlighted) < 0 ? -1 : 1
  const eligible = findEligible(moved.value, direction, policies)
  return eligible.ok ? moveHighlight(state, eligible.value) : eligible
}

/** Find the nearest selectable date beyond the displayed period in the requested direction. */
export function findCalendarPeriodTarget(
  position: Pick<CalendarState, 'highlighted' | 'view'>,
  unit: CalendarViewMode,
  direction: -1 | 1,
  policies: CalendarPolicies = {},
): TemporalResult<DateValue | null> {
  const policy = validateCalendarPolicies(policies)
  return policy.ok ? calendarPeriodTarget(position, unit, direction, policies) : policy
}

function calendarPeriodTarget(
  position: Pick<CalendarState, 'highlighted' | 'view'>,
  unit: CalendarViewMode,
  direction: -1 | 1,
  policies: CalendarPolicies,
): TemporalResult<DateValue | null> {
  if (!isCalendarViewMode(unit) || (direction !== -1 && direction !== 1)) {
    return fail('transition-rejection', 'unsupported-calendar-event', 'Calendar period navigation requires a week, month or year and a direction of -1 or 1.')
  }
  const backwards = direction === -1
  let edge: DateValue
  if (unit === 'week') {
    const week = tryCreateCalendarWeek(position.highlighted, policies.weekStartsOn)
    if (!week.ok) return week
    const day = week.value[backwards ? 0 : 6]!
    if ('outsideSupportedRange' in day) return ok(null)
    edge = day
  } else {
    const view = position.view
    const year = view.year
    const month = unit === 'month' ? view.month : backwards ? 1 : 12
    const date = tryCreateDateValue(year, month, backwards ? 1 : daysInMonth(year, month))
    if (!date.ok) return date
    edge = date.value
  }
  const first = addDateDays(edge, direction)
  if (!first.ok) return ok(null)
  const entrance = backwards ? policies.max : policies.min
  const start = entrance !== undefined && compareDateValues(first.value, entrance) === -direction
    ? tryCreateDateValue(entrance.year, entrance.month, entrance.day)
    : first
  return start.ok ? findEligible(start.value, direction, policies, backwards ? policies.min : policies.max) : start
}

function moveHighlight(state: CalendarState, target: DateValue | null, alignView = false): TemporalResult<CalendarUpdate> {
  if (target === null) return createMachineUpdate(state)
  const changed = compareDateValues(target, state.highlighted) !== 0
  if (!changed && (!alignView || (target.year === state.view.year && target.month === state.view.month))) return createMachineUpdate(state)
  const view = Object.freeze({ year: target.year, month: target.month })
  return createMachineUpdate(calendarState(state.value, target, view, state.viewMode), changed ? [{ type: 'highlight-changed', value: target }] : [])
}

export function createCalendarWeek(value: DateValue, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): readonly CalendarDateValue[] {
  return unwrap(tryCreateCalendarWeek(value, weekStartsOn))
}

export function tryCreateCalendarWeek(value: DateValue, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): TemporalResult<readonly CalendarDateValue[]> {
  const valid = tryCreateDateValue(value.year, value.month, value.day)
  if (!valid.ok) return valid
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  const offset = (dateDayOfWeek(valid.value) - weekStartsOn + 7) % 7
  const start = addCalendarProjectionDays(valid.value, -offset)
  const days: CalendarDateValue[] = []
  for (let index = 0; index < 7; index += 1) days.push(addCalendarProjectionDays(start, index))
  return ok(freezeArray(days))
}

export function createCalendarMonth(view: CalendarView, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): readonly (readonly CalendarDateValue[])[] {
  return unwrap(tryCreateCalendarMonth(view, weekStartsOn))
}

export function tryCreateCalendarMonth(view: CalendarView, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): TemporalResult<readonly (readonly CalendarDateValue[])[]> {
  const first = tryCreateDateValue(view.year, view.month, 1)
  if (!first.ok) return first
  if (!isWeekStart(weekStartsOn)) return invalidWeekStart()
  const offset = (dateDayOfWeek(first.value) - weekStartsOn + 7) % 7
  const start = addCalendarProjectionDays(first.value, -offset)
  const rows: CalendarDateValue[][] = []
  for (let row = 0; row < 6; row += 1) {
    const cells: CalendarDateValue[] = []
    for (let column = 0; column < 7; column += 1) cells.push(addCalendarProjectionDays(start, row * 7 + column))
    rows.push(cells)
  }
  return ok(freezeArray(rows.map((row) => freezeArray(row))))
}

/** The weeks a month has, 4 to 6 of them; `null` stands where a week belongs to a neighboring month. */
export function createCalendarMonthWeeks(view: CalendarView, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): readonly (readonly (DateValue | null)[])[] {
  return unwrap(tryCreateCalendarMonthWeeks(view, weekStartsOn))
}

export function tryCreateCalendarMonthWeeks(view: CalendarView, weekStartsOn: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 1): TemporalResult<readonly (readonly (DateValue | null)[])[]> {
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
  readonly weekStartsOn?: 1 | 2 | 3 | 4 | 5 | 6 | 7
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

export function isCalendarValueAvailable(value: CalendarDateValue, policies: CalendarPolicies = {}): boolean {
  if ('outsideSupportedRange' in value) return false
  return !(policies.min !== undefined && compareDateValues(value, policies.min) < 0)
    && !(policies.max !== undefined && compareDateValues(value, policies.max) > 0)
    && policies.unavailable?.(value) !== true
}

export type CalendarPeriodUnit = 'week' | 'month' | 'year'

export interface CalendarPeriodDetails {
  readonly unit: CalendarPeriodUnit
  /** ISO weekday a week starts on; used only by the week unit, defaults to 1. */
  readonly weekStartsOn?: 1 | 2 | 3 | 4 | 5 | 6 | 7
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
  const end = next.ok ? addDateDays(next.value, -1) : ok(Object.freeze({ year: 9_999, month: 12, day: 31 }) as DateValue)
  return end.ok ? ok(Object.freeze({ start: start.value, end: end.value })) : end
}

/**
 * Policies a period picker applies to the first day of a period: a period is selectable when it overlaps [min, max],
 * so a minimum inside a period admits that whole period.
 */
export function createCalendarPeriodPolicies<Policies extends CalendarPolicies>(policies: Policies, details: CalendarPeriodDetails): Policies {
  if (policies.min === undefined) return policies
  // Bounds that contradict each other stay as given, for the validation that rejects them.
  if (policies.max !== undefined && compareDateValues(policies.min, policies.max) > 0) return policies
  const start = tryCreateDatePeriodStart(policies.min, { ...details, ...policies.weekStartsOn === undefined ? {} : { weekStartsOn: policies.weekStartsOn } })
  return start.ok ? { ...policies, min: start.value } : policies
}

export function isCalendarPeriodAvailable(value: DateValue, details: CalendarPeriodDetails & { readonly policies?: CalendarPolicies }): boolean {
  const policies = details.policies ?? {}
  const weekStartsOn = policies.weekStartsOn ?? details.weekStartsOn ?? 1
  const start = tryCreateDatePeriodStart(value, { unit: details.unit, weekStartsOn })
  return start.ok && isCalendarValueAvailable(start.value, createCalendarPeriodPolicies(policies, { unit: details.unit, weekStartsOn }))
}

export function calendarID(value: CalendarDateValue): string { return formatDateValue(value) }

function addCalendarProjectionDays(value: CalendarDateValue, amount: number): CalendarDateValue {
  let year = value.year
  let month = value.month
  let day = value.day
  const direction = amount < 0 ? -1 : 1
  for (let remaining = Math.abs(amount); remaining > 0; remaining -= 1) {
    day += direction
    if (direction > 0 && day > daysInMonth(year, month)) {
      day = 1
      month += 1
      if (month > 12) { month = 1; year += 1 }
    } else if (direction < 0 && day < 1) {
      month -= 1
      if (month < 1) { month = 12; year -= 1 }
      day = daysInMonth(year, month)
    }
  }
  return year >= 1 && year <= 9_999
    ? Object.freeze({ year, month, day })
    : Object.freeze({ year, month, day, outsideSupportedRange: true })
}

function commit(value: DateValue | null, state: CalendarState, policies: CalendarPolicies): TemporalResult<CalendarUpdate> {
  if (value === null) {
    if (policies.required === true) return fail('transition-rejection', 'calendar-value-required', 'Calendar requires a value.')
    return createMachineUpdate(calendarState(null, state.highlighted, state.view, state.viewMode), [{ type: 'value-committed', value: null }])
  }
  const valid = tryCreateDateValue(value.year, value.month, value.day)
  if (!valid.ok) return transitionFailure(valid)
  if (!isCalendarValueAvailable(valid.value, policies)) return fail('transition-rejection', 'calendar-value-unavailable', 'Calendar value is outside its selectable domain.')
  const view = Object.freeze({ year: valid.value.year, month: valid.value.month })
  return createMachineUpdate(calendarState(valid.value, valid.value, view, state.viewMode), [
    { type: 'value-committed', value: valid.value },
    { type: 'highlight-changed', value: valid.value },
  ])
}

function findEligible(start: DateValue, direction: -1 | 1, policies: CalendarPolicies, bound?: DateValue): TemporalResult<DateValue | null> {
  const limit = policies.maxScan ?? 366
  if (!Number.isSafeInteger(limit) || limit < 1) return fail('construction', 'invalid-calendar-max-scan', 'Calendar max scan must be a positive safe integer.')
  const remaining = bound === undefined ? Infinity : differenceInDateDays(bound, start) * direction + 1
  const count = Math.min(limit, remaining)
  let candidate = start
  for (let scanned = 0; scanned < count; scanned += 1) {
    if (isCalendarValueAvailable(candidate, policies)) return ok(candidate)
    const next = addDateDays(candidate, direction)
    if (!next.ok) return ok(null)
    candidate = next.value
  }
  return remaining <= limit ? ok(null) : fail('resource-rejection', 'calendar-scan-exhausted', 'Calendar did not find an available date within maxScan.', { maxScan: limit })
}

function findEligibleInMonth(start: DateValue, month: CalendarMonthValue, policies: CalendarPolicies): TemporalResult<DateValue | null> {
  const limit = policies.maxScan ?? 366
  if (!Number.isSafeInteger(limit) || limit < 1) return fail('construction', 'invalid-calendar-max-scan', 'Calendar max scan must be a positive safe integer.')
  let scanned = 0
  for (const direction of [1, -1] as const) {
    let candidate = start
    if (direction === -1) {
      const previous = addDateDays(candidate, -1)
      if (!previous.ok) continue
      candidate = previous.value
    }
    while (candidate.year === month.year && candidate.month === month.month) {
      if (scanned >= limit) return fail('resource-rejection', 'calendar-scan-exhausted', 'Calendar did not find an available date within maxScan.', { maxScan: limit })
      scanned += 1
      if (isCalendarValueAvailable(candidate, policies)) return ok(candidate)
      const next = addDateDays(candidate, direction)
      if (!next.ok) break
      candidate = next.value
    }
  }
  return ok(null)
}

function validateListBounds(min: DateValue | undefined, max: DateValue | undefined): TemporalResult<true> {
  return validateCalendarPolicies({ ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) })
}

function validateCalendarPolicies(policies: CalendarPolicies): TemporalResult<true> {
  const { unavailable, min, max } = policies
  if (unavailable !== undefined && typeof unavailable !== 'function') return fail('construction', 'invalid-calendar-unavailable-policy', 'Calendar unavailable policy must be a function.')
  if (min !== undefined) { const valid = tryCreateDateValue(min.year, min.month, min.day); if (!valid.ok) return valid }
  if (max !== undefined) { const valid = tryCreateDateValue(max.year, max.month, max.day); if (!valid.ok) return valid }
  if (min !== undefined && max !== undefined && compareDateValues(min, max) > 0) return fail('construction', 'inverted-calendar-bounds', 'Calendar minimum must not follow its maximum.')
  return ok(true)
}

function monthNumber({ year, month }: CalendarMonthValue): number { return (year - 1) * 12 + month - 1 }
function isWeekStart(value: number): boolean { return Number.isSafeInteger(value) && value >= 1 && value <= 7 }
function invalidWeekStart() { return fail('construction', 'invalid-week-start', 'Week start must be an ISO weekday from 1 through 7.') }
function calendarState(value: DateValue | null, highlighted: DateValue, view: CalendarView, viewMode: CalendarViewMode): CalendarState {
  return Object.freeze({ value, highlighted, view, viewMode })
}
function isCalendarViewMode(value: unknown): value is CalendarViewMode { return value === 'week' || value === 'month' || value === 'year' }
