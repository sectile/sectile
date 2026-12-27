import {
  type ChartAxisValue,
  type ChartAxisDomain,
  type ChartBarPlacement,
  type ChartBoxSummary,
  type ChartCandlestickPrices,
  type ChartLayerDefinition,
  type ChartWaterfallRole,
  type NormalizedChartAxisDefinition,
  type NormalizedChartCoordinateDefinition,
  tryNormalizeChartCoordinate,
  tryResolveChartIdentity,
  tryResolveChartBoxSummary,
  tryResolveChartValue,
  tryValidateChartLayerCoordinate,
} from '../../contract.js'
import type { ChartResult } from '../../result.js'
import type { ChartScaleKind } from '../../scale.js'
import type { ChartAxisObservations, ResolvedChartAxis } from '../layout/layout.contracts.js'
import { tryResolveChartAxes } from '../layout/plot.js'
import type { ChartDatumColumns, ChartLayer, ChartLimits, ChartProfile } from '../model/model.contracts.js'
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from '../model/model.limits.js'
import { tryCommitChartDefinitionModel } from '../model/model.state.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartBarBodies, ChartDefinition, ChartDefinitionState, ResolvedChartLayer } from './definition.contracts.js'
import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { planBarLayers, resolveBarBodies, type PlannedBarLayer } from './bar-planner.js'

interface PendingDatum<ID extends StableID> {
  readonly id: ID
  readonly x?: ChartAxisValue
  readonly y?: ChartAxisValue
  readonly value?: number
  readonly innerRadius?: number
  readonly outerRadius?: number
  readonly end?: number
  readonly start?: number
  readonly role?: ChartWaterfallRole
  readonly delta?: number
  readonly upper?: number
  readonly summary?: ChartBoxSummary
  readonly prices?: ChartCandlestickPrices
  readonly size?: number
}

interface PendingLayer<ID extends StableID> {
  readonly definition: ChartLayerDefinition<unknown, ID>
  readonly datums: readonly PendingDatum<ID>[]
}

interface PreparedDefinitionLayer<Datum, ID extends StableID> {
  readonly definition: ChartLayerDefinition<Datum, ID>
  readonly data: readonly Datum[]
  readonly size: number
}

interface AxisContributions {
  readonly categories: Set<ChartAxisValue> | null
  readonly heatmapValues: Set<number> | null
  minimum: number
  maximum: number
}

export function createChartDefinition<Datum, ID extends StableID>(
  input: ChartDefinition<Datum, ID>,
  limits: ChartLimits = {},
): ChartDefinitionState<ID> {
  return unwrap(tryCreateChartDefinition(input, limits))
}

export function tryCreateChartDefinition<Datum, ID extends StableID>(
  input: ChartDefinition<Datum, ID>,
  limits: ChartLimits = {},
): ChartResult<ChartDefinitionState<ID>> {
  return prepareChartDefinition(input, limits)
}

function prepareChartDefinition<Datum, ID extends StableID>(
  input: ChartDefinition<Datum, ID>,
  limits: ChartLimits,
  previous?: ChartDefinitionState<ID>,
): ChartResult<ChartDefinitionState<ID>> {
  if (input === null || typeof input !== 'object') {
    return invalidDefinition('Chart definition requires one coordinate and a layer array.')
  }
  const sourceLayers = input.layers
  if (!Array.isArray(sourceLayers)) {
    return invalidDefinition('Chart definition requires one coordinate and a layer array.')
  }
  const normalizedLimits = tryNormalizeChartLimits(limits, DEFAULT_CHART_LIMITS)
  if (!normalizedLimits.ok) return normalizedLimits
  const preflight = preflightDefinitionLayers(sourceLayers, normalizedLimits.value)
  if (!preflight.ok) return preflight
  const normalizedCoordinate = tryNormalizeChartCoordinate(input.coordinate, normalizedLimits.value)
  if (!normalizedCoordinate.ok) return normalizedCoordinate
  const coordinate = normalizedCoordinate.value as NormalizedChartCoordinateDefinition<unknown, ID>
  const axisDefinitions = new Map<ID, NormalizedChartAxisDefinition<unknown, ID>>()
  const contributions = new Map<ID, AxisContributions>()
  if (coordinate.kind === 'cartesian') for (const axis of coordinate.axes) {
    axisDefinitions.set(axis.id, axis)
    contributions.set(axis.id, {
      categories: axis.scale === 'categorical' ? new Set() : null,
      heatmapValues: axis.domain === 'auto' && axis.scale !== 'categorical' ? new Set() : null,
      minimum: Number.POSITIVE_INFINITY,
      maximum: Number.NEGATIVE_INFINITY,
    })
  }
  const pending: PendingLayer<ID>[] = []
  let datumCount = 0
  for (const sourceLayer of preflight.value) {
    const layer = sourceLayer.definition as unknown as ChartLayerDefinition<unknown, ID>
    const compatible = tryValidateChartLayerCoordinate(coordinate, layer)
    if (!compatible.ok) return compatible
    const collected = collectLayer(
      coordinate,
      layer,
      sourceLayer.data as readonly unknown[],
      sourceLayer.size,
      axisDefinitions,
      contributions,
      normalizedLimits.value.maxIDCodeUnits,
    )
    if (!collected.ok) return collected
    pending.push(Object.freeze({ definition: layer, datums: collected.value }))
    datumCount += collected.value.length
  }
  const gaps = validateGapIdentities(pending)
  if (!gaps.ok) return gaps
  const bars = planBarLayers(pending.flatMap(({ definition, datums }) => definition.kind === 'bar' ? [{ definition, datums }] : []),
    normalizedLimits.value.maxIDCodeUnits, (axis, value) => {
      const contributors = contributions.get(axis)
      if (contributors !== undefined) observe(contributors, value)
    })
  if (!bars.ok) return bars
  const axesResult = coordinate.kind === 'cartesian'
    ? tryResolveChartAxes(
      coordinate,
      [...contributions].map(([axisID, values]): ChartAxisObservations<ID> => ({ axisID, values: contributionValues(values) })),
    )
    : chartOK(Object.freeze([]) as readonly ResolvedChartAxis<ID>[])
  if (!axesResult.ok) return axesResult
  const expanded = expandHeatmapAutoDomains(contributions, axesResult.value)
  if (!expanded.ok) return expanded
  const axes = expanded.value
  const axisMap = new Map(axes.map((axis) => [axis.id, axis]))
  const modelLayers: ChartLayer<ID>[] = []
  const layers: ResolvedChartLayer<ID>[] = []
  const semanticColumns = new Map<ID, ChartDatumColumns>()
  for (const layer of pending) {
    const compiled = compileLayer(layer, axisMap, bars.value.get(layer.definition.id))
    if (!compiled.ok) return compiled
    modelLayers.push(compiled.value.model)
    layers.push(compiled.value.layer)
    semanticColumns.set(layer.definition.id, datumColumns(layer, axisMap))
  }
  const modelResult = tryCommitChartDefinitionModel({ layers: Object.freeze(modelLayers) }, normalizedLimits.value, semanticColumns, previous?.model)
  if (!modelResult.ok) return modelResult
  const model = modelResult.value
  const next = Object.freeze({
    coordinate,
    axes,
    layers: Object.freeze(layers),
    model,
    diagnostics: Object.freeze({ resolvedAxes: axes.length, resolvedLayers: layers.length, resolvedDatums: datumCount }),
  })
  return chartOK(previous !== undefined && model === previous.model && sameDefinitionMetadata(previous, next) ? previous : next)
}

