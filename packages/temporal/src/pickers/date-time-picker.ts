import type { MachineUpdate } from '@sectile/core/revision'
import { unwrap } from '@sectile/core/result'
import type { TemporalResult } from '../error.js'
import type { DateFieldConfiguration, DateFieldController } from '../fields/date-field.js'
import { dateField } from '../fields/date-format.js'
import type { DateTimeFieldConfiguration, DateTimeFieldController } from '../fields/date-time-field.js'
import { dateTimeField } from '../fields/date-time-format.js'
import type { TimeFieldConfiguration, TimeFieldController, TimeFieldPolicies } from '../fields/time-field.js'
import { timeField } from '../fields/time-format.js'
import { isCalendarValueAvailable } from '../internal/calendar-policies.js'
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
import { pickerField, type PickerField } from '../internal/picker-fields.js'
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
import { compareDateTimeValues, tryCreateDateTimeValue, type DateTimeValue } from '../values/date-time.js'
import { tryCreateDateValue, type DateValue } from '../values/date.js'
import { compareTimeValues, tryCreateTimeValue, type TimeValue } from '../values/time.js'

export { dateTimeCalendarPolicies, dateTimeChoiceInterval } from '../internal/time-bounds.js'
export type { DateTimeChoiceLimits, TimeChoiceInterval } from '../internal/time-bounds.js'

export interface DateTimePickerState {
  readonly value: DateTimeValue | null
  /** The time of the value, or the time that the day to be picked takes. */
  readonly time: TimeValue
  readonly calendar: DatePickerState
}

export type DateTimePickerEvent =
  | Exclude<DatePickerEvent, { readonly type: 'select' | 'set-value' }>
  | { readonly type: 'select-date'; readonly value: DateValue }
  | { readonly type: 'set-date'; readonly value: DateValue }
  | { readonly type: 'set-time'; readonly value: TimeValue }
  | { readonly type: 'set-value'; readonly value: DateTimeValue | null }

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

export type DateTimePickerUpdate = MachineUpdate<DateTimePickerState, never>

export interface DateTimePickerStateInput {
  readonly value?: DateTimeValue | null
  readonly time?: TimeValue
  readonly referenceDate?: DateValue
  readonly calendar?: Partial<DatePickerState>
}

const MIDNIGHT: TimeValue = /* @__PURE__ */ Object.freeze({ hour: 0, minute: 0, second: 0, millisecond: 0 })

export function createDateTimePickerState(input: DateTimePickerStateInput = {}): DateTimePickerState { return unwrap(tryCreateDateTimePickerState(input)) }

export function tryCreateDateTimePickerState(input: DateTimePickerStateInput = {}): TemporalResult<DateTimePickerState> {
  const value = input.value === undefined || input.value === null ? ok(null) : tryCreateDateTimeValue(input.value.date, input.value.time)
  if (!value.ok) return value
  const { hour, minute, second, millisecond } = value.value?.time ?? input.time ?? MIDNIGHT
  const time = tryCreateTimeValue(hour, minute, second, millisecond)
  if (!time.ok) return time
  const highlighted = input.calendar?.highlighted ?? value.value?.date
  const calendar = tryCreatePickerUnitState({
    ...input.referenceDate === undefined ? {} : { referenceDate: input.referenceDate },
    ...input.calendar, ...highlighted === undefined ? {} : { highlighted }, value: null,
  }, 'day')
  return calendar.ok ? ok(Object.freeze({ value: value.value, time: time.value, calendar: calendar.value })) : calendar
}

