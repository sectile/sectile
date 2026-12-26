/** Two fields that hold the start and the end of one range. Either may be empty, and the end never comes before the start. */
import type { ErrorClass } from '@sectile/core'
import type { MachineUpdate } from '@sectile/core/revision'
import type { TextEditingState } from '@sectile/core/text'
import type { TemporalResult } from '../error.js'
import {
  editField,
  prepareField,
  tryCreateFieldState,
  type FieldDefinition,
  type FieldEvent,
  type FieldPolicies,
  type FieldSetup,
  type FieldState,
  type FieldStyle,
} from './field-transition.js'
import { fail, ok } from './foundation.js'
import { createMachineUpdate } from './machine.js'

export type RangeEndpoint = 'start' | 'end'

export interface RangeFieldValue<Value> {
  readonly start: Value
  readonly end: Value
}

/** Both ends as they are, also when one is empty and there is no range. */
export interface RangeFieldEnds<Value, Style> {
  readonly start: FieldState<Value> & Style
  readonly end: FieldState<Value> & Style
  /** The end that a person is in. */
  readonly active: RangeEndpoint
}

export interface RangeFieldState<Value, Style> extends RangeFieldEnds<Value, Style> {
  readonly value: RangeFieldValue<Value> | null
}

export interface RangeFieldStateInput<Value, Format> {
  readonly value?: RangeFieldValue<Value> | null
  readonly startValue?: Value | null
  readonly endValue?: Value | null
  readonly startInputState?: TextEditingState
  readonly endInputState?: TextEditingState
  readonly startFormat?: Format
  readonly endFormat?: Format
  readonly active?: RangeEndpoint
}

export type RangeFieldEvent<Value> =
  | { readonly type: 'field'; readonly endpoint: RangeEndpoint; readonly event: FieldEvent<Value> }
  | { readonly type: 'focus'; readonly endpoint: RangeEndpoint }
  | 'commit'
  | 'cancel'

export interface RangeFieldCommand { readonly type: 'focus-endpoint'; readonly endpoint: RangeEndpoint }

export type RangeFieldUpdate<Value, Style> = MachineUpdate<RangeFieldState<Value, Style>, RangeFieldCommand>

/** A range field with the notations and the rules that are in place now. */
export interface RangeFieldSetup<Value, Part extends string, Style extends FieldStyle> {
  readonly start: FieldSetup<Value, Part, Style>
  readonly end: FieldSetup<Value, Part, Style>
  readonly required: boolean
}

export function prepareRangeField<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, styles: { readonly start: Style; readonly end: Style }, policies: FieldPolicies<Value, NoInfer<Part>>,
): TemporalResult<RangeFieldSetup<Value, Part, Style>> {
  const prepared = prepareField(field, styles.start, policies), end = field.notation(styles.end)
  if (!prepared.ok) return prepared
  if (!end.ok) return end
  // A person fills one end after the other, so only the range as a whole is required.
  const { notation, rules: { required, ...others } } = prepared.value, rules = { ...others, required: false }
  return ok({ start: { field, notation, rules }, end: { field, notation: end.value, rules }, required })
}

export function tryCreateRangeFieldState<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, input: RangeFieldStateInput<Value, NonNullable<Style['format']>>, style?: NoInfer<Style>,
): TemporalResult<RangeFieldState<Value, Style>> {
  const { value, startValue, endValue, startInputState, endInputState, startFormat, endFormat, active = 'start' } = input
  const create = (end: Value | null, inputState: TextEditingState | undefined, format: Style['format']): TemporalResult<FieldState<Value> & Style> =>
    tryCreateFieldState(field, { ...style as Style, ...(format !== undefined && { format }), value: end, ...(inputState && { inputState }) })
  const start = create(startValue === undefined ? value?.start ?? null : startValue, startInputState, startFormat); if (!start.ok) return start
  const end = create(endValue === undefined ? value?.end ?? null : endValue, endInputState, endFormat); if (!end.ok) return end
  if (!isEndpoint(active)) return invalidEndpoint(field, 'construction')
  const range = rangeOf(field, { start: start.value, end: end.value }, 'construction')
  return range.ok ? ok(Object.freeze({ value: range.value, start: start.value, end: end.value, active })) : range
}

export function applyRangeFieldEvent<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, state: RangeFieldState<Value, Style>, event: RangeFieldEvent<Value>, policies: FieldPolicies<Value, NoInfer<Part>>,
): TemporalResult<RangeFieldUpdate<Value, Style>> {
  const setup = prepareRangeField(field, state, policies)
  return setup.ok ? editRangeField(setup.value, state, event) : setup
}

