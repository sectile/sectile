/** The calendars and pickers of days, weeks, months and years, for one value or for a range of them. */
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { TemporalResult } from '../error.js'
import type { DateFieldConfiguration, DateFieldController } from '../fields/date-field.js'
import { dateField, type DateFieldFormat } from '../fields/date-format.js'
import type { DateRangeFieldCommand, DateRangeFieldController } from '../fields/date-range-field.js'
import { compareDateValues, type DateRange, type DateValue } from '../values/date.js'
import { validateCalendarPolicies, type CalendarPolicies } from './calendar-policies.js'
import type { CalendarUnit } from './calendar-search.js'
import {
  applyCalendarUnitEvent,
  calendarUnitPolicies,
  tryCreateCalendarUnitState,
  type CalendarEvent,
  type CalendarState,
} from './calendar-transition.js'
import { ok } from './foundation.js'
import {
  createPickerController,
  type CalendarCellEvent,
  type CalendarHost,
  type CalendarListeners,
  type CalendarValues,
  type PickerControl,
  type PickerHost,
  type PickerListeners,
  type PickerMachine,
  type PickerValues,
} from './picker-controller.js'
import { pickerField, pickerRangeField, type PickerField } from './picker-fields.js'
import { applyPickerUnitEvent, picks, tryCreatePickerUnitState, type DatePickerState, type PickerEvent } from './picker-transition.js'
import {
  applyRangePickerUnitEvent,
  sameDateRange,
  tryCreateRangePickerUnitState,
  type DateRangePickerState,
  type RangePickerEvent,
} from './range-picker-transition.js'

/** What an application can change while a calendar is in use. What it leaves out takes its default. */
export interface CalendarConfiguration extends InteractionStateInput {
  readonly policies?: CalendarPolicies
}

/** What an application can change while a picker is in use. What it leaves out takes its default. */
export interface DatePickerConfiguration extends CalendarConfiguration {
  /** How the text fields write a date. */
  readonly format?: DateFieldFormat
}

export interface UnitCalendarOptions<Value> extends CalendarConfiguration, CalendarValues<Value>, CalendarListeners<Value> {}
export interface UnitPickerOptions<Value> extends DatePickerConfiguration, PickerValues<Value>, PickerListeners<Value> {}

export interface UnitCalendarController<Event, Input>
  extends PickerControl<CalendarConfiguration, CalendarState, Event, Input, CalendarValues<DateValue>, CalendarCellEvent> {}
export interface UnitRangeCalendarController<Event, Input>
  extends PickerControl<CalendarConfiguration, DateRangePickerState, Event, Input, CalendarValues<DateRange>, CalendarCellEvent> {}

export interface UnitPickerController<Event, Input>
  extends PickerControl<DatePickerConfiguration, DatePickerState, Event, Input, PickerValues<DateValue>, CalendarCellEvent> {
  /** The text field of the picker. It asks the picker for what a person types, so a host only shows it. */
  readonly fields: { readonly date: PickerField<DateFieldController<Input>, DateFieldConfiguration> }
}

export interface UnitRangePickerController<Event, Input>
  extends PickerControl<DatePickerConfiguration, DateRangePickerState, Event, Input, PickerValues<DateRange>, CalendarCellEvent> {
  /** The two text fields of the picker. They ask the picker for the range that a person types, so a host only shows them. */
  readonly fields: { readonly range: PickerField<DateRangeFieldController<Input, DateRangeFieldCommand>, DateFieldConfiguration> }
}

const calendar = (unit: CalendarUnit): PickerMachine<CalendarConfiguration, CalendarState, CalendarEvent, DateValue> => ({
  name: 'calendar', unit, nested: false, rules, days: oneDay, same: sameDay, hold, pick,
  create: ({ policies }, input) => tryCreateCalendarUnitState(input, unit, policies?.weekStartsOn),
  apply: ({ policies = {} }, state, event) => applyCalendarUnitEvent(state, event, policies, unit),
})

const picker = (unit: CalendarUnit): PickerMachine<CalendarConfiguration, DatePickerState, PickerEvent, DateValue> => ({
  name: 'date picker', unit, nested: false, rules, days: oneDay, same: sameDay, hold, pick,
  create: ({ policies }, input) => tryCreatePickerUnitState(input, unit, policies?.weekStartsOn),
  apply: ({ policies = {} }, state, event) => applyPickerUnitEvent(state, event, policies, unit),
})

