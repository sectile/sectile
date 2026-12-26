import {
  DEFAULT_MAX_ID_CODE_UNITS,
  type Result,
  type SectileError,
  type StableID,
} from '../../shared.js'
import type { CoreErrorCode } from '../../error-code.js'
import { asTransitionRejection, failResult as fail, okResult as ok } from '../../result.js'

export { asTransitionRejection, fail, ok }

type SafeCeilingName =
  | 'columnCount'
  | 'count'
  | 'itemsPerPage'
  | 'maxCells'
  | 'maxCodeUnits'
  | 'maxColumns'
  | 'maxCount'
  | 'maxCursors'
  | 'maxDecimalCodeUnits'
  | 'maxDepth'
  | 'maxExponent'
  | 'maxIDCodeUnits'
  | 'maxItems'
  | 'maxOperations'
  | 'maxRows'
  | 'maxScale'
  | 'maxTokens'
  | 'siblingCount'
  | 'total'

const safeCeilingErrorCodes: Readonly<Record<SafeCeilingName, CoreErrorCode>> = Object.freeze({
  columnCount: 'invalid-column-count',
  count: 'invalid-count',
  itemsPerPage: 'invalid-items-per-page',
  maxCells: 'invalid-max-cells',
  maxCodeUnits: 'invalid-max-code-units',
  maxColumns: 'invalid-max-columns',
  maxCount: 'invalid-max-count',
  maxCursors: 'invalid-max-cursors',
  maxDecimalCodeUnits: 'invalid-max-decimal-code-units',
  maxDepth: 'invalid-max-depth',
  maxExponent: 'invalid-max-exponent',
  maxIDCodeUnits: 'invalid-max-id-code-units',
  maxItems: 'invalid-max-items',
  maxOperations: 'invalid-max-operations',
  maxRows: 'invalid-max-rows',
  maxScale: 'invalid-max-scale',
  maxTokens: 'invalid-max-tokens',
  siblingCount: 'invalid-sibling-count',
  total: 'invalid-total',
})

/** The errors that {@link throwAll} made. An `AggregateError` of an application is one failure. */
const collected = new WeakSet<object>()

/**
 * Runs every step that is attempted, also after one that failed. Then it throws one failure as it is, and several
 * together in the order in which they happened. One of these inside another gives its failures one by one.
 */
export function attemptAll(run: (attempt: (step: () => void) => void) => void): void {
  const errors: unknown[] = []
  run((step) => { attempt(errors, step) })
  throwAll(errors)
}

/** Runs a step and keeps what it throws, so that the steps after it can run. */
export function attempt(errors: unknown[], step: () => void): void {
  try { step() }
  catch (error) {
    if (error instanceof AggregateError && collected.has(error)) errors.push(...error.errors)
    else errors.push(error)
  }
}

/** Throws what failed as {@link attemptAll} does. */
export function throwAll(errors: readonly unknown[]): void {
  if (errors.length === 1) throw errors[0]
  if (errors.length < 2) return
  const error = new AggregateError(errors, 'Several callbacks failed.')
  collected.add(error)
  throw error
}

const canonicalOwners = new WeakMap<object, object>()

export function bindCanonicalState<State extends object>(owner: object, state: State): State {
  canonicalOwners.set(state, owner)
  return state
}

export function hasCanonicalState(owner: object, state: object): boolean {
  return canonicalOwners.get(state) === owner
}

/** What a state was made for, such as the items that were there before other ones took their place. */
export function canonicalOwner(state: object): object | undefined {
  return canonicalOwners.get(state)
}

export function memoizeWeak<Key extends object, Value>(
  cache: WeakMap<Key, Value>,
  key: Key,
  create: (key: Key) => Value,
): Value {
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  const value = create(key)
  cache.set(key, value)
  return value
}

export function memoizeWeakPair<Owner extends object, Key extends object, Value>(
  cache: WeakMap<Owner, WeakMap<Key, Value>>,
  owner: Owner,
  key: Key,
  create: (owner: Owner, key: Key) => Value,
): Value {
  let owned = cache.get(owner)
  if (owned === undefined) {
    owned = new WeakMap()
    cache.set(owner, owned)
  }
  const cached = owned.get(key)
  if (cached !== undefined) return cached
  const value = create(owner, key)
  owned.set(key, value)
  return value
}

export function resourceError<Code extends string = CoreErrorCode>(
  code: Code,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): SectileError<Code> {
  return {
    class: 'resource-rejection',
    code,
    message,
    ...(details === undefined ? {} : { details }),
  }
}

