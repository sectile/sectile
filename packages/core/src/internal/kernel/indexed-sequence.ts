import {
  type BoundaryPolicy,
  type Direction,
  type MoveResult,
  type Result,
  type ScanOptions,
  type SectileError,
  type StableID,
} from '../../shared.js'
import { freezeArray, normalizeMaxScan, ok, rejectTransition, resourceError } from './foundation.js'

export interface SequenceView<ID extends StableID> {
  readonly size: number
  readonly ids: readonly ID[]
  readonly maxItems: number
  readonly maxIDCodeUnits: number
  at(index: number): ID | null
  indexOf(id: ID): number | null
  contains(id: ID): boolean
  compare(left: ID, right: ID): -1 | 0 | 1 | null
  project(predicate: (id: ID, index: number) => boolean): SequenceView<ID>
  move(
    current: ID,
    direction: Direction,
    boundary?: BoundaryPolicy,
    options?: ScanOptions<ID>,
  ): MoveResult<ID>
}

export type IndexedSequencePatch<ID extends StableID> =
  | {
      readonly type: 'splice'
      readonly index: number
      readonly deleteCount: number
      readonly inserted: readonly ID[]
    }
  | {
      readonly type: 'move'
      readonly from: number
      readonly to: number
      readonly count: number
    }

export const DEFAULT_MAX_SEQUENCE_ITEMS = 100_000

const MAX_PATCH_DEPTH = 32
const MAX_NATIVE_SPLICE_ITEMS = 4_096

export class IndexedSequence<ID extends StableID> implements SequenceView<ID> {
  public readonly ids: readonly ID[]
  public readonly maxItems: number
  public readonly maxIDCodeUnits: number
  readonly #index: ReadonlyMap<ID, number>

  public constructor(
    ids: readonly ID[],
    maxItems: number = DEFAULT_MAX_SEQUENCE_ITEMS,
    maxIDCodeUnits = 1_024,
    index?: ReadonlyMap<ID, number>,
  ) {
    this.ids = Object.isFrozen(ids) ? ids : freezeArray(ids)
    this.maxItems = maxItems
    this.maxIDCodeUnits = maxIDCodeUnits
    if (index === undefined) {
      const built = new Map<ID, number>()
      for (let position = 0; position < this.ids.length; position += 1) {
        const id = this.ids[position]
        if (id !== undefined) built.set(id, position)
      }
      this.#index = built
    } else {
      this.#index = index
    }
    Object.freeze(this)
  }

  public get size(): number {
    return this.ids.length
  }

  public at(index: number): ID | null {
    return Number.isSafeInteger(index) && index >= 0 && index < this.ids.length
      ? (this.ids[index] ?? null)
      : null
  }

  public indexOf(id: ID): number | null {
    return this.#index.get(id) ?? null
  }

  public contains(id: ID): boolean {
    return this.#index.has(id)
  }

  public compare(left: ID, right: ID): -1 | 0 | 1 | null {
    const leftIndex = this.#index.get(left)
    const rightIndex = this.#index.get(right)
    if (leftIndex === undefined || rightIndex === undefined) return null
    return leftIndex === rightIndex ? 0 : leftIndex < rightIndex ? -1 : 1
  }

  public project(predicate: (id: ID, index: number) => boolean): IndexedSequence<ID> {
    return new IndexedSequence(
      this.ids.filter(predicate),
      this.maxItems,
      this.maxIDCodeUnits,
    )
  }

  public move(
    current: ID,
    direction: Direction,
    boundary: BoundaryPolicy = 'stop',
    options: ScanOptions<ID> = {},
  ): MoveResult<ID> {
    return moveInSequence(this, current, direction, boundary, options)
  }
}

/** One patch over a flat order, with the ones before it. It names no view, so a former order can be collected with its view. */
interface PatchRecord<ID extends StableID> {
  readonly patch: IndexedSequencePatch<ID>
  /** Where the inserted items lie among each other. A move inserts none. */
  readonly insertedIndex: ReadonlyMap<ID, number> | null
  readonly previous: PatchRecord<ID> | null
}

export class PatchedSequence<ID extends StableID> implements SequenceView<ID> {
  public readonly size: number
  public readonly maxItems: number
  public readonly maxIDCodeUnits: number
  public readonly depth: number
  public readonly changedCardinality: number
  readonly #base: SequenceView<ID>
  readonly #last: PatchRecord<ID>
  #materialized: readonly ID[] | null = null

