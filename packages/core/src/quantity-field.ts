import type { NumberFieldFormat } from './editing/number-field-format.js'
import type { InteractionStateInput } from './interaction.js'
import type { NumericExpressionEvaluator } from './internal/editing/calculator.editing.js'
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
import {
  decimalToString,
  MAX_PRECISION,
  normalizePrecision,
  parseDecimal,
  roundDecimal,
  type DecimalPrecision,
  type DecimalRounding,
  type ExactDecimal,
} from './internal/kernel/decimal.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import type { NumberFieldEvent } from './number-field.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
  type PreviewedController,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { applyTextEvent, normalizeTextEditingState, sameTextEditingState, type TextEditingState } from './text.js'
import type { UnitExpression, UnitID, UnitRegistry, UnitSystemProfile } from './units.js'

export type { DecimalRounding } from './internal/kernel/decimal.js'

export interface QuantityValue {
  readonly value: string
  readonly unit: UnitID
}

export interface QuantityFieldState {
  /** The amount in the canonical unit. */
  readonly quantity: QuantityValue | null
  /** The unit of the number that shows. */
  readonly displayUnit: UnitID
  /** The number of the quantity in the display unit, or a draft: another text that nobody has committed yet. */
  readonly inputState: TextEditingState
}

/** What an event says about a number is about one in the display unit. */
export type QuantityFieldEvent =
  | NumberFieldEvent
  /** Shows the same amount in another unit. A typed text is committed first, and the unit stays when that is refused. */
  | { readonly type: 'set-display-unit'; readonly unit: UnitID }

/** The field took another quantity. */
export interface QuantityFieldCommand {
  readonly type: 'quantity-committed'
  readonly value: QuantityValue | null
  /** The typed text that the quantity was read from. */
  readonly expression: string
  readonly displayUnit: UnitID
}

export interface QuantityFieldPolicies {
  readonly registry: UnitRegistry
  readonly canonicalUnit: UnitID
  readonly unitSystem?: UnitSystemProfile
  readonly evaluator?: NumericExpressionEvaluator
  /** The texts of the number in the display unit. Quantities, bounds and the evaluator keep plain decimals. */
  readonly format?: NumberFieldFormat
  /**
   * How many decimals the number has in the unit that shows. Without it a number in the canonical unit keeps all of its
   * decimals, and one in another unit has at most 12. The quantity itself has more of them, so that a typed number comes
   * back as it was typed.
   */
  readonly precision?: number
  readonly rounding?: DecimalRounding
  /** The least amount, as a number of the canonical unit. */
  readonly min?: string
  readonly max?: string
  readonly required?: boolean
}

export interface QuantityInputParserOptions {
  readonly registry: UnitRegistry
  readonly evaluator?: NumericExpressionEvaluator
  readonly format?: NumberFieldFormat
}

export interface ParsedQuantityInput {
  readonly value: string | null
  readonly expression: string
  readonly unitExpression: UnitExpression | null
}

export type QuantityFieldUpdate = MachineUpdate<QuantityFieldState, QuantityFieldCommand>

/** What a state starts with. The unit defaults to the one of the unit system, and the text to that of the quantity. */
export interface QuantityFieldStateInput {
  readonly quantity?: QuantityValue | null | undefined
  readonly displayUnit?: UnitID | undefined
  readonly inputState?: TextEditingState | undefined
}

/** Materializes preferred or compatible display units in stable order, including the active unit. */
export function getQuantityFieldDisplayUnits(policies: QuantityFieldPolicies, displayUnit: UnitID): readonly UnitID[] {
  const preferred = policies.unitSystem?.getUnits(policies.canonicalUnit) ?? []
  const compatible = preferred.length > 0
    ? preferred
    : policies.registry.units
      .filter((unit) => policies.registry.compatible(policies.canonicalUnit, unit.id))
      .map((unit) => unit.id)
  return Object.freeze([...new Set([...compatible, displayUnit])])
}

