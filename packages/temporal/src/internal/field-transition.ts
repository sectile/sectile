/** The one machine behind the fields for a date, a time and both: it edits a text, reads it as a value and steps its parts. */
import type { MachineUpdate } from '@sectile/core/revision'
import {
  applyTextEvent,
  normalizeTextEditingState,
  settleTextState,
  tryCreateTextEditingState,
  writeTextState,
  type TextEditingState,
  type TextEvent,
  type TextSelectionInput,
} from '@sectile/core/text'
import type { TemporalOwnErrorCode, TemporalResult } from '../error.js'
import type { FieldLayout, FieldNotation } from './field-format.js'
import { fail, ok, transitionFailure } from './foundation.js'
import { createMachineUpdate } from './machine.js'

export type FieldKind = 'date' | 'time' | 'date-time'

export interface FieldStyle {
  readonly format?: unknown
  readonly granularity?: unknown
}

export interface FieldDefinition<Value, Part extends string, Style extends FieldStyle> {
  /** Names the field in its error codes and messages. */
  readonly kind: FieldKind
  /** The parts that a step can change by an amount, from the largest to the smallest. */
  readonly parts: readonly Part[]
  /** Fails for a format that this package has not issued. */
  readonly notation: (style: Style) => TemporalResult<FieldNotation<Value, Part, Style>>
  readonly normalize: (value: Value) => TemporalResult<Value>
  readonly compare: (left: Value, right: Value) => number
  readonly add: (value: Value, part: Part, amount: number) => TemporalResult<Value>
  /** The smallest part that a person names who writes a value loosely, such as the minute of 9:30. */
  readonly smallest: (value: Value) => Part
}

export interface FieldState<Value> {
  readonly value: Value | null
  readonly inputState: TextEditingState
}

export type FieldEvent<Value> =
  | { readonly type: 'text'; readonly event: TextEvent }
  | { readonly type: 'set-value'; readonly value: Value | null }
  | 'increment-segment'
  | 'decrement-segment'
  | 'commit'
  | 'cancel'

export interface FieldPolicies<Value, Part extends string> {
  readonly min?: Value
  readonly max?: Value
  readonly required?: boolean
  readonly unavailable?: (value: Value) => boolean
  readonly step?: Partial<Record<Part, number>>
}

interface FieldRules<Value, Part extends string> {
  readonly min: Value | undefined
  readonly max: Value | undefined
  readonly required: boolean
  readonly unavailable: ((value: Value) => boolean) | undefined
  readonly step: Partial<Record<Part, number>>
}

/** A field with the notation and the rules that are in place now. */
export interface FieldSetup<Value, Part extends string, Style extends FieldStyle> {
  readonly field: FieldDefinition<Value, Part, Style>
  readonly notation: FieldNotation<Value, Part, Style>
  readonly rules: FieldRules<Value, Part>
}

export type FieldUpdate<Value, Style> = MachineUpdate<FieldState<Value> & Style, never>

export function prepareField<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, style: Style, policies: FieldPolicies<Value, NoInfer<Part>>,
): TemporalResult<FieldSetup<Value, Part, Style>> {
  const notation = field.notation(style)
  if (!notation.ok) return notation
  const rules = readRules(field, notation.value, policies)
  return rules.ok ? ok({ field, notation: notation.value, rules: rules.value }) : rules
}

function readRules<Value, Part extends string, Style extends FieldStyle>(
  { kind, parts, normalize, compare }: FieldDefinition<Value, Part, Style>,
  { round = same => same }: FieldNotation<Value, Part, Style>,
  { min, max, required, unavailable, step }: FieldPolicies<Value, Part>,
): TemporalResult<FieldRules<Value, Part>> {
  const lower = min === undefined ? undefined : normalize(min), upper = max === undefined ? undefined : normalize(max)
  if (lower?.ok === false) return lower
  if (upper?.ok === false) return upper
  if (lower !== undefined && upper !== undefined && compare(lower.value, upper.value) > 0) {
    return fail('construction', `inverted-${kind}-field-bounds`, `The minimum of a ${kind} field must not exceed its maximum.`)
  }
  if (unavailable !== undefined && typeof unavailable !== 'function') {
    return fail('construction', `invalid-${kind}-unavailable-policy` as TemporalOwnErrorCode, `The unavailable policy of a ${kind} field must be a function.`)
  }
  const steps: Partial<Record<Part, number>> = {}
  if (step !== undefined) {
    for (const part of parts) {
      const amount = step[part]
      if (amount === undefined) continue
      if (!Number.isSafeInteger(amount) || amount < 1) {
        return fail('construction', `invalid-${kind}-field-step` as TemporalOwnErrorCode, `The steps of a ${kind} field must be positive safe integers.`, { part, amount })
      }
      steps[part] = amount
    }
  }
  // A month or a year is offered when a day of it is within the bounds.
  return ok({
    min: lower === undefined ? undefined : round(lower.value), max: upper?.value, required: required === true, unavailable, step: steps,
  })
}

