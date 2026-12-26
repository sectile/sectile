import type { InteractionStateInput } from './interaction.js'
import { settleTextState, TextDraftTracker, valueFieldIntent, writeTextState } from './internal/editing/draft.editing.js'
import {
  brokenBound,
  checkNumberPolicies,
  MAX_NUMBER_CODE_UNITS,
  numberText,
  readNumberBounds,
  readNumberText,
  rewriteNumberText,
  stepNumber,
  type NumberBound,
  type NumberBounds,
  type NumberReading,
} from './internal/editing/number.editing.js'
import type { NumericExpressionEvaluator } from './internal/editing/calculator.editing.js'
import { decimalToString, parseDecimal, type ExactDecimal } from './internal/kernel/decimal.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
  type PreviewedController,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import {
  applyTextEvent,
  normalizeTextEditingState,
  sameTextEditingState,
  type TextEditingState,
  type TextEvent,
} from './text.js'
import type { NumberFieldFormat } from './editing/number-field-format.js'

export type { NumberFieldFormat } from './editing/number-field-format.js'
export type { DecimalRounding } from './internal/kernel/decimal.js'
export {
  createCalculatorExpression,
  tryCreateCalculatorExpression,
  type CalculatorExpressionOptions,
  type NumericExpressionEvaluator,
  type NumericExpressionResult,
} from './internal/editing/calculator.editing.js'

export interface NumberFieldState {
  readonly value: string | null
  /** The text of the value, or a draft: another text that nobody has committed yet. */
  readonly inputState: TextEditingState
}

export type NumberFieldEvent =
  | { readonly type: 'text'; readonly event: TextEvent }
  /** Takes a decimal text as the value, without reading the typed text. */
  | { readonly type: 'set-value'; readonly value: string | null }
  /**
   * Adds a distance to the typed number, or to the value when nothing is typed. An empty field starts at 0. The number
   * stops at a bound.
   */
  | { readonly type: 'step'; readonly delta: string }
  | 'commit'
  | 'cancel'

/** The field took another value. */
export interface NumberFieldCommand {
  readonly type: 'value-committed'
  readonly value: string | null
  /** The typed text that the value was read from, with its numbers as plain decimals. */
  readonly expression: string
}

export interface NumberFieldPolicies {
  readonly evaluator?: NumericExpressionEvaluator
  /** The texts the input state holds and a commit reads. The value and the evaluator keep plain decimals. */
  readonly format?: NumberFieldFormat
  readonly min?: string
  readonly max?: string
  readonly required?: boolean
}

export type NumberFieldUpdate = MachineUpdate<NumberFieldState, NumberFieldCommand>

export function createNumberFieldState(
  value: string | null = null,
  inputState?: TextEditingState,
  format?: NumberFieldFormat,
): NumberFieldState {
  return unwrap(tryCreateNumberFieldState(value, inputState, format))
}

export function tryCreateNumberFieldState(
  value: string | null = null,
  inputState?: TextEditingState,
  format?: NumberFieldFormat,
): Result<NumberFieldState> {
  const parsed = value === null ? null : readValue(value)
  if (parsed !== null && !parsed.ok) return { ok: false, error: { ...parsed.error, class: 'construction' } }
  const canonical = parsed === null ? null : decimalToString(parsed.value)
  const input = inputState === undefined ? settleTextState(numberText(canonical, format)) : normalizeTextEditingState(inputState)
  return input.ok ? ok(Object.freeze({ value: canonical, inputState: input.value })) : input
}

function readValue(value: string): Result<ExactDecimal> {
  const parsed = typeof value === 'string' ? parseDecimal(value) : null
  return parsed === null
    ? fail('transition-rejection', 'invalid-number-field-value', 'Number field value must be a decimal text or null.', { value })
    : ok(parsed)
}

export function applyNumberFieldEvent(
  state: NumberFieldState,
  event: NumberFieldEvent,
  policies: NumberFieldPolicies = {},
): Result<NumberFieldUpdate> {
  return transition(state, event, { policies, bounds: () => readBounds(policies) })
}

interface NumberFieldRules {
  readonly policies: NumberFieldPolicies
  /** Only an event that may change the value asks for the bounds. */
  readonly bounds: () => Result<NumberBounds>
}

function readBounds(policies: NumberFieldPolicies): Result<NumberBounds> {
  return readNumberBounds(policies, {
    minimum: 'invalid-number-field-minimum', maximum: 'invalid-number-field-maximum', order: 'inverted-number-field-bounds',
  })
}

