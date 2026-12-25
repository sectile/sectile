import type { Result, TiePolicy } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { tryCreateMeterState, type MeterInput, type MeterState, type MeterZone } from '@sectile/core/meter'
import { unwrap } from '@sectile/core/result'
import { countFilledCells, tryCreateReadout, type TerminalReadout } from './scalar/readout.js'

export interface MeterControlledValues extends MeterInput {}
export interface MeterOptions extends MeterControlledValues { readonly onUpdate?: () => void }
export interface MeterRenderPlan {
  readonly width: number
  readonly filledCells: number
  readonly emptyCells: number
  readonly zone: MeterZone
}
export interface MeterConnection extends TerminalReadout<MeterState, MeterControlledValues, MeterRenderPlan, TiePolicy> {}

export function createMeter(options: MeterOptions): FacadeConnection<MeterConnection> {
  return unwrap(tryCreateMeter(options))
}

export function tryCreateMeter(options: MeterOptions): Result<FacadeConnection<MeterConnection>> {
  return tryCreateReadout<MeterState, MeterControlledValues, MeterRenderPlan, TiePolicy>(options, {
    name: 'meter',
    create: tryCreateMeterState,
    project: ({ ratio, zone }, width, tiePolicy) => {
      const filled = countFilledCells(ratio, width, tiePolicy)
      return filled.ok
        ? { ok: true, value: Object.freeze({ width, filledCells: filled.value, emptyCells: width - filled.value, zone }) }
        : filled
    },
  })
}
