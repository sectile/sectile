import { unwrap } from '@sectile/core/result'
import { chartFail, chartOK } from './internal/chart.result.js'
import { clockSteps, day, momentTicks } from './internal/layout/moment-ticks.js'
import { innerMultiples, niceMultiple, niceRank, wholeMultiple } from './internal/layout/nice.js'
import type { ChartResult } from './result.js'

export type ChartScaleKind = 'linear' | 'logarithmic' | 'temporal' | 'categorical'

export interface ChartNumericDomain {
  readonly minimum: number
  readonly maximum: number
}

export interface ChartCategoricalDomain<Value extends number | string = number | string> {
  readonly values: readonly Value[]
  /** Says that the values are moments in the order of time, whose ticks follow the calendar. */
  readonly categories?: 'temporal'
}

export interface ChartRange {
  readonly start: number
  readonly end: number
}

export interface ChartViewTransform {
  readonly xScale: number
  readonly xOffset: number
  readonly yScale: number
  readonly yOffset: number
}

export interface ChartCoordinate {
  readonly x: number
  readonly y: number
}

export interface ChartTick<Value extends number | string = number | string> {
  readonly value: Value
  readonly position: number
}

export interface ChartScale<Value extends number | string = number | string> {
  readonly kind: ChartScaleKind
  readonly range: ChartRange
  normalize(value: Value): number | null
  invert(position: number): Value | null
  ticks(maximum: number): readonly ChartTick<Value>[]
  tryTicks(maximum: number): ChartResult<readonly ChartTick<Value>[]>
}

export type ChartColor = readonly [red: number, green: number, blue: number, alpha: number]

export interface ChartColorStop {
  readonly offset: number
  readonly color: ChartColor
}

export interface ChartContinuousColorScale {
  readonly kind: 'continuous'
  readonly domain: ChartNumericDomain
  readonly stops: readonly ChartColorStop[]
  color(value: number): ChartColor | null
}

export interface ChartOrdinalColorScale<Value extends number | string = number | string> {
  readonly kind: 'ordinal'
  readonly palette: readonly ChartColor[]
  color(value: Value): ChartColor
}

export const MAX_CHART_TICKS = 10_000
export const IDENTITY_CHART_VIEW_TRANSFORM: ChartViewTransform = Object.freeze({
  xScale: 1,
  xOffset: 0,
  yScale: 1,
  yOffset: 0,
})

export function createLinearScale(domain: ChartNumericDomain, range: ChartRange): ChartScale<number> {
  return unwrap(tryCreateLinearScale(domain, range))
}

export function tryCreateLinearScale(domain: ChartNumericDomain, range: ChartRange): ChartResult<ChartScale<number>> {
  return createNumericScale('linear', domain, range, identity, identity)
}

export function createTemporalScale(domain: ChartNumericDomain, range: ChartRange): ChartScale<number> {
  return unwrap(tryCreateTemporalScale(domain, range))
}

export function tryCreateTemporalScale(domain: ChartNumericDomain, range: ChartRange): ChartResult<ChartScale<number>> {
  return createNumericScale('temporal', domain, range, identity, identity)
}

export function createLogarithmicScale(
  domain: ChartNumericDomain,
  range: ChartRange,
  base = 10,
): ChartScale<number> {
  return unwrap(tryCreateLogarithmicScale(domain, range, base))
}

export function tryCreateLogarithmicScale(
  domain: ChartNumericDomain,
  range: ChartRange,
  base = 10,
): ChartResult<ChartScale<number>> {
  if (!finite(base) || base <= 0 || base === 1) return invalidScale('Logarithmic scale base must be finite, positive, and not one.')
  if (!validNumericDomain(domain) || domain.minimum <= 0) return invalidScale('Logarithmic scale domain must be finite, increasing, and positive.')
  const denominator = Math.log(base)
  return createNumericScale(
    'logarithmic',
    domain,
    range,
    (value) => value > 0 ? Math.log(value) / denominator : Number.NaN,
    (value) => base ** value,
    base,
  )
}