function transition(state: NumberFieldState, event: NumberFieldEvent, { policies, bounds }: NumberFieldRules): Result<NumberFieldUpdate> {
  const created = tryCreateNumberFieldState(state.value, state.inputState)
  if (!created.ok) return { ok: false, error: { ...created.error, class: 'transition-rejection' } }
  const { value, inputState } = created.value, current = change(state, created.value), { format } = policies
  if (typeof event === 'object' && event?.type === 'text') {
    const edited = applyTextEvent(inputState, event.event)
    return edited.ok ? createMachineUpdate(change(current, { inputState: edited.value.state })) : edited
  }
  if (event === 'cancel') {
    const restored = settleTextState(numberText(value, format), inputState)
    return restored.ok ? createMachineUpdate(change(current, { inputState: restored.value })) : restored
  }
  if (event !== 'commit' && !(typeof event === 'object' && (event?.type === 'step' || event?.type === 'set-value'))) {
    return fail('transition-rejection', 'invalid-number-field-event', 'Number field event must edit the text, set a value, step, commit or cancel.', { event })
  }
  if (inputState.composition !== null) {
    return fail('transition-rejection', 'number-field-composition-active', 'Number field cannot take a value while a text is being composed.')
  }
  const limits = bounds()
  if (!limits.ok) return limits
  const proposed = propose(current, event, policies, limits.value)
  if (!proposed.ok) return proposed
  const { value: next, expression } = proposed.value
  if (next === null && policies.required === true) {
    return fail('transition-rejection', 'number-field-value-required', 'Number field requires a value.')
  }
  const broken = next === null ? null : brokenBound(next, limits.value)
  if (broken !== null) return outside(broken, next as ExactDecimal, policies)
  const taken = next === null ? null : decimalToString(next), input = settleTextState(numberText(taken, format), inputState)
  return input.ok
    ? createMachineUpdate(
      change(current, { value: taken, inputState: input.value }),
      taken === value ? [] : [{ type: 'value-committed', value: taken, expression }],
    )
    : input
}

/** The number that an event is about, before the bounds. */
function propose(
  state: NumberFieldState,
  event: Exclude<NumberFieldEvent, 'cancel' | { readonly type: 'text' }>,
  policies: NumberFieldPolicies,
  bounds: NumberBounds,
): Result<NumberReading> {
  if (event === 'commit') return readField(state, policies)
  if (event.type === 'set-value') {
    if (event.value === null) return ok({ value: null, expression: '' })
    if (typeof event.value === 'string' && event.value.length > MAX_NUMBER_CODE_UNITS) {
      return fail('resource-rejection', 'number-field-code-unit-ceiling-exceeded', 'The number is too long.', { codeUnits: event.value.length, maxCodeUnits: MAX_NUMBER_CODE_UNITS })
    }
    return spell(readValue(event.value))
  }
  const delta = typeof event.delta === 'string' && event.delta.length <= MAX_NUMBER_CODE_UNITS ? parseDecimal(event.delta) : null
  if (delta === null) {
    return fail('transition-rejection', 'invalid-number-field-value', 'Number field step must be a decimal text.', { delta: event.delta })
  }
  const start = readField(state, policies)
  if (!start.ok) return start
  const from = start.value.value ?? ZERO, end = stepNumber(from, delta, bounds)
  return typeof end === 'string' ? outside(end, from, policies) : spell(ok(end))
}

const ZERO: ExactDecimal = { coefficient: 0n, scale: 0 }

function spell(value: Result<ExactDecimal>): Result<NumberReading> {
  return value.ok ? ok({ value: value.value, expression: decimalToString(value.value) }) : value
}

/** The number that the field shows: the typed one, or the value while its own text is in place. */
function readField({ value, inputState: { snapshot: { text } } }: NumberFieldState, policies: NumberFieldPolicies): Result<NumberReading> {
  if (text !== numberText(value, policies.format)) return readNumberText(text, policies)
  return value === null ? ok({ value: null, expression: '' }) : spell(readValue(value))
}

function outside(bound: NumberBound, value: ExactDecimal, { min, max }: NumberFieldPolicies): Result<never> {
  const details = { value: decimalToString(value), min, max }
  return bound === 'minimum'
    ? fail('transition-rejection', 'number-field-value-below-minimum', 'Number field value is below its minimum.', details)
    : fail('transition-rejection', 'number-field-value-above-maximum', 'Number field value is above its maximum.', details)
}

function change(state: NumberFieldState, { value = state.value, inputState = state.inputState }: Partial<NumberFieldState>): NumberFieldState {
  return value === state.value && inputState === state.inputState ? state : Object.freeze({ value, inputState })
}

/** What an owner can change while the field is in use. What it leaves out takes its default. */
export interface NumberFieldConfiguration extends InteractionStateInput {
  readonly policies?: NumberFieldPolicies
}

/**
 * What the owner holds now. Each value is given exactly when the field was created with it. A typed text stays, and the
 * text of the value follows the value. The owner of the input state hears of the text that takes the place of its own.
 */
export interface NumberFieldControlledValues {
  /** A value beyond the bounds stays as it is, until a person changes it. */
  readonly value?: string | null
  readonly inputState?: TextEditingState
}

export interface NumberFieldValueChangeDetails {
  readonly value: string | null
  /** The typed text that the value was read from, with its numbers as plain decimals. */
  readonly expression: string
}

export interface NumberFieldControllerOptions extends NumberFieldConfiguration, NumberFieldControlledValues {
  readonly defaultValue?: string | null
  readonly defaultInputState?: TextEditingState
  readonly onValueChange?: (details: NumberFieldValueChangeDetails) => void
  readonly onInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
}

