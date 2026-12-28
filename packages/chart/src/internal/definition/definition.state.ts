import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import type { ChartResult } from '../../result.js'
import type { ChartLimits } from '../model/model.contracts.js'
import type { ChartDefinition, ChartDefinitionState } from './definition.contracts.js'
import { everyLayerRules } from './every-layer.rules.js'
import { resolveChartDefinition } from './resolve.js'

export function createChartDefinition<Datum, ID extends StableID>(
  input: ChartDefinition<Datum, ID>,
  limits: ChartLimits = {},
): ChartDefinitionState<ID> {
  return unwrap(tryCreateChartDefinition(input, limits))
}

export function tryCreateChartDefinition<Datum, ID extends StableID>(
  input: ChartDefinition<Datum, ID>,
  limits: ChartLimits = {},
): ChartResult<ChartDefinitionState<ID>> {
  return resolveChartDefinition(everyLayerRules, input, { limits })
}

export function replaceChartDefinition<Datum, ID extends StableID>(
  previous: ChartDefinitionState<ID>,
  input: ChartDefinition<Datum, ID>,
): ChartDefinitionState<ID> {
  return unwrap(tryReplaceChartDefinition(previous, input))
}

/** Replaces a definition within the limits its model was created with. */
export function tryReplaceChartDefinition<Datum, ID extends StableID>(
  previous: ChartDefinitionState<ID>,
  input: ChartDefinition<Datum, ID>,
): ChartResult<ChartDefinitionState<ID>> {
  return resolveChartDefinition(everyLayerRules, input, { limits: previous.model.limits, previous })
}
