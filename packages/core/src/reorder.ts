import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { unwrap } from './result.js'
import {
  applySequencePatch,
  tryCreateSequence,
  type Sequence,
  type SequencePatch,
} from './structures/sequence.js'
import { tryCreateTree, type Tree, type TreeNodeInput } from './structures/tree.js'
import type { Result, StableID } from './shared.js'

export interface SequenceReorderState<ID extends StableID = StableID> {
  readonly ids: readonly ID[]
}

/** Every event moves items before one that stays. An item that moves itself stands for the next one that stays. */
export type SequenceReorderEvent<ID extends StableID = StableID> =
  | { readonly type: 'move-before'; readonly id: ID; readonly targetID: ID }
  | { readonly type: 'move-after'; readonly id: ID; readonly targetID: ID }
  | { readonly type: 'move-to-start'; readonly id: ID }
  | { readonly type: 'move-to-end'; readonly id: ID }
  /** Moves the items in the order given, as one change; `null` puts them at the end. */
  | { readonly type: 'move-items'; readonly ids: readonly ID[]; readonly beforeID: ID | null }

export type SequenceReorderItemsMove<ID extends StableID = StableID> =
  Extract<SequenceReorderEvent<ID>, { readonly type: 'move-items' }>

export type SequenceReorderCommand<ID extends StableID = StableID> = {
  readonly type: 'sequence-order-changed'
  /** The smallest range that changed. Items that stood together move together. */
  readonly patch: SequencePatch<ID>
}

export type SequenceReorderUpdate<ID extends StableID = StableID> =
  MachineUpdate<SequenceReorderState<ID>, SequenceReorderCommand<ID>>

/**
 * One place along the items that stay, or the first or last of these places. `stay` keeps the place and names it by an
 * item that stays, which tells a host where a move before one of its own items goes.
 */
export type ReorderStep = 'first' | 'previous' | 'stay' | 'next' | 'last'

/**
 * `Node` is the record of the caller. The state holds the very objects that it was given and never changes them: one
 * that goes under another parent is replaced by a new record with all its fields and the new `parentID`. The tree is
 * read once, so a caller that changes the `parentID` of a record itself hands the nodes in again.
 */
export interface TreeReorderState<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly nodes: readonly Node[]
}

export interface TreeReorderConstraints {
  /**
   * The deepest level a node may have, where a root has 0. It is asked for on each call and not kept in the state.
   * The ceilings of a tree hold as well: 1,024 levels and 100,000 nodes, also when this is omitted or larger.
   */
  readonly maxDepth?: number
}
export interface TreeReorderMove<ID extends StableID = StableID> {
  readonly id: ID; readonly previousParentID: ID | null; readonly parentID: ID | null
}
export interface TreeReorderPolicies<ID extends StableID = StableID> extends TreeReorderConstraints {
  /** Roots may reorder, but cannot become children and children cannot become roots. */
  readonly preserveRoots?: boolean
  /** Asked for every moved node, also when it stays under its parent. */
  readonly canMove?: (move: TreeReorderMove<ID>) => boolean
  /** Direct-child limit. Queried once only when destination membership increases. */
  readonly capacity?: (parentID: ID | null) => number | undefined
}
interface CapturedTreePolicies<ID extends StableID> {
  readonly maxDepth: number | undefined; readonly preserveRoots: boolean
  readonly canMove: TreeReorderPolicies<ID>['canMove']; readonly capacity: TreeReorderPolicies<ID>['capacity']
}

/**
 * Every event moves nodes under `parentID`, before a child of it that stays, or to the end without `beforeID`.
 * A child that moves itself stands for the next one that stays.
 */
export type TreeReorderEvent<ID extends StableID = StableID> =
  | { readonly type: 'move-node'; readonly id: ID; readonly parentID: ID | null; readonly beforeID?: ID | null }
  /** Moves disjoint subtree roots in supplied order, publishing one atomic update. */
  | { readonly type: 'move-nodes'; readonly ids: readonly ID[]; readonly parentID: ID | null; readonly beforeID?: ID | null }