function contributionValues(contributions: AxisContributions): readonly ChartAxisValue[] {
  if (contributions.categories !== null) return [...contributions.categories]
  return contributions.minimum === Number.POSITIVE_INFINITY ? [] : [contributions.minimum, contributions.maximum]
}

function validateGapIdentities<ID extends StableID>(layers: readonly PendingLayer<ID>[]): ChartResult<void> {
  const gaps = new Set<ID>()
  for (const layer of layers) {
    if (!allowsGap(layer.definition)) continue
    for (const datum of layer.datums) {
      if (datum.y !== undefined) continue
      if (gaps.has(datum.id)) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: datum.id })
      gaps.add(datum.id)
    }
  }
  if (gaps.size === 0) return chartOK(undefined)
  for (const layer of layers) for (const datum of layer.datums) {
    if (gaps.has(datum.id) && (!allowsGap(layer.definition) || datum.y !== undefined)) {
      return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: datum.id })
    }
  }
  return chartOK(undefined)
}

function allowsGap<ID extends StableID>(layer: ChartLayerDefinition<unknown, ID>): boolean {
  return layer.kind === 'band' || (layer.kind === 'line' && layer.missing === 'break')
}

function observe(contributions: AxisContributions, value: ChartAxisValue, heatmap = false): void {
  if (contributions.categories !== null) contributions.categories.add(value)
  else {
    const number = value as number
    contributions.minimum = Math.min(contributions.minimum, number)
    contributions.maximum = Math.max(contributions.maximum, number)
    if (heatmap) contributions.heatmapValues?.add(number)
  }
}

function preflightDefinitionLayers<Datum, ID extends StableID>(
  layers: readonly ChartLayerDefinition<Datum, ID>[],
  limits: Readonly<Required<ChartLimits>>,
): ChartResult<readonly PreparedDefinitionLayer<Datum, ID>[]> {
  const layerCount = layers.length
  if (layerCount > limits.maxLayers) {
    return chartFail('resource-rejection', 'chart-layer-ceiling-exceeded', 'Chart layer count exceeds its ceiling.', {
      actual: layerCount,
      ceiling: limits.maxLayers,
    })
  }
  const prepared: PreparedDefinitionLayer<Datum, ID>[] = []
  let datums = 0
  for (let index = 0; index < layerCount; index += 1) {
    const layer = layers[index]
    if (layer === undefined || layer === null || typeof layer !== 'object') {
      return invalidDefinition('Chart layer data must be an array.')
    }
    const data = layer.data
    if (!Array.isArray(data)) return invalidDefinition('Chart layer data must be an array.')
    const size = data.length
    datums += size
    if (datums > limits.maxDatums) {
      return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart datum count exceeds its ceiling.', {
        actual: datums,
        ceiling: limits.maxDatums,
      })
    }
    prepared.push({ definition: layer, data, size })
  }
  return chartOK(prepared)
}

export function replaceChartDefinition<Datum, ID extends StableID>(
  previous: ChartDefinitionState<ID>,
  input: ChartDefinition<Datum, ID>,
): ChartDefinitionState<ID> {
  return unwrap(tryReplaceChartDefinition(previous, input))
}

/** Replaces a definition within the limits its model was created with. */
export function tryReplaceChartDefinition<Datum, ID extends StableID>(
  previous: ChartDefinitionState<ID>,
  input: ChartDefinition<Datum, ID>,
): ChartResult<ChartDefinitionState<ID>> {
  return prepareChartDefinition(input, previous.model.limits, previous)
}

