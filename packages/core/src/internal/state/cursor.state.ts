import type { StableID } from '../../shared.js'
import { assertNever } from '../kernel/foundation.js'

export type CursorFallback = 'none' | 'first' | 'last'

export interface CursorDomain<ID extends StableID = StableID> {
  readonly size: number
  at(index: number): ID | null
  contains(id: ID): boolean
}

export interface CursorState<ID extends StableID = StableID> {
  readonly current: ID | null
}

export function createCursorState<ID extends StableID>(
  current: ID | null = null,
): CursorState<ID> {
  return Object.freeze({ current })
}

export function reconcileCursor<ID extends StableID>(
  state: CursorState<ID>,
  domain: CursorDomain<ID>,
  fallback: CursorFallback,
): CursorState<ID> {
  if (state.current !== null && domain.contains(state.current)) return state

  let next: ID | null
  switch (fallback) {
    case 'none':
      next = null
      break
    case 'first':
      next = domain.at(0)
      break
    case 'last':
      next = domain.at(domain.size - 1)
      break
    default:
      return assertNever(fallback)
  }

  return state.current === next ? state : createCursorState(next)
}

/** The items as they were while the cursor stood in them. */
export interface PreviousItems<ID extends StableID = StableID> extends Pick<CursorDomain<ID>, 'size' | 'at'> {
  indexOf(id: ID): number | null
}

/** The item itself, the next one after it that is left, or the nearest one before it. Null when none of them is. */
export function remainingItem<ID extends StableID>(
  previousItems: PreviousItems<ID>,
  current: ID,
  remains: (id: ID) => boolean,
): ID | null {
  if (remains(current)) return current
  const index = previousItems.indexOf(current)
  if (index === null) return null
  for (let next = index + 1; next < previousItems.size; next += 1) {
    const id = previousItems.at(next)
    if (id !== null && remains(id)) return id
  }
  for (let before = index - 1; before >= 0; before -= 1) {
    const id = previousItems.at(before)
    if (id !== null && remains(id)) return id
  }
  return null
}
