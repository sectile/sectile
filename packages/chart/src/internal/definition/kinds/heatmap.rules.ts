import type { StableID } from '@sectile/core'
import type { ChartAxisValue } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import type { ChartScaleKind } from '../../../scale.js'
import { chartOK } from '../../chart.result.js'
import type { ResolvedChartAxis } from '../../layout/layout.contracts.js'
import {
  type AxisContributions, type ChartLayerRules, type ChartLayerSource, type CompiledChartLayer, invalidDefinition, type PendingDatum,
  type PendingLayer, type ResolvedLayerAxes, resolvedLayer,
} from '../layer-rules.js'
import { collectPoints } from '../point-values.js'

export const heatmapLayerRules: ChartLayerRules<'heatmap'> = {
  collect: collectHeatmap,
  widenAxes: widenToCells,
  columns: (_, datums) => ({ value: Float64Array.from(datums, (datum) => datum.value as number) }),
  compile: compileHeatmap,
}

function collectHeatmap<ID extends StableID>(source: ChartLayerSource<ID, 'heatmap'>): ChartResult<readonly PendingDatum<ID>[]> {
  const { definition: { getValue, valueField }, axes } = source
  const collected = collectPoints(source, {
    measure: {
      key: 'value',
      source: { ...(getValue === undefined ? {} : { getValue }), ...(valueField === undefined ? {} : { field: valueField }),
        canonicalField: 'value', kind: 'numeric' },
    },
  })
  if (!collected.ok) return collected
  for (const key of ['x', 'y'] as const) {
    const { domain, scale } = axes[key]
    if (domain !== 'auto' || scale === 'categorical') continue
    const contributions = axes[`${key}Values`]
    const cells = contributions.cells ??= new Set()
    for (const datum of collected.value) cells.add(datum[key] as number)
  }
  return collected
}

function compileHeatmap<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'heatmap'>, axes: ResolvedLayerAxes<ID>,
): ChartResult<CompiledChartLayer<ID>> {
  const xValues = cellSlots(datums.map((datum) => datum.x as ChartAxisValue), axes.x)
  const yValues = cellSlots(datums.map((datum) => datum.y as ChartAxisValue), axes.y)
  if (!xValues.edges.every(Number.isFinite) || !yValues.edges.every(Number.isFinite)) {
    return invalidDefinition('Heatmap cell edges must be finite.')
  }
  const xSlots = new Map<ChartAxisValue, number>(xValues.values.map((value, index) => [value, index]))
  const ySlots = new Map<ChartAxisValue, number>(yValues.values.map((value, index) => [value, index]))
  const data = datums.map((datum) => Object.freeze({
    id: datum.id,
    column: xSlots.get(datum.x as ChartAxisValue) as number,
    row: ySlots.get(datum.y as ChartAxisValue) as number,
    value: datum.value as number,
  }))
  const { projection } = definition
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'grid-cell', data: Object.freeze(data) }),
    layer: resolvedLayer(definition, 'grid-cell', {
      ...(typeof projection === 'object' && projection.kind === 'aggregate'
        ? { projection: 'heatmap-aggregate' as const, reduction: projection.reduction } : {}),
      heatmap: Object.freeze({ xEdges: xValues.edges, yEdges: yValues.edges }),
    }),
  })
}

function cellSlots<ID extends StableID>(
  observed: readonly ChartAxisValue[],
  axis: ResolvedChartAxis<ID>,
): { readonly values: readonly ChartAxisValue[]; readonly edges: Float64Array } {
  if (axis.domain.kind === 'categorical') {
    const { values } = axis.domain
    return { values, edges: Float64Array.from({ length: values.length + 1 }, (_, index) => index) }
  }
  const values = [...new Set(observed as readonly number[])].sort((left, right) => left - right)
  return { values, edges: cellEdges(values, axis.scale) }
}

function widenToCells<ID extends StableID>(
  contributions: ReadonlyMap<ID, AxisContributions>,
  axes: readonly ResolvedChartAxis<ID>[],
): ChartResult<readonly ResolvedChartAxis<ID>[]> {
  const widened: ResolvedChartAxis<ID>[] = []
  for (const axis of axes) {
    const values = contributions.get(axis.id)?.cells
    if (values === undefined || values.size === 0 || axis.domain.kind === 'categorical') {
      widened.push(axis)
      continue
    }
    const unique = [...values].sort((left, right) => left - right)
    const edges = cellEdges(unique, axis.scale)
    if (!edges.every(Number.isFinite)) return invalidDefinition('Heatmap automatic domain requires finite edges.')
    widened.push(Object.freeze({
      ...axis,
      domain: Object.freeze({
        kind: axis.scale === 'temporal' ? 'temporal' as const : 'numeric' as const,
        minimum: Math.min(axis.domain.minimum, edges[0] as number),
        maximum: Math.max(axis.domain.maximum, edges[edges.length - 1] as number),
      }),
    }))
  }
  return chartOK(Object.freeze(widened))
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
