import { unwrap } from './result.js'
import type { ExactRatio } from './structures/range.js'
import type { Result } from './shared.js'
import {
  boundedRatio,
  compareDecimal,
  DECIMAL_ZERO,
  decimalInClosedRange,
  decimalToString,
  DEFAULT_SCALAR_MAX,
  tryDecimalLimits,
  tryReadDecimals,
} from './internal/kernel/bounded-scalar.js'
import { fail, ok } from './internal/kernel/foundation.js'

export type ProgressStatus = 'indeterminate' | 'progressing' | 'complete'

export interface ProgressInput {
  readonly max?: string
  readonly value?: string | null
  readonly maxDecimalCodeUnits?: number
  readonly maxScale?: number
}

export interface ProgressState {
  readonly max: string
  readonly value: string | null
  readonly ratio: ExactRatio | null
  readonly status: ProgressStatus
}

export function createProgressState(input: ProgressInput = {}): ProgressState {
  return unwrap(tryCreateProgressState(input))
}

export function tryCreateProgressState(input: ProgressInput = {}): Result<ProgressState> {
  const limits = tryDecimalLimits(input)
  if (!limits.ok) return limits
  const maximum = tryReadDecimals({ max: input.max ?? DEFAULT_SCALAR_MAX }, limits.value)
  if (!maximum.ok) return maximum
  const { max } = maximum.value, maxText = decimalToString(max)
  if (compareDecimal(max, DECIMAL_ZERO) <= 0) {
    return fail('construction', 'progress-maximum-not-positive', 'Progress max must be greater than zero.', { max: maxText })
  }

  const given = input.value ?? null
  if (given === null) return ok(Object.freeze({ max: maxText, value: null, ratio: null, status: 'indeterminate' as const }))
  const read = tryReadDecimals({ value: given }, limits.value)
  if (!read.ok) return read
  const { value } = read.value, text = decimalToString(value)
  if (!decimalInClosedRange(value, DECIMAL_ZERO, max)) {
    return fail('construction', 'progress-value-outside-range', 'Progress value must be within zero and max.', { max: maxText, value: text })
  }
  return ok(Object.freeze({
    max: maxText,
    value: text,
    ratio: boundedRatio(value, DECIMAL_ZERO, max),
    status: compareDecimal(value, max) === 0 ? 'complete' as const : 'progressing' as const,
  }))
}
