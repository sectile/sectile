import type { MachineUpdate } from '@sectile/core/revision'
import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import type { DateFieldConfiguration, DateFieldController } from '../fields/date-field.js'
import { dateField } from '../fields/date-format.js'
import { dateTimeField } from '../fields/date-time-format.js'
import type { TimeFieldConfiguration, TimeFieldController, TimeFieldPolicies } from '../fields/time-field.js'
import { timeField } from '../fields/time-format.js'
import { isCalendarValueAvailable } from '../internal/calendar-policies.js'
import { sameDate } from '../internal/calendar-transition.js'
import { askTime, dayFieldRules, isAnyOf, timeFieldRules, type DateTimePickerFormats } from '../internal/date-time-picker-fields.js'
import { ok, transitionFailure } from '../internal/foundation.js'
import { createMachineUpdate } from '../internal/machine.js'
import {
  createPickerController,
  type CalendarCellEvent,
  type PickerControl,
  type PickerHost,
  type PickerListeners,
  type PickerMachine,
  type PickerValues,
} from '../internal/picker-controller.js'
import { pickerField, pickerText, type PickerField } from '../internal/picker-fields.js'
import {
  browsePicker,
  showPickerDate,
  tryCreatePickerUnitState,
  type DatePickerEvent,
  type DatePickerPolicies,
  type DatePickerState,
} from '../internal/picker-transition.js'
import {
  boundsOf,
  checkDateTime,
  checkTime,
  dateTimeCalendarPolicies,
  dateTimeChoiceInterval,
  dateTimeRequired,
  dateUnavailable,
  nearestTime,
  timeLimits,
  validateDateTimePolicies,
  type TimeChoiceInterval,
} from '../internal/time-bounds.js'
import {
  compareDateTimeValues,
  tryCreateDateTimeRange,
  type DateTimeRange,
  type DateTimeValue,
} from '../values/date-time.js'
import { compareDateValues, tryCreateDateValue, type DateValue } from '../values/date.js'
import { compareTimeValues, tryCreateTimeValue, type TimeValue } from '../values/time.js'

export interface DateTimeRangePickerState {
  readonly value: DateTimeRange | null
  /** The first day of a range that is being picked. The committed range stays until the second pick. */
  readonly anchor: DateValue | null
  /** The times of the range, or the times that the days to be picked take. */
  readonly startTime: TimeValue
  readonly endTime: TimeValue
  readonly calendar: DatePickerState
}

export type DateTimeRangePickerEndpoint = 'start' | 'end'

export type DateTimeRangePickerEvent =
  | Exclude<DatePickerEvent, { readonly type: 'select' | 'set-value' }>
  | 'clear'
  | { readonly type: 'select-date'; readonly value: DateValue }
  | { readonly type: 'set-start-date'; readonly value: DateValue }
  | { readonly type: 'set-end-date'; readonly value: DateValue }
  | { readonly type: 'set-start-time'; readonly value: TimeValue }
  | { readonly type: 'set-end-time'; readonly value: TimeValue }
  | { readonly type: 'set-value'; readonly value: DateTimeRange | null }

export interface DateTimeRangePickerPolicies {
  readonly date?: DatePickerPolicies
  readonly startTime?: TimeFieldPolicies
  readonly endTime?: TimeFieldPolicies
  readonly min?: DateTimeValue
  readonly max?: DateTimeValue
  readonly required?: boolean
  readonly unavailable?: (value: DateTimeValue) => boolean
}

export type DateTimeRangePickerUnavailablePredicate = NonNullable<DateTimeRangePickerPolicies['unavailable']>

export type DateTimeRangePickerUpdate = MachineUpdate<DateTimeRangePickerState, never>

export interface DateTimeRangePickerStateInput {
  readonly value?: DateTimeRange | null
  readonly anchor?: DateValue | null
  readonly startTime?: TimeValue
  readonly endTime?: TimeValue
  readonly referenceDate?: DateValue
  readonly calendar?: Partial<DatePickerState>
}

