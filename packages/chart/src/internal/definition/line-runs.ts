import type { StableID } from '@sectile/core'
import type { ChartAxisValue } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartOK } from '../chart.result.js'
import type { ResolvedChartLayer } from './definition.contracts.js'
import {
  type CompiledChartLayer, geometryValue, invalidDefinition, type PendingLayer, type ResolvedLayerAxes, resolvedLayer,
} from './layer-rules.js'

/** Compiles observations in the order of X, with the boundaries of the runs between their gaps. */
export function compileLineRuns<ID extends StableID>(
  { definition, datums }: PendingLayer<ID, 'line' | 'band'>, axes: ResolvedLayerAxes<ID>, details?: Partial<ResolvedChartLayer<ID>>,
): ChartResult<CompiledChartLayer<ID>> {
  const data: Array<{ readonly id: ID; readonly x: number; readonly y: number }> = []
  const offsets = [0]
  let previous = Number.NEGATIVE_INFINITY
  let active = false
  for (const datum of datums) {
    const x = geometryValue(datum.x as ChartAxisValue, axes.x)
    if (x === null || x < previous) return invalidDefinition('Line observations and gaps must have nondecreasing X coordinates.')
    if (datum.y === undefined) {
      if (offsets.at(-1) !== data.length) offsets.push(data.length)
      previous = x
      active = false
      continue
    }
    if (definition.kind === 'band' && active && x === previous) return invalidDefinition('Band knots must have distinct X positions within a run.')
    previous = x
    active = true
    const y = geometryValue(datum.y, axes.y)
    if (y === null) return invalidDefinition('Line values fall outside their declared category domain.')
    data.push(Object.freeze({ id: datum.id, x, y }))
  }
  if (offsets.at(-1) !== data.length) offsets.push(data.length)
  return chartOK({
    model: Object.freeze({ id: definition.id, profile: 'ordered-series', data: Object.freeze(data) }),
    layer: resolvedLayer(definition, 'ordered-series', { ...details, lineRuns: Uint32Array.from(offsets) }),
  })
}