export type TreeReorderNodesMove<ID extends StableID = StableID> =
  Extract<TreeReorderEvent<ID>, { readonly type: 'move-nodes' }>

export type TreeReorderCommand<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> = {
  readonly type: 'tree-order-changed'
  readonly nodes: readonly Node[]
}

export type TreeReorderUpdate<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> =
  MachineUpdate<TreeReorderState<ID, Node>, TreeReorderCommand<ID, Node>>

/**
 * A step along the siblings, or between levels: `inward` to the end of the sibling before, `outward` to the place
 * after the parent, `previous-parent` and `next-parent` to the end of the parent's neighbour.
 */
export type TreeReorderStep = ReorderStep | 'inward' | 'outward' | 'previous-parent' | 'next-parent'

export interface TreeReorderStepRequest<ID extends StableID = StableID> {
  readonly move: TreeReorderNodesMove<ID>
  readonly step: TreeReorderStep
}
export interface TreeReorderStepResult<ID extends StableID = StableID> {
  readonly move: TreeReorderNodesMove<ID>
  /** False only when the policies refuse every place in the direction; `move` is then the nearest one. */
  readonly allowed: boolean
}

interface TreeReorderOwner<ID extends StableID> {
  readonly tree: Tree<ID>
  readonly positions: ReadonlyMap<ID, number>
}
/** The moved items in the order asked for, and the one that they go before. */
interface AdmittedMove<ID extends StableID> {
  readonly moving: ReadonlySet<ID>
  readonly beforeID: ID | null
}

const sequenceReorderOwners = new WeakMap<object, Sequence<StableID>>()
const treeReorderOwners = new WeakMap<object, TreeReorderOwner<StableID>>()

export function createSequenceReorderState<ID extends StableID>(
  ids: readonly ID[],
): SequenceReorderState<ID> {
  return unwrap(tryCreateSequenceReorderState(ids))
}

export function tryCreateSequenceReorderState<ID extends StableID>(
  ids: readonly ID[],
): Result<SequenceReorderState<ID>> {
  const sequence = tryCreateSequence(ids)
  return sequence.ok
    ? ok(sequenceReorderState(sequence.value))
    : sequence
}

/** Borrows the retained order; structural caller states are validated in O(n). */
export function getSequenceReorderOrder<ID extends StableID>(
  state: SequenceReorderState<ID>,
): Sequence<ID> {
  const owner = sequenceReorderOwners.get(state) as Sequence<ID> | undefined
  if (owner !== undefined) return owner
  return getSequenceReorderOrder(unwrap(tryCreateSequenceReorderState(state.ids)))
}

/** The given items once each, in the order of the list. Items that are not in the list are left out. */
export function getSequenceReorderCohort<ID extends StableID>(state: SequenceReorderState<ID>, ids: readonly NoInfer<ID>[]): readonly ID[] {
  const order = getSequenceReorderOrder(state)
  const present = [...new Set<ID>(ids)].filter(id => order.contains(id))
  return Object.freeze(present.sort((left, right) => order.indexOf(left)! - order.indexOf(right)!))
}

export function applySequenceReorderEvent<ID extends StableID>(
  state: SequenceReorderState<ID>,
  event: SequenceReorderEvent<ID>,
): Result<SequenceReorderUpdate<ID>> {
  let sequence = sequenceReorderOwners.get(state) as Sequence<ID> | undefined
  if (sequence === undefined) {
    const valid = tryCreateSequenceReorderState(state.ids)
    if (!valid.ok) return transitionFailure(valid)
    sequence = sequenceReorderOwners.get(valid.value) as Sequence<ID>
  }
  const type = event?.type
  if (type === 'move-items') return moveSequenceItems(state, sequence, event.ids, event.beforeID)
  if (type !== 'move-before' && type !== 'move-after' && type !== 'move-to-start' && type !== 'move-to-end') return invalidEvent()
  const id = event.id
  const targetID = type === 'move-before' || type === 'move-after' ? event.targetID : null
  if (!sequence.contains(id)) return missingID(id)
  if (targetID !== null && !sequence.contains(targetID)) return missingID(targetID)
  const beforeID = type === 'move-to-start' ? sequence.at(0)
    : type === 'move-to-end' ? null
      : type === 'move-before' || targetID === id ? targetID : sequence.at(sequence.indexOf(targetID!)! + 1)
  return moveSequenceItems(state, sequence, [id], beforeID)
}