export function createQuantityFieldState(policies: QuantityFieldPolicies, input: QuantityFieldStateInput = {}): QuantityFieldState {
  return unwrap(tryCreateQuantityFieldState(policies, input))
}

export function tryCreateQuantityFieldState(
  policies: QuantityFieldPolicies, input: QuantityFieldStateInput = {},
): Result<QuantityFieldState> {
  const rules = prepare(policies)
  return rules.ok ? createState(rules.value, input) : rules
}

export function applyQuantityFieldEvent(
  state: QuantityFieldState,
  event: QuantityFieldEvent,
  policies: QuantityFieldPolicies,
): Result<QuantityFieldUpdate> {
  const rules = prepare(policies)
  return rules.ok ? transition(rules.value, state, event) : rules
}

/** Reads a number and the unit behind it. The unit is the shortest one that leaves a number in front of it. */
export function parseQuantityInput(input: string, options: QuantityInputParserOptions): Result<ParsedQuantityInput> {
  if (typeof input !== 'string') return fail('transition-rejection', 'invalid-quantity-input', 'Quantity input must be text.')
  const read = readQuantityText(input, options)
  if (!read.ok) return read
  const { value, unit } = read.value
  return ok(Object.freeze({ value: value === null ? null : decimalToString(value), expression: input, unitExpression: unit }))
}

interface QuantityReading {
  readonly value: ExactDecimal | null
  readonly unit: UnitExpression | null
  /** Where the unit starts, or the length of a text without one. */
  readonly end: number
}

function readQuantityText(text: string, options: QuantityInputParserOptions): Result<QuantityReading> {
  if (text.length > MAX_NUMBER_CODE_UNITS) {
    return fail('resource-rejection', 'quantity-code-unit-ceiling-exceeded', 'The typed quantity is too long.', { codeUnits: text.length, maxCodeUnits: MAX_NUMBER_CODE_UNITS })
  }
  let refused: Result<NumberReading> | null = null
  for (const end of options.registry.findSuffixes(text)) {
    const number = readNumberText(text.slice(0, end), options)
    if (!number.ok) refused = number
    else if (number.value.value !== null) {
      const unit = options.registry.parse(text.slice(end))
      return unit.ok ? ok({ value: number.value.value, unit: unit.value, end }) : unit
    }
  }
  const whole = readNumberText(text, options)
  if (whole.ok) return ok({ value: whole.value.value, unit: null, end: text.length })
  // The text in front of the longest unit says more about what is wrong than the whole one.
  if (refused?.ok === false) return refused
  const name = text.search(/[\p{L}°]/u)
  if (name > 0 && readNumberText(text.slice(0, name), options).ok) {
    const unit = options.registry.parse(text.slice(name))
    if (!unit.ok) return unit
  }
  return whole
}

/** Policies that have been checked, with what follows from them. */
interface QuantityRules {
  readonly policies: QuantityFieldPolicies
  /** What a number keeps that does not come out in the unit that shows. */
  readonly kept: DecimalPrecision
  readonly bounds: NumberBounds
}

function prepare(policies: QuantityFieldPolicies): Result<QuantityRules> {
  const { registry, canonicalUnit, unitSystem } = policies ?? {}
  if (typeof registry !== 'object' || registry === null || typeof registry.get !== 'function' || typeof registry.compatible !== 'function'
    || typeof registry.convert !== 'function' || typeof registry.convertExpression !== 'function'
    || typeof registry.parse !== 'function' || typeof registry.findSuffixes !== 'function') {
    return fail('construction', 'invalid-unit-registry', 'Quantity field requires a unit registry.')
  }
  if (typeof canonicalUnit !== 'string' || registry.get(canonicalUnit) === null) {
    return fail('construction', 'unknown-canonical-unit', 'Quantity field canonical unit must be registered.', { canonicalUnit })
  }
  if (unitSystem !== undefined && (typeof unitSystem !== 'object' || unitSystem === null
    || typeof unitSystem.getDefaultUnit !== 'function' || typeof unitSystem.getUnits !== 'function')) {
    return fail('construction', 'invalid-unit-system', 'Quantity field unit system must provide default and compatible display units.')
  }
  const checked = checkNumberPolicies(policies)
  if (!checked.ok) return checked
  const kept = normalizePrecision(policies)
  if (!kept.ok) return kept
  const bounds = readNumberBounds(policies, {
    minimum: 'invalid-quantity-minimum', maximum: 'invalid-quantity-maximum', order: 'inverted-quantity-bounds',
  })
  return bounds.ok ? ok({ policies, kept: kept.value, bounds: bounds.value }) : bounds
}

