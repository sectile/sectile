import type { Result, TiePolicy } from '../../shared.js'
import type { ExactRatio } from './exact-ratio.js'
import {
  addDecimal,
  compareDecimal,
  decimalQuotient,
  decimalToString,
  divideDecimal,
  normalizePrecision,
  parseDecimal,
  reduceFraction,
  subtractDecimal,
  type ExactDecimal,
} from './decimal.js'
import { fail, ok, validateSafeCeiling } from './foundation.js'

export const DEFAULT_SCALAR_MIN = '0'
export const DEFAULT_SCALAR_MAX = '100'
export const DEFAULT_MAX_DECIMAL_CODE_UNITS = 1_024
export const DEFAULT_MAX_DECIMAL_SCALE = 100
export const DEFAULT_PERCENTAGE_SCALE = 12
export const DECIMAL_ZERO: ExactDecimal = { coefficient: 0n, scale: 0 }

/** Limits for the texts that a caller hands in. What is calculated from them has no limit of its own. */
export interface DecimalCeilings {
  readonly maxDecimalCodeUnits?: number
  readonly maxScale?: number
}

export function tryDecimalLimits(
  { maxDecimalCodeUnits = DEFAULT_MAX_DECIMAL_CODE_UNITS, maxScale = DEFAULT_MAX_DECIMAL_SCALE }: DecimalCeilings,
): Result<Required<DecimalCeilings>> {
  const error = validateSafeCeiling(maxDecimalCodeUnits, 'maxDecimalCodeUnits', 1) ?? validateSafeCeiling(maxScale, 'maxScale')
  return error === null ? ok({ maxDecimalCodeUnits, maxScale }) : { ok: false, error }
}

/** Reads the texts that a caller handed in, each under its name, and stops at the first that is no decimal. */
export function tryReadDecimals<Name extends string>(
  texts: Readonly<Record<Name, string>>,
  { maxDecimalCodeUnits, maxScale }: Required<DecimalCeilings>,
): Result<Readonly<Record<Name, ExactDecimal>>> {
  const decimals: Partial<Record<Name, ExactDecimal>> = {}
  for (const name in texts) {
    const text: unknown = texts[name]
    if (typeof text !== 'string') {
      return fail('construction', 'invalid-decimal', `${name} must be a decimal string.`, { name, receivedType: typeof text })
    }
    if (text.length > maxDecimalCodeUnits) {
      return fail('resource-rejection', 'decimal-code-unit-ceiling-exceeded', `${name} exceeds maxDecimalCodeUnits.`, {
        name, codeUnits: text.length, maxDecimalCodeUnits,
      })
    }
    const decimal = parseDecimal(text)
    if (decimal === null) return fail('construction', 'invalid-decimal', `${name} must be a finite decimal spelling.`, { name })
    if (decimal.scale > maxScale) {
      return fail('resource-rejection', 'decimal-scale-ceiling-exceeded', `${name} exceeds maxScale.`, { name, maxScale })
    }
    decimals[name] = decimal
  }
  return ok(decimals as Record<Name, ExactDecimal>)
}

/** Whether two texts name the same number, however each is spelled. */
export function sameDecimal(left: string, right: string): boolean {
  if (left === right) return true
  const a = parseDecimal(left), b = parseDecimal(right)
  return a !== null && b !== null && compareDecimal(a, b) === 0
}

export function boundedRatio(
  value: ExactDecimal,
  min: ExactDecimal,
  max: ExactDecimal,
): ExactRatio {
  if (compareDecimal(min, max) === 0) return Object.freeze({ numerator: 0n, denominator: 1n })
  const [numerator, denominator] = decimalQuotient(
    subtractDecimal(value, min),
    subtractDecimal(max, min),
  )
  const [reducedNumerator, reducedDenominator] = reduceFraction(numerator, denominator)
  return Object.freeze({ numerator: reducedNumerator, denominator: reducedDenominator })
}

/** The whole number nearest to `numerator / denominator`. The policy decides only when two are equally near. */
export function nearestInteger(numerator: bigint, denominator: bigint, tie: TiePolicy): bigint {
  const remainder = ((numerator % denominator) + denominator) % denominator
  const floor = (numerator - remainder) / denominator
  const comparison = remainder * 2n - denominator
  if (comparison !== 0n) return comparison < 0n ? floor : floor + 1n
  return tie === 'lower' || (tie === 'even-tick' && floor % 2n === 0n) ? floor : floor + 1n
}

export function isTiePolicy(value: unknown): value is TiePolicy {
  return value === 'lower' || value === 'upper' || value === 'even-tick'
}

export function midpointDecimal(min: ExactDecimal, max: ExactDecimal): ExactDecimal {
  const sum = addDecimal(min, max)
  const midpoint = divideDecimal(sum, { coefficient: 2n, scale: 0 }, Math.max(min.scale, max.scale) + 1, 'toward-zero')
  if (midpoint === null) throw new Error('Internal invariant breach: midpoint division by two failed.')
  return midpoint
}

export function formatRatioPercentage(
  ratio: ExactRatio,
  scale: number = DEFAULT_PERCENTAGE_SCALE,
): string {
  if (ratio.denominator <= 0n) throw new RangeError('ratio denominator must be positive')
  const precision = normalizePrecision({ precision: scale })
  if (!precision.ok) throw new RangeError(precision.error.message)
  const percentage = divideDecimal(
    { coefficient: ratio.numerator * 100n, scale: 0 },
    { coefficient: ratio.denominator, scale: 0 },
    scale,
    'half-even',
  )
  if (percentage === null) throw new Error('Internal invariant breach: ratio percentage division failed.')
  return decimalToString(percentage)
}

export function decimalInClosedRange(value: ExactDecimal, min: ExactDecimal, max: ExactDecimal): boolean {
  return compareDecimal(value, min) >= 0 && compareDecimal(value, max) <= 0
}

export { addDecimal, compareDecimal, decimalToString, parseDecimal, subtractDecimal }
export type { ExactDecimal }