/**
 * The move of the same items to the next place in a direction, or null where the list ends. `first`, `stay` and `last`
 * always name a place. A move before one of its own items starts from where that item stands.
 */
export function stepSequenceReorder<ID extends StableID>(
  state: SequenceReorderState<ID>,
  move: SequenceReorderItemsMove<NoInfer<ID>>,
  step: ReorderStep,
): SequenceReorderItemsMove<ID> | null {
  const order = getSequenceReorderOrder(state)
  const { ids, beforeID } = move
  const moving = admitSequenceMove(order, ids, beforeID)
  if (!moving.ok || moving.value.size === 0) return null
  const place = stepAmong(order, { moving: moving.value, beforeID }, step)
  return place === null ? null : Object.freeze({ type: 'move-items' as const, ids, beforeID: place.beforeID })
}

function moveSequenceItems<ID extends StableID>(
  state: SequenceReorderState<ID>, sequence: Sequence<ID>, ids: readonly ID[], beforeID: ID | null,
): Result<SequenceReorderUpdate<ID>> {
  const admitted = admitSequenceMove(sequence, ids, beforeID)
  if (!admitted.ok) return admitted
  const moving = admitted.value, count = moving.size
  const [firstID] = moving
  if (firstID === undefined) return createMachineUpdate(state)
  const anchor = placeAmong(sequence, { moving, beforeID })
  const from = sequence.indexOf(firstID)!
  let together = true, offset = 0
  for (const id of moving) if (sequence.at(from + offset++) !== id) { together = false; break }
  let patch: SequencePatch<ID>
  if (together) {
    const to = anchor > from ? anchor - count : anchor
    if (to === from) return createMachineUpdate(state)
    patch = Object.freeze({ type: 'move' as const, from, to, count })
  } else {
    const order: ID[] = []
    for (let index = 0; index <= sequence.size; index += 1) {
      if (index === anchor) for (const id of moving) order.push(id)
      const id = sequence.at(index)
      if (id !== null && !moving.has(id)) order.push(id)
    }
    // Items that stood apart now stand together, so at least two places differ.
    let start = 0, end = order.length
    while (order[start] === sequence.at(start)) start += 1
    while (order[end - 1] === sequence.at(end - 1)) end -= 1
    patch = Object.freeze({ type: 'splice' as const, index: start, deleteCount: end - start, inserted: Object.freeze(order.slice(start, end)) })
  }
  const next = sequenceReorderState(applySequencePatch(sequence, patch))
  return createMachineUpdate(next, [{ type: 'sequence-order-changed', patch }])
}

function admitSequenceMove<ID extends StableID>(order: Sequence<ID>, ids: readonly ID[], beforeID: ID | null): Result<ReadonlySet<ID>> {
  if (beforeID !== null && !order.contains(beforeID)) return missingID(beforeID)
  return captureMovedIDs(ids, order.size, id => order.contains(id))
}

/** Reads each moved ID once, and refuses more of them than there are, unknown ones and repeated ones. */
function captureMovedIDs<ID extends StableID>(ids: readonly ID[], size: number, has: (id: ID) => boolean): Result<ReadonlySet<ID>> {
  if (!Array.isArray(ids)) return invalidEvent()
  const count = ids.length
  if (!Number.isSafeInteger(count) || count < 0) return invalidEvent()
  if (count > size) return fail('transition-rejection', 'reorder-ids-duplicate', 'A move cannot contain more items than there are.', { count })
  const moving = new Set<ID>()
  for (let index = 0; index < count; index += 1) {
    const id = ids[index]!
    if (!has(id)) return missingID(id)
    if (moving.has(id)) return fail('transition-rejection', 'reorder-ids-duplicate', 'Each moved item must occur once.', { id })
    moving.add(id)
  }
  return ok(moving)
}