function createState(rules: QuantityRules, { quantity = null, displayUnit, inputState }: QuantityFieldStateInput): Result<QuantityFieldState> {
  const unit = displayUnit ?? defaultUnit(rules), refused = refuseUnit(rules, unit)
  if (refused?.ok === false) return asConstruction(refused)
  const taken = takeQuantity(rules, quantity)
  if (!taken.ok) return asConstruction(taken)
  if (inputState !== undefined) {
    const input = normalizeTextEditingState(inputState)
    return input.ok ? ok(Object.freeze({ quantity: taken.value, displayUnit: unit, inputState: input.value })) : input
  }
  const text = quantityText(rules, taken.value, unit)
  if (!text.ok) return asConstruction(text)
  const input = settleTextState(text.value)
  return input.ok ? ok(Object.freeze({ quantity: taken.value, displayUnit: unit, inputState: input.value })) : input
}

function defaultUnit({ policies: { unitSystem, canonicalUnit } }: QuantityRules): UnitID {
  return unitSystem?.getDefaultUnit(canonicalUnit) ?? canonicalUnit
}

/** Why a unit cannot show the quantity, or null for one that can. */
function refuseUnit({ policies: { registry, canonicalUnit } }: QuantityRules, displayUnit: UnitID): Result<never> | null {
  if (typeof displayUnit !== 'string' || registry.get(displayUnit) === null) {
    return fail('transition-rejection', 'unknown-display-unit', 'Quantity field display unit must be registered.', { displayUnit })
  }
  return registry.compatible(canonicalUnit, displayUnit) ? null
    : fail('transition-rejection', 'incompatible-display-unit', 'Quantity field display unit must match the canonical dimension.', { displayUnit, canonicalUnit })
}

/** A quantity in any unit as one in the canonical unit. */
function takeQuantity(rules: QuantityRules, quantity: QuantityValue | null): Result<QuantityValue | null> {
  if (quantity === null) return ok(null)
  const { value, unit } = (typeof quantity === 'object' ? quantity : {}) as Partial<QuantityValue>
  const parsed = typeof value === 'string' ? parseDecimal(value) : null
  if (parsed === null || typeof unit !== 'string') {
    return fail('transition-rejection', 'invalid-quantity-value', 'Quantity must have a decimal text as its value and the ID of a unit.', { quantity })
  }
  const { policies: { registry, canonicalUnit }, kept: { precision } } = rules
  if (unit === canonicalUnit) return ok(canonical(rules, decimalToString(parsed)))
  const converted = registry.convert(value as string, unit, canonicalUnit, stored(Math.max(precision, parsed.scale)))
  return converted.ok ? ok(canonical(rules, converted.value.value)) : converted
}

function canonical({ policies: { canonicalUnit } }: QuantityRules, value: string): QuantityValue {
  return Object.freeze({ value, unit: canonicalUnit })
}

/** Decimals of an amount beyond those that show. Without them a number could come back as its neighbor. */
const SPARE_DECIMALS = 8

function stored(decimals: number, spare: number = SPARE_DECIMALS): { readonly precision: number } {
  return { precision: Math.min(decimals + spare, MAX_PRECISION) }
}