/** A number field without a screen. */
export interface NumberFieldController<Input, Effect> extends ConfiguredController<
  NumberFieldConfiguration, NumberFieldState, NumberFieldEvent, Input, Effect, NumberFieldControlledValues
>, PreviewedController<NumberFieldState, NumberFieldEvent> {
  /** The text that the value has while it is edited. Another one in the input state is a draft. */
  getValueText(): string
  /** What the draft stands for, also when the bounds refuse it. Null without a draft. */
  readDraft(): Result<string | null> | null
}

interface NumberFieldSetup extends NumberFieldRules { readonly editable: boolean }

export function createNumberFieldController<Input, Effect>(
  options: NumberFieldControllerOptions,
  host: ControlHost<Input, NumberFieldEvent, NumberFieldCommand, Effect, NumberFieldState>,
): Result<NumberFieldController<Input, Effect>> {
  const { value: ownedValue, defaultValue = null, inputState: ownedInput, defaultInputState } = options
  const controlled = { value: ownedValue !== undefined, inputState: ownedInput !== undefined }
  const drafts = new TextDraftTracker()
  const valueText = ({ policies: { format } }: NumberFieldSetup, { value }: NumberFieldState): string => numberText(value, format)
  const hasDraft = (setup: NumberFieldSetup, state: NumberFieldState): boolean =>
    state.inputState.composition !== null || state.inputState.snapshot.text !== valueText(setup, state)
  const created: Result<ConfiguredRuntime<
    NumberFieldConfiguration, NumberFieldSetup, NumberFieldState, NumberFieldEvent, Input, Effect, NumberFieldControlledValues
  >> = createConfiguredController<
    NumberFieldConfiguration, NumberFieldSetup, NumberFieldState, NumberFieldEvent, NumberFieldCommand, Input, Effect, NumberFieldControlledValues
  >({
    name: 'number field',
    prepare: ({ policies = {}, disabled, readOnly }) => {
      const checked = checkNumberPolicies(policies), bounds = readBounds(policies)
      if (!checked.ok) return checked
      return bounds.ok ? ok({ policies, bounds: () => bounds, editable: disabled !== true && readOnly !== true }) : bounds
    },
    create: ({ policies, editable }) => tryCreateNumberFieldState(
      ownedValue === undefined ? defaultValue : ownedValue, editable ? ownedInput ?? defaultInputState : undefined, policies.format,
    ),
    values: {
      value: { controlled: controlled.value, read: ({ value }) => value, notify: () => {} },
      inputState: {
        controlled: controlled.inputState,
        read: ({ inputState }) => inputState,
        same: sameTextEditingState,
        notify: (next, previous) => { options.onInputStateChange?.(next, previous) },
        yields: true,
      },
    },
    intent: valueFieldIntent,
    // The key that gives up a text belongs to whatever is around the field while there is none.
    refine: (event, state) => event === 'cancel' && created.ok && !hasDraft(created.value.setup(), state) ? null : event,
    apply: (setup, state, event) => transition(state, event, setup),
    report: ({ value, expression }) => { options.onValueChange?.(Object.freeze({ value, expression })) },
    reconcile: (setup, previous, proposed) => {
      const kept = change(previous, {
        ...(controlled.value ? {} : { value: proposed.value }), ...(controlled.inputState ? {} : { inputState: proposed.inputState }),
      })
      drafts.accept(hasDraft(setup, proposed), kept.inputState.snapshot.text)
      return ok(kept)
    },
    synchronize: (setup, state, { value = state.value, inputState = state.inputState, selection }) => {
      const taken = tryCreateNumberFieldState(value, inputState)
      if (!taken.ok) return taken
      const before = created.ok ? created.value.setup() : setup, { format } = setup.policies, { inputState: input } = taken.value
      const typed = input.snapshot.text
      // A draft follows the format of the field. One that the owner has just given is in the new format already.
      const text = !setup.editable || !drafts.isDraft(input, valueText(before, state)) ? numberText(taken.value.value, format)
        : before.policies.format === format || typed !== state.inputState.snapshot.text ? typed
          : rewriteNumberText(typed, before.policies.format, format)
      // A text that is being composed belongs to the input method until it is done.
      const next = setup.editable && input.composition !== null ? ok(input)
        : writeTextState(input, text, controlled.inputState ? undefined : selection)
      if (!next.ok) return next
      drafts.settle()
      return createMachineUpdate(change(state, { value: taken.value.value, inputState: next.value }))
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return ok(Object.freeze({
    ...controller,
    getValueText: () => valueText(setup(), controller.getSnapshot().state),
    readDraft: () => {
      const { state } = controller.getSnapshot(), rules = setup()
      if (!hasDraft(rules, state)) return null
      const read = readNumberText(state.inputState.snapshot.text, rules.policies)
      return read.ok ? ok(read.value.value === null ? null : decimalToString(read.value.value)) : read
    },
  }))
}