export function createCategoricalScale<Value extends number | string>(
  domain: ChartCategoricalDomain<Value>,
  range: ChartRange,
): ChartScale<Value> {
  return unwrap(tryCreateCategoricalScale(domain, range))
}

export function tryCreateCategoricalScale<Value extends number | string>(
  domain: ChartCategoricalDomain<Value>,
  range: ChartRange,
): ChartResult<ChartScale<Value>> {
  if (!validRange(range)) return invalidScale('Chart scale range must contain finite distinct endpoints.')
  if (domain === null || typeof domain !== 'object' || !Array.isArray(domain.values)) {
    return invalidScale('Categorical scale domain must contain a list of values.')
  }
  const values: Value[] = []
  const indices = new Map<Value, number>()
  const temporal = domain.categories === 'temporal'
  for (const value of domain.values) {
    const category = value as Value
    if (!validCategory(category) || indices.has(category)) {
      return invalidScale('Categorical scale values must be unique finite numbers or non-empty strings.')
    }
    if (temporal && (typeof category !== 'number' || (values.length > 0 && category <= (values.at(-1) as number)))) {
      return invalidScale('Temporal categories must be increasing numbers.')
    }
    indices.set(category, values.length)
    values.push(category)
  }
  const frozenRange = freezeRange(range)
  const frozenValues = Object.freeze(values)
  const scale: ChartScale<Value> = {
    kind: 'categorical',
    range: frozenRange,
    normalize(value: Value): number | null {
      const index = indices.get(value)
      return index === undefined ? null : interpolate(frozenRange.start, frozenRange.end, (index + 0.5) / frozenValues.length)
    },
    invert(position: number): Value | null {
      if (!finite(position)) return null
      const ratio = relativePosition(position, frozenRange.start, frozenRange.end)
      if (!finite(ratio) || ratio < 0 || ratio > 1) return null
      const index = Math.min(frozenValues.length - 1, Math.floor(ratio * frozenValues.length))
      return frozenValues[index] ?? null
    },
    ticks(maximum: number): readonly ChartTick<Value>[] {
      return unwrap(this.tryTicks(maximum))
    },
    tryTicks(maximum: number): ChartResult<readonly ChartTick<Value>[]> {
      const checked = validateTickMaximum(maximum)
      if (!checked.ok) return checked
      if (maximum === 0) return chartOK(Object.freeze([]))
      const tick = (index: number): ChartTick<Value> => Object.freeze({
        value: frozenValues[index] as Value,
        position: interpolate(frozenRange.start, frozenRange.end, (index + 0.5) / frozenValues.length),
      })
      if (temporal) return chartOK(Object.freeze(momentTicks(frozenValues as readonly number[], maximum).map(tick)))
      const step = Math.max(1, Math.ceil(frozenValues.length / maximum))
      const ticks: ChartTick<Value>[] = []
      for (let index = 0; index < frozenValues.length && ticks.length < maximum; index += step) ticks.push(tick(index))
      return chartOK(Object.freeze(ticks))
    },
  }
  return chartOK(Object.freeze(scale))
}

export function createContinuousColorScale(
  domain: ChartNumericDomain,
  stops: readonly ChartColorStop[],
): ChartContinuousColorScale {
  return unwrap(tryCreateContinuousColorScale(domain, stops))
}