/** The number that shows for an amount of the canonical unit. */
function showIn({ policies: { registry, canonicalUnit, precision }, kept }: QuantityRules, value: string, unit: UnitID): Result<ExactDecimal> {
  // An amount is off by its last decimal. Half of the spare ones take that away before the number is rounded.
  const converted = registry.convert(value, canonicalUnit, unit, stored(kept.precision, SPARE_DECIMALS / 2))
  if (!converted.ok) return converted
  const number = parseDecimal(converted.value.value)
  if (number === null) return fail('internal-invariant', 'invalid-quantity-value', 'Unit registry must answer with a decimal text.', { value: converted.value.value })
  return ok(unit === canonicalUnit && precision === undefined ? number : roundDecimal(number, kept.precision, kept.rounding))
}

function quantityText(rules: QuantityRules, quantity: QuantityValue | null, unit: UnitID): Result<string> {
  const shown = quantity === null ? null : showIn(rules, quantity.value, unit)
  return shown?.ok === false ? shown : ok(numberText(shown === null ? null : decimalToString(shown.value), rules.policies.format))
}

/**
 * The amount of the canonical unit that a number stands for. A number that shows for the quantity that the field holds,
 * or for a bound, stands for exactly that one, and any other number shows again as it is.
 */
function amountOf(rules: QuantityRules, { value: number, unit }: UnitNumber, held: QuantityValue | null): Result<string> {
  const { policies: { registry, canonicalUnit, precision, min, max }, kept } = rules
  const exact = unit === canonicalUnit && precision === undefined ? number : roundDecimal(number, kept.precision, kept.rounding)
  const typed = decimalToString(exact)
  const shows = (value: string): boolean => {
    const shown = showIn(rules, value, unit)
    return shown.ok && decimalToString(shown.value) === typed
  }
  const known = [held?.value, min, max].find((value) => value !== undefined && shows(value))
  if (known !== undefined) return ok(decimalToString(parseDecimal(known) as ExactDecimal))
  for (let decimals = kept.precision; ; decimals += SPARE_DECIMALS) {
    const options = stored(decimals), amount = registry.convert(typed, unit, canonicalUnit, options)
    if (!amount.ok) return amount
    if (options.precision === MAX_PRECISION || shows(amount.value.value)) return ok(amount.value.value)
  }
}

interface UnitNumber {
  readonly value: ExactDecimal
  readonly unit: UnitID
}

interface FieldReading extends Omit<UnitNumber, 'value'> {
  readonly value: ExactDecimal | null
  readonly expression: string
}

/** The number that the field shows and its unit: the typed one, or that of the quantity while its own text is in place. */
function readField(rules: QuantityRules, state: QuantityFieldState): Result<FieldReading> {
  const { quantity, displayUnit, inputState: { snapshot: { text } } } = state
  if (!hasDraft(rules, state)) {
    const shown = quantity === null ? null : showIn(rules, quantity.value, displayUnit)
    return shown?.ok === false ? shown : ok({ value: shown?.value ?? null, unit: displayUnit, expression: text })
  }
  const { policies: { registry, canonicalUnit }, kept } = rules, read = readQuantityText(text, rules.policies)
  if (!read.ok) return read
  const { value, unit } = read.value
  if (value === null || unit === null) return ok({ value, unit: displayUnit, expression: text })
  const { resolvedUnit } = unit
  if (resolvedUnit !== null && registry.compatible(canonicalUnit, resolvedUnit)) return ok({ value, unit: resolvedUnit, expression: text })
  // A unit without a name of its own, such as kg*m/s^2, cannot show the quantity.
  const converted = registry.convertExpression(decimalToString(value), unit, displayUnit, stored(kept.precision))
  return converted.ok
    ? ok({ value: parseDecimal(converted.value.value), unit: displayUnit, expression: text })
    : converted
}

function hasDraft(rules: QuantityRules, { quantity, displayUnit, inputState: { composition, snapshot } }: QuantityFieldState): boolean {
  const text = quantityText(rules, quantity, displayUnit)
  return composition !== null || !text.ok || text.value !== snapshot.text
}

