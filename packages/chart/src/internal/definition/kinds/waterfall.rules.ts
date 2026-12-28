import type { StableID } from '@sectile/core'
import { tryResolveChartIdentity, tryResolveChartValue, type ChartAxisValue, type ChartWaterfallRole } from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import { compileCategoryRanges } from '../category-ranges.js'
import {
  axisValueKind, categorySlot, type ChartLayerRules, type ChartLayerSource, invalidDefinition, observe, type PendingDatum,
} from '../layer-rules.js'

export const waterfallLayerRules: ChartLayerRules<'waterfall'> = {
  collect: collectWaterfall,
  columns: (_, datums) => ({
    start: Float64Array.from(datums, (datum) => datum.start as number),
    role: datums.map((datum) => datum.role as ChartWaterfallRole),
    delta: Float64Array.from(datums, (datum) => datum.delta ?? 0),
  }),
  compile: (layer, axes) => compileCategoryRanges(layer, axes, { vertical: true, endpoints: (datum) => [datum.start as number, datum.end as number] }),
}

function collectWaterfall<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'waterfall'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  if (xAxis.scale !== 'categorical' || yAxis.scale !== 'linear') {
    return invalidDefinition('Waterfalls require a categorical X axis and a linear Y axis.')
  }
  const { getID, getCategory, getRole, getDelta, openingValue } = definition
  if (typeof openingValue !== 'number' || !Number.isFinite(openingValue)) return invalidDefinition('Waterfall opening value must be finite.')
  const output: PendingDatum<ID>[] = []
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