export function editRangeField<Value, Part extends string, Style extends FieldStyle>(
  setup: RangeFieldSetup<Value, Part, Style>, state: RangeFieldState<Value, Style>, event: RangeFieldEvent<Value>,
): TemporalResult<RangeFieldUpdate<Value, Style>> {
  const { start: { field }, required } = setup
  if (!isEndpoint(state.active)) return invalidEndpoint(field, 'transition-rejection')
  const change = (ends: Partial<RangeFieldEnds<Value, Style>>, commands: readonly RangeFieldCommand[] = []): TemporalResult<RangeFieldUpdate<Value, Style>> => {
    const next = changeRangeFieldState(field, state, ends)
    return next.ok ? createMachineUpdate(next.value, commands) : next
  }
  const edit = (endpoint: RangeEndpoint, step: FieldEvent<Value>): TemporalResult<FieldState<Value> & Style> => {
    const changed = editField(setup[endpoint], state[endpoint], step)
    return changed.ok ? ok(changed.value.state) : refusedAt(changed, endpoint)
  }
  if (event === 'commit' || event === 'cancel') {
    const start = edit('start', event); if (!start.ok) return start
    const end = edit('end', event); if (!end.ok) return end
    const empty = start.value.value === null ? 'start' : end.value.value === null ? 'end' : null
    return required && event === 'commit' && empty !== null ? valueRequired(field, empty) : change({ start: start.value, end: end.value })
  }
  if (typeof event !== 'object' || (event?.type !== 'focus' && event?.type !== 'field')) {
    return fail('transition-rejection', `unsupported-${field.kind}-field-event`, `A ${field.kind} range field takes an event of an end, a focus, a commit or a cancel.`, { event })
  }
  const { endpoint } = event
  if (!isEndpoint(endpoint)) return invalidEndpoint(field, 'transition-rejection')
  if (event.type === 'focus') return change({ active: endpoint }, [{ type: 'focus-endpoint', endpoint }])
  const edited = edit(endpoint, event.event)
  if (!edited.ok) return edited
  if (required && edited.value.value === null && (event.event === 'commit' || (typeof event.event === 'object' && event.event?.type === 'set-value'))) {
    return valueRequired(field, endpoint)
  }
  const next = change({ [endpoint]: edited.value, active: endpoint })
  return next.ok ? next : refusedAt(next, endpoint)
}

/** The state with these ends. A range and a state that stay the same stay the same object. */
export function changeRangeFieldState<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, state: RangeFieldState<Value, Style>, ends: Partial<RangeFieldEnds<Value, Style>>,
): TemporalResult<RangeFieldState<Value, Style>> {
  const { start = state.start, end = state.end, active = state.active } = ends
  const range = rangeOf(field, { start, end }, 'transition-rejection')
  if (!range.ok) return range
  const same = state.value !== null && state.value.start === start.value && state.value.end === end.value
  const value = same ? state.value : range.value
  return ok(value === state.value && start === state.start && end === state.end && active === state.active
    ? state : Object.freeze({ value, start, end, active }))
}

function rangeOf<Value, Part extends string, Style extends FieldStyle>(
  { kind, compare }: FieldDefinition<Value, Part, Style>, { start, end }: { readonly start: FieldState<Value>; readonly end: FieldState<Value> }, errorClass: ErrorClass,
): TemporalResult<RangeFieldValue<Value> | null> {
  if (start.value === null || end.value === null) return ok(null)
  return compare(start.value, end.value) > 0
    ? fail(errorClass, `inverted-${kind}-range-field`, `The start of a ${kind} range field must not be after its end.`)
    : ok(Object.freeze({ start: start.value, end: end.value }))
}

function isEndpoint(value: unknown): value is RangeEndpoint {
  return value === 'start' || value === 'end'
}

function invalidEndpoint({ kind }: Pick<FieldDefinition<never, never, FieldStyle>, 'kind'>, errorClass: ErrorClass): TemporalResult<never> {
  return fail(errorClass, `invalid-${kind}-range-field-endpoint`, `An end of a ${kind} range field is start or end.`)
}

function valueRequired({ kind }: Pick<FieldDefinition<never, never, FieldStyle>, 'kind'>, endpoint: RangeEndpoint): TemporalResult<never> {
  return fail('transition-rejection', `${kind}-range-field-value-required`, `A ${kind} range field requires both ends.`, { endpoint })
}

function refusedAt(refusal: Extract<TemporalResult<unknown>, { readonly ok: false }>, endpoint: RangeEndpoint): TemporalResult<never> {
  return { ok: false, error: { ...refusal.error, details: { ...refusal.error.details, endpoint } } }
}