/** The nearest item from `index` in one direction that does not move. */
function nearestStaying<ID extends StableID>(order: Sequence<ID>, index: number, direction: 1 | -1, moving: ReadonlySet<ID>): number {
  let at = index
  for (let id = order.at(at); id !== null && moving.has(id); id = order.at(at)) at += direction
  return at
}

/** The index of the item that stays and comes after the place, or the size at the end. */
function placeAmong<ID extends StableID>(order: Sequence<ID>, { moving, beforeID }: AdmittedMove<ID>): number {
  return beforeID === null ? order.size : nearestStaying(order, order.indexOf(beforeID)!, 1, moving)
}

function stepAmong<ID extends StableID>(order: Sequence<ID>, move: AdmittedMove<ID>, step: ReorderStep): { readonly beforeID: ID | null } | null {
  if (step === 'last') return { beforeID: null }
  if (step === 'first') return { beforeID: order.at(nearestStaying(order, 0, 1, move.moving)) }
  const place = placeAmong(order, move)
  if (step === 'stay') return { beforeID: order.at(place) }
  if (step === 'previous') {
    const beforeID = order.at(nearestStaying(order, place - 1, -1, move.moving))
    return beforeID === null ? null : { beforeID }
  }
  return step !== 'next' || place >= order.size ? null : { beforeID: order.at(nearestStaying(order, place + 1, 1, move.moving)) }
}

export function createTreeReorderState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  nodes: readonly (Node & TreeNodeInput<ID>)[],
  constraints?: TreeReorderConstraints,
): TreeReorderState<ID, Node> {
  return unwrap(tryCreateTreeReorderState<ID, Node>(nodes, constraints))
}

export function tryCreateTreeReorderState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  nodes: readonly (Node & TreeNodeInput<ID>)[],
  constraints?: TreeReorderConstraints,
): Result<TreeReorderState<ID, Node>> {
  return treeOf<ID, Node>(nodes, constraints)
}

/**
 * Takes the nodes that the caller holds now. While every node keeps its place, the hierarchy stays the same object and
 * only the records are taken over, so a host can tell that a move in progress still fits. The same records give the same
 * state. O(n).
 */
export function synchronizeTreeReorderState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  state: TreeReorderState<ID, Node>,
  nodes: readonly (Node & TreeNodeInput<ID>)[],
  constraints?: TreeReorderConstraints,
): Result<TreeReorderState<ID, Node>> {
  const owner = treeReorderOwners.get(state) as TreeReorderOwner<ID> | undefined
  if (owner === undefined || nodes.length !== state.nodes.length) return tryCreateTreeReorderState<ID, Node>(nodes, constraints)
  let same = true
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]
    if (node === undefined || owner.positions.get(node.id) !== index || owner.tree.parentOf(node.id) !== node.parentID) {
      return tryCreateTreeReorderState<ID, Node>(nodes, constraints)
    }
    same &&= node === state.nodes[index]
  }
  const next = treeOf<ID, Node>(nodes, constraints, owner)
  return next.ok && same ? ok(state) : next
}

/** `known` is what an earlier state with the same places worked out. */
function treeOf<ID extends StableID, Node extends TreeNodeInput<ID>>(
  nodes: readonly Node[],
  constraints: TreeReorderConstraints | undefined,
  known?: TreeReorderOwner<ID>,
): Result<TreeReorderState<ID, Node>> {
  if (constraints !== undefined && (constraints === null || typeof constraints !== 'object' || Array.isArray(constraints))) return fail('construction', 'invalid-reorder-policy', 'Tree constraints require a record.')
  const maxDepth = constraints?.maxDepth
  if (maxDepth !== undefined && (!Number.isSafeInteger(maxDepth) || maxDepth < 0)) return fail('construction', 'invalid-reorder-policy', 'Maximum tree depth must be a nonnegative safe integer.')
  const tree = known === undefined ? tryCreateTree<ID>(nodes) : ok(known.tree)
  if (!tree.ok) return tree
  if (maxDepth !== undefined) for (const id of tree.value.preorder().ids) {
    if (tree.value.depthOf(id)! > maxDepth) return fail('construction', 'reorder-tree-depth-exceeded', 'Hierarchy exceeds maximum tree depth.', { id, maxDepth })
  }
  return ok(treeReorderState<ID, Node>(Object.isFrozen(nodes) ? nodes : Object.freeze([...nodes]), tree.value, known?.positions))
}