function collectLayer<ID extends StableID>(
  coordinate: NormalizedChartCoordinateDefinition<unknown, ID>,
  layer: ChartLayerDefinition<unknown, ID>,
  data: readonly unknown[],
  size: number,
  axes: ReadonlyMap<ID, NormalizedChartAxisDefinition<unknown, ID>>,
  observations: ReadonlyMap<ID, AxisContributions>,
  maxIDCodeUnits: number,
): ChartResult<readonly PendingDatum<ID>[]> {
  const output: PendingDatum<ID>[] = []
  const getID = layer.getID
  if (coordinate.kind === 'radial') {
    if (layer.kind !== 'pie' && layer.kind !== 'donut') return invalidDefinition('Radial coordinates accept only pie and donut layers.')
    const innerRadius = layer.kind === 'pie' ? 0 : layer.innerRadius ?? 0.5
    const outerRadius = layer.kind === 'pie' ? 1 : layer.outerRadius ?? 1
    if (!finiteNonNegative(innerRadius) || !finitePositive(outerRadius) || innerRadius >= outerRadius || outerRadius > 1) {
      return invalidDefinition('Pie and donut radii must be finite, normalized, and increasing.')
    }
    const { getValue, valueField } = layer
    const valueSource = { ...(getValue === undefined ? {} : { getValue }), ...(valueField === undefined ? {} : { field: valueField }),
      canonicalField: 'value', kind: 'numeric' } as const
    let total = 0
    for (let index = 0; index < size; index += 1) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const value = tryResolveChartValue(datum, valueSource)
      if (!value.ok) return value
      if (typeof value.value !== 'number' || value.value < 0) return invalidDefinition('Pie and donut values must be finite and non-negative.')
      total += value.value
      if (!Number.isFinite(total)) return invalidDefinition('Pie and donut totals must be finite.')
      output.push(Object.freeze({ id: id.value, value: value.value, innerRadius, outerRadius }))
    }
    return chartOK(Object.freeze(output))
  }
  if (layer.kind === 'pie' || layer.kind === 'donut') return invalidDefinition('Cartesian coordinates do not accept radial layers.')
  const { kind } = layer
  const xAxis = axes.get(layer.xAxis)
  const yAxis = axes.get(layer.yAxis)
  const xValues = observations.get(layer.xAxis)
  const yValues = observations.get(layer.yAxis)
  if (xAxis === undefined || yAxis === undefined || xValues === undefined || yValues === undefined) {
    return invalidDefinition('Chart layer axes must resolve before data access.')
  }
  if (kind === 'interval') {
    if (xAxis.scale !== 'temporal' || yAxis.scale !== 'categorical') {
      return invalidDefinition('Intervals require a temporal X axis and a categorical lane axis.')
    }
    const { getStart, getEnd, getLane } = layer
    const startSource = { ...(getStart === undefined ? { field: 'start' } : { getValue: getStart }), canonicalField: 'x', kind: 'temporal' } as const
    const endSource = { ...(getEnd === undefined ? { field: 'end' } : { getValue: getEnd }), canonicalField: 'x', kind: 'temporal' } as const
    const laneSource = { ...(getLane === undefined ? {} : { getValue: getLane }),
      ...(getLane !== undefined ? {} : { field: yAxis.field ?? 'lane' }), canonicalField: 'y', kind: axisValueKind(yAxis) } as const
    for (let index = 0; index < size; index += 1) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const start = tryResolveChartValue(datum, startSource)
      if (!start.ok) return start
      const end = tryResolveChartValue(datum, endSource)
      if (!end.ok) return end
      const lane = tryResolveChartValue(datum, laneSource)
      if (!lane.ok) return lane
      if ((start.value as number) > (end.value as number)) return invalidDefinition('Interval end must be at or after its start.')
      observe(xValues, start.value)
      observe(xValues, end.value)
      observe(yValues, lane.value)
      output.push(Object.freeze({ id: id.value, x: start.value, y: lane.value, end: end.value as number }))
    }
    return chartOK(Object.freeze(output))
  }
  if (kind === 'waterfall') {
    if (xAxis.scale !== 'categorical' || yAxis.scale !== 'linear') {
      return invalidDefinition('Waterfalls require a categorical X axis and a linear Y axis.')
    }
    const { getCategory, getRole, getDelta, openingValue } = layer
    if (typeof openingValue !== 'number' || !Number.isFinite(openingValue)) return invalidDefinition('Waterfall opening value must be finite.')
    const readCategory = getCategory ?? xAxis.getValue
    const categorySource = { ...(readCategory === undefined ? { field: xAxis.field ?? 'category' } : { getValue: readCategory }),
      canonicalField: 'x', kind: axisValueKind(xAxis) } as const
    const roleSource = { ...(getRole === undefined ? { field: 'role' } : { getValue: getRole }), canonicalField: 'value', kind: 'categorical' } as const
    const deltaSource = { ...(getDelta === undefined ? { field: 'delta' } : { getValue: getDelta }), canonicalField: 'value', kind: 'numeric' } as const
    const seen = new Set<ChartAxisValue>()
    let priorSlot = -1
    let balance = openingValue
    for (let index = 0; index < size; index += 1) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const category = tryResolveChartValue(datum, categorySource)
      if (!category.ok) return category
      if (seen.has(category.value)) return invalidDefinition('A waterfall requires one datum per category.')
      seen.add(category.value)
      if (xAxis.domain !== 'auto') {
        const slot = categorySlot(category.value, xAxis)
        if (slot === null || slot <= priorSlot) return invalidDefinition('Waterfall category order must follow its declared X axis.')
        priorSlot = slot
      }
      const resolvedRole = tryResolveChartValue(datum, roleSource)
      if (!resolvedRole.ok) return resolvedRole
      const role = resolvedRole.value
      if (role !== 'change' && role !== 'subtotal' && role !== 'total') return invalidDefinition('Waterfall role must be change, subtotal, or total.')
      const start = role === 'change' ? balance : 0
      let delta: number | undefined
      if (role === 'change') {
        const resolved = tryResolveChartValue(datum, deltaSource)
        if (!resolved.ok) return resolved
        delta = resolved.value as number
        balance += delta
        if (!Number.isFinite(balance)) return invalidDefinition('Waterfall balances must be finite.')
      }
      observe(xValues, category.value)
      observe(yValues, start)
      observe(yValues, balance)
      output.push(Object.freeze({ id: id.value, x: category.value, y: balance, start, end: balance, role,
        ...(delta === undefined ? {} : { delta }) }))
    }
    return chartOK(Object.freeze(output))
  }
  if (kind === 'band') {
    if ((xAxis.scale !== 'linear' && xAxis.scale !== 'logarithmic' && xAxis.scale !== 'temporal') || yAxis.scale !== 'linear') {
      return invalidDefinition('Bands require a continuous X axis and a linear Y axis.')
    }
    const { getLower, getUpper } = layer
    const xSource = axisValueSource(layer.getX, xAxis, 'x')
    const lowerSource = { ...(getLower === undefined ? { field: 'lower' } : { getValue: getLower }), canonicalField: 'y', kind: 'numeric' } as const
    const upperSource = { ...(getUpper === undefined ? { field: 'upper' } : { getValue: getUpper }), canonicalField: 'y', kind: 'numeric' } as const
    for (let index = 0; index < size; index++) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const x = tryResolveChartValue(datum, xSource)
      if (!x.ok) return x
      const lower = tryResolveChartValue(datum, lowerSource, true)
      if (!lower.ok) return lower
      const upper = tryResolveChartValue(datum, upperSource, true)
      if (!upper.ok) return upper
      observe(xValues, x.value)
      if (lower.value === null || upper.value === null) {
        output.push(Object.freeze({ id: id.value, x: x.value }))
      } else {
        if ((lower.value as number) > (upper.value as number)) return invalidDefinition('Band lower values must not exceed their upper values.')
        observe(yValues, lower.value)
        observe(yValues, upper.value)
        output.push(Object.freeze({ id: id.value, x: x.value, y: lower.value, upper: upper.value as number }))
      }
    }
    return chartOK(Object.freeze(output))
  }
  if (kind === 'box') {
    if (xAxis.scale !== 'categorical' || yAxis.scale !== 'linear') {
      return invalidDefinition('Boxes require a categorical X axis and a linear Y axis.')
    }
    const { getX, getSummary } = layer
    const source = axisValueSource(getX, xAxis, 'x')
    const categories = new Set<ChartAxisValue>()
    for (let index = 0; index < size; index++) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const category = tryResolveChartValue(datum, source)
      if (!category.ok) return category
      if (categories.has(category.value)) return invalidDefinition('A box layer requires one summary per category.')
      categories.add(category.value)
      const summary = tryResolveChartBoxSummary(datum, getSummary)
      if (!summary.ok) return summary
      observe(xValues, category.value)
      observe(yValues, summary.value[0])
      observe(yValues, summary.value[4])
      output.push(Object.freeze({ id: id.value, x: category.value, y: summary.value[2], summary: summary.value }))
    }
    return chartOK(Object.freeze(output))
  }
  if (kind === 'candlestick') {
    if (xAxis.scale === 'logarithmic' || yAxis.scale !== 'linear') {
      return invalidDefinition('Candlesticks require a linear, temporal or categorical X axis and a linear Y axis.')
    }
    if (!validBody(layer.body)) {
      return invalidDefinition('Candlestick body ratio must be in (0, 1] and its maximum width finite and non-negative.')
    }
    const xSource = axisValueSource(layer.getX, xAxis, 'x')
    const price = (getValue: ((datum: unknown) => number) | undefined, field: string) =>
      ({ ...(getValue === undefined ? { field } : { getValue }), canonicalField: 'y', kind: 'numeric' } as const)
    const sources = [price(layer.getOpen, 'open'), price(layer.getHigh, 'high'), price(layer.getLow, 'low'), price(layer.getClose, 'close')]
    for (let index = 0; index < size; index++) {
      const datum = data[index]
      const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
      if (!id.ok) return id
      const x = tryResolveChartValue(datum, xSource)
      if (!x.ok) return x
      const prices: number[] = []
      for (const source of sources) {
        const value = tryResolveChartValue(datum, source)
        if (!value.ok) return value
        prices.push(value.value as number)
      }
      const [open, high, low, close] = prices as [number, number, number, number]
      if (low > Math.min(open, close) || high < Math.max(open, close)) {
        return invalidDefinition('Candlestick open and close must lie between its low and high.')
      }
      observe(xValues, x.value)
      observe(yValues, low)
      observe(yValues, high)
      output.push(Object.freeze({ id: id.value, x: x.value, y: close, prices: Object.freeze([open, high, low, close] as const) }))
    }
    return chartOK(Object.freeze(output))
  }
  const { getX, getY } = layer
  if (kind === 'line' && layer.missing !== undefined && layer.missing !== 'break') {
    return invalidDefinition('Line missing values must use break mode.')
  }
  if (kind === 'line' && layer.interpolation !== undefined && layer.interpolation !== 'linear' && layer.interpolation !== 'step-after') {
    return invalidDefinition('Line interpolation must be linear or step-after.')
  }
  const allowGap = kind === 'line' && layer.missing === 'break'
  const xSource = axisValueSource(getX, xAxis, 'x')
  const ySource = axisValueSource(getY, yAxis, 'y')
  const sizing = kind === 'scatter' ? layer.size : undefined
  if (sizing !== undefined && (sizing === null || typeof sizing !== 'object' || typeof sizing.getValue !== 'function'
    || (sizing.maximumRadius !== undefined && (!finitePositive(sizing.maximumRadius) || sizing.maximumRadius > 64))
    || (sizing.domainMaximum !== undefined && !finitePositive(sizing.domainMaximum)) || (kind === 'scatter' && layer.projection === 'density'))) {
    return invalidDefinition('Scatter sizes require exact points, an accessor, a positive radius up to 64 CSS pixels and a positive optional domain maximum.')
  }
  const sizeSource = sizing === undefined ? undefined : { getValue: sizing.getValue, canonicalField: 'value', kind: 'numeric' } as const
  let valueSource
  if (kind === 'heatmap') {
    const { getValue, valueField } = layer
    valueSource = { ...(getValue === undefined ? {} : { getValue }), ...(valueField === undefined ? {} : { field: valueField }),
      canonicalField: 'value', kind: 'numeric' } as const
  }
  if (layer.kind === 'bar') {
    if (layer.orientation !== undefined && layer.orientation !== 'vertical' && layer.orientation !== 'horizontal') {
      return invalidDefinition('Bar orientation must be vertical or horizontal.')
    }
    const vertical = (layer.orientation ?? 'vertical') === 'vertical'
    if ((vertical ? xAxis.scale : yAxis.scale) !== 'categorical' || (vertical ? yAxis.scale : xAxis.scale) !== 'linear') {
      return invalidDefinition('Vertical bars require categorical X and linear Y axes; horizontal bars require linear X and categorical Y axes.')
    }
    if (!validBody(layer.body) || (layer.body?.gap !== undefined && !finiteNonNegative(layer.body.gap))) {
      return invalidDefinition('Bar body ratio must be in (0, 1], and its maximum thickness and gap finite and non-negative.')
    }
    observe(vertical ? yValues : xValues, 0)
  }
  for (let index = 0; index < size; index += 1) {
    const datum = data[index]
    const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
    if (!id.ok) return id
    const x = tryResolveChartValue(datum, xSource)
    if (!x.ok) return x
    const y = allowGap ? tryResolveChartValue(datum, ySource, true) : tryResolveChartValue(datum, ySource)
    if (!y.ok) return y
    observe(xValues, x.value, kind === 'heatmap')
    if (y.value === null) {
      output.push(Object.freeze({ id: id.value, x: x.value }))
      continue
    }
    observe(yValues, y.value, kind === 'heatmap')
    if (valueSource !== undefined) {
      const value = tryResolveChartValue(datum, valueSource)
      if (!value.ok) return value
      output.push(Object.freeze({ id: id.value, x: x.value, y: y.value, value: value.value as number }))
    } else if (sizeSource !== undefined) {
      const value = tryResolveChartValue(datum, sizeSource)
      if (!value.ok) return value
      if ((value.value as number) < 0) return invalidDefinition('Scatter size values must be non-negative.')
      output.push(Object.freeze({ id: id.value, x: x.value, y: y.value, size: value.value as number }))
    } else output.push(Object.freeze({ id: id.value, x: x.value, y: y.value }))
  }
  return chartOK(Object.freeze(output))
}

