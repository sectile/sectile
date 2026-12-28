import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import {
  axisValueSource, type ChartLayerRules, type ChartLayerSource, invalidDefinition, observe, type PendingDatum,
} from '../layer-rules.js'
import { compileLineRuns } from '../line-runs.js'

export const bandLayerRules: ChartLayerRules<'band'> = {
  collect: collectBand,
  allowsGaps: () => true,
  columns: (_, datums) => ({ upper: Float64Array.from(datums, (datum) => datum.upper as number) }),
  compile: (layer, axes) => compileLineRuns(layer, axes),
}

function collectBand<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'band'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  if ((xAxis.scale !== 'linear' && xAxis.scale !== 'logarithmic' && xAxis.scale !== 'temporal') || yAxis.scale !== 'linear') {
    return invalidDefinition('Bands require a continuous X axis and a linear Y axis.')
  }
  const { getID, getX, getLower, getUpper } = definition
  const output: PendingDatum<ID>[] = []
  const xSource = axisValueSource(getX, xAxis, 'x')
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