/** Borrows the retained hierarchy; structural caller states are validated in O(n). */
export function getTreeReorderHierarchy<ID extends StableID>(
  state: TreeReorderState<ID>,
): Tree<ID> {
  const owner = treeReorderOwners.get(state) as TreeReorderOwner<ID> | undefined
  if (owner !== undefined) return owner.tree
  return getTreeReorderHierarchy(unwrap(tryCreateTreeReorderState<ID>(state.nodes)))
}

/** Advisory admission only; commit rechecks policy. Borrows canonical indexes without building a next Tree. */
export function canMoveTreeReorderNode<ID extends StableID>(
  state: TreeReorderState<ID>,
  event: Extract<TreeReorderEvent<NoInfer<ID>>, { readonly type: 'move-node' }>,
  policies?: TreeReorderPolicies<NoInfer<ID>>,
): boolean {
  const { id, parentID, beforeID } = event
  return canMoveNodes(state, { type: 'move-nodes', ids: [id], parentID, beforeID: beforeID ?? null }, policies)
}

/**
 * The given nodes once each, in tree order, without those that a given ancestor takes along. Nodes that are not in the
 * tree are left out.
 */
export function getTreeReorderCohort<ID extends StableID>(state: TreeReorderState<ID>, ids: readonly NoInfer<ID>[]): readonly ID[] {
  const roots: ID[] = []
  let end = 0
  for (const entry of sortedSubtreeIntervals(getTreeReorderHierarchy(state), new Set<ID>(ids))) {
    if (entry.start < end) continue
    roots.push(entry.id)
    end = entry.endExclusive
  }
  return Object.freeze(roots)
}

/** Advisory batch admission with no next-tree construction. */
export function canMoveTreeReorderNodes<ID extends StableID>(
  state: TreeReorderState<ID>,
  event: TreeReorderNodesMove<NoInfer<ID>>,
  policies?: TreeReorderPolicies<NoInfer<ID>>,
): boolean {
  return canMoveNodes(state, event, policies)
}

function canMoveNodes<ID extends StableID>(state: TreeReorderState<ID>, event: TreeReorderNodesMove<ID>, policies: TreeReorderPolicies<ID> | undefined): boolean {
  const policy = captureTreePolicies(policies)
  if (!policy.ok) return false
  const owner = treeReorderOwners.get(state) as TreeReorderOwner<ID> | undefined
  const tree = owner === undefined ? tryCreateTree(state.nodes) : ok(owner.tree)
  return tree.ok && admitTreeMove(tree.value, event, policy.value).ok
}

/**
 * The move of the same nodes to the next place in a direction that the policies allow, or null where there is no
 * place. Each place is judged as a move from the state, not from the place before it. A step along the siblings and
 * `inward` name one place; `outward`, `previous-parent` and `next-parent` pass over the ones that are refused.
 * A move before one of its own nodes starts from where that node stands.
 */