const MIDNIGHT: TimeValue = /* @__PURE__ */ Object.freeze({ hour: 0, minute: 0, second: 0, millisecond: 0 })
const LAST_TIME: TimeValue = /* @__PURE__ */ Object.freeze({ hour: 23, minute: 59, second: 59, millisecond: 999 })

export function createDateTimeRangePickerState(input: DateTimeRangePickerStateInput = {}): DateTimeRangePickerState {
  return unwrap(tryCreateDateTimeRangePickerState(input))
}

export function tryCreateDateTimeRangePickerState(input: DateTimeRangePickerStateInput = {}): TemporalResult<DateTimeRangePickerState> {
  const value = input.value === undefined || input.value === null ? ok(null) : tryCreateDateTimeRange(input.value.start, input.value.end)
  if (!value.ok) return value
  const anchor = input.anchor === undefined || input.anchor === null ? ok(null) : tryCreateDateValue(input.anchor.year, input.anchor.month, input.anchor.day)
  if (!anchor.ok) return anchor
  // The times follow the committed range, except that a range being picked keeps the times chosen for it.
  const timeOf = (given: TimeValue | undefined, held: TimeValue | undefined): TemporalResult<TimeValue> => {
    const { hour, minute, second, millisecond } = (anchor.value === null ? held ?? given : given ?? held) ?? MIDNIGHT
    return tryCreateTimeValue(hour, minute, second, millisecond)
  }
  const startTime = timeOf(input.startTime, value.value?.start.time)
  if (!startTime.ok) return startTime
  const endTime = timeOf(input.endTime, value.value?.end.time)
  if (!endTime.ok) return endTime
  const highlighted = input.calendar?.highlighted ?? anchor.value ?? value.value?.start.date
  const calendar = tryCreatePickerUnitState({
    ...input.referenceDate === undefined ? {} : { referenceDate: input.referenceDate },
    ...input.calendar, ...highlighted === undefined ? {} : { highlighted }, value: null,
  }, 'day')
  return calendar.ok ? ok(Object.freeze({
    value: value.value, anchor: anchor.value, startTime: startTime.value, endTime: endTime.value, calendar: calendar.value,
  })) : calendar
}

/** Two picked days and the times chosen for them make a range. The committed range stays until the second day. */
export function applyDateTimeRangePickerEvent(
  state: DateTimeRangePickerState, event: DateTimeRangePickerEvent, policies: DateTimeRangePickerPolicies = {},
): TemporalResult<DateTimeRangePickerUpdate> {
  const valid = tryCreateDateTimeRangePickerState(state)
  if (!valid.ok) return transitionFailure(valid)
  const checked = validateDateTimePolicies(policies, 'date-time-range')
  if (!checked.ok) return checked

  if (event === 'clear') return commit(state, null, policies)
  if (event === 'select-highlighted') return pickDate(state, state.calendar.highlighted, policies)
  if (typeof event === 'object' && event !== null) {
    switch (event.type) {
      case 'set-value': return commit(state, event.value, policies, event.value?.start.date)
      case 'select-date': return pickDate(state, event.value, policies)
      case 'set-start-date': return setDate(state, 'start', event.value, policies)
      case 'set-end-date': return setDate(state, 'end', event.value, policies)
      case 'set-start-time': return setTime(state, 'start', event.value, policies)
      case 'set-end-time': return setTime(state, 'end', event.value, policies)
    }
  }
  const calendar = browsePicker(state.calendar, event, dateTimeCalendarPolicies(policies))
  return calendar.ok ? createMachineUpdate(pickerState(state, { ...state, calendar: calendar.value.state })) : calendar
}

