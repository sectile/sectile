import type {
  ChartAxisValue,
  ChartAxisView,
  ChartCategory,
  ChartViewState,
  NormalizedChartAxisDefinition,
  NormalizedChartCartesianCoordinateDefinition,
} from '../../contract.js'
import type { ChartResult } from '../../result.js'
import {
  type ChartRange,
  type ChartScale,
  type ChartScaleKind,
  type ChartTick,
  createLinearScale,
  tryCreateCategoricalScale,
  tryCreateLinearScale,
  tryCreateLogarithmicScale,
  tryCreateTemporalScale,
} from '../../scale.js'
import { chartFail, chartOK } from '../chart.result.js'
import type {
  ChartAxisLayout,
  ChartAxisObservations,
  ChartPlotInsets,
  ChartPlotLayout,
  ChartViewport,
  ResolvedChartAxis,
  ResolvedChartAxisDomain,
} from './layout.contracts.js'
import { day, shortestDay } from './moment-ticks.js'
import { MAXIMUM_EPOCH_MILLISECONDS, niceExtent } from './nice.js'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'

// Automatic linear domains round to the step this many ticks would need when an axis leaves its count to the plot size.
// Six keeps the padding small; a plot that fits fewer ticks still finds round ones inside the domain.
const defaultNiceTickCount = 6

export const DEFAULT_CHART_PLOT_INSETS: ChartPlotInsets = Object.freeze({
  top: 16,
  right: 16,
  bottom: 40,
  left: 48,
})

const RIGHT_AXIS_PLOT_INSETS: ChartPlotInsets = Object.freeze({ ...DEFAULT_CHART_PLOT_INSETS, right: 48 })

/** How much of a value the text of an axis has to say, so that no two neighbouring ticks read the same. */
export type ChartTickPrecision =
  | {
    readonly kind: 'number'
    /** The smallest distance between two neighbouring ticks. */
    readonly step: number
    /** The decimals that write such a step out. */
    readonly fractionDigits: number
  }
  | {
    readonly kind: 'temporal'
    /** Whether the day belongs to the text: the axis covers a day or more, or its ticks are days. */
    readonly date: boolean
    /** The finest clock part that tells ticks apart, or null while they are whole days from each other. */
    readonly clock: 'minute' | 'second' | 'millisecond' | null
  }

/**
 * Reads the precision from the smallest step between ticks, or from the domain while there are fewer than two.
 * Null for categories that are no moments, and for steps too small to be written out in twelve decimals.
 */
export function chartTickPrecision(
  axis: Pick<ChartAxisLayout, 'axis' | 'descriptor'>,
  ticks: readonly Pick<ChartTick, 'value'>[],
): ChartTickPrecision | null {
  const { scale, categories } = axis.axis
  const extent = chartMomentExtent(axis)
  if (scale === 'categorical' && extent === null) return null
  const { minimum, maximum } = extent ?? axis.descriptor.geometryDomain
  let step = maximum - minimum
  for (let index = 1; index < ticks.length; index += 1) {
    const distance = Math.abs(Number(ticks[index]?.value) - Number(ticks[index - 1]?.value))
    if (distance > 0 && distance < step) step = distance
  }
  if (extent !== null) {
    // The ticks of a time axis lie on whole days. Categories lie on the days of the data, and one alone is told by its date.
    const days = categories === 'temporal' ? step === 0 || step >= shortestDay : step >= day
    return Object.freeze({
      kind: 'temporal',
      date: days || maximum - minimum >= day,
      clock: days ? null : step >= 60_000 ? 'minute' : step >= 1_000 ? 'second' : 'millisecond',
    })
  }
  const fractionDigits = Math.max(0, 1 - Math.floor(Math.log10(step)))
  return fractionDigits <= 12 ? Object.freeze({ kind: 'number', step, fractionDigits }) : null
}

/** The first and the last moment in view on an axis of time or of temporal categories, and null on any other axis. */
export function chartMomentExtent(axis: Pick<ChartAxisLayout, 'axis' | 'descriptor'>): Readonly<{ minimum: number; maximum: number }> | null {
  const { scale, categories, domain } = axis.axis
  if (scale === 'temporal') return axis.descriptor.geometryDomain
  if (categories !== 'temporal' || domain.kind !== 'categorical' || domain.values.length === 0) return null
  return { minimum: domain.values[0] as number, maximum: domain.values.at(-1) as number }
}