  public constructor(
    parent: SequenceView<ID>,
    patch: IndexedSequencePatch<ID>,
    maxItems: number,
    maxIDCodeUnits: number,
    insertedIndex: ReadonlyMap<ID, number> | null,
  ) {
    const patched = parent instanceof PatchedSequence && parent.depth < MAX_PATCH_DEPTH ? parent : null
    this.#base = patched !== null ? patched.#base
      : parent instanceof PatchedSequence ? new IndexedSequence(parent.ids, parent.maxItems, parent.maxIDCodeUnits) : parent
    this.#last = { patch, insertedIndex, previous: patched === null ? null : patched.#last }
    this.size = patch.type === 'splice'
      ? parent.size - patch.deleteCount + patch.inserted.length
      : parent.size
    this.maxItems = maxItems
    this.maxIDCodeUnits = maxIDCodeUnits
    this.depth = (patched?.depth ?? 0) + 1
    this.changedCardinality = (patched?.changedCardinality ?? 0)
      + (patch.type === 'splice' ? patch.deleteCount + patch.inserted.length : patch.count)
    Object.freeze(this)
  }

  public get ids(): readonly ID[] {
    if (this.#materialized !== null) return this.#materialized
    this.#materialized = Object.freeze(this.copyIDs())
    return this.#materialized
  }

  public copyIDs(): ID[] {
    const patches: IndexedSequencePatch<ID>[] = []
    for (let record: PatchRecord<ID> | null = this.#last; record !== null; record = record.previous) patches.push(record.patch)
    let ids = [...this.#base.ids]
    for (let index = patches.length - 1; index >= 0; index -= 1) {
      const patch = patches[index]
      if (patch?.type === 'splice') {
        ids = spliceSequenceArray(ids, patch.index, patch.deleteCount, patch.inserted)
      } else if (patch !== undefined && patch.count > 0 && patch.from !== patch.to) {
        moveSequenceArray(ids, patch.from, patch.to, patch.count)
      }
    }
    return ids
  }

  public at(index: number): ID | null {
    if (!Number.isSafeInteger(index) || index < 0 || index >= this.size) return null
    if (this.#materialized !== null) return this.#materialized[index]!
    let place = index
    for (let record: PatchRecord<ID> | null = this.#last; record !== null; record = record.previous) {
      const { patch } = record
      if (patch.type === 'move') place = parentIndexForMove(place, patch)
      else if (place >= patch.index) {
        const inserted = place - patch.index
        if (inserted < patch.inserted.length) return patch.inserted[inserted]!
        place += patch.deleteCount - patch.inserted.length
      }
    }
    return this.#base.at(place)
  }

  public indexOf(id: ID): number | null {
    return indexAfter(this.#base, this.#last, id)
  }

  public contains(id: ID): boolean {
    return this.indexOf(id) !== null
  }

  public compare(left: ID, right: ID): -1 | 0 | 1 | null {
    const leftIndex = this.indexOf(left)
    const rightIndex = this.indexOf(right)
    if (leftIndex === null || rightIndex === null) return null
    return leftIndex === rightIndex ? 0 : leftIndex < rightIndex ? -1 : 1
  }

  public project(predicate: (id: ID, index: number) => boolean): IndexedSequence<ID> {
    return new IndexedSequence(
      this.ids.filter(predicate),
      this.maxItems,
      this.maxIDCodeUnits,
    )
  }

  public move(
    current: ID,
    direction: Direction,
    boundary: BoundaryPolicy = 'stop',
    options: ScanOptions<ID> = {},
  ): MoveResult<ID> {
    return moveInSequence(this, current, direction, boundary, options)
  }
}

/** Where an item lies after a patch and the ones before it. */
function indexAfter<ID extends StableID>(base: SequenceView<ID>, record: PatchRecord<ID> | null, id: ID): number | null {
  if (record === null) return base.indexOf(id)
  const { patch, insertedIndex } = record
  const inserted = insertedIndex?.get(id)
  if (patch.type === 'splice' && inserted !== undefined) return patch.index + inserted
  const previous = indexAfter(base, record.previous, id)
  if (previous === null) return null
  if (patch.type === 'move') return movedIndex(previous, patch)
  if (previous < patch.index) return previous
  return previous < patch.index + patch.deleteCount ? null : previous - patch.deleteCount + patch.inserted.length
}

export function spliceSequenceArray<ID extends StableID>(
  ids: ID[],
  index: number,
  deleteCount: number,
  inserted: readonly ID[],
): ID[] {
  if (inserted.length <= MAX_NATIVE_SPLICE_ITEMS) {
    ids.splice(index, deleteCount, ...inserted)
    return ids
  }
  const next = new Array<ID>(ids.length - deleteCount + inserted.length)
  let write = 0
  for (; write < index; write += 1) next[write] = ids[write]!
  for (let source = 0; source < inserted.length; source += 1, write += 1) {
    next[write] = inserted[source]!
  }
  for (let source = index + deleteCount; source < ids.length; source += 1, write += 1) {
    next[write] = ids[source]!
  }
  return next
}

export function moveSequenceArray<ID extends StableID>(
  ids: ID[],
  from: number,
  to: number,
  count: number,
): void {
  if (count <= MAX_NATIVE_SPLICE_ITEMS) {
    const moved = ids.splice(from, count)
    ids.splice(to, 0, ...moved)
    return
  }
  const moved = ids.slice(from, from + count)
  if (to < from) ids.copyWithin(to + count, to, from)
  else ids.copyWithin(from, from + count, to + count)
  for (let index = 0; index < moved.length; index += 1) ids[to + index] = moved[index]!
}

function parentIndexForMove<ID extends StableID>(
  index: number,
  patch: Extract<IndexedSequencePatch<ID>, { readonly type: 'move' }>,
): number {
  if (patch.count === 0 || patch.from === patch.to) return index
  const movedEnd = patch.to + patch.count
  if (index >= patch.to && index < movedEnd) return patch.from + index - patch.to
  if (patch.to < patch.from) {
    if (index >= movedEnd && index < patch.from + patch.count) return index - patch.count
    return index
  }
  if (index >= patch.from && index < patch.to) return index + patch.count
  return index
}

function movedIndex<ID extends StableID>(
  index: number,
  patch: Extract<IndexedSequencePatch<ID>, { readonly type: 'move' }>,
): number {
  if (patch.count === 0 || patch.from === patch.to) return index
  if (index >= patch.from && index < patch.from + patch.count)
    return patch.to + index - patch.from
  if (patch.to < patch.from) {
    if (index >= patch.to && index < patch.from) return index + patch.count
    return index
  }
  const shiftedEnd = patch.to + patch.count
  if (index >= patch.from + patch.count && index < shiftedEnd) return index - patch.count
  return index
}

export function moveInSequence<ID extends StableID>(
  sequence: Pick<SequenceView<ID>, 'size' | 'at' | 'indexOf'>,
  current: ID,
  direction: Direction,
  boundary: BoundaryPolicy,
  options: ScanOptions<ID>,
): MoveResult<ID> {
  const currentIndex = sequence.indexOf(current)
  if (currentIndex === null) return { kind: 'none', scanned: 0 }
  if (direction !== -1 && direction !== 1) return invalidMovement('invalid-direction')
  if (boundary !== 'stop' && boundary !== 'wrap') return invalidMovement('invalid-boundary')

  const normalized = normalizeMaxScan(options.maxScan)
  if (typeof normalized !== 'number') {
    return { kind: 'rejected', scanned: 0, error: normalized }
  }
  const { eligible } = options
  const size = sequence.size
  let scanned = 0
  let candidateIndex = currentIndex + direction

  while (candidateIndex >= 0 && candidateIndex < size) {
    if (scanned === normalized) return scanRejected(scanned, normalized)
    const candidate = sequence.at(candidateIndex)
    scanned += 1
    if (candidate !== null && eligible?.(candidate) !== false) {
      return { kind: 'found', id: candidate, scanned }
    }
    candidateIndex += direction
  }

  if (boundary === 'wrap') {
    candidateIndex = direction > 0 ? 0 : size - 1
    while (candidateIndex !== currentIndex) {
      if (scanned === normalized) return scanRejected(scanned, normalized)
      const candidate = sequence.at(candidateIndex)
      scanned += 1
      if (candidate !== null && eligible?.(candidate) !== false) {
        return { kind: 'found', id: candidate, scanned }
      }
      candidateIndex += direction
    }
  }

  return { kind: 'none', scanned }
}

export function findEligibleFromEdge<ID extends StableID>(
  sequence: SequenceView<ID>,
  direction: Direction,
  options: ScanOptions<ID> = {},
): Result<ID | null> {
  const maxScan = normalizeMaxScan(options.maxScan)
  if (typeof maxScan !== 'number') return { ok: false, error: maxScan }
  const { eligible } = options
  let scanned = 0
  let index = direction > 0 ? 0 : sequence.size - 1

  while (index >= 0 && index < sequence.size) {
    if (scanned === maxScan) {
      return {
        ok: false,
        error: resourceError(
          'scan-ceiling-reached',
          'Movement reached maxScan before its semantic result was determined.',
          { maxScan },
        ),
      }
    }
    const id = sequence.at(index)
    scanned += 1
    if (id !== null && eligible?.(id) !== false) return ok(id)
    index += direction
  }
  return ok(null)
}

/** Where a movement inside a transition leads, or null when it leads nowhere. */
export function movementTarget<ID extends StableID>(movement: MoveResult<ID>): Result<ID | null> {
  return movement.kind === 'rejected' ? rejectTransition(movement.error) : ok(movement.kind === 'found' ? movement.id : null)
}

function scanRejected<ID extends StableID>(scanned: number, maxScan: number): MoveResult<ID> {
  return {
    kind: 'rejected',
    scanned,
    error: resourceError(
      'scan-ceiling-reached',
      'Movement reached maxScan before its semantic result was determined.',
      { maxScan },
    ),
  }
}

function invalidMovement<ID extends StableID>(
  code: 'invalid-boundary' | 'invalid-direction',
): MoveResult<ID> {
  const error: SectileError = {
    class: 'construction',
    code,
    message: 'Movement received an impossible runtime value.',
  }
  return { kind: 'rejected', scanned: 0, error }
}