export function stepTreeReorder<ID extends StableID>(
  state: TreeReorderState<ID>,
  { move, step }: TreeReorderStepRequest<NoInfer<ID>>,
  policies?: TreeReorderPolicies<NoInfer<ID>>,
): TreeReorderStepResult<ID> | null {
  const tree = getTreeReorderHierarchy(state), policy = captureTreePolicies(policies)
  const { ids, parentID } = move
  const start = admitTreeMove(tree, move)
  if (!start.ok || start.value.moving.size === 0) return null
  const { moving } = start.value
  let refused: TreeReorderNodesMove<ID> | undefined
  const judge = (parentID: ID | null, beforeID: ID | null): TreeReorderStepResult<ID> | undefined => {
    const next: TreeReorderNodesMove<ID> = Object.freeze({ type: 'move-nodes', ids, parentID, beforeID })
    if (policy.ok && admitTreeMove(tree, next, policy.value).ok) return Object.freeze({ move: next, allowed: true })
    refused ??= next
    return undefined
  }
  const siblings = childrenUnder(tree, parentID)
  let found: TreeReorderStepResult<ID> | undefined
  if (step === 'inward') {
    const before = siblings.at(nearestStaying(siblings, placeAmong(siblings, start.value) - 1, -1, moving))
    if (before !== null) found = judge(before, null)
  } else if (step === 'outward') {
    for (let parent = parentID; parent !== null && found === undefined; parent = tree.parentOf(parent)) {
      const above = tree.parentOf(parent), order = childrenUnder(tree, above)
      found = judge(above, order.at(nearestStaying(order, order.indexOf(parent)! + 1, 1, moving)))
    }
  } else if (step === 'previous-parent' || step === 'next-parent') {
    if (parentID !== null) {
      const order = childrenUnder(tree, tree.parentOf(parentID)), direction = step === 'next-parent' ? 1 : -1
      for (let index = order.indexOf(parentID)! + direction; found === undefined; index += direction) {
        index = nearestStaying(order, index, direction, moving)
        const parent = order.at(index)
        if (parent === null) break
        found = judge(parent, null)
      }
    }
  } else {
    const place = stepAmong(siblings, start.value, step)
    if (place !== null) found = judge(parentID, place.beforeID)
  }
  return found ?? (refused === undefined ? null : Object.freeze({ move: refused, allowed: false }))
}

export function applyTreeReorderEvent<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  state: TreeReorderState<ID, Node>,
  event: TreeReorderEvent<NoInfer<ID>>,
  policies?: TreeReorderPolicies<NoInfer<ID>>,
): Result<TreeReorderUpdate<ID, Node>> {
  const policy = captureTreePolicies(policies)
  if (!policy.ok) return policy
  let owner = treeReorderOwners.get(state) as TreeReorderOwner<ID> | undefined
  let nodes = state.nodes
  if (owner === undefined) {
    const valid = tryCreateTreeReorderState<ID, Node>(state.nodes as readonly (Node & TreeNodeInput<ID>)[])
    if (!valid.ok) return transitionFailure(valid)
    nodes = valid.value.nodes
    owner = treeReorderOwners.get(valid.value) as TreeReorderOwner<ID>
  }
  const type = event?.type
  if (type !== 'move-node' && type !== 'move-nodes') return invalidEvent()
  const ids = type === 'move-nodes' ? event.ids : [event.id]
  const { parentID, beforeID = null } = event
  const { tree, positions } = owner
  const admitted = admitTreeMove(tree, { ids, parentID, beforeID }, policy.value, type === 'move-nodes' ? tree.preorder().ids : undefined)
  if (!admitted.ok) return admitted
  const { moving, beforeID: anchor } = admitted.value
  if (moving.size === 0) return createMachineUpdate(state)
  const siblings = childrenUnder(tree, parentID)
  let place = (anchor === null ? siblings.size : siblings.indexOf(anchor)!) - moving.size
  let stays = place >= 0
  for (const id of moving) if (stays) stays = siblings.at(place++) === id
  if (stays) return createMachineUpdate(state)

  let boundary: number
  if (anchor !== null) boundary = positions.get(anchor)!
  else {
    const last = siblings.at(nearestStaying(siblings, siblings.size - 1, -1, moving))
    boundary = last !== null ? positions.get(last)! + 1 : parentID === null ? nodes.length : positions.get(parentID)! + 1
  }
  const next: Node[] = []
  for (let index = 0; index <= nodes.length; index += 1) {
    if (index === boundary) for (const id of moving) {
      const source = nodes[positions.get(id)!]!
      next.push(source.parentID === parentID ? source : { ...source, parentID })
    }
    const node = nodes[index]
    if (node !== undefined && !moving.has(node.id)) next.push(node)
  }
  const nextTree = tryCreateTree<ID>(Object.freeze(next))
  if (!nextTree.ok) return transitionFailure(nextTree)
  return createMachineUpdate(treeReorderState<ID, Node>(next, nextTree.value), [{ type: 'tree-order-changed', nodes: next }])
}