export function tryCreateFieldState<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, input: Partial<FieldState<Value>> & Style,
): TemporalResult<FieldState<Value> & Style> {
  const notation = field.notation(input)
  return notation.ok ? createState(field, notation.value, input) : notation
}

function createState<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, notation: FieldNotation<Value, Part, Style>, { value: given = null, inputState }: Partial<FieldState<Value>>,
): TemporalResult<FieldState<Value> & Style> {
  const written = writeFieldValue({ field, notation }, given)
  if (!written.ok) return written
  const { value, text } = written.value
  const input = inputState === undefined ? settleTextState(text) : normalizeTextEditingState(inputState)
  if (!input.ok) return input
  return input.value.snapshot.text.length > notation.maximum ? fieldTextTooLong('construction', field.kind, notation.maximum)
    : ok(Object.freeze({ value, inputState: input.value, ...notation.style }))
}

/** A value as the notation names it, together with its text. The rules of the field are not asked. */
export function writeFieldValue<Value, Part extends string, Style extends FieldStyle>(
  { field, notation }: Pick<FieldSetup<Value, Part, Style>, 'field' | 'notation'>, given: Value | null,
): TemporalResult<{ readonly value: Value | null; readonly text: string }> {
  if (given === null) return ok({ value: null, text: '' })
  const valid = field.normalize(given)
  if (!valid.ok) return valid
  const value = notation.round?.(valid.value) ?? valid.value, written = notation.write(value)
  return written.ok ? ok({ value, text: written.value }) : written
}

export function applyFieldEvent<Value, Part extends string, Style extends FieldStyle>(
  field: FieldDefinition<Value, Part, Style>, state: FieldState<Value> & Style, event: FieldEvent<Value>, policies: FieldPolicies<Value, NoInfer<Part>>,
): TemporalResult<FieldUpdate<Value, Style>> {
  const setup = prepareField(field, state, policies)
  return setup.ok ? editField(setup.value, state, event) : setup
}

export function editField<Value, Part extends string, Style extends FieldStyle>(
  setup: FieldSetup<Value, Part, Style>, state: FieldState<Value> & Style, event: FieldEvent<Value>,
): TemporalResult<FieldUpdate<Value, Style>> {
  const { field, notation, rules } = setup, { kind } = field
  const valid = createState(field, notation, state)
  if (!valid.ok) return transitionFailure(valid)
  const { value, inputState } = valid.value, { composition, snapshot: { text, selection } } = inputState
  const update = (next: Value | null, input: TemporalResult<TextEditingState>): TemporalResult<FieldUpdate<Value, Style>> =>
    input.ok ? createMachineUpdate(changeFieldState(setup, state, { value: next, inputState: input.value })) : transitionFailure(input)
  const settle = (next: Value | null): TemporalResult<FieldUpdate<Value, Style>> => {
    const written = next === null ? ok('') : notation.write(next)
    return update(next, written.ok ? settleTextState(written.value, inputState) : written)
  }

  if (typeof event === 'object' && event?.type === 'text') {
    const edited = applyTextEvent(inputState, event.event)
    if (!edited.ok) return edited
    const draft = edited.value.state
    return draft.snapshot.text.length > notation.maximum ? fieldTextTooLong('transition-rejection', kind, notation.maximum) : update(value, ok(draft))
  }
  if (event === 'cancel') return settle(value)
  const steps = event === 'increment-segment' || event === 'decrement-segment'
  if (event !== 'commit' && !steps && event?.type !== 'set-value') {
    return fail('transition-rejection', `unsupported-${kind}-field-event`, `A ${kind} field takes a text event, a value, a step, a commit or a cancel.`, { event })
  }
  if (composition !== null) {
    return fail('transition-rejection', `${kind}-field-composition-active`, `A ${kind} field takes no value while a text is being composed.`)
  }
  if (typeof event === 'object') {
    const taken = checkFieldValue(setup, event.value)
    return taken.ok ? settle(taken.value) : taken
  }

  const read = readDraft(notation, text), caret = selection.focusCodeUnitOffset
  const partAtCaret = (of: Value, indent: number): Part => {
    const layout = notation.layout(of)
    return layout.parts[partAt(layout, text.length - indent, caret - indent)]!
  }
  if (!steps) {
    if (!read.ok) return read
    const { indent } = read.value, taken = checkFieldValue(setup, read.value.value)
    if (!taken.ok) return taken
    if (taken.value === null || indent === null) return settle(taken.value)
    // The text stays as it was typed, also with its seconds of zero, so that the next step goes on from the same part.
    const written = notation.write(taken.value, partAtCaret(taken.value, indent))
    return update(taken.value, written.ok ? writeTextState(inputState, written.value) : written)
  }
  // A text that cannot be read, such as a month of 34, is left behind, and the step goes on from the value.
  const from = (read.ok ? read.value.value : null) ?? value
  if (from === null) {
    return read.ok ? fail('transition-rejection', `${kind}-field-value-missing`, `A ${kind} field has no value to step from.`) : read
  }
  const indent = read.ok ? read.value.indent : 0
  const part = indent === null ? loosePart(setup, from, { text, offset: caret }) : partAtCaret(from, indent)
  const amount = rules.step[part] ?? 1
  const moved = field.add(from, part, event === 'increment-segment' ? amount : -amount)
  const taken = moved.ok ? checkFieldValue(setup, moved.value) : transitionFailure(moved)
  if (!taken.ok) return taken
  const next = taken.value as Value, written = notation.write(next, part)
  if (!written.ok) return transitionFailure(written)
  const { parts, starts, ends } = notation.layout(next), index = parts.indexOf(part)
  return update(next, writeSelected(inputState, written.value, { anchorCodeUnitOffset: starts[index]!, focusCodeUnitOffset: ends[index]! }))
}