function datumColumns<ID extends StableID>(layer: PendingLayer<ID>, axes: ReadonlyMap<ID, ResolvedChartAxis<ID>>): ChartDatumColumns {
  const { kind } = layer.definition
  const datums = allowsGap(layer.definition) ? layer.datums.filter((datum) => datum.y !== undefined) : layer.datums
  if (kind === 'pie' || kind === 'donut') return { kind, value: Float64Array.from(datums, (datum) => datum.value as number) }
  const axisColumn = (axis: ID, key: 'x' | 'y'): ArrayLike<ChartAxisValue> => axes.get(axis)?.scale === 'categorical'
    ? datums.map((datum) => datum[key] as ChartAxisValue) : Float64Array.from(datums, (datum) => datum[key] as number)
  const summaries = kind === 'box' ? new Float64Array(datums.length * 5) : undefined
  if (summaries !== undefined) datums.forEach((datum, index) => { summaries.set(datum.summary as ChartBoxSummary, index * 5) })
  const prices = kind === 'candlestick' ? new Float64Array(datums.length * 4) : undefined
  if (prices !== undefined) datums.forEach((datum, index) => { prices.set(datum.prices as ChartCandlestickPrices, index * 4) })
  return {
    kind, x: axisColumn(layer.definition.xAxis, 'x'), y: axisColumn(layer.definition.yAxis, 'y'),
    ...(kind === 'heatmap' ? { value: Float64Array.from(datums, (datum) => datum.value as number) } : {}),
    ...(kind === 'interval' ? { end: Float64Array.from(datums, (datum) => datum.end as number) } : {}),
    ...(kind === 'band' ? { upper: Float64Array.from(datums, (datum) => datum.upper as number) } : {}),
    ...(summaries === undefined ? {} : { summaries }),
    ...(prices === undefined ? {} : { prices }),
    ...(kind === 'scatter' && layer.definition.size !== undefined ? { size: Float64Array.from(datums, (datum) => datum.size as number) } : {}),
    ...(kind === 'waterfall' ? {
      start: Float64Array.from(datums, (datum) => datum.start as number),
      role: datums.map((datum) => datum.role as ChartWaterfallRole),
      delta: Float64Array.from(datums, (datum) => datum.delta ?? 0),
    } : {}),
    ...(kind === 'bar' ? { valueAxis: layer.definition.orientation === 'horizontal' ? 'x' : 'y' } : {}),
  }
}

