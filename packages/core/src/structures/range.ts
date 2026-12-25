import { unwrap } from '../result.js'
import { type Result, type TiePolicy } from '../shared.js'
import type { ExactRatio } from '../internal/kernel/exact-ratio.js'
import {
  addDecimal,
  compareDecimal,
  decimalQuotient,
  decimalToString,
  multiplyDecimalByInteger,
  parseDecimal,
  reduceFraction,
  subtractDecimal,
  type ExactDecimal,
} from '../internal/kernel/decimal.js'
import { fail, ok, validateSafeCeiling } from '../internal/kernel/foundation.js'
import {
  formatRatioPercentage,
  isTiePolicy,
  nearestInteger,
  tryDecimalLimits,
  tryReadDecimals,
  type DecimalCeilings,
} from '../internal/kernel/bounded-scalar.js'

export interface RangeOptions {
  /** The highest count that is taken. A range costs the same for any count, so it defaults to the safe integers. */
  readonly maxCount?: number
  /** The longest decimal text that the range reads, also later. */
  readonly maxDecimalCodeUnits?: number
  readonly maxScale?: number
}

export interface RangeInput extends RangeOptions {
  readonly origin: string
  readonly step: string
  /** Highest tick. Cardinality is count + 1. */
  readonly count: number
}

export interface BoundedRangeInput extends RangeOptions {
  readonly min: string
  readonly max: string
  readonly step: string
}

export type { ExactRatio } from '../internal/kernel/exact-ratio.js'

/** A ratio as a percentage in decimal text, with at most twelve digits after the point. */
export function formatExactRatioPercentage(ratio: ExactRatio): string {
  const read = readRatio(ratio)
  return read === null
    ? unwrap(fail('construction', 'invalid-boundary', 'A ratio needs two bigint values and a denominator other than zero.'))
    : formatRatioPercentage(read)
}

/**
 * The tick from 0 to `count` that is nearest to a ratio. The policy decides between two that are equally near. Null for
 * a value that is no ratio, no count or no policy.
 */
export function getNearestTick(ratio: ExactRatio, count: number, tie: TiePolicy = 'lower'): number | null {
  const read = readRatio(ratio)
  if (read === null || !isTiePolicy(tie) || !Number.isSafeInteger(count) || count < 0) return null
  const { numerator, denominator } = read
  return Number(nearestInteger(clampBigInt(numerator, 0n, denominator) * BigInt(count), denominator, tie))
}

/** A ratio of any size with its sign in the numerator, or null for something else. */
function readRatio({ numerator, denominator }: ExactRatio): ExactRatio | null {
  if (typeof numerator !== 'bigint' || typeof denominator !== 'bigint' || denominator === 0n) return null
  return denominator < 0n ? { numerator: -numerator, denominator: -denominator } : { numerator, denominator }
}

export interface QuantizedRange {
  readonly origin: string
  readonly step: string
  readonly count: number
  readonly cardinality: number
  readonly lower: string
  readonly upper: string
  valueAt(tick: number): string | null
  /** The tick of a value that is exactly on the range. */
  tickOf(value: string): number | null
  /** The tick whose value is nearest to any decimal text, also to one beyond a bound. Null for another text. */
  nearestTick(value: string, tie?: TiePolicy): number | null
  clamp(value: string): string | null
  /** The value of the nearest tick. */
  snap(value: string, tie?: TiePolicy): string | null
  ratioOfTick(tick: number): ExactRatio | null
  tickFromRatio(ratio: ExactRatio, tie?: TiePolicy): number | null
  /**
   * The tick that a pointer names on a track, from 0 at its lower end to 1 at its upper end. A position beyond an end
   * names that end, and one between two ticks the upper of them. Null for a number that is no position.
   */
  tickAtPosition(position: number): number | null
}

class ExactQuantizedRange implements QuantizedRange {
  public readonly origin: string
  public readonly step: string
  public readonly count: number
  readonly #origin: ExactDecimal
  readonly #step: ExactDecimal
  readonly #maxDecimalCodeUnits: number

  public constructor(origin: ExactDecimal, step: ExactDecimal, count: number, maxDecimalCodeUnits: number) {
    this.#origin = origin
    this.#step = step
    this.#maxDecimalCodeUnits = maxDecimalCodeUnits
    this.origin = decimalToString(origin)
    this.step = decimalToString(step)
    this.count = count
    Object.freeze(this)
  }

  public get cardinality(): number {
    return this.count + 1
  }

  public get lower(): string {
    return this.origin
  }