export function tryCreateContinuousColorScale(
  domain: ChartNumericDomain,
  stops: readonly ChartColorStop[],
): ChartResult<ChartContinuousColorScale> {
  if (!validNumericDomain(domain) || !Array.isArray(stops) || stops.length < 2) {
    return invalidScale('Continuous color scales require an increasing domain and at least two stops.')
  }
  const normalized: ChartColorStop[] = []
  let previousOffset = -1
  for (const stop of stops) {
    if (stop === null || typeof stop !== 'object' || !finite(stop.offset) || stop.offset < 0 || stop.offset > 1
      || stop.offset <= previousOffset || !validColor(stop.color)) {
      return invalidScale('Continuous color stops require increasing offsets from zero to one and normalized RGBA colors.')
    }
    previousOffset = stop.offset
    normalized.push(Object.freeze({ offset: stop.offset, color: freezeColor(stop.color) }))
  }
  if (normalized[0]?.offset !== 0 || normalized.at(-1)?.offset !== 1) {
    return invalidScale('Continuous color stops must include offsets zero and one.')
  }
  const frozenDomain = Object.freeze({ minimum: domain.minimum, maximum: domain.maximum })
  const frozenStops = Object.freeze(normalized)
  return chartOK(Object.freeze({
    kind: 'continuous' as const,
    domain: frozenDomain,
    stops: frozenStops,
    color(value: number): ChartColor | null {
      if (!finite(value)) return null
      const ratio = value <= frozenDomain.minimum
        ? 0
        : value >= frozenDomain.maximum
          ? 1
          : relativePosition(value, frozenDomain.minimum, frozenDomain.maximum)
      let upper = 1
      while (upper < frozenStops.length - 1 && ratio > (frozenStops[upper] as ChartColorStop).offset) upper += 1
      const left = frozenStops[upper - 1] as ChartColorStop
      const right = frozenStops[upper] as ChartColorStop
      const local = right.offset === left.offset ? 0 : (ratio - left.offset) / (right.offset - left.offset)
      return Object.freeze([
        interpolate(left.color[0], right.color[0], local),
        interpolate(left.color[1], right.color[1], local),
        interpolate(left.color[2], right.color[2], local),
        interpolate(left.color[3], right.color[3], local),
      ]) as ChartColor
    },
  }))
}

export function createOrdinalColorScale<Value extends number | string>(
  palette: readonly ChartColor[],
): ChartOrdinalColorScale<Value> {
  return unwrap(tryCreateOrdinalColorScale<Value>(palette))
}

export function tryCreateOrdinalColorScale<Value extends number | string>(
  palette: readonly ChartColor[],
): ChartResult<ChartOrdinalColorScale<Value>> {
  if (!Array.isArray(palette) || palette.length === 0 || palette.some((color) => !validColor(color))) {
    return invalidScale('Ordinal color scales require at least one normalized RGBA color.')
  }
  const frozenPalette = Object.freeze(palette.map(freezeColor))
  return chartOK(Object.freeze({
    kind: 'ordinal' as const,
    palette: frozenPalette,
    color(value: Value): ChartColor {
      return frozenPalette[stableColorHash(value) % frozenPalette.length] as ChartColor
    },
  }))
}

export function createChartViewTransform(input: Partial<ChartViewTransform> = {}): ChartViewTransform {
  return unwrap(tryCreateChartViewTransform(input))
}

export function tryCreateChartViewTransform(input: Partial<ChartViewTransform> = {}): ChartResult<ChartViewTransform> {
  if (input === null || typeof input !== 'object') return invalidTransform('Chart view transform must be an object.')
  const value = {
    xScale: input.xScale ?? 1,
    xOffset: input.xOffset ?? 0,
    yScale: input.yScale ?? 1,
    yOffset: input.yOffset ?? 0,
  }
  if (!finite(value.xScale) || value.xScale <= 0 || !finite(value.yScale) || value.yScale <= 0
    || !finite(value.xOffset) || !finite(value.yOffset)) {
    return invalidTransform('Chart view scales must be positive finite numbers and offsets must be finite.')
  }
  return chartOK(Object.freeze(value))
}

export function transformChartCoordinate(coordinate: ChartCoordinate, transform: ChartViewTransform): ChartCoordinate {
  return Object.freeze({
    x: coordinate.x * transform.xScale + transform.xOffset,
    y: coordinate.y * transform.yScale + transform.yOffset,
  })
}

export function invertChartCoordinate(coordinate: ChartCoordinate, transform: ChartViewTransform): ChartCoordinate {
  return Object.freeze({
    x: (coordinate.x - transform.xOffset) / transform.xScale,
    y: (coordinate.y - transform.yOffset) / transform.yScale,
  })
}

