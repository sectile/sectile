/** A calculator for a typed text: exact decimals, four operations, whole powers and percentages. */
import { unwrap } from '../../result.js'
import type { Result, SectileError } from '../../shared.js'
import {
  addDecimal,
  decimalToString,
  divideDecimal,
  multiplyDecimal,
  negateDecimal,
  normalizeDecimal,
  normalizePrecision,
  parseDecimal,
  subtractDecimal,
  type DecimalRounding,
  type ExactDecimal,
} from '../kernel/decimal.js'
import { fail, ok, validateSafeCeiling } from '../kernel/foundation.js'

export interface NumericExpressionResult {
  readonly expression: string
  readonly value: string
}

export interface NumericExpressionEvaluator {
  evaluate(expression: string): Result<NumericExpressionResult>
}

export interface CalculatorExpressionOptions {
  /** How many decimals a division keeps, 12 by default and 1,000 at most. Everything else is exact. */
  readonly precision?: number
  readonly rounding?: DecimalRounding
  readonly maxCodeUnits?: number
  readonly maxTokens?: number
  /** How many parentheses may be open at once. */
  readonly maxDepth?: number
  readonly maxOperations?: number
  readonly maxExponent?: number
}

type CalculatorLimits = Readonly<Required<CalculatorExpressionOptions>>

type Operator = '+' | '-' | '*' | '/' | '^'
/** What waits for its right side: an operation, a sign in front of a number, or an open parenthesis. */
type Pending = Operator | 'plus' | 'minus' | '('

interface Operand {
  readonly value: ExactDecimal
  /** A percentage. On the right side of an addition or a subtraction it is a part of the left side. */
  readonly percent: boolean
}

const operators: Readonly<Record<string, Operator>> = Object.freeze({
  '+': '+', '-': '-', '*': '*', '/': '/', '^': '^', '×': '*', '÷': '/', '−': '-',
})
/** The higher one is carried out first. */
const ranks: Readonly<Record<Pending, number>> = Object.freeze({ '(': 0, '+': 1, '-': 1, '*': 2, '/': 2, plus: 3, minus: 3, '^': 4 })
const ONE: ExactDecimal = { coefficient: 1n, scale: 0 }

export function createCalculatorExpression(options: CalculatorExpressionOptions = {}): NumericExpressionEvaluator {
  return unwrap(tryCreateCalculatorExpression(options))
}

export function tryCreateCalculatorExpression(
  options: CalculatorExpressionOptions = {},
): Result<NumericExpressionEvaluator> {
  const limits = normalizeLimits(options)
  return limits.ok
    ? ok(Object.freeze({ evaluate: (expression: string) => evaluate(expression, limits.value) }))
    : limits
}

function normalizeLimits({
  precision = 12, rounding = 'half-even', maxCodeUnits = 1_024, maxTokens = 256, maxDepth = 32, maxOperations = 256, maxExponent = 1_000,
}: CalculatorExpressionOptions): Result<CalculatorLimits> {
  const kept = normalizePrecision({ precision, rounding })
  if (!kept.ok) return kept
  const error = validateSafeCeiling(maxCodeUnits, 'maxCodeUnits', 1)
    ?? validateSafeCeiling(maxTokens, 'maxTokens', 1)
    ?? validateSafeCeiling(maxDepth, 'maxDepth', 1)
    ?? validateSafeCeiling(maxOperations, 'maxOperations', 1)
    ?? validateSafeCeiling(maxExponent, 'maxExponent')
  return error === null
    ? ok(Object.freeze({ precision, rounding, maxCodeUnits, maxTokens, maxDepth, maxOperations, maxExponent }))
    : { ok: false, error }
}

