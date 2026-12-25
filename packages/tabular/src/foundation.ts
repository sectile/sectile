import { validateStableID } from '@sectile/core/identity'
import { failResult, okResult, type SectileError } from '@sectile/core/result'
import type { TabularErrorCode, TabularLimits, TabularResult, TabularRowID, TabularView } from './tabular.contracts.js'

export interface VisibleRowIndex {
  readonly indexes: ReadonlyMap<TabularRowID, number>
}

const emptyVisibleRowIndex: VisibleRowIndex = Object.freeze({ indexes: new Map<TabularRowID, number>() })
const rowIndexesByView = new WeakMap<object, VisibleRowIndex>()

/** Keeps the row-to-position index a source already built while preparing the view. */
export function retainVisibleRowIndex(view: object, indexes: ReadonlyMap<TabularRowID, number>): void {
  rowIndexesByView.set(view, Object.freeze({ indexes }))
}

/** Row ID to position among the accepted view's rows; built on first use and kept per view. */
export function visibleRowIndexOf(view: TabularView): VisibleRowIndex {
  const retained = rowIndexesByView.get(view)
  if (retained !== undefined) return retained
  const indexes = new Map<TabularRowID, number>()
  for (let index = 0; index < view.rows.length; index += 1) indexes.set(view.rows[index]!.id, index)
  return indexes.size === 0 ? emptyVisibleRowIndex : Object.freeze({ indexes })
}

export function ok<T>(value: T): TabularResult<T> {
  return okResult<T, TabularErrorCode>(value)
}

export function fail<T = never>(
  errorClass: SectileError<TabularErrorCode>['class'],
  code: TabularErrorCode,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): TabularResult<T> {
  return failResult<T, TabularErrorCode>(errorClass, code, message, details)
}

/** Compares admitted query data by its contents, without serializing or retaining it. */
export function sameQueryValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object'
    || Array.isArray(left) !== Array.isArray(right)) return false
  const leftRecord = left as Readonly<Record<string, unknown>>
  const rightRecord = right as Readonly<Record<string, unknown>>
  const keys = Object.keys(leftRecord)
  return keys.length === Object.keys(rightRecord).length && keys.every(key =>
    Object.hasOwn(rightRecord, key) && sameQueryValue(leftRecord[key], rightRecord[key]))
}

/**
 * An event that fails a construction-time check is a rejected transition, not a failed construction:
 * the same code is reported as `transition-rejection`. Other classes, and successes, pass unchanged.
 */
export function asTransitionRejection<T>(result: TabularResult<T>): TabularResult<T> {
  if (result.ok || result.error.class !== 'construction') return result
  return fail('transition-rejection', result.error.code, result.error.message, result.error.details)
}

export function nextRevision(value: number): TabularResult<number> {
  const next = value + 1
  return value >= 0 && Number.isSafeInteger(next)
    ? ok(next)
    : fail('resource-rejection', 'revision-ceiling-reached', 'Revision exhausted.')
}

export function validateID(
  value: unknown,
  label: string,
  limits: Pick<TabularLimits, 'maxIDCodeUnits'>,
): SectileError<TabularErrorCode> | null {
  const error = validateStableID(value as string, limits.maxIDCodeUnits)
  if (error === null) return null
  if (error.code !== 'id-code-unit-ceiling-exceeded') {
    return Object.freeze({
      class: 'construction',
      code: 'invalid-id',
      message: `${label} must be a non-empty well-formed string.`,
      details: Object.freeze({ label }),
    })
  }
  return Object.freeze({
    class: 'resource-rejection',
    code: 'id-code-unit-ceiling-exceeded',
    message: `${label} exceeds the configured UTF-16 code-unit ceiling.`,
    details: Object.freeze({
      label,
      actual: typeof value === 'string' ? value.length : 0,
      ceiling: limits.maxIDCodeUnits,
    }),
  })
}