function axisValueSource<ID extends StableID>(
  layerAccessor: ((datum: unknown) => unknown) | undefined,
  axis: NormalizedChartAxisDefinition<unknown, ID>,
  canonicalField: 'x' | 'y',
) {
  const getValue = layerAccessor ?? axis.getValue
  return {
    ...(getValue === undefined ? {} : { getValue: getValue as (datum: unknown) => ChartAxisValue }),
    ...(getValue !== undefined || axis.field === undefined ? {} : { field: axis.field }),
    canonicalField,
    kind: axisValueKind(axis),
  } as const
}

function axisValueKind<ID extends StableID>(axis: NormalizedChartAxisDefinition<unknown, ID>): 'numeric' | 'temporal' | 'categorical' {
  if (axis.scale === 'temporal' || axis.categories === 'temporal') return 'temporal'
  return axis.scale === 'categorical' ? 'categorical' : 'numeric'
}

function compileLayer<ID extends StableID>(
  pending: PendingLayer<ID>,
  axes: ReadonlyMap<ID, ResolvedChartAxis<ID>>,
  barPlan?: PlannedBarLayer,
): ChartResult<{ readonly model: ChartLayer<ID>; readonly layer: ResolvedChartLayer<ID> }> {
  const definition = pending.definition
  if (definition.kind === 'pie' || definition.kind === 'donut') {
    const data = pending.datums.map((datum) => Object.freeze({
      id: datum.id,
      value: datum.value as number,
      innerRadius: datum.innerRadius as number,
      outerRadius: datum.outerRadius as number,
    }))
    return chartOK({
      model: Object.freeze({ id: definition.id, profile: 'radial-segment', data: Object.freeze(data) }),
      layer: resolvedLayer(definition, 'radial-segment', 'exact'),
    })
  }
  const xAxis = axes.get(definition.xAxis)
  const yAxis = axes.get(definition.yAxis)
  if (xAxis === undefined || yAxis === undefined) return invalidDefinition('Resolved Chart axes are missing.')
  if (definition.kind === 'bar') return compileBar(pending, xAxis, yAxis, barPlan)
  if (definition.kind === 'interval') return compileCategoricalRanges(pending, yAxis, false, (datum) => [datum.x as number, datum.end as number])
  if (definition.kind === 'waterfall') return compileCategoricalRanges(pending, xAxis, true, (datum) => [datum.start as number, datum.end as number])
  if (definition.kind === 'box') return compileCategoricalRanges(pending, xAxis, true, (datum) => [datum.summary?.[0] as number, datum.summary?.[4] as number])
  if (definition.kind === 'candlestick') {
    // A zero-width segment from low to high selects each candle by its X and price range.
    const data = pending.datums.map((datum) => {
      const x = geometryValue(datum.x as ChartAxisValue, xAxis)
      const [, high, low] = datum.prices as ChartCandlestickPrices
      return Object.freeze({ id: datum.id, x1: x, y1: low, x2: x, y2: high })
    })
    if (data.some((datum) => datum.x1 === null)) return invalidDefinition('Candlestick X values must be finite.')
    let spacing = Number.POSITIVE_INFINITY
    for (let index = 1; index < data.length; index++) {
      spacing = Math.min(spacing, (data[index]?.x1 as number) - (data[index - 1]?.x1 as number))
    }
    if (spacing <= 0) return invalidDefinition('Candlestick X values must increase.')
    // Every category has a slot of its own, whether or not candles stand in the ones beside it.
    if (xAxis.scale === 'categorical') spacing = 1
    const candlestickBody = Object.freeze({ ratio: definition.body?.ratio ?? 0.64, maximum: definition.body?.maximum ?? 14, spacing })
    return chartOK({
      model: Object.freeze({ id: definition.id, profile: 'cartesian-segment', data: Object.freeze(data) }) as ChartLayer<ID>,
      layer: Object.freeze({ ...resolvedLayer(definition, 'cartesian-segment', 'exact'), candlestickBody }),
    })
  }
  if (definition.kind === 'heatmap') return compileHeatmap(pending, xAxis, yAxis)
  if (definition.kind === 'band' || (definition.kind === 'line' && (definition.missing === 'break' || definition.interpolation === 'step-after'))) {
    return compileLineRuns(pending, xAxis, yAxis)
  }
  const data = pending.datums.map((datum) => Object.freeze({
    id: datum.id,
    x: geometryValue(datum.x as ChartAxisValue, xAxis),
    y: geometryValue(datum.y as ChartAxisValue, yAxis),
  }))
  if (data.some((datum) => datum.x === null || datum.y === null)) return invalidDefinition('Chart values fall outside a declared categorical domain.')
  const profile = definition.kind === 'line' ? 'ordered-series' as const : 'point' as const
  const base = resolvedLayer(definition, profile, definition.kind === 'scatter' && definition.projection === 'density' ? 'density' : 'exact')
  let sizing: ResolvedChartLayer<ID>['sizing']
  if (definition.kind === 'scatter' && definition.size !== undefined) {
    let largest = 0
    for (const datum of pending.datums) largest = Math.max(largest, datum.size as number)
    const maximumRadius = definition.size.maximumRadius ?? 24
    const domainMaximum = definition.size.domainMaximum ?? largest
    sizing = Object.freeze({ maximumRadius, domainMaximum,
      largestRadius: domainMaximum === 0 ? 0 : maximumRadius * Math.sqrt(Math.min(1, largest / domainMaximum)) })
  }
  return chartOK({
    model: Object.freeze({ id: definition.id, profile, data: Object.freeze(data) }) as ChartLayer<ID>,
    layer: sizing === undefined ? base : Object.freeze({ ...base, sizing }),
  })
}

