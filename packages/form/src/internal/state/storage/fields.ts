import type { Field, IssueSource } from '../state.contracts.js'
import { deleted, DeltaIndex, DeltaSet } from './delta.js'
import type { StableID } from '@sectile/core'

const CHUNK_SIZE = 64

export interface PathOwnerNode<ID extends StableID> {
  owner: ID | null
  children: Map<string, PathOwnerNode<ID>> | null
}

interface PathOwnerCache<ID extends StableID> {
  queried: boolean
  root: PathOwnerNode<ID> | null
}

/** Field slots in order; a removed field leaves an empty slot until the store compacts. */
type Chunks<ID extends StableID> = readonly (readonly (Field<ID> | undefined)[])[]

/**
 * Field slots for one store generation. Generations derived by appending and
 * removing share one position map whose entries are never overwritten; a slot
 * belongs to an ID only while this generation's chunks hold that ID there.
 */
export class FieldIndex<ID extends StableID> {
  readonly #positions: Map<ID, number>
  readonly #chunks: Chunks<ID>

  public constructor(positions: Map<ID, number>, chunks: Chunks<ID>) {
    this.#positions = positions
    this.#chunks = chunks
  }

  public get(id: ID): number | undefined {
    const slot = this.#positions.get(id)
    return slot !== undefined && this.#chunks[slot >> 6]?.[slot & 63]?.id === id ? slot : undefined
  }

  public has(id: ID): boolean { return this.get(id) !== undefined }

  /** Places an unregistered ID; an ID that another generation already placed starts a fresh map. */
  public place(id: ID, slot: number, chunks: Chunks<ID>): FieldIndex<ID> {
    let positions = this.#positions
    if (positions.has(id)) {
      positions = new Map()
      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index]!
        for (let offset = 0; offset < chunk.length; offset += 1) {
          const field = chunk[offset]
          if (field !== undefined) positions.set(field.id, index * CHUNK_SIZE + offset)
        }
      }
    }
    positions.set(id, slot)
    return new FieldIndex(positions, chunks)
  }

  /** The same positions read through chunks that keep every slot's ID or empty it. */
  public within(chunks: Chunks<ID>): FieldIndex<ID> {
    return new FieldIndex(this.#positions, chunks)
  }
}

export interface FieldStore<ID extends StableID> {
  /** Registered fields. */
  readonly size: number
  /** Occupied and empty slots; equals `size` while no removal is pending compaction. */
  readonly slots: number
  readonly pathOwners: PathOwnerCache<ID>
  readonly chunks: Chunks<ID>
  readonly indexByID: FieldIndex<ID>
  readonly issueOwnerByID: DeltaIndex<StableID, ID>
  readonly fieldIDsBySource: ReadonlyMap<IssueSource, DeltaSet<ID>>
  readonly touchedCount: number
  readonly dirtyCount: number
  readonly invalidCount: number
}

const projections = new WeakMap<object, readonly Field<StableID>[]>()

export function createFieldStore<ID extends StableID>(
  fields: readonly Field<ID>[],
): FieldStore<ID> {
  const chunks: (readonly Field<ID>[])[] = []
  const indexByID = new Map<ID, number>()
  const issueOwnerByID = new Map<StableID, ID>()
  const mutableIDsBySource = new Map<IssueSource, Set<ID>>()
  let touchedCount = 0
  let dirtyCount = 0
  let invalidCount = 0
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index]!
    indexByID.set(field.id, index)
    if (field.touched) touchedCount += 1
    if (field.dirty) dirtyCount += 1
    if (!field.valid) invalidCount += 1
    for (const issue of field.issues) {
      issueOwnerByID.set(issue.id, field.id)
    }
    for (const issue of [...field.issues, ...field.relatedIssues]) {
      let owners = mutableIDsBySource.get(issue.source)
      if (owners === undefined) {
        owners = new Set<ID>()
        mutableIDsBySource.set(issue.source, owners)
      }
      owners.add(field.id)
    }
    if (index % CHUNK_SIZE === 0) chunks.push([]);
    (chunks[chunks.length - 1] as Field<ID>[]).push(field)
  }
  const fieldIDsBySource = new Map<IssueSource, DeltaSet<ID>>()
  for (const [source, ids] of mutableIDsBySource) {
    fieldIDsBySource.set(source, DeltaSet.from(ids))
  }
  const frozenChunks = Object.freeze(chunks.map((chunk) => Object.freeze(chunk)))
  return Object.freeze({
    size: fields.length,
    slots: fields.length,
    pathOwners: { queried: false, root: null },
    chunks: frozenChunks,
    indexByID: new FieldIndex(indexByID, frozenChunks),
    issueOwnerByID: DeltaIndex.from(issueOwnerByID),
    fieldIDsBySource,
    touchedCount,
    dirtyCount,
    invalidCount,
  })
}

