import type { StableID } from '@sectile/core'
import { validateStableID } from '@sectile/core/identity'
import type { ChartAxisValue, ChartBarBody, ChartBarLayerDefinition } from '../../contract.js'
import type { ChartResult } from '../../result.js'
import { chartFail, chartOK } from '../chart.result.js'
import type { ChartBarBodies } from './definition.contracts.js'

interface BarRows<ID extends StableID> {
  readonly definition: ChartBarLayerDefinition<unknown, ID>
  readonly datums: readonly { readonly x?: ChartAxisValue; readonly y?: ChartAxisValue }[]
}

interface BarStack {
  readonly slot: number
  readonly byCategory: Map<ChartAxisValue, { positive: number; negative: number }>
}

interface BarCohort {
  slotCount: number
  readonly stacks: Map<StableID, BarStack>
  /** The body named first for each slot; a slot without one is filled. */
  readonly bodies: Map<number, ChartBarBody>
}

export interface PlannedBarLayer {
  readonly slot: number
  readonly cohort: BarCohort
  readonly endpoints?: Float64Array
}

export function planBarLayers<ID extends StableID>(
  layers: readonly BarRows<ID>[],
  maxIDCodeUnits: number,
  contribute: (axis: ID, value: number) => void,
): ChartResult<ReadonlyMap<ID, PlannedBarLayer>> {
  const cohorts = new Map<ID, Map<ID, BarCohort>>()
  const plans = new Map<ID, PlannedBarLayer>()
  for (const { definition, datums } of layers) {
    const placement = definition.placement
    if (placement === undefined) continue
    if (placement !== 'grouped' && (placement === null || typeof placement !== 'object')) {
      return invalidPlacement('Bar placement must be grouped or specify a stack identity.')
    }
    const vertical = definition.orientation !== 'horizontal'
    const categoryAxis = vertical ? definition.xAxis : definition.yAxis
    const valueAxis = vertical ? definition.yAxis : definition.xAxis
    let axisPair = cohorts.get(categoryAxis)
    if (axisPair === undefined) { axisPair = new Map(); cohorts.set(categoryAxis, axisPair) }
    let cohort = axisPair.get(valueAxis)
    if (cohort === undefined) { cohort = { slotCount: 0, stacks: new Map(), bodies: new Map() }; axisPair.set(valueAxis, cohort) }
    let stack: BarStack | undefined
    if (placement !== 'grouped') {
      const stackID = placement.stack
      const invalid = validateStableID(stackID, maxIDCodeUnits)
      if (invalid !== null) return { ok: false, error: invalid }
      stack = cohort.stacks.get(stackID)
      if (stack === undefined) {
        stack = { slot: cohort.slotCount++, byCategory: new Map() }
        cohort.stacks.set(stackID, stack)
      }
    }
    const slot = stack?.slot ?? cohort.slotCount++
    if (definition.body !== undefined && !cohort.bodies.has(slot)) cohort.bodies.set(slot, definition.body)
    const endpoints = stack === undefined ? undefined : new Float64Array(datums.length * 2)
    const seen = new Set<ChartAxisValue>()
    for (let index = 0; index < datums.length; index += 1) {
      const datum = datums[index]
      const category = (vertical ? datum?.x : datum?.y) as ChartAxisValue
      if (seen.has(category)) return invalidPlacement('A placed bar layer can supply only one datum per category.')
      seen.add(category)
      if (stack === undefined || endpoints === undefined) continue
      const value = (vertical ? datum?.y : datum?.x) as number
      let balance = stack.byCategory.get(category)
      if (balance === undefined) { balance = { positive: 0, negative: 0 }; stack.byCategory.set(category, balance) }
      const side = value < 0 ? 'negative' : 'positive'
      const start = balance[side]
      const end = start + value
      if (!Number.isFinite(end)) return invalidPlacement('Bar stack totals must be finite.')
      balance[side] = end
      endpoints[index * 2] = start
      endpoints[index * 2 + 1] = end
      contribute(valueAxis, end)
    }
    plans.set(definition.id, { slot, cohort, ...(endpoints === undefined ? {} : { endpoints }) })
  }
  return chartOK(plans)
}

/** The bodies of the slots a bar layer shares, or undefined while none of them names one. */
export function resolveBarBodies(body: ChartBarBody | undefined, plan: PlannedBarLayer | undefined): ChartBarBodies | undefined {
  const bodies = plan?.cohort.bodies ?? new Map(body === undefined ? [] : [[0, body]])
  if (bodies.size === 0) return undefined
  const slots = Array.from({ length: plan?.cohort.slotCount ?? 1 }, (_, slot) => {
    const named = bodies.get(slot)
    return Object.freeze({ ratio: named?.ratio ?? 1, maximum: named?.maximum ?? Number.POSITIVE_INFINITY })
  })
  const gap = [...bodies.values()].find((named) => named.gap !== undefined)?.gap
  return Object.freeze({ slots: Object.freeze(slots), ...(gap === undefined ? {} : { gap }) })
}

/** Where a bar starts inside the room its category gives, and how thick it is, for slots of one `size`. */
export function placeBarBody(bodies: ChartBarBodies, index: number, size: number): readonly [offset: number, thickness: number] {
  const { slots, gap } = bodies
  const thicknessAt = (slot: number): number => {
    const body = slots[slot]
    return body === undefined ? size : Math.min(size * body.ratio, body.maximum)
  }
  const own = thicknessAt(index)
  if (gap === undefined) return [index * size + (size - own) / 2, own]
  let offset = 0
  let total = 0
  let previous = 0
  for (let slot = 0; slot < slots.length; slot += 1) {
    const thickness = thicknessAt(slot)
    // Two bars never stand farther apart than the room their slots leave between them.
    if (slot > 0) total += Math.min(gap, size - (previous + thickness) / 2)
    if (slot === index) offset = total
    total += thickness
    previous = thickness
  }
  return [(slots.length * size - total) / 2 + offset, own]
}

function invalidPlacement<T>(message: string): ChartResult<T> {
  return chartFail('construction', 'chart-definition-invalid', message)
}
