import { unwrap } from './result.js'
import type { ExactRatio } from './structures/range.js'
import {
  DEFAULT_MAX_ID_CODE_UNITS,
  type Result,
  type StableID,
} from './shared.js'
import { tryReadMeter, type MeterZone } from './internal/composites/meter.composite.js'
import {
  addDecimal,
  boundedRatio,
  compareDecimal,
  DECIMAL_ZERO,
  decimalToString,
  DEFAULT_SCALAR_MAX,
  subtractDecimal,
  tryDecimalLimits,
  tryReadDecimals,
} from './internal/kernel/bounded-scalar.js'
import {
  fail,
  freezeArray,
  ok,
  validateSafeCeiling,
  validateUniqueIDs,
} from './internal/kernel/foundation.js'

export interface MeterGroupItemInput<ID extends StableID = StableID> {
  readonly id: ID
  readonly value: string
}

export interface MeterGroupInput<ID extends StableID = StableID> {
  readonly max?: string
  readonly items: readonly MeterGroupItemInput<ID>[]
  readonly low?: string
  readonly high?: string
  readonly optimum?: string
  readonly maxDecimalCodeUnits?: number
  readonly maxScale?: number
  readonly maxItems?: number
  readonly maxIDCodeUnits?: number
}

export interface MeterGroupSegment<ID extends StableID = StableID> {
  readonly id: ID
  readonly value: string
  readonly start: string
  readonly end: string
  readonly valueRatio: ExactRatio
  readonly startRatio: ExactRatio
  readonly endRatio: ExactRatio
}

export interface MeterGroupState<ID extends StableID = StableID> {
  readonly max: string
  readonly items: readonly MeterGroupItemInput<ID>[]
  readonly segments: readonly MeterGroupSegment<ID>[]
  readonly total: string
  readonly remaining: string
  readonly ratio: ExactRatio
  readonly zone: MeterZone
}

export function createMeterGroupState<ID extends StableID>(input: MeterGroupInput<ID>): MeterGroupState<ID> {
  return unwrap(tryCreateMeterGroupState(input))
}

export function tryCreateMeterGroupState<ID extends StableID>(input: MeterGroupInput<ID>): Result<MeterGroupState<ID>> {
  const maxItems = input.maxItems ?? 100_000
  const itemCeilingError = validateSafeCeiling(maxItems, 'maxItems')
  if (itemCeilingError !== null) return { ok: false, error: itemCeilingError }
  const maxIDCodeUnits = input.maxIDCodeUnits ?? DEFAULT_MAX_ID_CODE_UNITS
  const idCeilingError = validateSafeCeiling(maxIDCodeUnits, 'maxIDCodeUnits', 1)
  if (idCeilingError !== null) return { ok: false, error: idCeilingError }
  if (input.items.length > maxItems) {
    return fail('resource-rejection', 'item-ceiling-exceeded', 'MeterGroup exceeds maxItems.', {
      size: input.items.length,
      maxItems,
    })
  }
  const ids = validateUniqueIDs(input.items.map((item) => item.id), maxIDCodeUnits)
  if (!ids.ok) return ids

  const limits = tryDecimalLimits(input)
  if (!limits.ok) return limits
  const maximum = tryReadDecimals({ max: input.max ?? DEFAULT_SCALAR_MAX }, limits.value)
  if (!maximum.ok) return maximum
  const { max } = maximum.value, maxText = decimalToString(max)
  if (compareDecimal(max, DECIMAL_ZERO) <= 0) {
    return fail('construction', 'meter-group-maximum-not-positive', 'MeterGroup max must be greater than zero.', { max: maxText })
  }

  let total = DECIMAL_ZERO, end = '0', endRatio = boundedRatio(total, DECIMAL_ZERO, max)
  const items: MeterGroupItemInput<ID>[] = []
  const segments: MeterGroupSegment<ID>[] = []
  for (const { id, value: given } of input.items) {
    const read = tryReadDecimals({ value: given }, limits.value)
    if (!read.ok) return read
    const number = read.value.value, value = decimalToString(number)
    if (compareDecimal(number, DECIMAL_ZERO) < 0) {
      return fail('construction', 'meter-group-value-negative', 'MeterGroup item values must not be negative.', { id, value })
    }
    const start = end, startRatio = endRatio
    total = addDecimal(total, number)
    end = decimalToString(total)
    if (compareDecimal(total, max) > 0) {
      return fail('construction', 'meter-group-total-exceeds-maximum', 'MeterGroup total must not exceed max.', { max: maxText, total: end })
    }
    endRatio = boundedRatio(total, DECIMAL_ZERO, max)
    items.push(Object.freeze({ id, value }))
    segments.push(Object.freeze({ id, value, start, end, valueRatio: boundedRatio(number, DECIMAL_ZERO, max), startRatio, endRatio }))
  }

  const reading = tryReadMeter({ value: total, min: DECIMAL_ZERO, max }, input, limits.value)
  return reading.ok
    ? ok(Object.freeze({
      max: maxText,
      items: freezeArray(items),
      segments: freezeArray(segments),
      total: end,
      remaining: decimalToString(subtractDecimal(max, total)),
      ratio: endRatio,
      zone: reading.value.zone,
    }))
    : reading
}
