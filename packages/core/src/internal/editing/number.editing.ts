/** The number that a person types into a field, whether it has a unit or not: its text, its bounds and its steps. */
import type { NumberFieldFormat } from '../../editing/number-field-format.js'
import type { CoreErrorCode } from '../../error-code.js'
import type { InteractionIntent, Result } from '../../shared.js'
import {
  addDecimal,
  compareDecimal,
  parseDecimal,
  type ExactDecimal,
} from '../kernel/decimal.js'
import { fail, ok } from '../kernel/foundation.js'
import type { NumericExpressionEvaluator } from './calculator.editing.js'
import {
  remapTextSelection,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
  type TextSelectionInput,
} from './text.editing.js'

/** The longest text that is read as a number. */
export const MAX_NUMBER_CODE_UNITS = 1_024

export interface NumberTextPolicies {
  readonly evaluator?: NumericExpressionEvaluator
  readonly format?: NumberFieldFormat
}

export interface NumberReading {
  /** Null for a text without anything in it. */
  readonly value: ExactDecimal | null
  /** The text with its numbers as plain decimals. */
  readonly expression: string
}

export function checkNumberPolicies({ evaluator, format }: NumberTextPolicies): Result<true> {
  if (evaluator !== undefined && typeof (evaluator as Partial<NumericExpressionEvaluator> | null)?.evaluate !== 'function') {
    return fail('construction', 'invalid-number-evaluator', 'Number evaluator must have an evaluate method.')
  }
  const { edit, read } = (format ?? {}) as Partial<NumberFieldFormat>
  return format !== undefined && (typeof edit !== 'function' || typeof read !== 'function')
    ? fail('construction', 'invalid-number-field-format', 'Number format must have an edit and a read method.')
    : ok(true)
}

/** Reads what a person typed. It says nothing about whether the field takes that number. */
export function readNumberText(text: string, { evaluator, format }: NumberTextPolicies): Result<NumberReading> {
  if (text.length > MAX_NUMBER_CODE_UNITS) {
    return fail('resource-rejection', 'number-field-code-unit-ceiling-exceeded', 'The typed number is too long.', { codeUnits: text.length, maxCodeUnits: MAX_NUMBER_CODE_UNITS })
  }
  const typed = text.trim(), expression = typed === '' || format === undefined ? typed : format.read(typed)
  if (expression === null) {
    return fail('transition-rejection', 'invalid-number-literal', 'The typed text must have its numbers in the format of the field.', { expression: typed })
  }
  if (expression === '') return ok({ value: null, expression })
  if (evaluator === undefined) {
    const value = parseDecimal(expression)
    return value === null
      ? fail('transition-rejection', 'invalid-number-literal', 'The typed text must be a number.', { expression })
      : ok({ value, expression })
  }
  const evaluated = evaluate(evaluator, expression)
  if (!evaluated.ok) return evaluated
  const { value, expression: read } = evaluated.value, parsed = typeof value === 'string' ? parseDecimal(value) : null
  return parsed === null
    ? fail('transition-rejection', 'invalid-number-field-evaluation', 'Number evaluator must return a decimal text.', { expression })
    : ok({ value: parsed, expression: read })
}

function evaluate(evaluator: NumericExpressionEvaluator, expression: string): ReturnType<NumericExpressionEvaluator['evaluate']> {
  try { return evaluator.evaluate(expression) }
  catch (error) {
    return fail('transition-rejection', 'number-evaluator-threw', 'Number evaluator threw at the typed text.', { cause: error instanceof Error ? error.message : String(error) })
  }
}

/** The text that a field has for a value while a person edits it. */
export function numberText(value: string | null, format: NumberFieldFormat | undefined): string {
  return value === null ? '' : format?.edit(value) ?? value
}

const NUMBERS = /\d+(?:\.\d+)?|\.\d+/gu

/** A typed text in the way another format writes it. A text that the first format cannot read stays as it is. */
export function rewriteNumberText(text: string, from: NumberFieldFormat | undefined, to: NumberFieldFormat | undefined): string {
  const typed = text.trim(), plain = typed === '' || from === undefined ? typed : from.read(typed)
  if (plain === null) return text
  return to === undefined ? plain : plain.replace(NUMBERS, (number) => to.edit(number))
}