export function composeChartViewTransforms(
  first: ChartViewTransform,
  second: ChartViewTransform,
): ChartViewTransform {
  return createChartViewTransform({
    xScale: first.xScale * second.xScale,
    xOffset: first.xOffset * second.xScale + second.xOffset,
    yScale: first.yScale * second.yScale,
    yOffset: first.yOffset * second.yScale + second.yOffset,
  })
}

type NumericTransform = (value: number) => number

function createNumericScale(
  kind: 'linear' | 'logarithmic' | 'temporal',
  domain: ChartNumericDomain,
  range: ChartRange,
  forward: NumericTransform,
  backward: NumericTransform,
  logBase?: number,
): ChartResult<ChartScale<number>> {
  if (!validNumericDomain(domain)) return invalidScale('Numeric scale domain must contain finite increasing bounds.')
  if (!validRange(range)) return invalidScale('Chart scale range must contain finite distinct endpoints.')
  const transformedMinimum = forward(domain.minimum)
  const transformedMaximum = forward(domain.maximum)
  if (!finite(transformedMinimum) || !finite(transformedMaximum) || transformedMinimum === transformedMaximum) {
    return invalidScale('Chart scale domain cannot be transformed into finite distinct bounds.')
  }
  const frozenRange = freezeRange(range)
  const scale: ChartScale<number> = {
    kind,
    range: frozenRange,
    normalize(value: number): number | null {
      if (!finite(value)) return null
      const transformed = forward(value)
      if (!finite(transformed)) return null
      const ratio = relativePosition(transformed, transformedMinimum, transformedMaximum)
      const position = interpolate(frozenRange.start, frozenRange.end, ratio)
      return finite(position) ? position : null
    },
    invert(position: number): number | null {
      if (!finite(position)) return null
      const ratio = relativePosition(position, frozenRange.start, frozenRange.end)
      const transformed = interpolate(transformedMinimum, transformedMaximum, ratio)
      const value = backward(transformed)
      return finite(value) ? value : null
    },
    ticks(maximum: number): readonly ChartTick<number>[] {
      return unwrap(this.tryTicks(maximum))
    },
    tryTicks(maximum: number): ChartResult<readonly ChartTick<number>[]> {
      const checked = validateTickMaximum(maximum)
      if (!checked.ok) return checked
      if (maximum === 0) return chartOK(Object.freeze([]))
      return chartOK(kind === 'logarithmic'
        ? logarithmicTicks(domain, frozenRange, maximum, logBase as number)
        : kind === 'temporal' ? temporalTicks(domain, frozenRange, maximum) : linearTicks(domain, frozenRange, maximum))
    },
  }
  return chartOK(Object.freeze(scale))
}

function uniformTicks(domain: ChartNumericDomain, range: ChartRange, maximum: number): readonly ChartTick<number>[] {
  if (maximum === 1) return Object.freeze([Object.freeze({ value: domain.minimum, position: range.start })])
  const ticks: ChartTick<number>[] = []
  for (let index = 0; index < maximum; index += 1) {
    const ratio = index / (maximum - 1)
    ticks.push(Object.freeze({
      value: interpolate(domain.minimum, domain.maximum, ratio),
      position: interpolate(range.start, range.end, ratio),
    }))
  }
  return Object.freeze(ticks)
}

/**
 * Evenly spaced ticks when they already land on round values, as 0–120 does in five ticks: a spacing
 * of one to five times a power of ten, starting on a multiple of itself.
 * Otherwise ticks fall on whole multiples of the finest 1, 2, 2.5 or 5 × 10^n step that keeps
 * at least two and at most `maximum` of them, so they stay on the same values while the domain pans or zooms.
 */