function fieldAt<ID extends StableID>(
  store: FieldStore<ID>,
  index: number,
): Field<ID> | undefined {
  return store.chunks[Math.floor(index / CHUNK_SIZE)]?.[
    index % CHUNK_SIZE
  ]
}

export function getStoredField<ID extends StableID>(
  store: FieldStore<ID>,
  id: ID,
): Field<ID> | undefined {
  const index = store.indexByID.get(id)
  return index === undefined ? undefined : fieldAt(store, index)
}

export function materializeFields<ID extends StableID>(
  store: FieldStore<ID>,
): readonly Field<ID>[] {
  const cached = projections.get(store as object)
  if (cached !== undefined) return cached as readonly Field<ID>[]
  const fields: Field<ID>[] = []
  for (const chunk of store.chunks) {
    for (const field of chunk) if (field !== undefined) fields.push(field)
  }
  Object.freeze(fields)
  projections.set(store as object, fields as readonly Field<StableID>[])
  return fields
}

/**
 * Appends one unregistered field without direct or related issues, copying only
 * the outer chunk vector and the tail chunk. Issue indexes are shared.
 */
export function appendStoredField<ID extends StableID>(
  store: FieldStore<ID>,
  field: Field<ID>,
): FieldStore<ID> {
  const chunks = store.chunks.slice()
  if (store.slots % CHUNK_SIZE === 0) chunks.push(Object.freeze([field]))
  else chunks[chunks.length - 1] = Object.freeze([...chunks[chunks.length - 1]!, field])
  Object.freeze(chunks)
  return Object.freeze({
    ...store,
    size: store.size + 1,
    slots: store.slots + 1,
    // Unnamed fields own no paths, so the generation's path-owner cache stays valid.
    pathOwners: field.name === null ? store.pathOwners : { queried: false, root: null },
    chunks,
    indexByID: store.indexByID.place(field.id, store.slots, chunks),
    touchedCount: store.touchedCount + Number(field.touched),
    dirtyCount: store.dirtyCount + Number(field.dirty),
  })
}

/**
 * Removes one registered field by emptying its slot, copying only the outer
 * chunk vector and that chunk. Callers repair issues that relate to the field.
 * Once empty slots outnumber fields, the store compacts in field order.
 */
export function removeStoredField<ID extends StableID>(
  store: FieldStore<ID>,
  field: Field<ID>,
): FieldStore<ID> {
  if ((store.slots - store.size + 1) * 2 > store.slots) {
    return createFieldStore(materializeFields(store).filter((candidate) => candidate !== field))
  }
  const slot = store.indexByID.get(field.id)!
  const chunks = store.chunks.slice()
  const chunk = chunks[slot >> 6]!.slice()
  chunk[slot & 63] = undefined
  chunks[slot >> 6] = Object.freeze(chunk)
  Object.freeze(chunks)
  const removedIssues = new Map<StableID, typeof deleted>()
  for (const issue of field.issues) removedIssues.set(issue.id, deleted)
  let sources: Map<IssueSource, DeltaSet<ID>> | null = null
  for (const issues of [field.issues, field.relatedIssues]) {
    for (const issue of issues) {
      sources ??= new Map(store.fieldIDsBySource)
      sources.set(issue.source, (sources.get(issue.source) ?? DeltaSet.from<ID>([])).update([], [field.id]))
    }
  }
  return Object.freeze({
    size: store.size - 1,
    slots: store.slots,
    pathOwners: field.name === null ? store.pathOwners : { queried: false, root: null },
    chunks,
    indexByID: store.indexByID.within(chunks),
    issueOwnerByID: store.issueOwnerByID.update(removedIssues),
    fieldIDsBySource: sources ?? store.fieldIDsBySource,
    touchedCount: store.touchedCount - Number(field.touched),
    dirtyCount: store.dirtyCount - Number(field.dirty),
    invalidCount: store.invalidCount - Number(!field.valid),
  })
}

