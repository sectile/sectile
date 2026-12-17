import { unwrap } from '../result.js'
import {
  DEFAULT_MAX_ID_CODE_UNITS,
  type ResourceCeilings,
  type Result,
  type StableID,
} from '../shared.js'
import {
  fail,
  freezeArray,
  ok,
  validateSafeCeiling,
  validateStableID,
} from '../internal/kernel/foundation.js'
import { IndexedSequence, type SequenceView } from '../internal/kernel/indexed-sequence.js'
import type { Sequence } from './sequence.js'

export interface TreeNodeInput<ID extends StableID = StableID> {
  readonly id: ID
  readonly parentID: ID | null
}

export interface TreeOptions extends ResourceCeilings {
  readonly maxItems?: number
  readonly maxDepth?: number
}

export interface TreeSubtreeInterval {
  readonly start: number
  readonly endExclusive: number
}

export interface Tree<ID extends StableID = StableID> {
  readonly size: number
  readonly roots: Sequence<ID>
  has(id: ID): boolean
  parentOf(id: ID): ID | null
  childrenOf(id: ID): Sequence<ID> | null
  isLeaf(id: ID): boolean | null
  depthOf(id: ID): number | null
  ancestorsOf(id: ID): readonly ID[] | null
  subtreeIntervalOf(id: ID): TreeSubtreeInterval | null
  preorder(): Sequence<ID>
  postorder(): Sequence<ID>
  normalizeExpansion(expanded: Iterable<ID>): Expansion<ID>
  visible(expansion: Expansion<ID> | Iterable<ID>): Sequence<ID>
}

export interface Expansion<ID extends StableID = StableID> {
  readonly ids: readonly ID[]
  readonly size: number
  has(id: ID): boolean
}

class NormalizedExpansion<ID extends StableID> implements Expansion<ID> {
  public readonly ids: readonly ID[]
  readonly #set: ReadonlySet<ID>

  /** Takes ownership of `ids`, which only normalization constructs. */
  public constructor(ids: ID[]) {
    this.ids = Object.freeze(ids)
    this.#set = new Set(ids)
    Object.freeze(this)
  }

  public get size(): number {
    return this.ids.length
  }

  public has(id: ID): boolean {
    return this.#set.has(id)
  }
}

class IndexedTree<ID extends StableID> implements Tree<ID> {
  public readonly size: number
  public readonly roots: Sequence<ID>
  readonly #parent: ReadonlyMap<ID, ID | null>
  readonly #children: ReadonlyMap<ID, readonly ID[]>
  readonly #depth: ReadonlyMap<ID, number>
  readonly #preorder: readonly ID[]
  readonly #postorder: readonly ID[]
  readonly #preorderIndex: ReadonlyMap<ID, number>
  readonly #subtreeEnds: readonly number[]
  readonly #childViews = new Map<ID, Sequence<ID>>()
  readonly #preorderView: Sequence<ID>
  #postorderView: Sequence<ID> | null = null