function linearTicks(domain: ChartNumericDomain, range: ChartRange, maximum: number): readonly ChartTick<number>[] {
  if (maximum < 2) return uniformTicks(domain, range, maximum)
  const span = domain.maximum - domain.minimum
  const even = span / (maximum - 1)
  const unit = 10 ** Math.floor(Math.log10(even))
  const digit = Math.round(even / unit)
  if (!Number.isFinite(unit) || (wholeMultiple(even, unit) && digit <= 5 && wholeMultiple(domain.minimum, even))) {
    return uniformTicks(domain, range, maximum)
  }
  // Every four ranks multiply the step by ten, so a few coarser steps always fit.
  for (let rank = niceRank(span / maximum), last = rank + 8; rank < last; rank += 1) {
    const [first, final] = innerMultiples(domain.minimum, domain.maximum, rank)
    if (final - first + 1 < 2) break
    if (final - first + 1 > maximum) continue
    return Object.freeze(Array.from({ length: final - first + 1 }, (_, offset) => tickAt(niceMultiple(rank, first + offset), domain, range)))
  }
  return uniformTicks(domain, range, maximum)
}

const temporalTickSteps = [...clockSteps, day, 2 * day, 7 * day, 14 * day, 30 * day, 90 * day]

/**
 * Ticks on whole multiples of a clock step, so the marks stay on the same instants while the domain pans or zooms.
 * The step is the finest one that keeps the count within `maximum`. Spans no step fits keep uniform ticks.
 */
function temporalTicks(domain: ChartNumericDomain, range: ChartRange, maximum: number): readonly ChartTick<number>[] {
  const span = domain.maximum - domain.minimum
  const rank = maximum < 2 ? -1 : temporalTickSteps.findIndex(value => value >= span / (maximum - 1))
  if (rank < 0) return uniformTicks(domain, range, maximum)
  // Where a single multiple of the step lies in the domain, which shows no scale, a few of the next finer one do.
  const finer = temporalTickSteps[rank - 1]
  for (const step of [temporalTickSteps[rank]!, ...(finer === undefined ? [] : [finer, finer * 2, finer * 3])]) {
    const first = Math.ceil(domain.minimum / step)
    const count = Math.floor(domain.maximum / step) - first + 1
    if (count >= 2 && count <= maximum) {
      return Object.freeze(Array.from({ length: count }, (_, offset) => tickAt((first + offset) * step, domain, range)))
    }
  }
  return uniformTicks(domain, range, maximum)
}

/** A tick at a value inside the domain, or as close to its edge as rounding leaves it. */
function tickAt(value: number, domain: ChartNumericDomain, range: ChartRange): ChartTick<number> {
  const ratio = Math.max(0, Math.min(relativePosition(value, domain.minimum, domain.maximum), 1))
  return Object.freeze({ value, position: interpolate(range.start, range.end, ratio) })
}

function logarithmicTicks(
  domain: ChartNumericDomain,
  range: ChartRange,
  maximum: number,
  base: number,
): readonly ChartTick<number>[] {
  const logarithm = (value: number): number => Math.log(value) / Math.log(base)
  const domainStart = logarithm(domain.minimum)
  const domainSpan = logarithm(domain.maximum) - domainStart
  const startExponent = Math.ceil(domainStart - 1e-12)
  const endExponent = Math.floor(domainStart + domainSpan + 1e-12)
  const tickOf = (value: number, exponent: number): ChartTick<number> => {
    const ratio = Math.max(0, Math.min((exponent - domainStart) / domainSpan, 1))
    return Object.freeze({ value, position: interpolate(range.start, range.end, ratio) })
  }
  const powers = endExponent - startExponent + 1
  if (maximum < 2) {
    return powers < 1 ? uniformLogTicks(domain, range, maximum, base) : Object.freeze([tickOf(power(base, startExponent), startExponent)])
  }
  if (powers >= 2) {
    // Every power, or every n-th of them on multiples of n, so that they stay while the domain moves.
    for (let stride = Math.max(1, Math.ceil(powers / maximum)); ; stride += 1) {
      const first = Math.ceil(startExponent / stride)
      const count = Math.floor(endExponent / stride) - first + 1
      if (count < 2) break
      if (count <= maximum) {
        return Object.freeze(Array.from({ length: count }, (_, offset) => {
          const exponent = (first + offset) * stride
          return tickOf(power(base, exponent), exponent)
        }))
      }
    }
  }
  // Within a decade or two the powers do not show the scale, and the 1, 2 and 5 of each decade do.
  const ticks: ChartTick<number>[] = []
  if (base === 10) {
    for (let exponent = startExponent - 1; exponent <= endExponent; exponent += 1) {
      for (const multiple of logarithmicMultiples) {
        const value = multiple * power(base, exponent)
        if (value >= domain.minimum && value <= domain.maximum) ticks.push(tickOf(value, logarithm(value)))
      }
    }
  }
  if (ticks.length >= 2 && ticks.length <= maximum) return Object.freeze(ticks)
  // Closer still, the scale is nearly linear, and so are its ticks.
  const linear = linearTicks(domain, range, maximum)
  return linear.length < 2 ? uniformLogTicks(domain, range, maximum, base)
    : Object.freeze(linear.map(({ value }) => tickOf(value, logarithm(value))))
}