type QuantityChange = Exclude<QuantityFieldEvent, 'cancel' | { readonly type: 'text' }>

function isChange(event: QuantityFieldEvent): event is QuantityChange {
  return event === 'commit' || typeof event === 'object' && /^(?:set-value|step|set-display-unit)$/u.test(String(event?.type))
}

function transition(rules: QuantityRules, state: QuantityFieldState, event: QuantityFieldEvent): Result<QuantityFieldUpdate> {
  const created = createState(rules, state)
  if (!created.ok) return { ok: false, error: { ...created.error, class: 'transition-rejection' } }
  const current = change(state, created.value), { quantity: held, displayUnit, inputState } = current
  if (typeof event === 'object' && event?.type === 'text') {
    const edited = applyTextEvent(inputState, event.event)
    return edited.ok ? createMachineUpdate(change(current, { inputState: edited.value.state })) : edited
  }
  if (event === 'cancel') return settle(rules, current, { quantity: held, displayUnit, expression: '' })
  if (!isChange(event)) {
    return fail('transition-rejection', 'invalid-quantity-field-event', 'Quantity field event must edit the text, set a value or a unit, step, commit or cancel.', { event })
  }
  const unit = typeof event === 'object' && event.type === 'set-display-unit' ? event.unit : null
  const refused = unit === null ? null : refuseUnit(rules, unit)
  if (refused !== null) return refused
  if (unit === displayUnit) return createMachineUpdate(current)
  if (inputState.composition !== null) {
    return fail('transition-rejection', 'quantity-commit-during-composition', 'Quantity field cannot take a value while a text is being composed.')
  }
  if (unit !== null && !hasDraft(rules, current)) return settle(rules, current, { quantity: held, displayUnit: unit, expression: '' })
  const taken = take(rules, current, event)
  return taken.ok ? settle(rules, current, unit === null ? taken.value : { ...taken.value, displayUnit: unit }) : taken
}

interface QuantityProposal extends Omit<QuantityFieldCommand, 'type' | 'value'> { readonly quantity: QuantityValue | null }

/** Puts a quantity and a unit in place, and their text with them. */
function settle(rules: QuantityRules, state: QuantityFieldState, { quantity, displayUnit, expression }: QuantityProposal): Result<QuantityFieldUpdate> {
  const text = quantityText(rules, quantity, displayUnit)
  if (!text.ok) return text
  const input = settleTextState(text.value, state.inputState)
  if (!input.ok) return input
  const next = change(state, { quantity, displayUnit, inputState: input.value })
  return createMachineUpdate(next, next.quantity === state.quantity ? [] : [{ type: 'quantity-committed', value: next.quantity, expression, displayUnit }])
}

/** The quantity that an event leads to, and the unit that it was given in. */
function take(rules: QuantityRules, state: QuantityFieldState, event: QuantityChange): Result<QuantityProposal> {
  const read = typeof event === 'object' && event.type === 'set-value' ? readSetValue(event.value, state.displayUnit) : readField(rules, state)
  if (!read.ok) return read
  const { unit, expression } = read.value, { policies, bounds } = rules
  let { value } = read.value
  if (typeof event === 'object' && event.type === 'step') {
    const stepped = stepIn(rules, { value: value ?? ZERO, unit }, event.delta)
    if (!stepped.ok) return stepped
    value = stepped.value
  }
  if (value === null) {
    return policies.required === true
      ? fail('transition-rejection', 'required-quantity', 'Quantity field requires a value.')
      : ok({ quantity: null, displayUnit: unit, expression })
  }
  const amount = amountOf(rules, { value, unit }, state.quantity)
  if (!amount.ok) return amount
  const broken = brokenBound(parseDecimal(amount.value) as ExactDecimal, bounds)
  return broken === null
    ? ok({ quantity: canonical(rules, amount.value), displayUnit: unit, expression })
    : outside(broken, amount.value, policies)
}

