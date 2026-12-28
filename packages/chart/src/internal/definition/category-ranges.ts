import type { StableID } from '@sectile/core'
import type { ChartAxisValue } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartOK } from '../chart.result.js'
import type { ChartLayer } from '../model/model.contracts.js'
import type { ResolvedChartLayer } from './definition.contracts.js'
import {
  categorySlot, type CompiledChartLayer, invalidDefinition, type PendingDatum, type PendingLayer, type ResolvedLayerAxes, resolvedLayer,
} from './layer-rules.js'

/** Compiles one range for each datum, across the room its category gives it and between two values of the other axis. */
export function compileCategoryRanges<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'bar' | 'interval' | 'waterfall' | 'box'>,
  axes: ResolvedLayerAxes<ID>,
  { vertical, endpoints, slot = 0, slotCount = 1, details }: {
    /** The categories lie on X. */
    readonly vertical: boolean
    readonly endpoints: (datum: PendingDatum<ID>, index: number) => readonly [start: number, end: number]
    readonly slot?: number
    readonly slotCount?: number
    readonly details?: Partial<ResolvedChartLayer<ID>>
  },
): ChartResult<CompiledChartLayer<ID>> {
  const categoryAxis = vertical ? axes.x : axes.y
  const data = datums.map((datum, index) => {
    const category = vertical ? datum.x as ChartAxisValue : datum.y as ChartAxisValue
    const categoryPosition = categorySlot(category, categoryAxis)
    const startSlot = categoryPosition === null ? null : categoryPosition + slot / slotCount
    const endSlot = categoryPosition === null ? null : categoryPosition + (slot + 1) / slotCount
    const [start, end] = endpoints(datum, index)
    return vertical
      ? Object.freeze({ id: datum.id, x1: startSlot, y1: start, x2: endSlot, y2: end })
      : Object.freeze({ id: datum.id, x1: start, y1: startSlot, x2: end, y2: endSlot })
  })
  if (data.some((datum) => datum.x1 === null || datum.y1 === null || datum.x2 === null || datum.y2 === null)) {
    return invalidDefinition('Range categories fall outside their declared domain.')
  }
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'cartesian-segment', data: Object.freeze(data) }) as ChartLayer<ID>,
    layer: resolvedLayer(definition, 'cartesian-segment', details),
  })
}