/** The times that `set-start-time` or `set-end-time` takes in this state, as far as the bounds and the other end decide it. */
export function dateTimeRangePickerTimeInterval(
  { value, anchor }: Pick<DateTimeRangePickerState, 'value' | 'anchor'>, endpoint: DateTimeRangePickerEndpoint, policies: DateTimeRangePickerPolicies = {},
): TimeChoiceInterval {
  // The day of a range that is being picked is not known yet.
  if (value === null || anchor !== null) return dateTimeChoiceInterval({ ...boundsOf(endpoint === 'start' ? policies.startTime : policies.endTime), date: null })
  const { start, end } = value
  return endpoint === 'end' ? endInterval(start, end.date, policies)
    : startInterval(start.date, compareDateTimeValues(start, end) === 0 ? latestOn(end.date, policies) : end, policies)
}

function startInterval(date: DateValue, latest: DateTimeValue, policies: DateTimeRangePickerPolicies): TimeChoiceInterval {
  return dateTimeChoiceInterval({ ...timeLimits(date, policies.startTime, policies), opposite: latest, endpoint: 'start' })
}

function endInterval(start: DateTimeValue, date: DateValue, policies: DateTimeRangePickerPolicies): TimeChoiceInterval {
  return dateTimeChoiceInterval({ ...timeLimits(date, policies.endTime, policies), opposite: start, endpoint: 'end' })
}

/** The latest end that the bounds leave on a day. */
function latestOn(date: DateValue, policies: DateTimeRangePickerPolicies): DateTimeValue {
  return { date, time: dateTimeChoiceInterval(timeLimits(date, policies.endTime, policies)).max ?? LAST_TIME }
}

function pickDate(state: DateTimeRangePickerState, requested: DateValue, policies: DateTimeRangePickerPolicies): TemporalResult<DateTimeRangePickerUpdate> {
  const date = tryCreateDateValue(requested.year, requested.month, requested.day)
  if (!date.ok) return transitionFailure(date)
  const allowed = dateTimeCalendarPolicies(policies), { anchor } = state
  if (!isCalendarValueAvailable(date.value, allowed)) return dateUnavailable('date-time-range')
  // The rules may have changed since the first pick. A first day that they refuse now is no end of a range.
  if (anchor === null || !isCalendarValueAvailable(anchor, allowed)) {
    return createMachineUpdate(pickerState(state, { ...state, anchor: date.value, calendar: showPickerDate(state.calendar, date.value, true) }))
  }
  const [start, end] = compareDateValues(anchor, date.value) <= 0 ? [anchor, date.value] : [date.value, anchor]
  return commitDates(state, [start, end], { policies, shown: date.value })
}

/**
 * Makes a range of two days and the times chosen for them. The calendar offers these days, so a time that they do not
 * allow moves to the nearest one they do. On a single day the end comes no earlier than the start.
 */
function commitDates(
  state: DateTimeRangePickerState,
  [startDate, endDate]: readonly [DateValue, DateValue],
  { policies, shown }: { readonly policies: DateTimeRangePickerPolicies; readonly shown: DateValue },
): TemporalResult<DateTimeRangePickerUpdate> {
  const start = { date: startDate, time: nearestTime(state.startTime, startInterval(startDate, latestOn(endDate, policies), policies)) }
  const end = { date: endDate, time: nearestTime(state.endTime, endInterval(start, endDate, policies)) }
  return commit(state, { start, end }, policies, shown)
}

/**
 * A start entered alone fills in the end with the same moment. That end is not a choice, so a later start takes it along:
 * a person enters the start date, then its time, before the end.
 */
function endMovesAlong({ start, end }: DateTimeRange, next: DateTimeValue): boolean {
  return compareDateTimeValues(start, end) === 0 && compareDateTimeValues(next, end) > 0
}

function setTime(
  state: DateTimeRangePickerState, endpoint: DateTimeRangePickerEndpoint, requested: TimeValue, policies: DateTimeRangePickerPolicies,
): TemporalResult<DateTimeRangePickerUpdate> {
  const starts = endpoint === 'start'
  const time = starts ? checkTime(requested, policies.startTime, 'date-time-range-picker-start-time') : checkTime(requested, policies.endTime, 'date-time-range-picker-end-time')
  if (!time.ok) return time
  const { value, anchor } = state
  // While a new range is being picked, the time belongs to it and the committed range stays.
  if (value === null || anchor !== null) return createMachineUpdate(pickerState(state, { ...state, [starts ? 'startTime' : 'endTime']: time.value }))
  if (!starts) return commit(state, { start: value.start, end: { date: value.end.date, time: time.value } }, policies)
  const start = { date: value.start.date, time: time.value }
  return commit(state, { start, end: endMovesAlong(value, start) ? start : value.end }, policies)
}