const ZERO: ExactDecimal = { coefficient: 0n, scale: 0 }

function readSetValue(value: string | null, unit: UnitID): Result<FieldReading> {
  if (value === null) return ok({ value, unit, expression: '' })
  if (typeof value === 'string' && value.length > MAX_NUMBER_CODE_UNITS) {
    return fail('resource-rejection', 'quantity-code-unit-ceiling-exceeded', 'The number is too long.', { codeUnits: value.length, maxCodeUnits: MAX_NUMBER_CODE_UNITS })
  }
  const parsed = typeof value === 'string' ? parseDecimal(value) : null
  return parsed === null
    ? fail('transition-rejection', 'invalid-quantity-value', 'Quantity field value must be a decimal text or null.', { value })
    : ok({ value: parsed, unit, expression: value })
}

/** A step from a number of any unit, which stops where a bound shows in that unit. */
function stepIn(rules: QuantityRules, { value: from, unit }: UnitNumber, step: string): Result<ExactDecimal> {
  const delta = typeof step === 'string' && step.length <= MAX_NUMBER_CODE_UNITS ? parseDecimal(step) : null
  if (delta === null) {
    return fail('transition-rejection', 'invalid-quantity-value', 'Quantity field step must be a decimal text.', { delta: step })
  }
  const { min, max } = rules.policies
  const lower = min === undefined ? null : showIn(rules, min, unit), upper = max === undefined ? null : showIn(rules, max, unit)
  if (lower?.ok === false) return lower
  if (upper?.ok === false) return upper
  const end = stepNumber(from, delta, { min: lower?.value ?? null, max: upper?.value ?? null })
  return typeof end === 'string' ? outside(end, decimalToString(from), rules.policies) : ok(end)
}

function outside(bound: NumberBound, value: string, { min, max }: QuantityFieldPolicies): Result<never> {
  return bound === 'minimum'
    ? fail('transition-rejection', 'quantity-below-minimum', 'Quantity is below its minimum.', { value, min, max })
    : fail('transition-rejection', 'quantity-above-maximum', 'Quantity is above its maximum.', { value, min, max })
}

function sameQuantity(left: QuantityValue | null, right: QuantityValue | null): boolean {
  return left === right || left !== null && right !== null && left.value === right.value && left.unit === right.unit
}

function change(state: QuantityFieldState, {
  quantity = state.quantity, displayUnit = state.displayUnit, inputState = state.inputState,
}: Partial<QuantityFieldState>): QuantityFieldState {
  const held = sameQuantity(quantity, state.quantity)
  return held && displayUnit === state.displayUnit && inputState === state.inputState ? state
    : Object.freeze({ quantity: held ? state.quantity : quantity, displayUnit, inputState })
}

function asConstruction(result: Extract<Result<never>, { readonly ok: false }>): Result<never> {
  return { ok: false, error: { ...result.error, class: 'construction' } }
}

/** What an owner can change while the field is in use. What it leaves out takes its default. */
export interface QuantityFieldConfiguration extends InteractionStateInput {
  readonly policies: QuantityFieldPolicies
}

/**
 * What the owner holds now. Each value is given exactly when the field was created with it. The text of the quantity
 * follows the quantity and the unit. A typed number without a unit of its own stays the same amount in another unit, and
 * any other typed text stays as it is. The owner of the input state hears of the text that takes the place of its own.
 */
export interface QuantityFieldControlledValues {
  /** A quantity beyond the bounds stays as it is, until a person changes it. */
  readonly quantity?: QuantityValue | null
  readonly displayUnit?: UnitID
  readonly inputState?: TextEditingState
}

export interface QuantityFieldValueChangeDetails {
  readonly value: QuantityValue | null
  /** The typed text that the quantity was read from. */
  readonly expression: string
  /** The unit that shows now. A text that another unit ends was typed for the unit before it. */
  readonly displayUnit: UnitID
}

