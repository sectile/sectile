import type { StableID } from '@sectile/core'
import {
  type ChartAxisValue,
  type ChartLayerDefinition,
  type NormalizedChartAxisDefinition,
  type NormalizedChartCoordinateDefinition,
  tryNormalizeChartCoordinate,
  tryValidateChartLayerCoordinate,
} from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartAxisObservations, ResolvedChartAxis } from '../layout/layout.contracts.js'
import { tryResolveChartAxes } from '../layout/plot.js'
import type { ChartDatumColumns, ChartLayer, ChartLayerKind, ChartLimits } from '../model/model.contracts.js'
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from '../model/model.limits.js'
import { tryCommitChartDefinitionModel } from '../model/model.state.js'
import type { PlannedBarLayer } from './bar-planner.js'
import type { ChartDefinition, ChartDefinitionState, ResolvedChartLayer } from './definition.contracts.js'
import {
  type AxisContributions, type ChartLayerAxisSource, type ChartLayerRules, type ChartLayerRuleSet, invalidDefinition, observe, type PendingLayer,
  type ResolvedLayerAxes,
} from './layer-rules.js'

interface PreparedDefinitionLayer<Datum, ID extends StableID> {
  readonly definition: ChartLayerDefinition<Datum, ID>
  readonly data: readonly Datum[]
  readonly size: number
}

/** Resolves a definition whose layers are of the kinds that `kinds` has rules for. */
export function resolveChartDefinition<Datum, ID extends StableID>(
  kinds: ChartLayerRuleSet,
  input: ChartDefinition<Datum, ID>,
  { limits, previous }: { readonly limits: ChartLimits; readonly previous?: ChartDefinitionState<ID> },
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
  const { maxIDCodeUnits } = normalizedLimits.value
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
      minimum: Number.POSITIVE_INFINITY,
      maximum: Number.NEGATIVE_INFINITY,
    })
  }
  const pending: PendingLayer<ID>[] = []
  const byKind = new Map<ChartLayerKind, PendingLayer<ID>[]>()
  let datumCount = 0
  for (const sourceLayer of preflight.value) {
    const definition = sourceLayer.definition as unknown as ChartLayerDefinition<unknown, ID>
    const compatible = tryValidateChartLayerCoordinate(coordinate, definition)
    if (!compatible.ok) return compatible
    const { kind } = definition
    const rules = kindRules(kinds, kind)
    if (rules === undefined) return invalidDefinition(`This chart has no feature for layers of kind "${String(kind)}".`)
    let axes: ChartLayerAxisSource<ID> | undefined
    if (definition.kind !== 'pie' && definition.kind !== 'donut') {
      const x = axisDefinitions.get(definition.xAxis)
      const y = axisDefinitions.get(definition.yAxis)
      const xValues = contributions.get(definition.xAxis)
      const yValues = contributions.get(definition.yAxis)
      if (x === undefined || y === undefined || xValues === undefined || yValues === undefined) {
        return invalidDefinition('Chart layer axes must resolve before data access.')
      }
      axes = { x, y, xValues, yValues }
    }
    const collected = rules.collect<ID>({ definition, data: sourceLayer.data as readonly unknown[], size: sourceLayer.size, axes, maxIDCodeUnits })
    if (!collected.ok) return collected
    const layer = Object.freeze({ definition, datums: collected.value })
    pending.push(layer)
    const alike = byKind.get(kind)
    if (alike === undefined) byKind.set(kind, [layer])
    else alike.push(layer)
    datumCount += collected.value.length
  }
  const gaps = validateGapIdentities(kinds, pending)
  if (!gaps.ok) return gaps
  const plans = new Map<ID, PlannedBarLayer>()
  for (const [kind, layers] of byKind) {
    const planned = kindRules(kinds, kind)?.plan?.(layers, maxIDCodeUnits, (axis, value) => {
      const contributors = contributions.get(axis)
      if (contributors !== undefined) observe(contributors, value)
    })
    if (planned === undefined) continue
    if (!planned.ok) return planned
    for (const [id, plan] of planned.value) plans.set(id, plan)
  }
  const axesResult = coordinate.kind === 'cartesian'
    ? tryResolveChartAxes(
      coordinate,
      [...contributions].map(([axisID, values]): ChartAxisObservations<ID> => ({ axisID, values: contributionValues(values) })),
    )
    : chartOK(Object.freeze([]) as readonly ResolvedChartAxis<ID>[])
  if (!axesResult.ok) return axesResult
  let axes = axesResult.value
  for (const kind of byKind.keys()) {
    const widened = kindRules(kinds, kind)?.widenAxes?.(contributions, axes)
    if (widened === undefined) continue
    if (!widened.ok) return widened
    axes = widened.value
  }
  const axisMap = new Map(axes.map((axis) => [axis.id, axis]))
  const modelLayers: ChartLayer<ID>[] = []
  const layers: ResolvedChartLayer<ID>[] = []
  const semanticColumns = new Map<ID, ChartDatumColumns>()
  for (const layer of pending) {
    const { definition } = layer
    const rules = kindRules(kinds, definition.kind) as ChartLayerRules
    let layerAxes: ResolvedLayerAxes<ID> | undefined
    if (definition.kind !== 'pie' && definition.kind !== 'donut') {
      const x = axisMap.get(definition.xAxis)
      const y = axisMap.get(definition.yAxis)
      if (x === undefined || y === undefined) return invalidDefinition('Resolved Chart axes are missing.')
      layerAxes = { x, y }
    }
    const compiled = rules.compile<ID>(layer, layerAxes, plans.get(definition.id))
    if (!compiled.ok) return compiled
    modelLayers.push(compiled.value.model)
    layers.push(compiled.value.layer)
    semanticColumns.set(definition.id, datumColumns(rules, layer, layerAxes))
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

function kindRules(kinds: ChartLayerRuleSet, kind: ChartLayerKind): ChartLayerRules | undefined {
  return Object.hasOwn(kinds, kind) ? kinds[kind] as ChartLayerRules | undefined : undefined
}

function contributionValues(contributions: AxisContributions): readonly ChartAxisValue[] {
  if (contributions.categories !== null) return [...contributions.categories]
  return contributions.minimum === Number.POSITIVE_INFINITY ? [] : [contributions.minimum, contributions.maximum]
}

function validateGapIdentities<ID extends StableID>(kinds: ChartLayerRuleSet, layers: readonly PendingLayer<ID>[]): ChartResult<void> {
  const gaps = new Set<ID>()
  for (const layer of layers) {
    if (!allowsGaps(kindRules(kinds, layer.definition.kind), layer)) continue
    for (const datum of layer.datums) {
      if (datum.y !== undefined) continue
      if (gaps.has(datum.id)) return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: datum.id })
      gaps.add(datum.id)
    }
  }
  if (gaps.size === 0) return chartOK(undefined)
  for (const layer of layers) {
    const gapped = allowsGaps(kindRules(kinds, layer.definition.kind), layer)
    for (const datum of layer.datums) {
      if (gaps.has(datum.id) && (!gapped || datum.y !== undefined)) {
        return chartFail('construction', 'chart-datum-duplicate', 'Chart datum identities must be globally unique.', { id: datum.id })
      }
    }
  }
  return chartOK(undefined)
}