function setDate(
  state: DateTimeRangePickerState, endpoint: DateTimeRangePickerEndpoint, requested: DateValue, policies: DateTimeRangePickerPolicies,
): TemporalResult<DateTimeRangePickerUpdate> {
  const date = tryCreateDateValue(requested.year, requested.month, requested.day)
  if (!date.ok) return transitionFailure(date)
  if (!isCalendarValueAvailable(date.value, dateTimeCalendarPolicies(policies))) return dateUnavailable('date-time-range')
  const { value } = state
  const other = value === null || (endpoint === 'start' && endMovesAlong(value, { ...value.start, date: date.value }))
    ? date.value : endpoint === 'start' ? value.end.date : value.start.date
  return commitDates(state, endpoint === 'start' ? [date.value, other] : [other, date.value], { policies, shown: date.value })
}

/** Takes a range and shows a day of it. Without a day the calendar stays where a person browsed to. */
function commit(
  state: DateTimeRangePickerState, requested: DateTimeRange | null, policies: DateTimeRangePickerPolicies, shown?: DateValue,
): TemporalResult<DateTimeRangePickerUpdate> {
  if (requested === null) {
    return policies.required === true ? dateTimeRequired('date-time-range') : createMachineUpdate(pickerState(state, { ...state, value: null, anchor: null }))
  }
  const range = tryCreateDateTimeRange(requested.start, requested.end)
  if (!range.ok) return transitionFailure(range)
  const { startTime, endTime, ...moment } = policies, { start, end } = range.value
  const first = checkDateTime(start, { ...moment, time: startTime }, 'date-time-range-picker-start-time')
  if (!first.ok) return first
  const last = checkDateTime(end, { ...moment, time: endTime }, 'date-time-range-picker-end-time')
  if (!last.ok) return last
  return createMachineUpdate(pickerState(state, {
    value: range.value, anchor: null, startTime: start.time, endTime: end.time,
    calendar: shown === undefined ? state.calendar : showPickerDate(state.calendar, shown),
  }))
}

/** The state with these parts. What is the same as before stays the same object. */
function pickerState(previous: DateTimeRangePickerState, next: DateTimeRangePickerState): DateTimeRangePickerState {
  const { calendar } = next
  const value = sameDateTimeRange(previous.value, next.value) ? previous.value : next.value
  const anchor = sameDate(previous.anchor, next.anchor) ? previous.anchor : next.anchor
  const startTime = compareTimeValues(previous.startTime, next.startTime) === 0 ? previous.startTime : next.startTime
  const endTime = compareTimeValues(previous.endTime, next.endTime) === 0 ? previous.endTime : next.endTime
  return value === previous.value && anchor === previous.anchor && startTime === previous.startTime && endTime === previous.endTime && calendar === previous.calendar
    ? previous : Object.freeze({ value, anchor, startTime, endTime, calendar })
}

function sameDateTimeRange(left: DateTimeRange | null, right: DateTimeRange | null): boolean {
  return left === right || (left !== null && right !== null
    && compareDateTimeValues(left.start, right.start) === 0 && compareDateTimeValues(left.end, right.end) === 0)
}

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimeRangePickerConfiguration extends DateTimePickerFormats {
  readonly policies?: DateTimeRangePickerPolicies
}

/** What the owner holds now. Each value is given exactly when the picker was created with it. */
export type DateTimeRangePickerControlledValues = PickerValues<DateTimeRange>
export interface DateTimeRangePickerControllerOptions
  extends DateTimeRangePickerConfiguration, DateTimeRangePickerControlledValues, PickerListeners<DateTimeRange> {}

