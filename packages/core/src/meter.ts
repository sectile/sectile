import { unwrap } from './result.js'
import type { ExactRatio } from './structures/range.js'
import type { Result } from './shared.js'
import { tryReadMeter, type MeterZone } from './internal/composites/meter.composite.js'
import {
  boundedRatio,
  compareDecimal,
  decimalInClosedRange,
  decimalToString,
  DEFAULT_SCALAR_MAX,
  DEFAULT_SCALAR_MIN,
  tryDecimalLimits,
  tryReadDecimals,
} from './internal/kernel/bounded-scalar.js'
import { fail, ok } from './internal/kernel/foundation.js'

export type { MeterZone } from './internal/composites/meter.composite.js'

export interface MeterInput {
  readonly min?: string
  readonly max?: string
  readonly value: string
  readonly low?: string
  readonly high?: string
  readonly optimum?: string
  readonly maxDecimalCodeUnits?: number
  readonly maxScale?: number
}

export interface MeterState {
  readonly min: string
  readonly max: string
  readonly value: string
  readonly low: string
  readonly high: string
  readonly optimum: string
  readonly ratio: ExactRatio
  readonly zone: MeterZone
}

export function createMeterState(input: MeterInput): MeterState {
  return unwrap(tryCreateMeterState(input))
}

export function tryCreateMeterState(input: MeterInput): Result<MeterState> {
  const limits = tryDecimalLimits(input)
  if (!limits.ok) return limits
  const read = tryReadDecimals({
    min: input.min ?? DEFAULT_SCALAR_MIN, max: input.max ?? DEFAULT_SCALAR_MAX, value: input.value,
  }, limits.value)
  if (!read.ok) return read
  const { min, max, value } = read.value
  if (compareDecimal(max, min) < 0) {
    return fail('construction', 'inverted-bounds', 'max must be greater than or equal to min.')
  }
  const texts = { min: decimalToString(min), max: decimalToString(max), value: decimalToString(value) }
  if (!decimalInClosedRange(value, min, max)) {
    return fail('construction', 'meter-value-outside-range', 'Meter value must be within min and max.', texts)
  }
  const reading = tryReadMeter(read.value, input, limits.value)
  return reading.ok ? ok(Object.freeze({ ...texts, ...reading.value, ratio: boundedRatio(value, min, max) })) : reading
}
