/** Shared public contracts for the canonical Sectile structures. */

import type { CoreErrorCode } from './error-code.js'

export type StableID = string | number

/** What kind of failure an error is. A limit that is reached stays a `resource-rejection` inside a transition too. */
export type ErrorClass =
  /** A value or an option from which nothing can be made. */
  | 'construction'
  /** An event, a state or a policy that a transition refuses. The state stays as it was. */
  | 'transition-rejection'
  /** A limit that was reached. */
  | 'resource-rejection'
  /** A defect of the library or of something that was plugged into it. */
  | 'internal-invariant'

export interface SectileError<Code extends string = CoreErrorCode> {
  readonly class: ErrorClass
  readonly code: Code
  readonly message: string
  readonly details?: Readonly<Record<string, unknown>>
}

export type Result<T, Code extends string = CoreErrorCode> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: SectileError<Code> }

/**
 * What an event would do: move or open (`navigate`), change the value (`mutate`), or neither (`configure`), such as
 * closing a popup. A disabled control allows only the last, and a read-only control all but the second.
 */
export type InteractionIntent = 'navigate' | 'mutate' | 'configure'

export type BoundaryPolicy = 'stop' | 'wrap'
export type AxisBoundaryPolicy = 'stop' | 'wrap-axis'
export type Direction = -1 | 1
export type GridDirection = 'left' | 'right' | 'up' | 'down'
export type TiePolicy = 'lower' | 'upper' | 'even-tick'

export interface ScanOptions<ID extends StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly maxScan?: number
}

export type ScanEligiblePredicate<ID extends StableID> = NonNullable<ScanOptions<ID>['eligible']>

export type MoveResult<ID extends StableID> =
  | { readonly kind: 'found'; readonly id: ID; readonly scanned: number }
  | { readonly kind: 'none'; readonly scanned: number }
  | {
      /** The movement was refused: its arguments are wrong, or it reached `maxScan`. The class of the error tells which. */
      readonly kind: 'rejected'
      readonly scanned: number
      readonly error: SectileError
    }

export interface ResourceCeilings {
  readonly maxIDCodeUnits?: number
}

export const DEFAULT_MAX_ID_CODE_UNITS = 1_024
