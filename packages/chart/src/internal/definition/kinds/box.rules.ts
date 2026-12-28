import type { StableID } from '@sectile/core'
import {
  tryResolveChartBoxSummary, tryResolveChartIdentity, tryResolveChartValue, type ChartAxisValue, type ChartBoxSummary,
} from '../../../contract.js'
import type { ChartResult } from '../../../result.js'
import { chartOK } from '../../chart.result.js'
import { compileCategoryRanges } from '../category-ranges.js'
import { axisValueSource, type ChartLayerRules, type ChartLayerSource, invalidDefinition, observe, type PendingDatum } from '../layer-rules.js'

export const boxLayerRules: ChartLayerRules<'box'> = {
  collect: collectBox,
  columns(_, datums) {
    const summaries = new Float64Array(datums.length * 5)
    datums.forEach((datum, index) => { summaries.set(datum.summary as ChartBoxSummary, index * 5) })
    return { summaries }
  },
  compile: (layer, axes) => compileCategoryRanges(layer, axes, {
    vertical: true, endpoints: (datum) => [datum.summary?.[0] as number, datum.summary?.[4] as number],
  }),
}

function collectBox<ID extends StableID>(
  { definition, data, size, axes: { x: xAxis, y: yAxis, xValues, yValues }, maxIDCodeUnits }: ChartLayerSource<ID, 'box'>,
): ChartResult<readonly PendingDatum<ID>[]> {
  if (xAxis.scale !== 'categorical' || yAxis.scale !== 'linear') {
    return invalidDefinition('Boxes require a categorical X axis and a linear Y axis.')
  }
  const { getID, getX, getSummary } = definition
  const output: PendingDatum<ID>[] = []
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