  public constructor(
    roots: readonly ID[],
    parent: ReadonlyMap<ID, ID | null>,
    children: ReadonlyMap<ID, readonly ID[]>,
    depth: ReadonlyMap<ID, number>,
    preorder: readonly ID[],
    postorder: readonly ID[],
    preorderIndex: ReadonlyMap<ID, number>,
    subtreeEnds: readonly number[],
    maxItems: number,
    maxIDCodeUnits: number,
  ) {
    this.size = preorder.length
    this.roots = new IndexedSequence(roots, maxItems, maxIDCodeUnits) as SequenceView<ID>
    this.#parent = parent
    this.#children = children
    this.#depth = depth
    // Construction hands over arrays it alone holds, so freezing them in place retains no copy.
    this.#preorder = Object.freeze(preorder)
    this.#postorder = Object.freeze(postorder)
    this.#preorderIndex = preorderIndex
    this.#subtreeEnds = Object.freeze(subtreeEnds)
    this.#preorderView = new IndexedSequence(
      this.#preorder,
      maxItems,
      maxIDCodeUnits,
      preorderIndex,
    ) as SequenceView<ID>
    Object.freeze(this)
  }

  public has(id: ID): boolean {
    return this.#parent.has(id)
  }

  public parentOf(id: ID): ID | null {
    return this.#parent.get(id) ?? null
  }

  public childrenOf(id: ID): Sequence<ID> | null {
    const children = this.#children.get(id)
    if (children === undefined) return null
    const cached = this.#childViews.get(id)
    if (cached !== undefined) return cached
    const view = new IndexedSequence(
      children, this.#preorderView.maxItems, this.#preorderView.maxIDCodeUnits,
    ) as SequenceView<ID>
    this.#childViews.set(id, view)
    return view
  }

  public isLeaf(id: ID): boolean | null {
    const children = this.#children.get(id)
    return children === undefined ? null : children.length === 0
  }

  public depthOf(id: ID): number | null {
    return this.#depth.get(id) ?? null
  }

  public ancestorsOf(id: ID): readonly ID[] | null {
    if (!this.#parent.has(id)) return null
    const result: ID[] = []
    let current = this.#parent.get(id) ?? null
    while (current !== null) {
      result.push(current)
      current = this.#parent.get(current) ?? null
    }
    return freezeArray(result)
  }

  public subtreeIntervalOf(id: ID): TreeSubtreeInterval | null {
    const start = this.#preorderIndex.get(id)
    if (start === undefined) return null
    return Object.freeze({ start, endExclusive: this.#subtreeEnds[start]! })
  }

  public preorder(): Sequence<ID> {
    return this.#preorderView
  }

  public postorder(): Sequence<ID> {
    if (this.#postorderView === null) {
      this.#postorderView = new IndexedSequence(
        this.#postorder, this.#preorderView.maxItems, this.#preorderView.maxIDCodeUnits,
      ) as SequenceView<ID>
    }
    return this.#postorderView
  }

  public normalizeExpansion(expanded: Iterable<ID>): Expansion<ID> {
    // Admitted branches are ordered by their preorder positions: sorting costs O(m log m) for m
    // admitted branches, and a preorder sweep caps the worst case at O(n) once that is cheaper.
    const positions: number[] = []
    for (const id of new Set(expanded)) {
      const position = this.#preorderIndex.get(id)
      if (position !== undefined && this.#children.get(id)!.length > 0) positions.push(position)
    }
    const preorder = this.#preorder
    if (positions.length * Math.log2(positions.length + 1) <= preorder.length) {
      return new NormalizedExpansion(positions.sort((left, right) => left - right).map((position) => preorder[position]!))
    }
    const admitted = new Uint8Array(preorder.length)
    for (const position of positions) admitted[position] = 1
    return new NormalizedExpansion(preorder.filter((_, position) => admitted[position] === 1))
  }

  public visible(expansion: Expansion<ID> | Iterable<ID>): Sequence<ID> {
    const normalized =
      expansion instanceof NormalizedExpansion
        ? expansion
        : this.normalizeExpansion(isExpansion(expansion) ? expansion.ids : expansion)
    const result: ID[] = []
    const stack = [...this.roots.ids].reverse()
    while (stack.length > 0) {
      const id = stack.pop()
      if (id === undefined) continue
      result.push(id)
      if (!normalized.has(id)) continue
      const children = this.#children.get(id) ?? []
      for (let index = children.length - 1; index >= 0; index -= 1) {
        const child = children[index]
        if (child !== undefined) stack.push(child)
      }
    }
    return new IndexedSequence(
      result, this.#preorderView.maxItems, this.#preorderView.maxIDCodeUnits,
    ) as SequenceView<ID>
  }
}

const noChildren: readonly never[] = Object.freeze([])

export function createTree<ID extends StableID>(
  nodes: readonly TreeNodeInput<ID>[],
  options: TreeOptions = {},
): Tree<ID> {
  return unwrap(tryCreateTree(nodes, options))
}

export function tryCreateTree<ID extends StableID>(
  nodes: readonly TreeNodeInput<ID>[],
  options: TreeOptions = {},
): Result<Tree<ID>> {
  const maxItems = options.maxItems ?? 100_000
  const maxDepth = options.maxDepth ?? 1_024
  const maxIDCodeUnits = options.maxIDCodeUnits ?? DEFAULT_MAX_ID_CODE_UNITS
  for (const [value, name] of [
    [maxItems, 'maxItems'],
    [maxDepth, 'maxDepth'],
    [maxIDCodeUnits, 'maxIDCodeUnits'],
  ] as const) {
    const error = validateSafeCeiling(value, name)
    if (error !== null) return { ok: false, error }
  }
  if (maxIDCodeUnits < 1) {
    return fail('construction', 'invalid-max-id-code-units', 'maxIDCodeUnits must be a positive safe integer.', { maxIDCodeUnits })
  }
  const nodeCount = nodes.length
  if (nodeCount > maxItems) {
    return fail('resource-rejection', 'item-ceiling-exceeded', 'Tree exceeds maxItems.', {
      size: nodeCount,
      maxItems,
    })
  }

  const parent = new Map<ID, ID | null>()
  const ids: ID[] = []
  const parentIDs: (ID | null)[] = []
  for (let index = 0; index < nodeCount; index += 1) {
    const node = nodes[index]
    if (node === undefined) {
      return fail('construction', 'invalid-node', 'Tree input must not contain sparse or missing nodes.', { index })
    }
    const id = node.id
    const parentID = node.parentID
    const idError = validateStableID(id, maxIDCodeUnits)
    if (idError !== null) return { ok: false, error: idError }
    // An unchanged size after `set` reveals a duplicate; failure discards the map.
    const admitted = parent.size
    parent.set(id, parentID)
    if (parent.size === admitted) {
      return fail('construction', 'duplicate-id', 'Tree identities must be unique.', {
        id,
        index,
      })
    }
    if (parentID === id) {
      return fail('construction', 'self-parent', 'A tree node cannot be its own parent.', {
        id,
      })
    }
    ids.push(id)
    parentIDs.push(parentID)
  }

  // Branches get their child lists here, in input order; leaves get the shared empty list on visit.
  const children = new Map<ID, readonly ID[]>()
  const roots: ID[] = []
  for (let index = 0; index < nodeCount; index += 1) {
    const id = ids[index]!
    const parentID = parentIDs[index] ?? null
    if (parentID === null) {
      roots.push(id)
      continue
    }
    const siblings = children.get(parentID) as ID[] | undefined
    if (siblings !== undefined) siblings.push(id)
    else if (parent.has(parentID)) children.set(parentID, [id])
    else {
      return fail('construction', 'missing-parent', 'Every non-root parent must exist.', {
        id,
        parentID,
      })
    }
  }

  // Every node has one parent, so a traversal from the roots reaches each node at most once.
  // Stack slot `top` is the depth of the frame walking `stackChildren[top]`.
  const depth = new Map<ID, number>()
  const preorder: ID[] = []
  const postorder: ID[] = []
  const preorderIndex = new Map<ID, number>()
  const subtreeEnds: number[] = []
  const stackID: ID[] = []
  const stackChildren: (readonly ID[])[] = []
  const stackNext: number[] = []
  const stackStart: number[] = []
  for (const root of roots) {
    let top = -1
    let next: ID | undefined = root
    for (;;) {
      if (next !== undefined) {
        top += 1
        if (top > maxDepth) {
          return fail('resource-rejection', 'depth-ceiling-exceeded', 'Tree exceeds maxDepth.', {
            id: next,
            depth: top,
            maxDepth,
          })
        }
        let list = children.get(next)
        if (list === undefined) children.set(next, list = noChildren)
        else Object.freeze(list)
        depth.set(next, top)
        preorderIndex.set(next, preorder.length)
        stackID[top] = next
        stackChildren[top] = list
        stackNext[top] = 0
        stackStart[top] = preorder.length
        preorder.push(next)
      }
      const list = stackChildren[top]!
      const child = stackNext[top]!
      if (child < list.length) {
        stackNext[top] = child + 1
        next = list[child]
        continue
      }
      postorder.push(stackID[top]!)
      subtreeEnds[stackStart[top]!] = preorder.length
      next = undefined
      if (--top < 0) break
    }
  }

  if (preorder.length !== nodeCount) {
    const unvisited = ids.find((id) => !preorderIndex.has(id))
    return fail('construction', 'cycle', 'Every tree node must be reachable from a root.', {
      ...(unvisited === undefined ? {} : { id: unvisited }),
    })
  }

  return ok(new IndexedTree(
    roots,
    parent,
    children,
    depth,
    preorder,
    postorder,
    preorderIndex,
    subtreeEnds,
    maxItems,
    maxIDCodeUnits,
  ))
}

function isExpansion<ID extends StableID>(value: Expansion<ID> | Iterable<ID>): value is Expansion<ID> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ids' in value &&
    Array.isArray((value as Expansion<ID>).ids)
  )
}

export type { Result, StableID } from '../shared.js'
