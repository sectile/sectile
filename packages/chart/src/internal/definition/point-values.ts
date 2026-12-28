import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue, type ChartAxisValue, type ChartValueResolution } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartOK } from '../chart.result.js'
import type { ChartLayer } from '../model/model.contracts.js'
import type { ResolvedChartLayer } from './definition.contracts.js'
import {
  axisValueSource, type ChartLayerSource, type CompiledChartLayer, geometryValue, invalidDefinition, observe, type PendingDatum, type PendingLayer,
  type ResolvedLayerAxes, resolvedLayer,
} from './layer-rules.js'

/** Reads one X and one Y for each datum, with a number beside them where the kind has one. */
export function collectPoints<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'line' | 'scatter' | 'bar' | 'heatmap'>,
  { gaps = false, measure }: {
    readonly gaps?: boolean
    readonly measure?: { readonly key: 'value' | 'size'; readonly source: ChartValueResolution<unknown, number>; readonly negative?: string }
  } = {},
): ChartResult<readonly PendingDatum<ID>[]> {
  const output: PendingDatum<ID>[] = []
  const { getID } = definition
  const xSource = axisValueSource(definition.getX, xAxis, 'x')
  const ySource = axisValueSource(definition.getY, yAxis, 'y')
  for (let index = 0; index < size; index += 1) {
    const datum = data[index]
    const id = tryResolveChartIdentity(datum, getID, maxIDCodeUnits)
    if (!id.ok) return id
    const x = tryResolveChartValue(datum, xSource)
    if (!x.ok) return x
    const y = gaps ? tryResolveChartValue(datum, ySource, true) : tryResolveChartValue(datum, ySource)
    if (!y.ok) return y
    observe(xValues, x.value)
    if (y.value === null) {
      output.push(Object.freeze({ id: id.value, x: x.value }))
      continue
    }
    observe(yValues, y.value)
    if (measure === undefined) {
      output.push(Object.freeze({ id: id.value, x: x.value, y: y.value }))
      continue
    }
    const value = tryResolveChartValue(datum, measure.source)
    if (!value.ok) return value
    if (measure.negative !== undefined && (value.value as number) < 0) return invalidDefinition(measure.negative)
    output.push(Object.freeze({ id: id.value, x: x.value, y: y.value, [measure.key]: value.value as number }))
  }
  return chartOK(Object.freeze(output))
}

export function compilePoints<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'line' | 'scatter'>,
  axes: ResolvedLayerAxes<ID>,
  details?: Partial<ResolvedChartLayer<ID>>,
): ChartResult<CompiledChartLayer<ID>> {
  const data = datums.map((datum) => Object.freeze({
    id: datum.id,
    x: geometryValue(datum.x as ChartAxisValue, axes.x),
    y: geometryValue(datum.y as ChartAxisValue, axes.y),
  }))
  if (data.some((datum) => datum.x === null || datum.y === null)) return invalidDefinition('Chart values fall outside a declared categorical domain.')
  const profile = definition.kind === 'line' ? 'ordered-series' as const : 'point' as const
  return chartOK({
    model: Object.freeze({ id: definition.id, profile, data: Object.freeze(data) }) as ChartLayer<ID>,
    layer: resolvedLayer(definition, profile, details),
  })
}
