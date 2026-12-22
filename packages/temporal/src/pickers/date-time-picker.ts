import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import { transitionFailure, fail, ok } from '../internal/foundation.js'
import { createMachineUpdate } from '../internal/machine.js'
import { nearestTime, timeLimits } from '../internal/time-bounds.js'
import { compareDateValues, createDateValue, type DateValue, tryCreateDateValue } from '../values/date.js'
import { isCalendarValueAvailable, type CalendarViewMode } from '../calendar.js'
import {
  compareDateTimeValues,
  createDateTimeValue,
  type DateTimeValue,
  tryCreateDateTimeValue,
} from '../values/date-time.js'
import {
  applyDatePickerEvent,
  createDatePickerState,
  type DatePickerPolicies,
  type DatePickerState,
  tryCreateDatePickerState,
} from './date-picker.js'
import { compareTimeValues, createTimeValue, type TimeValue, tryCreateTimeValue } from '../values/time.js'
import type { TimeFieldPolicies } from '../fields/time-field.js'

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

export interface DateTimePickerState {
  readonly value: DateTimeValue | null
  readonly time: TimeValue
  readonly calendar: DatePickerState
}

export type DateTimePickerEvent =
  | 'open'
  | 'close'
  | 'toggle'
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
  | { readonly type: 'set-view-mode'; readonly value: CalendarViewMode }
  | { readonly type: 'select-month'; readonly value: { readonly year: number; readonly month: number } }
  | { readonly type: 'select-date'; readonly value: DateValue }
  | { readonly type: 'set-date'; readonly value: DateValue }
  | { readonly type: 'set-time'; readonly value: TimeValue }
  | { readonly type: 'set-value'; readonly value: DateTimeValue | null }

export type DateTimePickerCommand =
  | { readonly type: 'value-committed'; readonly value: DateTimeValue | null }
  | { readonly type: 'time-changed'; readonly value: TimeValue }
  | { readonly type: 'highlight-changed'; readonly value: DateValue }
  | { readonly type: 'view-mode-changed'; readonly value: CalendarViewMode }
  | { readonly type: 'open-changed'; readonly open: boolean }

export interface DateTimePickerPolicies {
  readonly date?: DatePickerPolicies
  readonly time?: TimeFieldPolicies
  readonly min?: DateTimeValue
  readonly max?: DateTimeValue
  readonly required?: boolean
  readonly unavailable?: (value: DateTimeValue) => boolean
  /**
   * The time an empty picker starts from. Hosts pass it as `time` when they create the state; an event only checks
   * that `time` allows it, because the state already holds the current time.
   */
  readonly defaultTime?: TimeValue
}

export type DateTimePickerUnavailablePredicate = NonNullable<DateTimePickerPolicies['unavailable']>

const noDate = (): boolean => true

/**
 * The calendar policies of a date-time picker: its date policies narrowed to the dates its `min` and `max` reach.
 * Returns `policies.date` itself when neither bound is set.
 */
export function dateTimeCalendarPolicies(
  policies: Pick<DateTimePickerPolicies, 'date' | 'min' | 'max'>,
): DatePickerPolicies | undefined {
  const { date, min, max } = policies
  if (min === undefined && max === undefined) return date
  const start = min !== undefined && (date?.min === undefined || compareDateValues(min.date, date.min) > 0) ? min.date : date?.min
  const end = max !== undefined && (date?.max === undefined || compareDateValues(max.date, date.max) < 0) ? max.date : date?.max
  // Disjoint date and date-time bounds leave no selectable day.
  if (start !== undefined && end !== undefined && compareDateValues(start, end) > 0) return { ...date, unavailable: noDate }
  return { ...date, ...(start === undefined ? {} : { min: start }), ...(end === undefined ? {} : { max: end }) }
}

export interface DateTimePickerUpdate {
  readonly state: DateTimePickerState
  readonly commands: readonly DateTimePickerCommand[]
}

export interface DateTimePickerStateInput {
  readonly value?: DateTimeValue | null
  readonly time?: TimeValue
  readonly referenceDate?: DateValue
  readonly calendar?: Partial<DatePickerState>
}