/** The state with these parts. A value and a state that stay the same stay the same object. */
export function changeFieldState<Value, Part extends string, Style extends FieldStyle>(
  { field, notation }: Pick<FieldSetup<Value, Part, Style>, 'field' | 'notation'>, state: FieldState<Value> & Style, next: FieldState<Value>,
): FieldState<Value> & Style {
  const value = sameValue(field, state.value, next.value) ? state.value : next.value, { inputState } = next
  return value === state.value && inputState === state.inputState && sameStyle(notation.style, state)
    ? state : Object.freeze({ value, inputState, ...notation.style })
}

export function sameStyle(left: FieldStyle, right: FieldStyle): boolean {
  return left.format === right.format && left.granularity === right.granularity
}

export function sameValue<Value>({ compare }: { readonly compare: (left: Value, right: Value) => number }, left: Value | null, right: Value | null): boolean {
  return left === null || right === null ? left === right : left === right || compare(left, right) === 0
}

/** Whether the rules let the field have this value. */
export function checkFieldValue<Value, Part extends string, Style extends FieldStyle>(
  { field: { kind, normalize, compare }, notation, rules: { min, max, required, unavailable } }: FieldSetup<Value, Part, Style>, requested: Value | null,
): TemporalResult<Value | null> {
  if (requested === null) {
    return required ? fail('transition-rejection', `${kind}-field-value-required`, `A ${kind} field requires a value.`) : ok(null)
  }
  const valid = normalize(requested)
  if (!valid.ok) return transitionFailure(valid)
  const value = notation.round?.(valid.value) ?? valid.value
  if (min !== undefined && compare(value, min) < 0) return fail('transition-rejection', `${kind}-field-value-below-minimum`, `The value of a ${kind} field is below its minimum.`)
  if (max !== undefined && compare(value, max) > 0) return fail('transition-rejection', `${kind}-field-value-above-maximum`, `The value of a ${kind} field is above its maximum.`)
  return unavailable?.(value) === true
    ? fail('transition-rejection', `${kind}-field-value-unavailable` as TemporalOwnErrorCode, `The value of a ${kind} field is unavailable.`) : ok(value)
}

/** What a typed text stands for. */
export interface FieldReading<Value> {
  /** Null for a text without anything in it. */
  readonly value: Value | null
  /** Where the text begins that is in the notation of the field, or null for a text in another one. */
  readonly indent: number | null
}

export function readDraft<Value, Part extends string, Style>(
  notation: FieldNotation<Value, Part, Style>, text: string,
): TemporalResult<FieldReading<Value>> {
  const typed = text.trim()
  if (typed === '') return ok({ value: null, indent: 0 })
  // The notation itself may begin or end with a space.
  const whole = notation.read(text)
  if (whole.ok) return ok({ value: whole.value, indent: 0 })
  const exact = typed === text ? whole : notation.read(typed)
  if (exact.ok) return ok({ value: exact.value, indent: text.length - text.trimStart().length })
  const loose = notation.readLoosely(text)
  // Seconds that the notation has no place for would be lost without a word.
  return loose.ok && notation.write(loose.value).ok ? ok({ value: loose.value, indent: null }) : exact
}