function evaluate(expression: string, limits: CalculatorLimits): Result<NumericExpressionResult> {
  if (typeof expression !== 'string') {
    return fail('transition-rejection', 'invalid-calculator-expression', 'Calculator expression must be text.')
  }
  if (expression.length === 0) {
    return fail('transition-rejection', 'empty-calculator-expression', 'Calculator expression must not be empty.')
  }
  if (expression.length > limits.maxCodeUnits) {
    return fail('resource-rejection', 'calculator-code-unit-ceiling-exceeded', 'Calculator expression exceeds maxCodeUnits.', { codeUnits: expression.length, maxCodeUnits: limits.maxCodeUnits })
  }
  const calculation = new Calculation(limits)
  let tokens = 0, offset = 0
  while (offset < expression.length) {
    const character = expression.charAt(offset)
    if (/\s/u.test(character)) { offset += 1; continue }
    if ((tokens += 1) > limits.maxTokens) {
      return fail('resource-rejection', 'calculator-token-ceiling-exceeded', 'Calculator expression exceeds maxTokens.', { maxTokens: limits.maxTokens })
    }
    let end = offset + 1, error: SectileError | null
    if (/[\d.]/u.test(character)) {
      while (/[\d.]/u.test(expression.charAt(end))) end += 1
      error = calculation.number(expression.slice(offset, end), offset)
    } else error = calculation.symbol(character, offset)
    if (error !== null) return { ok: false, error }
    offset = end
  }
  const value = calculation.finish(offset)
  return value.ok ? ok(Object.freeze({ expression, value: decimalToString(value.value) })) : value
}

/**
 * Reads an expression from the left and carries out each operation as soon as nothing that follows can come first. What
 * waits lies in two lists and not on the call stack, so no expression is too deep for it.
 */
class Calculation {
  readonly #limits: CalculatorLimits
  readonly #operands: Operand[] = []
  readonly #pending: Pending[] = []
  #operations = 0
  #depth = 0
  /** Whether a number, a sign or an open parenthesis has to come next. */
  #expectsOperand = true

  public constructor(limits: CalculatorLimits) { this.#limits = limits }

  public number(text: string, offset: number): SectileError | null {
    const value = parseDecimal(text)
    if (value === null) return reject('invalid-calculator-number', 'Calculator expression contains an invalid number.', { text, offset })
    if (!this.#expectsOperand) return this.#misplaced(offset)
    this.#operands.push({ value, percent: false })
    this.#expectsOperand = false
    return null
  }

  public symbol(character: string, offset: number): SectileError | null {
    const operator = operators[character]
    if (operator === undefined && !'%()'.includes(character)) {
      return reject('unsupported-calculator-token', 'Calculator expression contains an unsupported token.', { character, offset })
    }
    if (this.#expectsOperand) {
      if (character === '(') return this.#openGroup()
      if (operator !== '+' && operator !== '-') return operandExpected(offset)
      this.#pending.push(operator === '-' ? 'minus' : 'plus')
      return this.#count()
    }
    if (operator !== undefined) return this.#operate(operator)
    if (character === '%') return this.#takePercent()
    return character === ')' && this.#depth > 0 ? this.#closeGroup() : this.#misplaced(offset)
  }

  public finish(offset: number): Result<ExactDecimal> {
    const error = this.#expectsOperand ? operandExpected(offset)
      : this.#depth > 0 ? this.#misplaced(offset) : this.#settle(1)
    return error === null ? ok((this.#operands[0] as Operand).value) : { ok: false, error }
  }

  #openGroup(): SectileError | null {
    this.#pending.push('(')
    const { maxDepth } = this.#limits
    return (this.#depth += 1) > maxDepth
      ? exceed('calculator-depth-ceiling-exceeded', 'Calculator expression exceeds maxDepth.', { maxDepth })
      : null
  }

  #closeGroup(): SectileError | null {
    const error = this.#settle(1)
    this.#pending.pop()
    this.#depth -= 1
    return error
  }

  #operate(operator: Operator): SectileError | null {
    // Powers are read from the right: 2^3^2 is 2^9.
    const error = this.#count() ?? this.#settle(operator === '^' ? ranks[operator] + 1 : ranks[operator])
    this.#pending.push(operator)
    this.#expectsOperand = true
    return error
  }

  #takePercent(): SectileError | null {
    const { value: { coefficient, scale } } = this.#operands.pop() as Operand
    return this.#count() ?? this.#push(ok(normalizeDecimal({ coefficient, scale: scale + 2 })), true)
  }

  /** Carries out what waits, down to the last open parenthesis or to what ranks below `rank`. */
  #settle(rank: number): SectileError | null {
    for (let pending = this.#pending.at(-1); pending !== undefined && ranks[pending] >= rank; pending = this.#pending.at(-1)) {
      this.#pending.pop()
      const right = this.#operands.pop() as Operand
      const error = pending === 'plus' ? this.#push(ok(right.value), right.percent)
        : pending === 'minus' ? this.#push(ok(negateDecimal(right.value)), right.percent)
          : this.#push(calculate(pending as Operator, (this.#operands.pop() as Operand).value, right, this.#limits), false)
      if (error !== null) return error
    }
    return null
  }

