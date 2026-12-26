/** What the text fields of the two pickers with a time have in common: a field for a day and one for its time. */
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { TemporalResult } from '../error.js'
import type { DateFieldConfiguration } from '../fields/date-field.js'
import type { DateFieldFormat } from '../fields/date-format.js'
import type { DateTimeFieldFormat } from '../fields/date-time-format.js'
import type { TimeFieldConfiguration, TimeFieldPolicies } from '../fields/time-field.js'
import type { TimeFieldFormat } from '../fields/time-format.js'
import type { TimeValue } from '../values/time.js'
import { fail, ok } from './foundation.js'
import { dateTimeCalendarPolicies, type DateTimePolicies } from './time-bounds.js'

/** What an application can change while the picker is in use, beside the rules. What it leaves out takes its default. */
export interface DateTimePickerFormats extends InteractionStateInput {
  /** How a text writes a date and a time together. A time that a format cannot write is refused. */
  readonly format?: DateTimeFieldFormat
  /** How a field for the date alone writes it. */
  readonly dateFormat?: DateFieldFormat
  /** How a field for the time alone writes it. */
  readonly timeFormat?: TimeFieldFormat
}

type Configuration = DateTimePickerFormats & { readonly policies?: DateTimePolicies }

export function dayFieldRules({ dateFormat, policies = {}, disabled = false, readOnly = false }: Configuration): DateFieldConfiguration {
  return {
    ...(dateFormat && { format: dateFormat }), policies: { ...dateTimeCalendarPolicies(policies), required: policies.required === true }, disabled, readOnly,
  }
}

export function timeFieldRules({ timeFormat, disabled = false, readOnly = false }: Configuration, policies: TimeFieldPolicies = {}): TimeFieldConfiguration {
  return { ...(timeFormat && { format: timeFormat }), policies, disabled, readOnly }
}

/** Whether an event is one of some kinds. */
export const isAnyOf = (...types: readonly string[]) => (event: string | { readonly type: string }): boolean =>
  types.includes(typeof event === 'string' ? event : event?.type)

/** What a typed time asks of its picker. An empty text is no time, which matters as soon as there is a day for it. */
export function askTime<Event>(
  value: TimeValue | null,
  { state, configuration: { policies } }: { readonly state: { readonly value: object | null }; readonly configuration: Configuration },
  event: (value: TimeValue) => Event,
): TemporalResult<Event | null> {
  return value !== null ? ok(event(value)) : state.value === null && policies?.required !== true ? ok(null)
    : fail('transition-rejection', 'time-field-value-required', 'A date in this picker requires a time.')
}
