import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../../result.js'
import {
  type ChartLayerRules, type ChartLayerSource, type CompiledChartLayer, finitePositive, invalidDefinition, type PendingDatum, type PendingLayer,
  type ResolvedLayerAxes,
} from '../layer-rules.js'
import { collectPoints, compilePoints } from '../point-values.js'

export const scatterLayerRules: ChartLayerRules<'scatter'> = {
  collect: collectScatter,
  columns: ({ size }, datums) => size === undefined ? {} : { size: Float64Array.from(datums, (datum) => datum.size as number) },
  compile: compileScatter,
}

function collectScatter<ID extends StableID>(source: ChartLayerSource<ID, 'scatter'>): ChartResult<readonly PendingDatum<ID>[]> {
  const { size: sizing, projection } = source.definition
  if (sizing === undefined) return collectPoints(source)
  if (sizing === null || typeof sizing !== 'object' || typeof sizing.getValue !== 'function'
    || (sizing.maximumRadius !== undefined && (!finitePositive(sizing.maximumRadius) || sizing.maximumRadius > 64))
    || (sizing.domainMaximum !== undefined && !finitePositive(sizing.domainMaximum)) || projection === 'density') {
    return invalidDefinition('Scatter sizes require exact points, an accessor, a positive radius up to 64 CSS pixels and a positive optional domain maximum.')
  }
  return collectPoints(source, {
    measure: {
      key: 'size', source: { getValue: sizing.getValue, canonicalField: 'value', kind: 'numeric' },
      negative: 'Scatter size values must be non-negative.',
    },
  })
}

function compileScatter<ID extends StableID>(
  layer: PendingLayer<ID, 'scatter'>, axes: ResolvedLayerAxes<ID>,
): ChartResult<CompiledChartLayer<ID>> {
  const { size, projection } = layer.definition
  if (size === undefined) return compilePoints(layer, axes, projection === 'density' ? { projection } : undefined)
  let largest = 0
  for (const datum of layer.datums) largest = Math.max(largest, datum.size as number)
  const maximumRadius = size.maximumRadius ?? 24
  const domainMaximum = size.domainMaximum ?? largest
  const largestRadius = domainMaximum === 0 ? 0 : maximumRadius * Math.sqrt(Math.min(1, largest / domainMaximum))
  return compilePoints(layer, axes, { sizing: Object.freeze({ maximumRadius, domainMaximum, largestRadius }) })
}