function compileLineRuns<ID extends StableID>(
  pending: PendingLayer<ID>, xAxis: ResolvedChartAxis<ID>, yAxis: ResolvedChartAxis<ID>,
): ChartResult<{ readonly model: ChartLayer<ID>; readonly layer: ResolvedChartLayer<ID> }> {
  const data: Array<{ readonly id: ID; readonly x: number; readonly y: number }> = []
  const offsets = [0]
  let previous = Number.NEGATIVE_INFINITY
  let active = false
  for (const datum of pending.datums) {
    const x = geometryValue(datum.x as ChartAxisValue, xAxis)
    if (x === null || x < previous) return invalidDefinition('Line observations and gaps must have nondecreasing X coordinates.')
    if (datum.y === undefined) {
      if (offsets.at(-1) !== data.length) offsets.push(data.length)
      previous = x
      active = false
      continue
    }
    if (pending.definition.kind === 'band' && active && x === previous) return invalidDefinition('Band knots must have distinct X positions within a run.')
    previous = x
    active = true
    const y = geometryValue(datum.y, yAxis)
    if (y === null) return invalidDefinition('Line values fall outside their declared category domain.')
    data.push(Object.freeze({ id: datum.id, x, y }))
  }
  if (offsets.at(-1) !== data.length) offsets.push(data.length)
  return chartOK({ model: Object.freeze({ id: pending.definition.id, profile: 'ordered-series', data: Object.freeze(data) }),
    layer: Object.freeze({ ...resolvedLayer(pending.definition, 'ordered-series', 'exact'), lineRuns: Uint32Array.from(offsets) }) })
}

function compileBar<ID extends StableID>(
  pending: PendingLayer<ID>,
  xAxis: ResolvedChartAxis<ID>,
  yAxis: ResolvedChartAxis<ID>,
  plan?: PlannedBarLayer,
): ChartResult<{ readonly model: ChartLayer<ID>; readonly layer: ResolvedChartLayer<ID> }> {
  const definition = pending.definition
  if (definition.kind !== 'bar') return invalidDefinition('Bar compilation requires a bar layer.')
  const vertical = (definition.orientation ?? 'vertical') === 'vertical'
  const categoryAxis = vertical ? xAxis : yAxis
  return compileCategoricalRanges(pending, categoryAxis, vertical, (datum, index) => [
    plan?.endpoints?.[index * 2] ?? 0, plan?.endpoints?.[index * 2 + 1] ?? (vertical ? datum.y as number : datum.x as number),
  ], plan)
}

