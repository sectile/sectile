import type { Result, StableID } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  tryCreateMeterGroupState,
  type MeterGroupInput,
  type MeterGroupState,
} from '@sectile/core/meter-group'
import type { MeterZone } from '@sectile/core/meter'
import type { ExactRatio } from '@sectile/core/range'
import { unwrap } from '@sectile/core/result'
import { tryCreateReadout, type TerminalReadout } from './scalar/readout.js'

export interface MeterGroupControlledValues<ID extends StableID = StableID> extends MeterGroupInput<ID> {}
export interface MeterGroupOptions<ID extends StableID = StableID>
  extends MeterGroupControlledValues<ID> { readonly onUpdate?: () => void }
export interface MeterGroupRenderSegment<ID extends StableID = StableID> {
  readonly id: ID
  readonly startCell: number
  readonly cellCount: number
}
export interface MeterGroupRenderPlan<ID extends StableID = StableID> {
  readonly width: number
  readonly segments: readonly MeterGroupRenderSegment<ID>[]
  readonly remainingStartCell: number
  readonly remainingCells: number
  readonly zone: MeterZone
}
export interface MeterGroupConnection<ID extends StableID = StableID>
  extends TerminalReadout<MeterGroupState<ID>, MeterGroupControlledValues<ID>, MeterGroupRenderPlan<ID>> {}

export function createMeterGroup<ID extends StableID>(options: MeterGroupOptions<ID>): FacadeConnection<MeterGroupConnection<ID>> {
  return unwrap(tryCreateMeterGroup(options))
}

export function tryCreateMeterGroup<ID extends StableID>(
  options: MeterGroupOptions<ID>,
): Result<FacadeConnection<MeterGroupConnection<ID>>> {
  return tryCreateReadout<MeterGroupState<ID>, MeterGroupControlledValues<ID>, MeterGroupRenderPlan<ID>>(options, {
    name: 'meter group',
    create: tryCreateMeterGroupState,
    project: ({ segments, ratio: { numerator, denominator }, zone }, width) => {
      const counts = allocateCells([
        ...segments.map(({ valueRatio }) => valueRatio),
        { numerator: denominator - numerator, denominator },
      ], width)
      let startCell = 0
      const placed = segments.map(({ id }, index) => {
        const cellCount = counts[index] as number, segment = Object.freeze({ id, startCell, cellCount })
        startCell += cellCount
        return segment
      })
      return {
        ok: true,
        value: Object.freeze({
          width, segments: Object.freeze(placed), remainingStartCell: startCell, remainingCells: width - startCell, zone,
        }),
      }
    },
  })
}

/**
 * Shares the cells between ratios that make one whole. Each gets the full cells of its share, and the cells that are
 * left go to the largest remainders, the earlier one of two that are equal first.
 */
function allocateCells(ratios: readonly ExactRatio[], width: number): readonly number[] {
  const shares = ratios.map(({ numerator, denominator }) => {
    const cells = numerator * BigInt(width)
    return { full: cells / denominator, remainder: cells % denominator, denominator }
  })
  const counts = shares.map(({ full }) => Number(full))
  const left = width - counts.reduce((sum, count) => sum + count, 0)
  const order = shares.map((_, index) => index).sort((first, second) => {
    const a = shares[first] as typeof shares[number], b = shares[second] as typeof shares[number]
    const difference = a.remainder * b.denominator - b.remainder * a.denominator
    return difference === 0n ? first - second : difference > 0n ? -1 : 1
  })
  for (const index of order.slice(0, left)) counts[index] = (counts[index] as number) + 1
  return counts
}