/** `order` is the tree in preorder, for a caller that walks it anyway; without it only the moved subtrees are sorted. */
function admitTreeMove<ID extends StableID>(
  tree: Tree<ID>,
  { ids, parentID, beforeID = null }: Omit<TreeReorderNodesMove<ID>, 'type'>,
  policy?: CapturedTreePolicies<ID>,
  order?: readonly ID[],
): Result<AdmittedMove<ID>> {
  if (parentID !== null && !tree.has(parentID)) return missingID(parentID)
  if (beforeID !== null && (!tree.has(beforeID) || tree.parentOf(beforeID) !== parentID)) {
    return fail('transition-rejection', 'reorder-tree-sibling-invalid', 'beforeID must identify a sibling under the requested parent.', { beforeID, parentID })
  }
  const captured = captureMovedIDs(ids, tree.size, id => tree.has(id))
  if (!captured.ok) return captured
  const moving = captured.value
  if (parentID !== null) for (const id of moving) if (isWithinSubtree(tree, id, parentID)) {
    return fail('transition-rejection', 'reorder-tree-cycle', 'A tree node cannot move below itself or one of its descendants.', { id, parentID })
  }
  if (moving.size > 1) {
    let selectedEnd = 0
    for (const id of order ?? sortedSubtreeIntervals(tree, moving).map(interval => interval.id)) {
      if (!moving.has(id)) continue
      const interval = tree.subtreeIntervalOf(id)!
      if (interval.start < selectedEnd) {
        return fail('transition-rejection', 'reorder-tree-move-overlap', 'Moved roots must not contain one another.', { id })
      }
      selectedEnd = interval.endExclusive
    }
  }
  if (policy !== undefined) {
    const allowed = checkTreePolicies(tree, { moving, parentID }, policy)
    if (!allowed.ok) return allowed
  }
  if (beforeID === null) return ok({ moving, beforeID })
  const siblings = childrenUnder(tree, parentID)
  return ok({ moving, beforeID: siblings.at(placeAmong(siblings, { moving, beforeID })) })
}

function childrenUnder<ID extends StableID>(tree: Tree<ID>, parentID: ID | null): Sequence<ID> {
  return parentID === null ? tree.roots : tree.childrenOf(parentID)!
}

/** The subtrees of the given nodes in tree order. Nodes that are not in the tree are left out. */
function sortedSubtreeIntervals<ID extends StableID>(tree: Tree<ID>, ids: Iterable<ID>) {
  const intervals: { readonly id: ID; readonly start: number; readonly endExclusive: number }[] = []
  for (const id of ids) {
    const interval = tree.subtreeIntervalOf(id)
    if (interval !== null) intervals.push({ id, ...interval })
  }
  return intervals.sort((left, right) => left.start - right.start)
}

function captureTreePolicies<ID extends StableID>(policies: TreeReorderPolicies<ID> | undefined): Result<CapturedTreePolicies<ID> | undefined> {
  if (policies === undefined) return ok(undefined)
  if (policies === null || typeof policies !== 'object' || Array.isArray(policies)) return fail('transition-rejection', 'invalid-reorder-policy', 'Tree move policies require a record.')
  const { maxDepth, preserveRoots, canMove, capacity } = policies
  if ((maxDepth !== undefined && (!Number.isSafeInteger(maxDepth) || maxDepth < 0))
    || (preserveRoots !== undefined && typeof preserveRoots !== 'boolean')
    || (canMove !== undefined && typeof canMove !== 'function') || (capacity !== undefined && typeof capacity !== 'function')) {
    return fail('transition-rejection', 'invalid-reorder-policy', 'Invalid tree move depth, root preservation, permission or capacity policy.')
  }
  return ok({ maxDepth, preserveRoots: preserveRoots === true, canMove, capacity })
}