function compileCategoricalRanges<ID extends StableID>(
  pending: PendingLayer<ID>,
  categoryAxis: ResolvedChartAxis<ID>,
  vertical: boolean,
  endpoints: (datum: PendingDatum<ID>, index: number) => readonly [start: number, end: number],
  plan?: PlannedBarLayer,
): ChartResult<{ readonly model: ChartLayer<ID>; readonly layer: ResolvedChartLayer<ID> }> {
  const { definition } = pending
  const count = plan?.cohort.slotCount ?? 1
  const data = pending.datums.map((datum, index) => {
    const category = vertical ? datum.x as ChartAxisValue : datum.y as ChartAxisValue
    const categoryPosition = categorySlot(category, categoryAxis)
    const slot = plan?.slot ?? 0
    const startSlot = categoryPosition === null ? null : categoryPosition + slot / count
    const endSlot = categoryPosition === null ? null : categoryPosition + (slot + 1) / count
    const [start, end] = endpoints(datum, index)
    return vertical
      ? Object.freeze({ id: datum.id, x1: startSlot, y1: start, x2: endSlot, y2: end })
      : Object.freeze({ id: datum.id, x1: start, y1: startSlot, x2: end, y2: endSlot })
  })
  if (data.some((datum) => datum.x1 === null || datum.y1 === null || datum.x2 === null || datum.y2 === null)) {
    return invalidDefinition('Range categories fall outside their declared domain.')
  }
  const layer = resolvedLayer(definition, 'cartesian-segment', 'exact')
  const barBodies = definition.kind === 'bar' ? resolveBarBodies(definition.body, plan) : undefined
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'cartesian-segment', data: Object.freeze(data) }) as ChartLayer<ID>,
    layer: plan === undefined && barBodies === undefined ? layer : Object.freeze({
      ...layer,
      ...(plan === undefined ? {} : { barSlot: Object.freeze({ index: plan.slot, count }) }),
      ...(barBodies === undefined ? {} : { barBodies }),
    }),
  })
}

function compileHeatmap<ID extends StableID>(
  pending: PendingLayer<ID>,
  xAxis: ResolvedChartAxis<ID>,
  yAxis: ResolvedChartAxis<ID>,
): ChartResult<{ readonly model: ChartLayer<ID>; readonly layer: ResolvedChartLayer<ID> }> {
  const definition = pending.definition
  if (definition.kind !== 'heatmap') return invalidDefinition('Heatmap compilation requires a heatmap layer.')
  const xValues = heatmapSlots(pending.datums.map((datum) => datum.x as ChartAxisValue), xAxis)
  const yValues = heatmapSlots(pending.datums.map((datum) => datum.y as ChartAxisValue), yAxis)
  if (!xValues.edges.every(Number.isFinite) || !yValues.edges.every(Number.isFinite)) {
    return invalidDefinition('Heatmap cell edges must be finite.')
  }
  const xSlots = new Map<ChartAxisValue, number>(xValues.values.map((value, index) => [value, index]))
  const ySlots = new Map<ChartAxisValue, number>(yValues.values.map((value, index) => [value, index]))
  const data = pending.datums.map((datum) => Object.freeze({
    id: datum.id,
    column: xSlots.get(datum.x as ChartAxisValue) as number,
    row: ySlots.get(datum.y as ChartAxisValue) as number,
    value: datum.value as number,
  }))
  const aggregate = typeof definition.projection === 'object' && definition.projection.kind === 'aggregate'
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'grid-cell', data: Object.freeze(data) }),
    layer: Object.freeze({
      ...resolvedLayer(definition, 'grid-cell', aggregate ? 'heatmap-aggregate' : 'exact'),
      ...(aggregate ? { reduction: definition.projection.reduction } : {}),
      heatmap: Object.freeze({ xEdges: xValues.edges, yEdges: yValues.edges }),
    }),
  })
}

function heatmapSlots<ID extends StableID>(
  observed: readonly ChartAxisValue[],
  axis: ResolvedChartAxis<ID>,
): { readonly values: readonly ChartAxisValue[]; readonly edges: Float64Array } {
  const values = axis.domain.kind === 'categorical'
    ? axis.domain.values
    : [...new Set(observed as readonly number[])].sort((left, right) => left - right)
  if (axis.domain.kind === 'categorical') {
    return { values, edges: Float64Array.from({ length: values.length + 1 }, (_, index) => index) }
  }
  const numeric = values as readonly number[]
  return { values, edges: cellEdges(numeric, axis.scale) }
}

function expandHeatmapAutoDomains<ID extends StableID>(
  contributions: ReadonlyMap<ID, AxisContributions>,
  axes: readonly ResolvedChartAxis<ID>[],
): ChartResult<readonly ResolvedChartAxis<ID>[]> {
  const expanded: ResolvedChartAxis<ID>[] = []
  for (const axis of axes) {
    const values = contributions.get(axis.id)?.heatmapValues
    if (values === undefined || values === null || values.size === 0 || axis.domain.kind === 'categorical') {
      expanded.push(axis)
      continue
    }
    const unique = [...values].sort((left, right) => left - right)
    const edges = cellEdges(unique, axis.scale)
    if (!edges.every(Number.isFinite)) return invalidDefinition('Heatmap automatic domain requires finite edges.')
    expanded.push(Object.freeze({
      ...axis,
      domain: Object.freeze({
        kind: axis.scale === 'temporal' ? 'temporal' as const : 'numeric' as const,
        minimum: Math.min(axis.domain.minimum, edges[0] as number),
        maximum: Math.max(axis.domain.maximum, edges[edges.length - 1] as number),
      }),
    }))
  }
  return chartOK(Object.freeze(expanded))
}

/** The edges between cells lie halfway between their values as the axis draws them. */
function cellEdges(values: readonly number[], scale: ChartScaleKind): Float64Array {
  if (scale !== 'logarithmic') return numericEdges(values)
  // A value alone fills the decade on each side, as its axis does. Edges past the range of numbers stay at the value.
  if (values.length === 1) return Float64Array.of(values[0]! / 10 || values[0]!, Math.min(values[0]! * 10, Number.MAX_VALUE))
  const exponents = numericEdges(values.map((value) => Math.log10(value)))
  return exponents.map((exponent, index) => {
    const edge = 10 ** exponent
    return edge > 0 && Number.isFinite(edge) ? edge : values[Math.min(index, values.length - 1)] as number
  })
}