/** What a transition answers to an error of a check, as {@link asTransitionRejection} does. */
export function rejectTransition(error: SectileError): Result<never> {
  return asTransitionRejection<never, CoreErrorCode>({ ok: false, error })
}

/**
 * The state that a transition works on. One that was not made for this owner is made anew from its parts, so nothing that
 * its holder may still change gets into a state that is trusted.
 */
export function adoptState<State extends object>(owner: object, state: State, create: () => Result<State>): Result<State> {
  return hasCanonicalState(owner, state) ? ok(state) : asTransitionRejection(create())
}

export function isWellFormedUTF16(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false
      index += 1
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return false
    }
  }
  return true
}

export function validateStableID(
  id: unknown,
  maxIDCodeUnits: number = DEFAULT_MAX_ID_CODE_UNITS,
): SectileError | null {
  if (typeof id === 'number') {
    if (Number.isSafeInteger(id) && !Object.is(id, -0)) return null
    return {
      class: 'construction',
      code: 'invalid-id-type',
      message: 'Numeric stable IDs must be safe integers other than negative zero.',
      details: { id },
    }
  }
  if (typeof id !== 'string') {
    return {
      class: 'construction',
      code: 'invalid-id-type',
      message: 'Stable IDs must be strings or safe integers.',
      details: { receivedType: typeof id },
    }
  }
  if (!Number.isSafeInteger(maxIDCodeUnits) || maxIDCodeUnits < 1) {
    return {
      class: 'construction',
      code: 'invalid-max-id-code-units',
      message: 'maxIDCodeUnits must be a positive safe integer.',
      details: { maxIDCodeUnits },
    }
  }
  if (id.length === 0) {
    return {
      class: 'construction',
      code: 'empty-id',
      message: 'Stable IDs must not be empty.',
    }
  }
  if (!isWellFormedUTF16(id)) {
    return {
      class: 'construction',
      code: 'ill-formed-id',
      message: 'Stable IDs must be well-formed UTF-16 strings.',
      details: { id },
    }
  }
  if (id.length > maxIDCodeUnits) {
    return {
      class: 'resource-rejection',
      code: 'id-code-unit-ceiling-exceeded',
      message: 'Stable ID exceeds maxIDCodeUnits.',
      details: { idCodeUnits: id.length, maxIDCodeUnits },
    }
  }
  return null
}

export function isStableID(value: unknown): value is StableID {
  return typeof value === 'string'
    || (typeof value === 'number' && Number.isSafeInteger(value) && !Object.is(value, -0))
}

export function validateSafeCeiling(
  value: number,
  name: SafeCeilingName,
  minimum = 0,
): SectileError | null {
  if (!Number.isSafeInteger(value) || value < minimum) {
    return {
      class: 'construction',
      code: safeCeilingErrorCodes[name],
      message: `${name} must be a safe integer greater than or equal to ${minimum}.`,
      details: { [name]: value },
    }
  }
  return null
}

export function normalizeMaxScan(maxScan: number | undefined): number | SectileError {
  if (maxScan === undefined) return Number.MAX_SAFE_INTEGER
  if (!Number.isSafeInteger(maxScan) || maxScan < 0) {
    return {
      class: 'construction',
      code: 'invalid-scan-ceiling',
      message: 'maxScan must be a non-negative safe integer.',
      details: { maxScan },
    }
  }
  return maxScan
}

export function freezeArray<T>(values: readonly T[]): readonly T[] {
  return Object.freeze([...values])
}

export function assertNever(value: never): never {
  throw new Error(`Internal invariant breach: unexpected value ${String(value)}`)
}

export function validateUniqueIDs<ID extends StableID>(
  ids: readonly ID[],
  maxIDCodeUnits: number,
  indexByID?: Map<ID, number>,
  firstIndex = 0,
): Result<readonly ID[]> {
  const snapshot: ID[] = []
  const seen = indexByID ?? new Map<ID, number>()
  const size = ids.length
  for (let index = 0; index < size; index += 1) {
    const id = ids[index]!
    const idError = validateStableID(id, maxIDCodeUnits)
    if (idError !== null) {
      return { ok: false, error: { ...idError, details: { ...idError.details, index: firstIndex + index } } }
    }
    if (seen.has(id)) {
      return fail('construction', 'duplicate-id', 'Stable identities must be unique.', {
        id,
        index: firstIndex + index,
      })
    }
    seen.set(id, index)
    snapshot.push(id)
  }
  return ok(Object.freeze(snapshot))
}