export function resolveChartAxes<Datum, ID extends StableID>(
  coordinate: NormalizedChartCartesianCoordinateDefinition<Datum, ID>,
  observations: readonly ChartAxisObservations<ID>[],
): readonly ResolvedChartAxis<ID>[] {
  return unwrap(tryResolveChartAxes(coordinate, observations))
}

export function tryResolveChartAxes<Datum, ID extends StableID>(
  coordinate: NormalizedChartCartesianCoordinateDefinition<Datum, ID>,
  observations: readonly ChartAxisObservations<ID>[],
): ChartResult<readonly ResolvedChartAxis<ID>[]> {
  if (coordinate === null || coordinate.kind !== 'cartesian' || !Array.isArray(observations)) {
    return invalidLayout('Cartesian axis resolution requires a normalized Cartesian coordinate and observations.')
  }
  const valuesByAxis = new Map<ID, readonly ChartAxisValue[]>()
  for (const observation of observations) {
    if (observation === null || typeof observation !== 'object' || !Array.isArray(observation.values)
      || valuesByAxis.has(observation.axisID)) {
      return invalidLayout('Chart axis observations must be unique arrays keyed by axis identity.')
    }
    valuesByAxis.set(observation.axisID, observation.values)
  }
  const resolved: ResolvedChartAxis<ID>[] = []
  for (const axis of coordinate.axes) {
    const domain = resolveAxisDomain(axis, valuesByAxis.get(axis.id) ?? [])
    if (!domain.ok) return domain
    resolved.push(Object.freeze({
      id: axis.id,
      orientation: axis.orientation,
      ...(axis.side === undefined ? {} : { side: axis.side }),
      scale: axis.scale,
      ...(axis.categories === undefined ? {} : { categories: axis.categories }),
      domain: domain.value,
      ticks: axis.ticks ?? 0,
      ...(axis.label === undefined ? {} : { label: axis.label }),
      ...(axis.unit === undefined ? {} : { unit: axis.unit }),
    }))
  }
  return chartOK(Object.freeze(resolved))
}

export function createChartPlotLayout<ID extends StableID>(
  axes: readonly ResolvedChartAxis<ID>[],
  viewport: ChartViewport,
  insets?: ChartPlotInsets,
  view?: ChartViewState<ID>,
): ChartPlotLayout<ID> {
  return unwrap(tryCreateChartPlotLayout(axes, viewport, insets, view))
}

export function tryCreateChartPlotLayout<ID extends StableID>(
  axes: readonly ResolvedChartAxis<ID>[],
  viewport: ChartViewport,
  insets?: ChartPlotInsets,
  view?: ChartViewState<ID>,
): ChartResult<ChartPlotLayout<ID>> {
  if (insets === undefined) insets = axes.some((axis) => axis.side === 'right') ? RIGHT_AXIS_PLOT_INSETS : DEFAULT_CHART_PLOT_INSETS
  if (!validViewport(viewport) || !validInsets(insets)) return invalidLayout('Chart layout viewport and insets must be finite and non-negative.')
  const width = viewport.width - insets.left - insets.right
  const height = viewport.height - insets.top - insets.bottom
  if (!(width > 0) || !(height > 0)) return invalidLayout('Chart plot insets must leave a positive plot rectangle.')
  const plot = Object.freeze({ x: insets.left, y: insets.top, width, height })
  const views = new Map(view?.axes.map((axis) => [axis.axisID, axis]) ?? [])
  const layouts: ChartAxisLayout<ID>[] = []
  for (const baseAxis of axes) {
    const viewAxis = views.get(baseAxis.id)
    views.delete(baseAxis.id)
    const resolved = resolveVisibleAxis(baseAxis, viewAxis)
    if (!resolved.ok) return resolved
    const axis = resolved.value
    const range = axis.orientation === 'x'
      ? Object.freeze({ start: plot.x, end: plot.x + plot.width })
      : Object.freeze({ start: plot.y + plot.height, end: plot.y })
    const scale = scaleFor(axis, range)
    if (!scale.ok) return scale
    // Stacked Y labels need less room than side-by-side X labels, so a vertical axis fits ticks more closely.
    const maximumTicks = axis.ticks === 0
      ? Math.max(2, Math.min(12, axis.orientation === 'x' ? Math.floor(width / 72) : Math.ceil(height / 40)))
      : axis.ticks
    const ticks = scale.value.tryTicks(maximumTicks)
    if (!ticks.ok) return ticks
    const axisGeometryDomain = geometryDomain(baseAxis, viewAxis)
    const geometryScale = axis.domain.kind === 'categorical'
      ? createLinearScale(axisGeometryDomain, range)
      : scale.value as ChartScale<number>
    layouts.push(Object.freeze({
      axis,
      descriptor: Object.freeze({
        axisID: axis.id,
        orientation: axis.orientation,
        kind: axis.scale,
        domain: axis.domain,
        geometryDomain: axisGeometryDomain,
        range,
      }),
      scale: scale.value,
      geometryScale,
      ticks: ticks.value,
    }))
  }
  if (views.size > 0) return invalidLayout('Chart view contains an axis outside the resolved plot.')
  return chartOK(Object.freeze({
    viewport: Object.freeze({ ...viewport }),
    insets: Object.freeze({ ...insets }),
    plot,
    axes: Object.freeze(layouts),
  }))
}

