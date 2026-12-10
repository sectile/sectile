import type { StableID } from '@sectile/core';
import { validateStableID } from '@sectile/core/identity';
import type { ChartAxisValue, ChartBarLayerDefinition } from '../../contract.js';
import type { ChartResult } from '../../result.js';
import { chartFail, chartOK } from '../chart.result.js';

interface BarRows<ID extends StableID> {
  readonly definition: ChartBarLayerDefinition<unknown, ID>;
  readonly datums: readonly { readonly x?: ChartAxisValue; readonly y?: ChartAxisValue }[];
}

interface BarStack {
  readonly slot: number;
  readonly byCategory: Map<ChartAxisValue, { positive: number; negative: number }>;
}

interface BarCohort {
  slotCount: number;
  readonly stacks: Map<StableID, BarStack>;
}

export interface PlannedBarLayer {
  readonly slot: number;
  readonly cohort: BarCohort;
  readonly endpoints?: Float64Array;
}

export function planBarLayers<ID extends StableID>(
  layers: readonly BarRows<ID>[],
  maxIDCodeUnits: number,
  contribute: (axis: ID, value: number) => void,
): ChartResult<ReadonlyMap<ID, PlannedBarLayer>> {
  const cohorts = new Map<ID, Map<ID, BarCohort>>();
  const plans = new Map<ID, PlannedBarLayer>();
  for (const { definition, datums } of layers) {
    const placement = definition.placement;
    if (placement === undefined) continue;
    if (placement !== 'grouped' && (placement === null || typeof placement !== 'object')) {
      return invalidPlacement('Bar placement must be grouped or specify a stack identity.');
    }
    const vertical = definition.orientation !== 'horizontal';
    const categoryAxis = vertical ? definition.xAxis : definition.yAxis;
    const valueAxis = vertical ? definition.yAxis : definition.xAxis;
    let axisPair = cohorts.get(categoryAxis);
    if (axisPair === undefined) { axisPair = new Map(); cohorts.set(categoryAxis, axisPair); }
    let cohort = axisPair.get(valueAxis);
    if (cohort === undefined) { cohort = { slotCount: 0, stacks: new Map() }; axisPair.set(valueAxis, cohort); }
    let stack: BarStack | undefined;
    if (placement !== 'grouped') {
      const stackID = placement.stack;
      const invalid = validateStableID(stackID, maxIDCodeUnits);
      if (invalid !== null) return { ok: false, error: invalid };
      stack = cohort.stacks.get(stackID);
      if (stack === undefined) {
        stack = { slot: cohort.slotCount++, byCategory: new Map() };
        cohort.stacks.set(stackID, stack);
      }
    }
    const slot = stack?.slot ?? cohort.slotCount++;
    const endpoints = stack === undefined ? undefined : new Float64Array(datums.length * 2);
    const seen = new Set<ChartAxisValue>();
    for (let index = 0; index < datums.length; index += 1) {
      const datum = datums[index];
      const category = (vertical ? datum?.x : datum?.y) as ChartAxisValue;
      if (seen.has(category)) return invalidPlacement('A placed bar layer can supply only one datum per category.');
      seen.add(category);
      if (stack === undefined || endpoints === undefined) continue;
      const value = (vertical ? datum?.y : datum?.x) as number;
      let balance = stack.byCategory.get(category);
      if (balance === undefined) { balance = { positive: 0, negative: 0 }; stack.byCategory.set(category, balance); }
      const side = value < 0 ? 'negative' : 'positive';
      const start = balance[side];
      const end = start + value;
      if (!Number.isFinite(end)) return invalidPlacement('Bar stack totals must be finite.');
      balance[side] = end;
      endpoints[index * 2] = start;
      endpoints[index * 2 + 1] = end;
      contribute(valueAxis, end);
    }
    plans.set(definition.id, { slot, cohort, ...(endpoints === undefined ? {} : { endpoints }) });
  }
  return chartOK(plans);
}

function invalidPlacement<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-definition-invalid', message);
}