/** The state of a text that nobody has edited yet, with the caret at its end. A state that shows the text stays. */
export function settledInput(text: string, current?: TextEditingState): Result<TextEditingState> {
  return current?.composition === null && current.snapshot.text === text
    ? ok(current)
    : tryCreateTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

export interface NumberBounds {
  readonly min: ExactDecimal | null
  readonly max: ExactDecimal | null
}

export type NumberBound = 'minimum' | 'maximum'

/** Reads the bounds of a field. `codes` names what can be wrong with them. */
export function readNumberBounds(
  { min, max }: { readonly min?: string; readonly max?: string },
  codes: Readonly<Record<NumberBound | 'order', CoreErrorCode>>,
): Result<NumberBounds> {
  const lower = readBound(min), upper = readBound(max)
  if (lower === undefined) return fail('construction', codes.minimum, 'The minimum must be a decimal text.', { min })
  if (upper === undefined) return fail('construction', codes.maximum, 'The maximum must be a decimal text.', { max })
  return lower !== null && upper !== null && compareDecimal(lower, upper) > 0
    ? fail('construction', codes.order, 'The minimum must not exceed the maximum.', { min, max })
    : ok({ min: lower, max: upper })
}

function readBound(bound: string | undefined): ExactDecimal | null | undefined {
  return bound === undefined ? null : typeof bound === 'string' ? parseDecimal(bound) ?? undefined : undefined
}

/** The bound that a number is beyond. */
export function brokenBound(value: ExactDecimal, { min, max }: NumberBounds): NumberBound | null {
  return min !== null && compareDecimal(value, min) < 0 ? 'minimum' : max !== null && compareDecimal(value, max) > 0 ? 'maximum' : null
}

/**
 * Where a step ends: at the sum, or at the bound that the sum is beyond. A step that would not move in its own direction
 * is none, and the answer is then the bound in its way.
 */
export function stepNumber(from: ExactDecimal, delta: ExactDecimal, bounds: NumberBounds): ExactDecimal | NumberBound {
  const sum = addDecimal(from, delta), broken = brokenBound(sum, bounds)
  if (broken === null) return sum
  const end = (broken === 'minimum' ? bounds.min : bounds.max) as ExactDecimal
  const direction = compareDecimal(sum, from)
  return direction === 0 || compareDecimal(end, from) === direction ? end : direction > 0 ? 'maximum' : 'minimum'
}

/**
 * Tells what a person is still typing from the text of a value. A field whose owner holds the value keeps the text it
 * has proposed until the owner answers, and that text is no draft although the held value has another one.
 */
export class DraftTracker {
  #proposed: string | null = null

  /** Hears of an accepted event: whether it leaves a draft, and the text that the field keeps. */
  accept(draft: boolean, text: string): void {
    // Moving the caret in a proposed text does not make a draft of it.
    if (!draft || text !== this.#proposed) this.#proposed = draft ? null : text
  }

  /** The owner has answered. */
  settle(): void { this.#proposed = null }

  /** `settled` is the text of the value that the field held until now. */
  isDraft({ composition, snapshot: { text } }: TextEditingState, settled: string): boolean {
    return composition !== null || text !== settled && text !== this.#proposed
  }
}

/** What an event of a field with a typed number does. Moving the caret changes nothing, and a text can always be given up. */
export function numberFieldIntent(event: unknown): InteractionIntent {
  if (event === 'cancel') return 'configure'
  const { type, event: edit } = (event ?? {}) as { readonly type?: unknown; readonly event?: Partial<TextEvent> | null }
  return type === 'text' && edit?.type === 'select' ? 'navigate' : 'mutate'
}

/** The state with another text, which keeps the caret beside the same characters. `selection` is the one in use now. */
export function writeInput(
  state: TextEditingState, text: string, selection: TextSelectionInput = state.snapshot.selection,
): Result<TextEditingState> {
  const { composition, snapshot: { text: previous, selection: held } } = state
  if (previous !== text) return tryCreateTextEditingState(text, remapTextSelection(selection, previous, text))
  return composition === null && held.anchorCodeUnitOffset === selection.anchorCodeUnitOffset
    && held.focusCodeUnitOffset === selection.focusCodeUnitOffset ? ok(state) : tryCreateTextEditingState(text, selection)
}