export function createDateTimePickerState(
  input: DateTimePickerStateInput = {},
): DateTimePickerState {
  return unwrap(tryCreateDateTimePickerState(input))
}

export function tryCreateDateTimePickerState(
  input: DateTimePickerStateInput = {},
): TemporalResult<DateTimePickerState> {
  const value = input.value ?? null
  const validValue = value === null ? ok(null) : tryCreateDateTimeValue(value.date, value.time)
  if (!validValue.ok) return validValue
  const requestedTime = validValue.value?.time ?? input.time ?? Object.freeze({
    hour: 0,
    minute: 0,
    second: 0,
    millisecond: 0,
  })
  const time = tryCreateTimeValue(
    requestedTime.hour,
    requestedTime.minute,
    requestedTime.second,
    requestedTime.millisecond,
  )
  if (!time.ok) return time
  const fallback = validValue.value?.date
  const calendar = tryCreateDatePickerState({
    value: null,
    ...(input.referenceDate === undefined ? {} : { referenceDate: input.referenceDate }),
    ...input.calendar,
    ...(input.calendar?.highlighted === undefined && fallback !== undefined ? { highlighted: fallback } : {}),
  })
  if (!calendar.ok) return calendar
  return ok(Object.freeze({ value: validValue.value, time: time.value, calendar: calendar.value }))
}

export function applyDateTimePickerEvent(
  state: DateTimePickerState,
  event: DateTimePickerEvent,
  policies: DateTimePickerPolicies = {},
): TemporalResult<DateTimePickerUpdate> {
  const valid = tryCreateDateTimePickerState(state)
  if (!valid.ok) return transitionFailure(valid)
  const policy = validatePolicies(policies)
  if (!policy.ok) return policy

  if (typeof event === 'object' && event.type === 'set-value') {
    return commitValue(valid.value, event.value, policies)
  }
  if (typeof event === 'object' && event.type === 'set-time') {
    const time = validateTime(event.value, policies.time)
    if (!time.ok) return time
    // Without a day there is no value to commit: the time waits for the day the user picks.
    if (valid.value.value === null) {
      return createMachineUpdate(
        Object.freeze({ ...valid.value, time: time.value }),
        compareTimeValues(valid.value.time, time.value) === 0 ? [] : [{ type: 'time-changed', value: time.value }],
      )
    }
    const value = tryCreateDateTimeValue(valid.value.value.date, time.value)
    return value.ok ? commitValue(valid.value, value.value, policies) : value
  }
  if (event === 'select-highlighted') {
    return selectDate(valid.value, valid.value.calendar.highlighted, policies)
  }
  if (typeof event === 'object' && (event.type === 'select-date' || event.type === 'set-date')) {
    return selectDate(valid.value, event.value, policies)
  }

  const update = applyDatePickerEvent(valid.value.calendar, event, dateTimeCalendarPolicies(policies))
  if (!update.ok) return update
  return createMachineUpdate(
    Object.freeze({ value: valid.value.value, time: valid.value.time, calendar: update.value.state }),
    update.value.commands.flatMap((command): DateTimePickerCommand[] =>
      command.type === 'highlight-changed' || command.type === 'view-mode-changed' || command.type === 'open-changed' ? [command] : []),
  )
}

function selectDate(
  state: DateTimePickerState,
  requested: DateValue,
  policies: DateTimePickerPolicies,
): TemporalResult<DateTimePickerUpdate> {
  const date = tryCreateDateValue(requested.year, requested.month, requested.day)
  if (!date.ok) return transitionFailure(date)
  if (!isCalendarValueAvailable(date.value, dateTimeCalendarPolicies(policies))) {
    return fail(
      'transition-rejection',
      'date-time-picker-date-unavailable',
      'Date-time picker date is outside its selectable domain.',
    )
  }
  // The calendar offers this day, so a time the day does not allow moves to the nearest one it does.
  const time = nearestTime(state.time, dateTimeChoiceInterval(timeLimits(date.value, policies.time, policies)))
  const value = tryCreateDateTimeValue(date.value, time)
  return value.ok ? commitValue(state, value.value, policies) : value
}