export interface QuantityFieldControllerOptions extends QuantityFieldConfiguration, QuantityFieldControlledValues {
  readonly defaultQuantity?: QuantityValue | null
  /** Defaults to the unit of the unit system, or to the canonical one. */
  readonly defaultDisplayUnit?: UnitID
  readonly defaultInputState?: TextEditingState
  readonly onQuantityChange?: (details: QuantityFieldValueChangeDetails) => void
  readonly onDisplayUnitChange?: (unit: UnitID) => void
  readonly onInputStateChange?: (value: TextEditingState, previousValue: TextEditingState) => void
}

/** A quantity field without a screen. */
export interface QuantityFieldController<Input, Effect> extends ConfiguredController<
  QuantityFieldConfiguration, QuantityFieldState, QuantityFieldEvent, Input, Effect, QuantityFieldControlledValues
>, PreviewedController<QuantityFieldState, QuantityFieldEvent> {
  /** The text that the quantity has in the display unit while it is edited. Another one in the input state is a draft. */
  getValueText(): string
  /** What the draft stands for, also when the bounds refuse it. Null without a draft. */
  readDraft(): Result<QuantityValue | null> | null
}

interface QuantityFieldSetup extends QuantityRules { readonly editable: boolean }

export function createQuantityFieldController<Input, Effect>(
  options: QuantityFieldControllerOptions,
  host: ControlHost<Input, QuantityFieldEvent, QuantityFieldCommand, Effect, QuantityFieldState>,
): Result<QuantityFieldController<Input, Effect>> {
  const { quantity: ownedQuantity, displayUnit: ownedUnit, inputState: ownedInput } = options
  const controlled = { quantity: ownedQuantity !== undefined, displayUnit: ownedUnit !== undefined, inputState: ownedInput !== undefined }
  const drafts = new TextDraftTracker()
  const created: Result<ConfiguredRuntime<
    QuantityFieldConfiguration, QuantityFieldSetup, QuantityFieldState, QuantityFieldEvent, Input, Effect, QuantityFieldControlledValues
  >> = createConfiguredController<
    QuantityFieldConfiguration, QuantityFieldSetup, QuantityFieldState, QuantityFieldEvent, QuantityFieldCommand, Input, Effect,
    QuantityFieldControlledValues
  >({
    name: 'quantity field',
    prepare: ({ policies, disabled, readOnly }) => {
      const rules = prepare(policies)
      return rules.ok ? ok({ ...rules.value, editable: disabled !== true && readOnly !== true }) : rules
    },
    create: (setup) => createState(setup, {
      quantity: ownedQuantity === undefined ? options.defaultQuantity : ownedQuantity,
      displayUnit: ownedUnit ?? options.defaultDisplayUnit,
      inputState: setup.editable ? ownedInput ?? options.defaultInputState : undefined,
    }),
    values: {
      quantity: { controlled: controlled.quantity, read: ({ quantity }) => quantity, notify: () => {} },
      displayUnit: {
        controlled: controlled.displayUnit,
        read: ({ displayUnit }) => displayUnit,
        notify: (unit) => { options.onDisplayUnitChange?.(unit) },
      },
      inputState: {
        controlled: controlled.inputState,
        read: ({ inputState }) => inputState,
        same: sameTextEditingState,
        notify: (next, previous) => { options.onInputStateChange?.(next, previous) },
        yields: true,
      },
    },
    // Another unit shows the same amount, so it can also be chosen where the amount is read only.
    intent: (event) => typeof event === 'object' && event?.type === 'set-display-unit' ? 'navigate' : valueFieldIntent(event),
    // The key that gives up a text belongs to whatever is around the field while there is none.
    refine: (event, state) => event === 'cancel' && created.ok && !hasDraft(created.value.setup(), state) ? null : event,
    apply: transition,
    report: ({ value, expression, displayUnit }) => { options.onQuantityChange?.(Object.freeze({ value, expression, displayUnit })) },
    reconcile: (setup, previous, proposed) => {
      let { inputState } = proposed
      if (controlled.displayUnit && proposed.displayUnit !== previous.displayUnit) {
        // Until the owner takes the unit, the number is one of the unit that it holds.
        const text = quantityText(setup, proposed.quantity, previous.displayUnit)
        const input = text.ok ? settleTextState(text.value, previous.inputState) : text
        if (!input.ok) return input
        inputState = input.value
      }
      const kept = change(previous, {
        ...(controlled.quantity ? {} : { quantity: proposed.quantity }),
        ...(controlled.displayUnit ? {} : { displayUnit: proposed.displayUnit }),
        ...(controlled.inputState ? {} : { inputState }),
      })
      drafts.accept(hasDraft(setup, proposed), kept.inputState.snapshot.text)
      return ok(kept)
    },
    synchronize: (setup, state, values) => {
      const { quantity = state.quantity, inputState = state.inputState, selection } = values
      const before = created.ok ? created.value.setup() : setup
      // The unit that the rules named follows them. One that somebody chose stays while the new rules know it.
      const chosen = state.displayUnit !== defaultUnit(before) && refuseUnit(setup, state.displayUnit) === null
      const taken = createState(setup, { quantity, displayUnit: values.displayUnit ?? (chosen ? state.displayUnit : undefined), inputState })
      if (!taken.ok) return taken
      const { inputState: input } = taken.value
      const settled = quantityText(before, state.quantity, state.displayUnit)
      if (!settled.ok) return settled
      const typed = input.snapshot.text, draft = setup.editable && drafts.isDraft(input, settled.value)
      // A draft that the owner has just given is about the new unit already.
      const text = !draft ? quantityText(setup, taken.value.quantity, taken.value.displayUnit)
        : ok(typed === state.inputState.snapshot.text ? carryDraft(before, setup, { state, unit: taken.value.displayUnit }) : typed)
      if (!text.ok) return text
      // A text that is being composed belongs to the input method until it is done.
      const next = draft && input.composition !== null ? ok(input)
        : writeTextState(input, text.value, controlled.inputState ? undefined : selection)
      if (!next.ok) return next
      drafts.settle()
      return createMachineUpdate(change(state, { ...taken.value, inputState: next.value }))
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return ok(Object.freeze({
    ...controller,
    getValueText: () => {
      const { quantity, displayUnit } = controller.getSnapshot().state
      return unwrap(quantityText(setup(), quantity, displayUnit))
    },
    readDraft: () => {
      const { state } = controller.getSnapshot(), rules = setup()
      if (!hasDraft(rules, state)) return null
      const read = readField(rules, state)
      if (!read.ok) return read
      const { value, unit } = read.value
      if (value === null) return ok(null)
      const amount = amountOf(rules, { value, unit }, state.quantity)
      return amount.ok ? ok(canonical(rules, amount.value)) : amount
    },
  }))
}

/** A draft for other rules or another unit. The number stays the same amount, unless the draft names a unit itself. */
function carryDraft(
  before: QuantityRules, after: QuantityRules, { state, unit }: { readonly state: QuantityFieldState; readonly unit: UnitID },
): string {
  const { quantity, displayUnit, inputState: { snapshot: { text } } } = state
  const { policies: { format: from, canonicalUnit } } = before, { policies: { format: to } } = after
  if (unit === displayUnit && from === to) return text
  const read = readQuantityText(text, before.policies)
  if (!read.ok || read.value.value === null) return text
  const { value, unit: named, end } = read.value
  if (named !== null || unit === displayUnit) {
    const number = text.slice(0, end).trimEnd()
    return from === to ? text : `${rewriteNumberText(number, from, to)}${text.slice(number.length)}`
  }
  const amount = amountOf(before, { value, unit: displayUnit }, quantity)
  const moved = amount.ok ? takeQuantity(after, { value: amount.value, unit: canonicalUnit }) : amount
  const carried = moved.ok ? quantityText(after, moved.value, unit) : moved
  return carried.ok ? carried.value : text
}