/** A picker of a range between two dates with a time without a screen. */
export interface DateTimeRangePickerController<Input>
  extends PickerControl<
    DateTimeRangePickerConfiguration, DateTimeRangePickerState, DateTimeRangePickerEvent, Input, DateTimeRangePickerControlledValues,
    CalendarCellEvent<DateTimeRangePickerEvent>
  > {
  /** The text fields of the picker. They ask the picker for what a person types, so a host only shows the ones it has room for. */
  readonly fields: {
    readonly startDate: PickerField<DateFieldController<Input>, DateFieldConfiguration>
    readonly startTime: PickerField<TimeFieldController<Input>, TimeFieldConfiguration>
    readonly endDate: PickerField<DateFieldController<Input>, DateFieldConfiguration>
    readonly endTime: PickerField<TimeFieldController<Input>, TimeFieldConfiguration>
  }
}

const machine: PickerMachine<
  DateTimeRangePickerConfiguration, DateTimeRangePickerState, DateTimeRangePickerEvent, DateTimeRange, CalendarCellEvent<DateTimeRangePickerEvent>
> = {
  name: 'date-time range picker', unit: 'day', nested: true,
  rules: ({ policies = {} }) => {
    const checked = validateDateTimePolicies(policies, 'date-time-range')
    return checked.ok ? ok(dateTimeCalendarPolicies(policies) ?? {}) : checked
  },
  create: (_configuration, input) => tryCreateDateTimeRangePickerState(input),
  apply: ({ policies }, state, event) => applyDateTimeRangePickerEvent(state, event, policies),
  // The times chosen for another range go with it.
  hold: ({ value, startTime, endTime }, proposed) =>
    Object.freeze({ ...proposed, value, startTime: value?.start.time ?? startTime, endTime: value?.end.time ?? endTime }),
  days: ({ start, end }) => [start.date, end.date],
  same: sameDateTimeRange,
  pick: (value) => ({ type: 'select-date', value }),
}

const dayField = (endpoint: DateTimeRangePickerEndpoint) => {
  const takes = isAnyOf('select-highlighted', 'select-date', `set-${endpoint}-date`, 'clear', 'set-value')
  return pickerField(dateField, {
    configuration: (configuration: DateTimeRangePickerConfiguration) => dayFieldRules(configuration),
    read: ({ value }: DateTimeRangePickerState) => value?.[endpoint].date ?? null,
    ask: (value) => ok<DateTimeRangePickerEvent>(value === null ? { type: 'set-value', value } : { type: `set-${endpoint}-date`, value }),
    // The first of two picks leaves the range as it is.
    replaces: (event: DateTimeRangePickerEvent, { anchor }) => anchor === null && takes(event),
  })
}

const momentField = (endpoint: DateTimeRangePickerEndpoint) => pickerField(timeField, {
  configuration: (configuration: DateTimeRangePickerConfiguration) => timeFieldRules(configuration, configuration.policies?.[`${endpoint}Time`]),
  read: (state: DateTimeRangePickerState) => state[`${endpoint}Time`],
  ask: (value, picker) => askTime(value, picker, (time): DateTimeRangePickerEvent => ({ type: `set-${endpoint}-time`, value: time })),
  replaces: isAnyOf(`set-${endpoint}-time`, 'clear', 'set-value'),
})

export function createDateTimeRangePickerController<Input>(
  options: DateTimeRangePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<DateTimeRangePickerController<Input>> {
  const created = createPickerController(machine, options, { host, parts: {
    startDate: dayField('start'),
    startTime: momentField('start'),
    endDate: dayField('end'),
    endTime: momentField('end'),
    texts: pickerText(
      dateTimeField, ({ format }: DateTimeRangePickerConfiguration) => ({ ...(format && { format }) }),
      ({ value }: DateTimeRangePickerState) => value?.start ?? null, ({ value }: DateTimeRangePickerState) => value?.end ?? null,
    ),
  } })
  return created.ok ? ok(Object.freeze({ ...created.value.controller, fields: created.value.fields })) : created
}