/** Picks a day and a time apart from each other. The picker stays open, because the time may follow the day. */
export function applyDateTimePickerEvent(
  state: DateTimePickerState, event: DateTimePickerEvent, policies: DateTimePickerPolicies = {},
): TemporalResult<DateTimePickerUpdate> {
  const valid = tryCreateDateTimePickerState(state)
  if (!valid.ok) return transitionFailure(valid)
  const checked = checkPolicies(policies)
  if (!checked.ok) return checked
  const { value } = valid.value
  if (event === 'select-highlighted') return pickDate(state, state.calendar.highlighted, policies)
  if (typeof event === 'object' && event !== null) {
    switch (event.type) {
      case 'select-date':
      case 'set-date': return pickDate(state, event.value, policies)
      case 'set-value':
        if (event.value !== null) return commit(state, event.value, policies, event.value.date)
        return policies.required === true ? dateTimeRequired('date-time') : createMachineUpdate(pickerState(state, { ...state, value: null }))
      case 'set-time': {
        if (value !== null) return commit(state, { date: value.date, time: event.value }, policies)
        // Without a day there is no value to commit: the time waits for the day that a person picks.
        const time = checkTime(event.value, policies.time, 'date-time-picker-time')
        return time.ok ? createMachineUpdate(pickerState(state, { ...state, time: time.value })) : time
      }
    }
  }
  const calendar = browsePicker(state.calendar, event, dateTimeCalendarPolicies(policies))
  return calendar.ok ? createMachineUpdate(pickerState(state, { ...state, calendar: calendar.value.state })) : calendar
}

/** The times that `set-time` takes in this state, as far as the bounds decide it. */
export function dateTimePickerTimeInterval({ value }: Pick<DateTimePickerState, 'value'>, policies: DateTimePickerPolicies = {}): TimeChoiceInterval {
  return dateTimeChoiceInterval(value === null ? { ...boundsOf(policies.time), date: null } : timeLimits(value.date, policies.time, policies))
}

function checkPolicies(policies: DateTimePickerPolicies): TemporalResult<unknown> {
  const checked = validateDateTimePolicies(policies, 'date-time')
  return checked.ok && policies.defaultTime !== undefined ? checkTime(policies.defaultTime, policies.time, 'date-time-picker-time') : checked
}

function pickDate(state: DateTimePickerState, requested: DateValue, policies: DateTimePickerPolicies): TemporalResult<DateTimePickerUpdate> {
  const date = tryCreateDateValue(requested.year, requested.month, requested.day)
  if (!date.ok) return transitionFailure(date)
  if (!isCalendarValueAvailable(date.value, dateTimeCalendarPolicies(policies))) return dateUnavailable('date-time')
  // The calendar offers this day, so a time the day does not allow moves to the nearest one it does.
  const time = nearestTime(state.time, dateTimeChoiceInterval(timeLimits(date.value, policies.time, policies)))
  return commit(state, { date: date.value, time }, policies, date.value)
}

/** Takes a value and shows a day. Without a day the calendar stays where a person browsed to. */
function commit(
  state: DateTimePickerState, requested: DateTimeValue, policies: DateTimePickerPolicies, shown?: DateValue,
): TemporalResult<DateTimePickerUpdate> {
  const value = checkDateTime(requested, policies, 'date-time-picker-time')
  return value.ok ? createMachineUpdate(pickerState(state, {
    value: value.value, time: value.value.time, calendar: shown === undefined ? state.calendar : showPickerDate(state.calendar, shown),
  })) : value
}

/** The state with these parts. What is the same as before stays the same object. */
function pickerState(previous: DateTimePickerState, next: DateTimePickerState): DateTimePickerState {
  const same = previous.value === next.value || (previous.value !== null && next.value !== null && compareDateTimeValues(previous.value, next.value) === 0)
  const value = same ? previous.value : next.value
  const time = compareTimeValues(previous.time, next.time) === 0 ? previous.time : next.time
  const { calendar } = next
  return same && time === previous.time && calendar === previous.calendar ? previous : Object.freeze({ value, time, calendar })
}

/** What an application can change while the picker is in use. What it leaves out takes its default. */
export interface DateTimePickerConfiguration extends DateTimePickerFormats {
  readonly policies?: DateTimePickerPolicies
}

