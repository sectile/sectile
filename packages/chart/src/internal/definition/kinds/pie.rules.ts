import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import {
  type ChartLayerRules, type ChartLayerSource, type CompiledChartLayer, finiteNonNegative, finitePositive, invalidDefinition, type PendingDatum,
  type PendingLayer, resolvedLayer,
} from '../layer-rules.js'

export const pieLayerRules: ChartLayerRules<'pie' | 'donut'> = {
  collect: collectShares,
  columns: (_, datums) => ({ value: Float64Array.from(datums, (datum) => datum.value as number) }),
  compile: compileShares,
}

function collectShares<ID extends StableID>(
  { definition, data, size, maxIDCodeUnits }: ChartLayerSource<ID, 'pie' | 'donut'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  const innerRadius = definition.kind === 'pie' ? 0 : definition.innerRadius ?? 0.5
  const outerRadius = definition.kind === 'pie' ? 1 : definition.outerRadius ?? 1
  if (!finiteNonNegative(innerRadius) || !finitePositive(outerRadius) || innerRadius >= outerRadius || outerRadius > 1) {
    return invalidDefinition('Pie and donut radii must be finite, normalized, and increasing.')
  }
  const { getID, getValue, valueField } = definition
  const output: PendingDatum<ID>[] = []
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

function compileShares<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'pie' | 'donut'>,
): ChartResult<CompiledChartLayer<ID>> {
  const data = datums.map((datum) => Object.freeze({
    id: datum.id,
    value: datum.value as number,
    innerRadius: datum.innerRadius as number,
    outerRadius: datum.outerRadius as number,
  }))
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'radial-segment', data: Object.freeze(data) }),
    layer: resolvedLayer(definition, 'radial-segment'),
  })
}
