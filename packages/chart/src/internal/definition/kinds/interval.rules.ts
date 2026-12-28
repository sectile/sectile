import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import { compileCategoryRanges } from '../category-ranges.js'
import { axisValueKind, type ChartLayerRules, type ChartLayerSource, invalidDefinition, observe, type PendingDatum } from '../layer-rules.js'

export const intervalLayerRules: ChartLayerRules<'interval'> = {
  collect: collectInterval,
  columns: (_, datums) => ({ end: Float64Array.from(datums, (datum) => datum.end as number) }),
  compile: (layer, axes) => compileCategoryRanges(layer, axes, { vertical: false, endpoints: (datum) => [datum.x as number, datum.end as number] }),
}

function collectInterval<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'interval'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  if (xAxis.scale !== 'temporal' || yAxis.scale !== 'categorical') {
    return invalidDefinition('Intervals require a temporal X axis and a categorical lane axis.')
  }
  const { getID, getStart, getEnd, getLane } = definition
  const output: PendingDatum<ID>[] = []
  const startSource = { ...(getStart === undefined ? { field: 'start' } : { getValue: getStart }), canonicalField: 'x', kind: 'temporal' } as const
  const endSource = { ...(getEnd === undefined ? { field: 'end' } : { getValue: getEnd }), canonicalField: 'x', kind: 'temporal' } as const
  const laneSource = { ...(getLane === undefined ? { field: yAxis.field ?? 'lane' } : { getValue: getLane }),
    canonicalField: 'y', kind: axisValueKind(yAxis) } as const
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
