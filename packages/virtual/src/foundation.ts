import type { ErrorClass } from '@sectile/core'
import { ZERO_POINT } from '@sectile/core/geometry'
import { failResult, okResult } from '@sectile/core/result'
import type { VirtualError, VirtualErrorCode, VirtualResult } from './error.js'
import type { VirtualLayoutMutation } from './layout/layout.js'

export function ok<T>(value: T): VirtualResult<T> {
  return okResult<T, VirtualErrorCode>(value)
}

/** Whether a value that a caller states as a list of objects is one. */
export function isRecordList(value: unknown): boolean {
  return Array.isArray(value) && value.every(isRecord)
}

/** Whether a layout already holds these entries in this order. Cost: O(n), and one step where the first differs. */
export function holdsSame<T>(held: { readonly size: number; readonly at: (index: number) => T | undefined }, given: readonly T[], same: (left: T, right: T) => boolean): boolean {
  return held.size === given.length && given.every((entry, index) => same(held.at(index)!, entry))
}

export function noOp<State>(state: State): VirtualResult<VirtualLayoutMutation<State>> {
  return ok(Object.freeze({ state, scrollDelta: ZERO_POINT }))
}

export function fail<T = never, Code extends VirtualErrorCode = VirtualErrorCode>(
  errorClass: ErrorClass,
  code: Code,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): VirtualResult<T, Code> {
  return failResult<T, Code>(errorClass, code, message, details)
}

export function validateMaxItems(value: number): VirtualError | null {
  if (Number.isSafeInteger(value) && value >= 0) return null
  return {
    class: 'construction',
    code: 'invalid-max-items',
    message: 'maxItems must be a non-negative safe integer.',
    details: { maxItems: value },
  }
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Whether the parts of a sequence patch can be read. What they say is for the sequence to judge. */
export function isSequencePatch(patch: unknown): boolean {
  return isRecord(patch) && (patch['type'] === 'move' || (patch['type'] === 'splice' && Array.isArray(patch['inserted'])))
}

/** The refusal of a batch that cannot be read or that belongs to an earlier layout. */
export function measurementBatchFailure(
  batch: { readonly generation: number; readonly measurements: readonly unknown[] },
  activeGeneration: number,
): VirtualResult<never> | null {
  if (!isRecord(batch) || !Array.isArray(batch.measurements)) {
    return fail('transition-rejection', 'virtual-layout-measurement-invalid', 'A measurement batch requires a generation and a list of measurements.', { batch })
  }
  return batch.generation === activeGeneration ? null
    : fail('transition-rejection', 'virtual-layout-measurement-stale', 'Measurement generation is stale.', { generation: batch.generation, activeGeneration })
}

export function preflightSequenceSplice(
  domain: { readonly size: number; readonly maxItems: number },
  index: number,
  deleteCount: number,
  insertedCount: number,
): VirtualResult<true> {
  const size = domain.size
  if (index > size || deleteCount > size - index) {
    return fail(
      'transition-rejection',
      'sequence-patch-invalid',
      'Sequence patch must identify a valid post-removal destination and source range.',
      { index, deleteCount, insertedCount, size },
    )
  }
  const retainedSize = size - deleteCount
  if (insertedCount > domain.maxItems - retainedSize) {
    return fail('resource-rejection', 'item-ceiling-exceeded', 'Sequence exceeds maxItems.', {
      size: retainedSize + insertedCount,
      maxItems: domain.maxItems,
    })
  }
  return ok(true)
}