function numericEdges(values: readonly number[]): Float64Array {
  const edges = new Float64Array(values.length + 1)
  if (values.length === 1) { edges[0] = (values[0] as number) - 0.5; edges[1] = (values[0] as number) + 0.5 }
  else if (values.length > 1) {
    edges[0] = (values[0] as number) - ((values[1] as number) - (values[0] as number)) / 2
    for (let index = 1; index < values.length; index += 1) {
      const left = values[index - 1] as number
      const right = values[index] as number
      const sum = left + right
      edges[index] = Number.isFinite(sum) ? sum / 2 : left / 2 + right / 2
    }
    edges[values.length] = (values.at(-1) as number) + ((values.at(-1) as number) - (values.at(-2) as number)) / 2
  }
  return edges
}

function resolvedLayer<ID extends StableID>(
  definition: ChartLayerDefinition<unknown, ID>,
  profile: ChartProfile,
  projection: ResolvedChartLayer<ID>['projection'],
): ResolvedChartLayer<ID> {
  const cartesian = definition.kind !== 'pie' && definition.kind !== 'donut'
  return Object.freeze({
    id: definition.id,
    kind: definition.kind,
    profile,
    ...(definition.label === undefined ? {} : { label: definition.label }),
    ...(cartesian ? { xAxis: definition.xAxis, yAxis: definition.yAxis } : {}),
    ...(definition.kind === 'line' && definition.interpolation === 'step-after' ? { interpolation: 'step-after' as const } : {}),
    ...(definition.kind === 'bar' && definition.placement !== undefined
      ? { barPlacement: definition.placement === 'grouped' ? 'grouped' as const : Object.freeze({ stack: definition.placement.stack }) } : {}),
    projection,
  })
}

function geometryValue<ID extends StableID>(value: ChartAxisValue, axis: ResolvedChartAxis<ID>): number | null {
  if (axis.domain.kind !== 'categorical') return typeof value === 'number' ? value : null
  const slot = categorySlot(value, axis)
  return slot === null ? null : slot + 0.5
}

function categorySlot(value: ChartAxisValue, axis: { readonly domain: ChartAxisDomain }): number | null {
  if (axis.domain === 'auto' || axis.domain.kind !== 'categorical') return null
  let slots = categoricalSlots.get(axis.domain)
  if (slots === undefined) {
    slots = new Map(axis.domain.values.map((category, index) => [category, index]))
    categoricalSlots.set(axis.domain, slots)
  }
  return slots.get(value) ?? null
}

const categoricalSlots = new WeakMap<object, ReadonlyMap<ChartAxisValue, number>>()

function invalidDefinition<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-definition-invalid', message)
}

function sameDefinitionMetadata<ID extends StableID>(
  left: ChartDefinitionState<ID>,
  right: ChartDefinitionState<ID>,
): boolean {
  if (left.coordinate.kind !== right.coordinate.kind || left.axes.length !== right.axes.length || left.layers.length !== right.layers.length) return false
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index] as ResolvedChartAxis<ID>
    const b = right.axes[index] as ResolvedChartAxis<ID>
    if (a.id !== b.id || a.orientation !== b.orientation || a.side !== b.side || a.scale !== b.scale || a.ticks !== b.ticks
      || a.categories !== b.categories || a.label !== b.label || a.unit !== b.unit || !sameAxisDomain(a.domain, b.domain)) return false
  }
  for (let index = 0; index < left.layers.length; index += 1) {
    const a = left.layers[index] as ResolvedChartLayer<ID>
    const b = right.layers[index] as ResolvedChartLayer<ID>
    if (a.id !== b.id || a.kind !== b.kind || a.profile !== b.profile || a.label !== b.label
      || a.xAxis !== b.xAxis || a.yAxis !== b.yAxis || a.projection !== b.projection || a.reduction !== b.reduction
      || !sameBarPlacement(a.barPlacement, b.barPlacement)
      || a.barSlot?.index !== b.barSlot?.index || a.barSlot?.count !== b.barSlot?.count
      || !sameBarBodies(a.barBodies, b.barBodies) || !sameBody(a.candlestickBody, b.candlestickBody)
      || a.candlestickBody?.spacing !== b.candlestickBody?.spacing
      || !sameNumbers(a.lineRuns, b.lineRuns)
      || a.interpolation !== b.interpolation
      || a.sizing?.maximumRadius !== b.sizing?.maximumRadius || a.sizing?.domainMaximum !== b.sizing?.domainMaximum
      || !sameNumbers(a.heatmap?.xEdges, b.heatmap?.xEdges) || !sameNumbers(a.heatmap?.yEdges, b.heatmap?.yEdges)) return false
  }
  return true
}

function sameBarPlacement(left?: ChartBarPlacement, right?: ChartBarPlacement): boolean {
  return left === right || (typeof left === 'object' && typeof right === 'object' && left.stack === right.stack)
}

function sameBarBodies(left?: ChartBarBodies, right?: ChartBarBodies): boolean {
  return left === right || (left !== undefined && right !== undefined && left.gap === right.gap
    && left.slots.length === right.slots.length && left.slots.every((body, slot) => sameBody(body, right.slots[slot])))
}

function sameBody(left?: ChartBarBodies['slots'][number], right?: ChartBarBodies['slots'][number]): boolean {
  return left === right || (left?.ratio === right?.ratio && left?.maximum === right?.maximum)
}

function sameAxisDomain(left: ResolvedChartAxis['domain'], right: ResolvedChartAxis['domain']): boolean {
  if (left.kind !== right.kind) return false
  if (left.kind === 'categorical' && right.kind === 'categorical') {
    return left.values.length === right.values.length && left.values.every((value, index) => value === right.values[index])
  }
  return left.kind !== 'categorical' && right.kind !== 'categorical'
    && left.minimum === right.minimum && left.maximum === right.maximum
}

function sameNumbers(left: ArrayLike<number> | undefined, right: ArrayLike<number> | undefined): boolean {
  if (left === right) return true
  if (left === undefined || right === undefined || left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) if (!Object.is(left[index], right[index])) return false
  return true
}

function validBody(body: { readonly ratio?: number; readonly maximum?: number } | undefined): boolean {
  return body === undefined || (body !== null && typeof body === 'object'
    && (body.ratio === undefined || (finitePositive(body.ratio) && body.ratio <= 1))
    && (body.maximum === undefined || finiteNonNegative(body.maximum)))
}

function finiteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function finitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}
