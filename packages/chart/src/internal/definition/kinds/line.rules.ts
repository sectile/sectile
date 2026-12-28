import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../../result.js'
import { type ChartLayerRules, type ChartLayerSource, invalidDefinition, type PendingDatum } from '../layer-rules.js'
import { compileLineRuns } from '../line-runs.js'
import { collectPoints, compilePoints } from '../point-values.js'

export const lineLayerRules: ChartLayerRules<'line'> = {
  collect: collectLine,
  allowsGaps: ({ missing }) => missing === 'break',
  compile(layer, axes) {
    const { missing, interpolation } = layer.definition
    if (interpolation === 'step-after') return compileLineRuns(layer, axes, { interpolation })
    return missing === 'break' ? compileLineRuns(layer, axes) : compilePoints(layer, axes)
  },
}

function collectLine<ID extends StableID>(source: ChartLayerSource<ID, 'line'>): ChartResult<readonly PendingDatum<ID>[]> {
  const { missing, interpolation } = source.definition
  if (missing !== undefined && missing !== 'break') return invalidDefinition('Line missing values must use break mode.')
  if (interpolation !== undefined && interpolation !== 'linear' && interpolation !== 'step-after') {
    return invalidDefinition('Line interpolation must be linear or step-after.')
  }
  return collectPoints(source, { gaps: missing === 'break' })
}