/** Preflight borrows canonical depth/child/subtree indexes; no next Tree is built on rejection. */
function checkTreePolicies<ID extends StableID>(
  tree: Tree<ID>, { moving, parentID }: { readonly moving: ReadonlySet<ID>; readonly parentID: ID | null }, policy: CapturedTreePolicies<ID>,
): Result<void> {
  const nextDepth = parentID === null ? 0 : tree.depthOf(parentID)! + 1
  let incoming = 0
  for (const id of moving) {
    const previousParentID = tree.parentOf(id)
    if (policy.preserveRoots && (previousParentID === null) !== (parentID === null)) {
      return fail('transition-rejection', 'reorder-tree-move-rejected', 'Move would change root membership.', { id, previousParentID, parentID })
    }
    if (policy.maxDepth !== undefined) {
      const delta = nextDepth - tree.depthOf(id)!, interval = tree.subtreeIntervalOf(id)!, ids = tree.preorder().ids
      for (let index = interval.start; index < interval.endExclusive; index++) {
        if (tree.depthOf(ids[index]!)! + delta > policy.maxDepth) return fail('transition-rejection', 'reorder-tree-depth-exceeded',
          'Moved subtree would exceed maximum tree depth.', { id, parentID, maxDepth: policy.maxDepth })
      }
    }
    if (policy.canMove !== undefined && policy.canMove({ id, previousParentID, parentID }) !== true) {
      return fail('transition-rejection', 'reorder-tree-move-rejected', 'Move permission was refused.', { id, previousParentID, parentID })
    }
    if (previousParentID !== parentID) incoming++
  }
  if (incoming > 0 && policy.capacity !== undefined) {
    const capacity = policy.capacity(parentID)
    if (capacity !== undefined) {
      if (!Number.isSafeInteger(capacity) || capacity < 0) return fail('transition-rejection', 'invalid-reorder-policy', 'Destination capacity must be a nonnegative safe integer.')
      const { size } = childrenUnder(tree, parentID)
      if (size + incoming > capacity) return fail('transition-rejection', 'reorder-tree-capacity-exceeded', 'Move would exceed destination capacity.', { parentID, capacity, size, incoming })
    }
  }
  return ok(undefined)
}

function sequenceReorderState<ID extends StableID>(
  sequence: Sequence<ID>,
): SequenceReorderState<ID> {
  const state = Object.freeze({ ids: sequence.ids })
  sequenceReorderOwners.set(state, sequence as Sequence<StableID>)
  return state
}

function treeReorderState<ID extends StableID, Node extends TreeNodeInput<ID>>(
  nodes: readonly Node[],
  tree: Tree<ID>,
  positions: ReadonlyMap<ID, number> = positionsOf(nodes),
): TreeReorderState<ID, Node> {
  const state = Object.freeze({ nodes })
  treeReorderOwners.set(state, { tree, positions } as TreeReorderOwner<StableID>)
  return state
}

function positionsOf<ID extends StableID>(nodes: readonly TreeNodeInput<ID>[]): ReadonlyMap<ID, number> {
  const positions = new Map<ID, number>()
  for (let index = 0; index < nodes.length; index += 1) positions.set(nodes[index]!.id, index)
  return positions
}

function isWithinSubtree<ID extends StableID>(
  tree: Tree<ID>,
  root: ID,
  candidate: ID,
): boolean {
  const rootInterval = tree.subtreeIntervalOf(root)!
  const candidateInterval = tree.subtreeIntervalOf(candidate)!
  return candidateInterval.start >= rootInterval.start
    && candidateInterval.start < rootInterval.endExclusive
}

function missingID<ID extends StableID>(id: ID): Result<never> {
  return fail(
    'transition-rejection',
    'reorder-id-missing',
    'Reorder identity must exist in the current domain.',
    { id },
  )
}

function invalidEvent(): Result<never> {
  return fail('transition-rejection', 'invalid-reorder-event', 'Reorder requires a known move of an array of items.')
}

function transitionFailure<T>(result: Result<T>): Result<never> {
  if (result.ok) throw new Error('Expected a failed result.')
  return fail('transition-rejection', result.error.code, result.error.message, result.error.details)
}