function resolveVisibleAxis<ID extends StableID>(
  axis: ResolvedChartAxis<ID>,
  view: ChartAxisView<ID> | undefined,
): ChartResult<ResolvedChartAxis<ID>> {
  if (view === undefined) return chartOK(axis)
  if (view.scale !== axis.scale || (view.orientation !== undefined && view.orientation !== axis.orientation)) {
    return invalidLayout('Chart axis view scale or orientation does not match its resolved axis.')
  }
  if (axis.domain.kind === 'categorical') {
    if (view.visible.kind !== 'categorical' || view.base.kind !== 'categorical'
      || view.base.start !== 0 || view.base.end !== axis.domain.values.length) {
      return invalidLayout('Categorical chart axis view does not match its resolved base domain.')
    }
    return chartOK(Object.freeze({
      ...axis,
      domain: Object.freeze({ kind: 'categorical' as const, values: Object.freeze(axis.domain.values.slice(view.visible.start, view.visible.end)) }),
    }))
  }
  if (view.visible.kind !== 'continuous' || view.base.kind !== 'continuous'
    || view.base.minimum !== axis.domain.minimum || view.base.maximum !== axis.domain.maximum) {
    return invalidLayout('Continuous chart axis view does not match its resolved base domain.')
  }
  return chartOK(Object.freeze({
    ...axis,
    domain: Object.freeze({ kind: axis.domain.kind, minimum: view.visible.minimum, maximum: view.visible.maximum }),
  }))
}

function geometryDomain<ID extends StableID>(
  axis: ResolvedChartAxis<ID>,
  view: ChartAxisView<ID> | undefined,
): Readonly<{ minimum: number; maximum: number }> {
  if (view !== undefined) return view.visible.kind === 'categorical'
    ? Object.freeze({ minimum: view.visible.start, maximum: view.visible.end })
    : Object.freeze({ minimum: view.visible.minimum, maximum: view.visible.maximum })
  // An axis without categories still spans the plot, so an empty chart keeps its frame.
  return axis.domain.kind === 'categorical'
    ? Object.freeze({ minimum: 0, maximum: Math.max(1, axis.domain.values.length) })
    : Object.freeze({ minimum: axis.domain.minimum, maximum: axis.domain.maximum })
}

function resolveAxisDomain<Datum, ID extends StableID>(
  axis: NormalizedChartAxisDefinition<Datum, ID>,
  values: readonly ChartAxisValue[],
): ChartResult<ResolvedChartAxisDomain> {
  if (axis.domain !== 'auto') {
    if (axis.domain.kind === 'categorical') {
      const declared = new Set<ChartCategory>(axis.domain.values)
      for (const value of values) if (!declared.has(value as ChartCategory)) {
        return invalidDomain(axis.id, 'Observed category is outside the declared axis domain.')
      }
    } else {
      for (const value of values) if (typeof value !== 'number' || !Number.isFinite(value)
        || (axis.scale === 'logarithmic' && value <= 0)) {
        return invalidDomain(axis.id, 'Observed value is incompatible with the declared continuous axis domain.')
      }
    }
    return chartOK(axis.domain)
  }
  if (axis.scale === 'categorical') {
    const categories: ChartCategory[] = []
    const seen = new Set<ChartCategory>()
    for (const value of values) {
      if (!validCategory(value)) return invalidDomain(axis.id, 'Categorical axis observations must be finite numbers or non-empty strings.')
      if (!seen.has(value)) { seen.add(value); categories.push(value) }
    }
    if (axis.categories === 'temporal') categories.sort((first, second) => (first as number) - (second as number))
    return chartOK(Object.freeze({ kind: 'categorical', values: Object.freeze(categories) }))
  }
  let minimum = Number.POSITIVE_INFINITY
  let maximum = Number.NEGATIVE_INFINITY
  for (const value of values) {
    if (typeof value !== 'number' || !Number.isFinite(value) || (axis.scale === 'logarithmic' && value <= 0)) {
      return invalidDomain(axis.id, 'Continuous axis observations must be finite and compatible with their scale.')
    }
    minimum = Math.min(minimum, value)
    maximum = Math.max(maximum, value)
  }
  if (minimum === Number.POSITIVE_INFINITY) {
    minimum = axis.scale === 'logarithmic' ? 1 : 0
    maximum = axis.scale === 'logarithmic' ? 10 : 1
  } else if (minimum === maximum) {
    const expanded = expandSingletonDomain(axis.scale, minimum)
    if (expanded === null) return invalidDomain(axis.id, 'Automatic continuous axis domain cannot be represented safely.')
    minimum = expanded.minimum
    maximum = expanded.maximum
  }
  if (axis.scale === 'linear') {
    const nice = niceExtent(minimum, maximum, axis.ticks !== undefined && axis.ticks > 1 ? axis.ticks : defaultNiceTickCount)
    minimum = nice.minimum
    maximum = nice.maximum
  }
  if (!validContinuousDomain(axis.scale, minimum, maximum)) {
    return invalidDomain(axis.id, 'Automatic continuous axis domain must be finite, increasing, and scale-compatible.')
  }
  return chartOK(Object.freeze({
    kind: axis.scale === 'temporal' ? 'temporal' as const : 'numeric' as const,
    minimum,
    maximum,
  }))
}