/** Whether a text is one that the field has for this value, also with seconds of zero that the value does not need. */
export function standsFor<Value, Part extends string, Style extends FieldStyle>(
  { field, notation }: Pick<FieldSetup<Value, Part, Style>, 'field' | 'notation'>, text: string, value: Value | null,
): boolean {
  if (value === null || text === '') return value === null && text === ''
  const read = notation.read(text)
  return read.ok && field.compare(read.value, value) === 0
}

/** The part that the caret is in or right behind, or the last one that the text has. */
function partAt({ starts, ends }: FieldLayout<string>, length: number, offset: number): number {
  let index = 0
  while (offset > ends[index]! && index + 1 < starts.length && starts[index + 1]! < length) index += 1
  return index
}

/**
 * The part at a place of a text that was read loosely. Such a text has its parts from the largest to the smallest, each
 * as a group of digits. One that runs them together does not say where a part ends, so its smallest part counts.
 */
function loosePart<Value, Part extends string, Style extends FieldStyle>(
  { field: { parts, smallest }, notation }: FieldSetup<Value, Part, Style>, value: Value, { text, offset }: { readonly text: string; readonly offset: number },
): Part {
  const last = parts.indexOf(smallest(value)), ends = [...text.matchAll(/\p{Nd}+/gu)].map(({ index, 0: digits }) => index + digits.length)
  const at = ends.findIndex(end => offset <= end), written = notation.layout(value).parts
  const index = ends.length <= last ? last : at < 0 ? ends.length - 1 : at
  return written[nearestPart(written, parts, parts[index] ?? parts[last]!)]!
}

/**
 * The digits at an offset that one more digit would take the place of. Null where there are none, in a text that is not
 * in the notation of the field, and for a key that is no digit of that part.
 */
export function digitsAt<Value, Part extends string, Style>(
  notation: FieldNotation<Value, Part, Style>, text: string, { offset, key }: { readonly offset: number; readonly key?: string | undefined },
): readonly [start: number, end: number] | null {
  const read = notation.read(text)
  if (!read.ok) return null
  const layout = notation.layout(read.value), index = partAt(layout, text.length, offset), part = layout.parts[index]!
  const end = Math.min(layout.ends[index]!, text.length)
  return offset > end || part === 'dayPeriod' || (key !== undefined && !notation.digits(part).includes(key)) ? null : [layout.starts[index]!, end]
}

/** Writes a value that a text stands for in another notation. The selection stays at the same part. */
export function rewriteFieldInput<Value, Part extends string, Style extends FieldStyle>(
  { parts: order }: FieldDefinition<Value, Part, Style>, { from, to }: Readonly<Record<'from' | 'to', FieldNotation<Value, Part, Style>>>,
  { value, inputState: { snapshot: { text, selection } } }: { readonly value: Value; readonly inputState: TextEditingState },
): TemporalResult<TextEditingState> {
  const layout = from.layout(value), part = layout.parts[partAt(layout, text.length, selection.focusCodeUnitOffset)]!
  const { parts, starts, ends } = to.layout(value), index = nearestPart(parts, order, part)
  const written = to.write(value, parts[index])
  if (!written.ok) return written
  const all = selection.startCodeUnitOffset === 0 && selection.endCodeUnitOffset === text.length, { length } = written.value
  // The text may end before a part that the other notation has.
  const start = all ? 0 : Math.min(starts[index]!, length), end = all ? length : Math.min(ends[index]!, length)
  return tryCreateTextEditingState(written.value, selection.direction === 'backward'
    ? { anchorCodeUnitOffset: end, focusCodeUnitOffset: start }
    : { anchorCodeUnitOffset: selection.startCodeUnitOffset === selection.endCodeUnitOffset ? end : start, focusCodeUnitOffset: end })
}

/** The place of a part, or of the next larger one that is there. Half a day belongs to the hour. */
function nearestPart(parts: readonly string[], order: readonly string[], part: string): number {
  let index = parts.indexOf(part)
  for (let at = order.indexOf(part === 'dayPeriod' ? 'hour' : part); index < 0 && at >= 0; at -= 1) index = parts.indexOf(order[at]!)
  return index
}

function writeSelected(state: TextEditingState, text: string, selection: TextSelectionInput): TemporalResult<TextEditingState> {
  return state.snapshot.text === text ? writeTextState(state, text, selection) : tryCreateTextEditingState(text, selection)
}

export function fieldTextTooLong(errorClass: 'construction' | 'transition-rejection', kind: FieldKind, maximum: number): TemporalResult<never> {
  return fail(errorClass, `${kind}-field-draft-too-long`, `The text of a ${kind} field is longer than its format.`, { maximum })
}