function commitValue(
  state: DateTimePickerState,
  requested: DateTimeValue | null,
  policies: DateTimePickerPolicies,
): TemporalResult<DateTimePickerUpdate> {
  if (requested === null) {
    if (policies.required === true) {
      return fail(
        'transition-rejection',
        'date-time-picker-value-required',
        'Date-time picker requires a value.',
      )
    }
    return createMachineUpdate(
      Object.freeze({ value: null, time: state.time, calendar: state.calendar }),
      [{ type: 'value-committed', value: null }],
    )
  }
  const value = validateValue(requested, policies)
  if (!value.ok) return value
  const calendar = tryCreateDatePickerState({
    value: null,
    highlighted: value.value.date,
    view: { year: value.value.date.year, month: value.value.date.month },
    viewMode: state.calendar.viewMode,
    open: state.calendar.open,
  })
  if (!calendar.ok) return calendar
  return createMachineUpdate(
    Object.freeze({ value: value.value, time: value.value.time, calendar: calendar.value }),
    [
      { type: 'value-committed', value: value.value },
      ...(compareTimeValues(state.time, value.value.time) === 0
        ? []
        : [{ type: 'time-changed' as const, value: value.value.time }]),
      ...(compareDateValues(state.calendar.highlighted, value.value.date) === 0
        ? []
        : [{ type: 'highlight-changed' as const, value: value.value.date }]),
    ],
  )
}

function validateValue(
  requested: DateTimeValue,
  policies: DateTimePickerPolicies,
): TemporalResult<DateTimeValue> {
  const value = tryCreateDateTimeValue(requested.date, requested.time)
  if (!value.ok) return transitionFailure(value)
  if (!isCalendarValueAvailable(value.value.date, policies.date)) {
    return fail('transition-rejection', 'date-time-picker-date-unavailable', 'Date-time picker date is outside its selectable domain.')
  }
  const time = validateTime(value.value.time, policies.time)
  if (!time.ok) return time
  if (policies.min !== undefined && compareDateTimeValues(value.value, policies.min) < 0) {
    return fail('transition-rejection', 'date-time-picker-value-below-minimum', 'Date-time picker value is below its minimum.')
  }
  if (policies.max !== undefined && compareDateTimeValues(value.value, policies.max) > 0) {
    return fail('transition-rejection', 'date-time-picker-value-above-maximum', 'Date-time picker value is above its maximum.')
  }
  if (policies.unavailable?.(value.value) === true) {
    return fail('transition-rejection', 'date-time-picker-value-unavailable', 'Date-time picker value is unavailable.')
  }
  return value
}

function validateTime(value: TimeValue, policies: TimeFieldPolicies = {}): TemporalResult<TimeValue> {
  const valid = tryCreateTimeValue(value.hour, value.minute, value.second, value.millisecond)
  if (!valid.ok) return transitionFailure(valid)
  if (policies.min !== undefined && compareTimeValues(valid.value, policies.min) < 0) {
    return fail('transition-rejection', 'date-time-picker-time-below-minimum', 'Date-time picker time is below its minimum.')
  }
  if (policies.max !== undefined && compareTimeValues(valid.value, policies.max) > 0) {
    return fail('transition-rejection', 'date-time-picker-time-above-maximum', 'Date-time picker time is above its maximum.')
  }
  return valid
}

function validatePolicies(policies: DateTimePickerPolicies): TemporalResult<true> {
  if (policies.unavailable !== undefined && typeof policies.unavailable !== 'function') {
    return fail('construction', 'invalid-date-time-picker-unavailable-policy', 'Date-time picker unavailable policy must be a function.')
  }
  if (policies.defaultTime !== undefined) {
    const time = validateTime(policies.defaultTime, policies.time)
    if (!time.ok) return time
  }
  for (const bound of [policies.min, policies.max]) {
    const valid = bound === undefined ? undefined : tryCreateDateTimeValue(bound.date, bound.time)
    if (valid?.ok === false) return valid
  }
  if (policies.min !== undefined && policies.max !== undefined && compareDateTimeValues(policies.min, policies.max) > 0) {
    return fail('construction', 'inverted-date-time-picker-bounds', 'Date-time picker minimum must not follow its maximum.')
  }
  return ok(true)
}