export function replaceStoredFields<ID extends StableID>(
  store: FieldStore<ID>,
  replacements: ReadonlyMap<ID, Field<ID>>,
): FieldStore<ID> {
  if (replacements.size === 0) return store
  const chunks = [...store.chunks]
  const copiedChunks = new Set<number>()
  for (const [id, field] of replacements) {
    const index = store.indexByID.get(id)
    if (index === undefined) continue
    const chunkIndex = Math.floor(index / CHUNK_SIZE)
    if (!copiedChunks.has(chunkIndex)) {
      chunks[chunkIndex] = [...chunks[chunkIndex]!]
      copiedChunks.add(chunkIndex)
    }
    (chunks[chunkIndex] as (Field<ID> | undefined)[])[index % CHUNK_SIZE] = field
  }
  return createFieldStoreFromChunks(store, chunks, replacements)
}

function createFieldStoreFromChunks<ID extends StableID>(
  previous: FieldStore<ID>,
  mutableChunks: Chunks<ID>,
  replacements: ReadonlyMap<ID, Field<ID>>,
): FieldStore<ID> {
  const chunks = Object.freeze(mutableChunks.map((chunk) => Object.freeze(chunk)))
  const issueOwnerChanges = new Map<StableID, ID | typeof deleted>()
  const fieldIDsBySource = new Map(previous.fieldIDsBySource)
  const touchedSources = new Set<IssueSource>()
  let touchedCount = previous.touchedCount
  let dirtyCount = previous.dirtyCount
  let invalidCount = previous.invalidCount
  let pathOwners = previous.pathOwners
  for (const [id, next] of replacements) {
    const current = getStoredField(previous, id)
    if (current === undefined || current === next) continue
    if (current.name !== next.name && pathOwners === previous.pathOwners) pathOwners = { queried: false, root: null }
    touchedCount += Number(next.touched) - Number(current.touched)
    dirtyCount += Number(next.dirty) - Number(current.dirty)
    invalidCount += Number(!next.valid) - Number(!current.valid)
    for (const issue of current.issues) {
      issueOwnerChanges.set(issue.id, deleted)
      touchedSources.add(issue.source)
    }
    for (const issue of current.relatedIssues) touchedSources.add(issue.source)
  }
  for (const [id, next] of replacements) {
    const current = getStoredField(previous, id)
    if (current === undefined || current === next) continue
    for (const issue of next.issues) {
      issueOwnerChanges.set(issue.id, id)
      touchedSources.add(issue.source)
    }
    for (const issue of next.relatedIssues) touchedSources.add(issue.source)
  }
  for (const source of touchedSources) {
    const add: ID[] = []
    const remove: ID[] = []
    for (const [id, next] of replacements) {
      const current = getStoredField(previous, id)
      if (current !== undefined && fieldHasIssueSource(current, source)) remove.push(id)
      if (fieldHasIssueSource(next, source)) add.push(id)
    }
    const current = fieldIDsBySource.get(source) ?? DeltaSet.from<ID>([])
    fieldIDsBySource.set(source, current.update(add, remove))
  }
  return Object.freeze({
    size: previous.size,
    slots: previous.slots,
    pathOwners,
    chunks,
    // Replacements keep every slot's ID; reading through the new chunks retains no replaced field.
    indexByID: previous.indexByID.within(chunks),
    issueOwnerByID: previous.issueOwnerByID.update(issueOwnerChanges),
    fieldIDsBySource,
    touchedCount,
    dirtyCount,
    invalidCount,
  })
}

function fieldHasIssueSource<ID extends StableID>(
  field: Field<ID>,
  source: IssueSource,
): boolean {
  return field.issues.some((issue) => issue.source === source)
    || field.relatedIssues.some((issue) => issue.source === source)
}