function allowsGaps<ID extends StableID>(rules: ChartLayerRules | undefined, { definition }: PendingLayer<ID>): boolean {
  return rules?.allowsGaps?.(definition) === true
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

function datumColumns<ID extends StableID>(
  rules: ChartLayerRules, layer: PendingLayer<ID>, axes: ResolvedLayerAxes<ID> | undefined,
): ChartDatumColumns {
  const { definition } = layer
  const datums = allowsGaps(rules, layer) ? layer.datums.filter((datum) => datum.y !== undefined) : layer.datums
  const axisColumn = (axis: ResolvedChartAxis<ID>, key: 'x' | 'y'): ArrayLike<ChartAxisValue> => axis.scale === 'categorical'
    ? datums.map((datum) => datum[key] as ChartAxisValue) : Float64Array.from(datums, (datum) => datum[key] as number)
  return {
    kind: definition.kind,
    ...(axes === undefined ? {} : { x: axisColumn(axes.x, 'x'), y: axisColumn(axes.y, 'y') }),
    ...rules.columns?.(definition, datums),
  }
}

function sameDefinitionMetadata<ID extends StableID>(
  left: ChartDefinitionState<ID>,
  right: ChartDefinitionState<ID>,
): boolean {
  if (left.coordinate.kind !== right.coordinate.kind || left.axes.length !== right.axes.length) return false
  for (let index = 0; index < left.axes.length; index += 1) {
    const a = left.axes[index] as ResolvedChartAxis<ID>
    const b = right.axes[index] as ResolvedChartAxis<ID>
    if (a.id !== b.id || a.orientation !== b.orientation || a.side !== b.side || a.scale !== b.scale || a.ticks !== b.ticks
      || a.categories !== b.categories || a.label !== b.label || a.unit !== b.unit || !sameDetails(a.domain, b.domain)) return false
  }
  return sameDetails(left.layers, right.layers)
}

/** Whether two resolved values hold the same primitives, in the same arrays and plain objects. */
function sameDetails(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') return false
  if (ArrayBuffer.isView(left)) return ArrayBuffer.isView(right) && sameNumbers(left as Float64Array, right as Float64Array)
  const entries = Object.entries(left)
  return entries.length === Object.keys(right).length
    && entries.every(([key, value]) => sameDetails(value, (right as Readonly<Record<string, unknown>>)[key]))
}

function sameNumbers(left: ArrayLike<number>, right: ArrayLike<number>): boolean {
  if (left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) if (!Object.is(left[index], right[index])) return false
  return true
}