const rangePicker = (unit: CalendarUnit): PickerMachine<CalendarConfiguration, DateRangePickerState, RangePickerEvent, DateRange> => ({
  name: 'date range picker', unit, nested: true, rules, days: ({ start, end }) => [start, end], same: sameDateRange, hold, pick,
  create: ({ policies }, input) => tryCreateRangePickerUnitState(input, unit, policies?.weekStartsOn),
  apply: ({ policies = {} }, state, event) => applyRangePickerUnitEvent(state, event, policies, unit),
})

function rules({ policies = {} }: CalendarConfiguration): TemporalResult<CalendarPolicies> {
  const checked = validateCalendarPolicies(policies)
  return checked.ok ? ok(policies) : checked
}

function oneDay(value: DateValue): readonly DateValue[] { return [value] }

function sameDay(left: DateValue, right: DateValue): boolean { return compareDateValues(left, right) === 0 }

function hold<State extends { readonly value: unknown }>({ value }: State, proposed: State): State { return Object.freeze({ ...proposed, value }) }

function pick(value: DateValue): CalendarCellEvent { return { type: 'select', value } }

/** The field of a picker of months has no days in it, and a typed day stands for its week. */
const fieldRules = (unit: CalendarUnit) => ({ format, policies = {}, disabled = false, readOnly = false }: DatePickerConfiguration): DateFieldConfiguration => ({
  ...(format && { format }), ...((unit === 'month' || unit === 'year') && { granularity: unit }),
  policies: calendarUnitPolicies(policies, unit), disabled, readOnly,
})

export function createUnitCalendarController<Input>(
  unit: CalendarUnit, options: UnitCalendarOptions<DateValue>, host: CalendarHost<Input>,
): TemporalResult<UnitCalendarController<CalendarEvent, Input>> {
  const created = createPickerController(calendar(unit), options, { host })
  return created.ok ? ok(Object.freeze(created.value.controller)) : created
}

export function createUnitRangeCalendarController<Input>(
  unit: CalendarUnit, options: UnitCalendarOptions<DateRange>, host: CalendarHost<Input>,
): TemporalResult<UnitRangeCalendarController<RangePickerEvent, Input>> {
  // The first pick of a range opens a picker. A calendar is part of its page and has nothing to open.
  const created = createPickerController(rangePicker(unit), options, { host: { ...host, keepsOpen: () => true } })
  return created.ok ? ok(Object.freeze(created.value.controller)) : created
}

export function createUnitPickerController<Input>(
  unit: CalendarUnit, options: UnitPickerOptions<DateValue>, host: PickerHost<Input>,
): TemporalResult<UnitPickerController<PickerEvent, Input>> {
  const created = createPickerController(picker(unit), options, { host, parts: {
    date: pickerField(dateField, {
      configuration: fieldRules(unit),
      read: ({ value }: DatePickerState) => value,
      ask: (value) => ok<PickerEvent>({ type: 'set-value', value }),
      replaces: (event: PickerEvent) => picks(event, unit) || (typeof event === 'object' && event?.type === 'set-value'),
    }),
  } })
  return created.ok ? ok(Object.freeze({ ...created.value.controller, fields: created.value.fields })) : created
}

export function createUnitRangePickerController<Input>(
  unit: CalendarUnit, options: UnitPickerOptions<DateRange>, host: PickerHost<Input>,
): TemporalResult<UnitRangePickerController<RangePickerEvent, Input>> {
  const created = createPickerController(rangePicker(unit), options, { host, parts: {
    range: pickerRangeField(dateField, {
      configuration: fieldRules(unit),
      read: ({ value }: DateRangePickerState) => value,
      ask: (value) => ok<RangePickerEvent>({ type: 'commit-range', value }),
      // The first of two picks leaves the range as it is.
      replaces: (event: RangePickerEvent, { anchor }) => anchor === null
        && (picks(event, unit) || event === 'clear' || (typeof event === 'object' && event?.type === 'commit-range')),
    }),
  } })
  return created.ok ? ok(Object.freeze({ ...created.value.controller, fields: created.value.fields })) : created
}
