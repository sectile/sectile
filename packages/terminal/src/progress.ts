import type { Result, TiePolicy } from '@sectile/core'
import type { FacadeConnection } from '@sectile/core/adapter-runtime'
import { tryCreateProgressState, type ProgressInput, type ProgressState, type ProgressStatus } from '@sectile/core/progress'
import { unwrap } from '@sectile/core/result'
import { countFilledCells, tryCreateReadout, type TerminalReadout } from './scalar/readout.js'

export interface ProgressControlledValues extends ProgressInput {}
export interface ProgressOptions extends ProgressControlledValues { readonly onUpdate?: () => void }
export interface ProgressRenderPlan {
  readonly mode: 'determinate' | 'indeterminate'
  readonly width: number
  readonly filledCells: number | null
  readonly emptyCells: number | null
  readonly status: ProgressStatus
}
export interface ProgressConnection extends TerminalReadout<ProgressState, ProgressControlledValues, ProgressRenderPlan, TiePolicy> {}

export function createProgress(options: ProgressOptions = {}): FacadeConnection<ProgressConnection> {
  return unwrap(tryCreateProgress(options))
}

export function tryCreateProgress(options: ProgressOptions = {}): Result<FacadeConnection<ProgressConnection>> {
  return tryCreateReadout<ProgressState, ProgressControlledValues, ProgressRenderPlan, TiePolicy>(options, {
    name: 'progress',
    create: tryCreateProgressState,
    project: ({ ratio, status }, width, tiePolicy) => {
      // An unknown end fills nothing, and a policy that is none is refused all the same.
      const filled = countFilledCells(ratio ?? { numerator: 0n, denominator: 1n }, width, tiePolicy)
      if (!filled.ok) return filled
      return {
        ok: true,
        value: Object.freeze(ratio === null
          ? { mode: 'indeterminate', width, filledCells: null, emptyCells: null, status }
          : { mode: 'determinate', width, filledCells: filled.value, emptyCells: width - filled.value, status }),
      }
    },
  })
}