/** What the owner holds now. Each value is given exactly when the picker was created with it. */
export type DateTimePickerControlledValues = PickerValues<DateTimeValue>
export interface DateTimePickerControllerOptions extends DateTimePickerConfiguration, DateTimePickerControlledValues, PickerListeners<DateTimeValue> {}

/** A picker of a date with a time without a screen. */
export interface DateTimePickerController<Input>
  extends PickerControl<
    DateTimePickerConfiguration, DateTimePickerState, DateTimePickerEvent, Input, DateTimePickerControlledValues, CalendarCellEvent<DateTimePickerEvent>
  > {
  /**
   * The text fields of the picker: one for the whole value, and one each for its date and its time. They ask the picker
   * for what a person types, so a host only shows the ones it has room for.
   */
  readonly fields: {
    readonly dateTime: PickerField<DateTimeFieldController<Input>, DateTimeFieldConfiguration>
    readonly date: PickerField<DateFieldController<Input>, DateFieldConfiguration>
    readonly time: PickerField<TimeFieldController<Input>, TimeFieldConfiguration>
  }
}

const machine: PickerMachine<
  DateTimePickerConfiguration, DateTimePickerState, DateTimePickerEvent, DateTimeValue, CalendarCellEvent<DateTimePickerEvent>
> = {
  name: 'date-time picker', unit: 'day', nested: true,
  rules: ({ policies = {} }) => {
    const checked = checkPolicies(policies)
    return checked.ok ? ok(dateTimeCalendarPolicies(policies) ?? {}) : checked
  },
  create: ({ policies }, input) => tryCreateDateTimePickerState({ ...(policies?.defaultTime && { time: policies.defaultTime }), ...input }),
  apply: ({ policies }, state, event) => applyDateTimePickerEvent(state, event, policies),
  hold: ({ value, time }, proposed) => Object.freeze({ ...proposed, value, time }),
  days: ({ date }) => [date],
  same: (left, right) => compareDateTimeValues(left, right) === 0,
  pick: (value) => ({ type: 'select-date', value }),
}

export function createDateTimePickerController<Input>(
  options: DateTimePickerControllerOptions, host: PickerHost<Input>,
): TemporalResult<DateTimePickerController<Input>> {
  const created = createPickerController(machine, options, { host, parts: {
    dateTime: pickerField(dateTimeField, {
      configuration: ({ format, policies: { time, unavailable, required = false, ...policies } = {}, disabled = false, readOnly = false }: DateTimePickerConfiguration) => ({
        ...(format && { format }), disabled, readOnly,
        policies: { ...boundsOf(policies), required, ...(unavailable && { unavailable }), ...(time?.step && { step: time.step }) },
      }),
      read: ({ value }: DateTimePickerState) => value,
      ask: (value) => ok<DateTimePickerEvent>({ type: 'set-value', value }),
      replaces: isAnyOf('select-highlighted', 'select-date', 'set-date', 'set-time', 'set-value'),
    }),
    date: pickerField(dateField, {
      configuration: (configuration: DateTimePickerConfiguration) => dayFieldRules(configuration),
      read: ({ value }: DateTimePickerState) => value?.date ?? null,
      ask: (value) => ok<DateTimePickerEvent>(value === null ? { type: 'set-value', value } : { type: 'set-date', value }),
      replaces: isAnyOf('select-highlighted', 'select-date', 'set-date', 'set-value'),
    }),
    time: pickerField(timeField, {
      configuration: (configuration: DateTimePickerConfiguration) => timeFieldRules(configuration, configuration.policies?.time),
      read: ({ time }: DateTimePickerState) => time,
      ask: (value, picker) => askTime(value, picker, (time): DateTimePickerEvent => ({ type: 'set-time', value: time })),
      replaces: isAnyOf('set-time', 'set-value'),
    }),
  } })
  return created.ok ? ok(Object.freeze({ ...created.value.controller, fields: created.value.fields })) : created
}