  public get upper(): string {
    return decimalToString(this.#valueOf(this.count))
  }

  public valueAt(tick: number): string | null {
    return validTick(tick, this.count) ? decimalToString(this.#valueOf(tick)) : null
  }

  public tickOf(value: string): number | null {
    const parsed = this.#read(value)
    if (parsed === null) return null
    const [numerator, denominator] = decimalQuotient(subtractDecimal(parsed, this.#origin), this.#step)
    if (numerator % denominator !== 0n) return null
    const tick = numerator / denominator
    return tick >= 0n && tick <= BigInt(this.count) ? Number(tick) : null
  }

  public nearestTick(value: string, tie: TiePolicy = 'lower'): number | null {
    const parsed = this.#read(value)
    if (parsed === null || !isTiePolicy(tie)) return null
    const [numerator, denominator] = decimalQuotient(subtractDecimal(parsed, this.#origin), this.#step)
    return Number(clampBigInt(nearestInteger(numerator, denominator, tie), 0n, BigInt(this.count)))
  }

  public clamp(value: string): string | null {
    const parsed = this.#read(value)
    if (parsed === null) return null
    if (compareDecimal(parsed, this.#origin) < 0) return this.lower
    return compareDecimal(parsed, this.#valueOf(this.count)) > 0 ? this.upper : decimalToString(parsed)
  }

  public snap(value: string, tie: TiePolicy = 'lower'): string | null {
    const tick = this.nearestTick(value, tie)
    return tick === null ? null : this.valueAt(tick)
  }

  public ratioOfTick(tick: number): ExactRatio | null {
    if (!validTick(tick, this.count)) return null
    const [numerator, denominator] = reduceFraction(BigInt(tick), BigInt(Math.max(1, this.count)))
    return Object.freeze({ numerator, denominator })
  }

  public tickFromRatio(ratio: ExactRatio, tie: TiePolicy = 'lower'): number | null {
    return getNearestTick(ratio, this.count, tie)
  }

  public tickAtPosition(position: number): number | null {
    return typeof position !== 'number' || Number.isNaN(position)
      ? null
      : Math.round(Math.min(1, Math.max(0, position)) * this.count)
  }

  #valueOf(tick: number): ExactDecimal {
    return addDecimal(this.#origin, multiplyDecimalByInteger(this.#step, BigInt(tick)))
  }

  #read(value: string): ExactDecimal | null {
    return typeof value === 'string' && value.length <= this.#maxDecimalCodeUnits ? parseDecimal(value) : null
  }
}

export function createRange(input: RangeInput): QuantizedRange {
  return unwrap(tryCreateRange(input))
}

export function tryCreateRange(input: RangeInput): Result<QuantizedRange> {
  const limits = tryRangeLimits(input)
  if (!limits.ok) return limits
  const { count } = input
  const countError = validateSafeCeiling(count, 'count')
  if (countError !== null) return { ok: false, error: countError }
  const refused = refuseCount(count, limits.value)
  if (refused !== null) return refused
  const read = tryReadDecimals({ origin: input.origin, step: input.step }, limits.value)
  if (!read.ok) return read
  const { origin, step } = read.value
  return step.coefficient <= 0n ? nonPositiveStep() : ok(new ExactQuantizedRange(origin, step, count, limits.value.maxDecimalCodeUnits))
}

export function createBoundedRange(input: BoundedRangeInput): QuantizedRange {
  return unwrap(tryCreateBoundedRange(input))
}

export function tryCreateBoundedRange(input: BoundedRangeInput): Result<QuantizedRange> {
  const limits = tryRangeLimits(input)
  if (!limits.ok) return limits
  const read = tryReadDecimals({ min: input.min, max: input.max, step: input.step }, limits.value)
  if (!read.ok) return read
  const { min, max, step } = read.value
  if (compareDecimal(max, min) < 0) {
    return fail('construction', 'inverted-bounds', 'max must be greater than or equal to min.')
  }
  if (step.coefficient <= 0n) return nonPositiveStep()
  const [numerator, denominator] = decimalQuotient(subtractDecimal(max, min), step)
  if (numerator % denominator !== 0n) {
    return fail('construction', 'endpoint-off-lattice', 'The upper endpoint must be on the range lattice.')
  }
  const count = numerator / denominator
  return refuseCount(count, limits.value)
    ?? ok(new ExactQuantizedRange(min, step, Number(count), limits.value.maxDecimalCodeUnits))
}

interface RangeLimits extends Required<DecimalCeilings> { readonly maxCount: number }

function tryRangeLimits({ maxCount = Number.MAX_SAFE_INTEGER, maxDecimalCodeUnits, maxScale }: RangeOptions): Result<RangeLimits> {
  const error = validateSafeCeiling(maxCount, 'maxCount')
  if (error !== null) return { ok: false, error }
  const limits = tryDecimalLimits({
    ...(maxDecimalCodeUnits === undefined ? {} : { maxDecimalCodeUnits }), ...(maxScale === undefined ? {} : { maxScale }),
  })
  return limits.ok ? ok({ maxCount, ...limits.value }) : limits
}

function refuseCount(count: number | bigint, { maxCount }: RangeLimits): Result<never> | null {
  if (count >= Number.MAX_SAFE_INTEGER) {
    return fail('resource-rejection', 'cardinality-not-safe', 'count + 1 must remain within the safe integer domain.', { count: String(count) })
  }
  return count > maxCount
    ? fail('resource-rejection', 'count-ceiling-exceeded', 'Range count exceeds maxCount.', { count: String(count), maxCount })
    : null
}

function nonPositiveStep(): Result<never> {
  return fail('construction', 'non-positive-step', 'step must be greater than zero.')
}

function validTick(tick: number, count: number): boolean {
  return Number.isSafeInteger(tick) && tick >= 0 && tick <= count
}

function clampBigInt(value: bigint, lower: bigint, upper: bigint): bigint {
  return value < lower ? lower : value > upper ? upper : value
}

export type { Result, TiePolicy } from '../shared.js'