function scaleFor<ID extends StableID>(
  axis: ResolvedChartAxis<ID>,
  range: ChartRange,
): ChartResult<ChartScale> {
  if (axis.domain.kind === 'categorical') {
    return tryCreateCategoricalScale({ values: axis.domain.values, ...(axis.categories === undefined ? {} : { categories: axis.categories }) }, range)
  }
  const domain = { minimum: axis.domain.minimum, maximum: axis.domain.maximum }
  if (axis.scale === 'logarithmic') return tryCreateLogarithmicScale(domain, range)
  if (axis.scale === 'temporal') return tryCreateTemporalScale(domain, range)
  return tryCreateLinearScale(domain, range)
}

function expandSingletonDomain(
  scale: ChartScaleKind,
  value: number,
): Readonly<{ minimum: number; maximum: number }> | null {
  let minimum: number
  let maximum: number
  if (scale === 'logarithmic') {
    minimum = value / 10
    maximum = value * 10
    if (!(minimum > 0) || minimum >= value) minimum = value
    if (!Number.isFinite(maximum) || maximum <= value) maximum = value
  } else {
    minimum = value - 0.5
    maximum = value + 0.5
    if (!(minimum < value && maximum > value && Number.isFinite(minimum) && Number.isFinite(maximum))) {
      const delta = Math.max(0.5, Math.abs(value) * Number.EPSILON)
      minimum = value - delta
      maximum = value + delta
      if (!Number.isFinite(minimum) || minimum >= value) minimum = value
      if (!Number.isFinite(maximum) || maximum <= value) maximum = value
    }
    if (scale === 'temporal') {
      minimum = Math.max(minimum, -MAXIMUM_EPOCH_MILLISECONDS)
      maximum = Math.min(maximum, MAXIMUM_EPOCH_MILLISECONDS)
    }
  }
  return validContinuousDomain(scale, minimum, maximum)
    ? Object.freeze({ minimum, maximum })
    : null
}

function validContinuousDomain(scale: ChartScaleKind, minimum: number, maximum: number): boolean {
  return Number.isFinite(minimum) && Number.isFinite(maximum) && minimum < maximum
    && (scale !== 'logarithmic' || minimum > 0)
}

function invalidDomain<ID extends StableID, T>(axisID: ID, message: string): ChartResult<T> {
  return chartFail('construction', 'chart-domain-invalid', message, { axisID })
}

function invalidLayout<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-layout-invalid', message)
}

function validViewport(value: ChartViewport): boolean {
  return value !== null && typeof value === 'object'
    && finitePositive(value.width) && finitePositive(value.height)
    && (value.devicePixelRatio === undefined || finitePositive(value.devicePixelRatio))
}

function validInsets(value: ChartPlotInsets): boolean {
  return value !== null && typeof value === 'object'
    && finiteNonNegative(value.top) && finiteNonNegative(value.right)
    && finiteNonNegative(value.bottom) && finiteNonNegative(value.left)
}

function validCategory(value: unknown): value is ChartCategory {
  return typeof value === 'string' ? value.length > 0 : typeof value === 'number' && Number.isFinite(value)
}

function finitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function finiteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}
