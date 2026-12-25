import type { Result } from '../../shared.js'
import {
  compareDecimal,
  decimalInClosedRange,
  decimalToString,
  midpointDecimal,
  tryReadDecimals,
  type DecimalCeilings,
  type ExactDecimal,
} from '../kernel/bounded-scalar.js'
import { fail, ok } from '../kernel/foundation.js'

export type MeterZone = 'optimum' | 'suboptimal' | 'even-less-good'

export interface MeterThresholdInput {
  readonly low?: string
  readonly high?: string
  readonly optimum?: string
}

/** The parts of a measurement that follow from its thresholds. The value is a number already, given or calculated. */
export interface MeterReading {
  readonly low: string
  readonly high: string
  readonly optimum: string
  readonly zone: MeterZone
}

export function tryReadMeter(
  { value, min, max }: Readonly<Record<'value' | 'min' | 'max', ExactDecimal>>,
  { low, high, optimum }: MeterThresholdInput,
  limits: Required<DecimalCeilings>,
): Result<MeterReading> {
  const given = tryReadDecimals({
    ...(low === undefined ? {} : { low }), ...(high === undefined ? {} : { high }), ...(optimum === undefined ? {} : { optimum }),
  } as Readonly<Record<keyof MeterThresholdInput, string>>, limits)
  if (!given.ok) return given
  const read: Readonly<Partial<Record<keyof MeterThresholdInput, ExactDecimal>>> = given.value
  for (const [name, threshold] of Object.entries(read)) {
    if (decimalInClosedRange(threshold, min, max)) continue
    return fail('construction', 'meter-threshold-outside-range', `Meter ${name} must be within min and max.`, {
      name, value: decimalToString(threshold), min: decimalToString(min), max: decimalToString(max),
    })
  }
  const { low: lower = min, high: upper = max, optimum: best = midpointDecimal(min, max) } = read
  const thresholds = { low: lower, high: upper, optimum: best }
  if (compareDecimal(thresholds.low, thresholds.high) > 0) {
    return fail('construction', 'meter-threshold-order-invalid', 'Meter low must be less than or equal to high.')
  }
  return ok({
    low: decimalToString(thresholds.low),
    high: decimalToString(thresholds.high),
    optimum: decimalToString(thresholds.optimum),
    zone: classify(value, thresholds),
  })
}

function classify(
  value: ExactDecimal,
  { low, high, optimum }: Readonly<Record<keyof MeterThresholdInput, ExactDecimal>>,
): MeterZone {
  if (compareDecimal(optimum, low) < 0) {
    if (compareDecimal(value, low) <= 0) return 'optimum'
    return compareDecimal(value, high) <= 0 ? 'suboptimal' : 'even-less-good'
  }
  if (compareDecimal(optimum, high) > 0) {
    if (compareDecimal(value, high) >= 0) return 'optimum'
    return compareDecimal(value, low) >= 0 ? 'suboptimal' : 'even-less-good'
  }
  return decimalInClosedRange(value, low, high) ? 'optimum' : 'suboptimal'
}