  #push(value: Result<ExactDecimal>, percent: boolean): SectileError | null {
    const checked = value.ok ? checkDigits(value.value, this.#limits) : value
    if (!checked.ok) return checked.error
    this.#operands.push({ value: checked.value, percent })
    return null
  }

  #count(): SectileError | null {
    const { maxOperations } = this.#limits
    return (this.#operations += 1) > maxOperations
      ? exceed('calculator-operation-ceiling-exceeded', 'Calculator expression exceeds maxOperations.', { maxOperations })
      : null
  }

  #misplaced(offset: number): SectileError {
    return this.#depth > 0
      ? reject('calculator-closing-parenthesis-expected', 'Calculator expression is missing a closing parenthesis.', { offset })
      : reject('unexpected-calculator-token', 'Calculator expression has an unexpected trailing token.', { offset })
  }
}

function calculate(operator: Operator, left: ExactDecimal, right: Operand, limits: CalculatorLimits): Result<ExactDecimal> {
  if (operator === '*') return ok(multiplyDecimal(left, right.value))
  if (operator === '/') return divide(left, right.value, limits)
  if (operator === '^') return raise(left, right.value, limits)
  const amount = right.percent ? multiplyDecimal(left, right.value) : right.value
  return ok(operator === '+' ? addDecimal(left, amount) : subtractDecimal(left, amount))
}

function divide(numerator: ExactDecimal, denominator: ExactDecimal, { precision, rounding }: CalculatorLimits): Result<ExactDecimal> {
  const value = divideDecimal(numerator, denominator, precision, rounding)
  return value === null
    ? fail('transition-rejection', 'calculator-division-by-zero', 'Calculator expression cannot divide by zero.')
    : ok(value)
}

function raise(base: ExactDecimal, exponent: ExactDecimal, limits: CalculatorLimits): Result<ExactDecimal> {
  if (exponent.scale !== 0) {
    return fail('transition-rejection', 'calculator-fractional-exponent', 'Calculator exponent must be an integer.', { exponent: decimalToString(exponent) })
  }
  const { coefficient } = exponent, { maxExponent } = limits
  let remaining = coefficient < 0n ? -coefficient : coefficient
  if (remaining > BigInt(maxExponent)) {
    return fail('resource-rejection', 'calculator-exponent-ceiling-exceeded', 'Calculator exponent exceeds maxExponent.', { exponent: coefficient.toString(), maxExponent })
  }
  let result = ONE, factor = base
  while (remaining > 0n) {
    if (remaining % 2n === 1n) {
      const checked = checkDigits(multiplyDecimal(result, factor), limits)
      if (!checked.ok) return checked
      result = checked.value
    }
    remaining /= 2n
    if (remaining === 0n) break
    const checked = checkDigits(multiplyDecimal(factor, factor), limits)
    if (!checked.ok) return checked
    factor = checked.value
  }
  return coefficient < 0n ? divide(ONE, result, limits) : ok(result)
}

function checkDigits(value: ExactDecimal, { maxCodeUnits }: CalculatorLimits): Result<ExactDecimal> {
  const codeUnits = decimalToString(value).length
  return codeUnits > maxCodeUnits
    ? fail('resource-rejection', 'calculator-result-ceiling-exceeded', 'Calculator result exceeds maxCodeUnits.', { codeUnits, maxCodeUnits })
    : ok(value)
}

function operandExpected(offset: number): SectileError {
  return reject('calculator-operand-expected', 'Calculator expression requires a number or parenthesized expression.', { offset })
}

function reject(code: SectileError['code'], message: string, details: Readonly<Record<string, unknown>>): SectileError {
  return { class: 'transition-rejection', code, message, details }
}

function exceed(code: SectileError['code'], message: string, details: Readonly<Record<string, unknown>>): SectileError {
  return { class: 'resource-rejection', code, message, details }
}