const logarithmicMultiples = [1, 2, 5]

/** Fractional powers divide, so that a thousandth is written 0.001, down to where the divisor is too large to hold. */
function power(base: number, exponent: number): number {
  return exponent < 0 ? 1 / base ** -exponent || base ** exponent : base ** exponent
}

function uniformLogTicks(
  domain: ChartNumericDomain,
  range: ChartRange,
  maximum: number,
  base: number,
): readonly ChartTick<number>[] {
  if (maximum === 1) return Object.freeze([Object.freeze({ value: domain.minimum, position: range.start })])
  const minimum = Math.log(domain.minimum) / Math.log(base)
  const maximumValue = Math.log(domain.maximum) / Math.log(base)
  const ticks: ChartTick<number>[] = []
  for (let index = 0; index < maximum; index += 1) {
    const ratio = index / (maximum - 1)
    ticks.push(Object.freeze({
      value: base ** interpolate(minimum, maximumValue, ratio),
      position: interpolate(range.start, range.end, ratio),
    }))
  }
  return Object.freeze(ticks)
}

function validateTickMaximum(maximum: number): ChartResult<true> {
  return Number.isSafeInteger(maximum) && maximum >= 0 && maximum <= MAX_CHART_TICKS
    ? chartOK(true)
    : chartFail('resource-rejection', 'chart-tick-ceiling-exceeded', 'Chart tick maximum is invalid or exceeds its ceiling.', {
      maximum,
      ceiling: MAX_CHART_TICKS,
    })
}

function validNumericDomain(value: ChartNumericDomain): boolean {
  return value !== null && typeof value === 'object'
    && finite(value.minimum) && finite(value.maximum) && value.minimum < value.maximum
}

function validRange(value: ChartRange): boolean {
  return value !== null && typeof value === 'object'
    && finite(value.start) && finite(value.end) && value.start !== value.end
}

function freezeRange(range: ChartRange): ChartRange {
  return Object.freeze({ start: range.start, end: range.end })
}

function invalidScale<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-scale-invalid', message)
}

function invalidTransform<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-view-transform-invalid', message)
}

function validColor(value: unknown): value is ChartColor {
  return Array.isArray(value) && value.length === 4 && value.every((channel) => finite(channel) && channel >= 0 && channel <= 1)
}

function freezeColor(color: ChartColor): ChartColor {
  return Object.freeze([color[0], color[1], color[2], color[3]]) as ChartColor
}

function stableColorHash(value: number | string): number {
  const text = typeof value === 'number' ? `n:${Object.is(value, -0) ? 0 : value}` : `s:${value}`
  let hash = 2_166_136_261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16_777_619)
  }
  return hash >>> 0
}

function relativePosition(value: number, start: number, end: number): number {
  const offset = value - start
  const span = end - start
  return finite(offset) && finite(span)
    ? offset / span
    : (value / 2 - start / 2) / (end / 2 - start / 2)
}

function interpolate(start: number, end: number, ratio: number): number {
  return (start < 0 && end > 0) || (start > 0 && end < 0)
    ? start * (1 - ratio) + end * ratio
    : start + (end - start) * ratio
}

function validCategory(value: unknown): value is number | string {
  return typeof value === 'string' ? value.length > 0 : finite(value)
}

function identity(value: number): number { return value }
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) }
