import type { StableID } from '@sectile/core'
import type { ChartResult } from '../../../result.js'
import { planBarLayers, resolveBarBodies, type PlannedBarLayer } from '../bar-planner.js'
import { compileCategoryRanges } from '../category-ranges.js'
import {
  type ChartLayerRules, type ChartLayerSource, type CompiledChartLayer, finiteNonNegative, invalidDefinition, observe, type PendingDatum,
  type PendingLayer, type ResolvedLayerAxes, validBody,
} from '../layer-rules.js'
import { collectPoints } from '../point-values.js'

export const barLayerRules: ChartLayerRules<'bar'> = {
  collect: collectBar,
  plan: planBarLayers,
  columns: ({ orientation }) => ({ valueAxis: orientation === 'horizontal' ? 'x' : 'y' }),
  compile: compileBar,
}

function collectBar<ID extends StableID>(source: ChartLayerSource<ID, 'bar'>): ChartResult<readonly PendingDatum<ID>[]> {
  const { definition: { orientation, body }, axes } = source
  if (orientation !== undefined && orientation !== 'vertical' && orientation !== 'horizontal') {
    return invalidDefinition('Bar orientation must be vertical or horizontal.')
  }
  const vertical = orientation !== 'horizontal'
  if ((vertical ? axes.x.scale : axes.y.scale) !== 'categorical' || (vertical ? axes.y.scale : axes.x.scale) !== 'linear') {
    return invalidDefinition('Vertical bars require categorical X and linear Y axes; horizontal bars require linear X and categorical Y axes.')
  }
  if (!validBody(body) || (body?.gap !== undefined && !finiteNonNegative(body.gap))) {
    return invalidDefinition('Bar body ratio must be in (0, 1], and its maximum thickness and gap finite and non-negative.')
  }
  observe(vertical ? axes.yValues : axes.xValues, 0)
  return collectPoints(source)
}

function compileBar<ID extends StableID>(
  layer: PendingLayer<ID, 'bar'>, axes: ResolvedLayerAxes<ID>, plan?: PlannedBarLayer,
): ChartResult<CompiledChartLayer<ID>> {
  const { orientation, placement, body } = layer.definition
  const vertical = orientation !== 'horizontal'
  const barBodies = resolveBarBodies(body, plan)
  return compileCategoryRanges(layer, axes, {
    vertical,
    endpoints: (datum, index) => [
      plan?.endpoints?.[index * 2] ?? 0, plan?.endpoints?.[index * 2 + 1] ?? (vertical ? datum.y as number : datum.x as number),
    ],
    ...(plan === undefined ? {} : { slot: plan.slot, slotCount: plan.cohort.slotCount }),
    details: {
      ...(placement === undefined ? {} : { barPlacement: placement === 'grouped' ? placement : Object.freeze({ stack: placement.stack }) }),
      ...(plan === undefined ? {} : { barSlot: Object.freeze({ index: plan.slot, count: plan.cohort.slotCount }) }),
      ...(barBodies === undefined ? {} : { barBodies }),
    },
  })
}
