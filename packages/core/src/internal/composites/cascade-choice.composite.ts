import type { Sequence } from '../../structures/sequence.js'
import type { Tree } from '../../structures/tree.js'
import type { CoreErrorCode } from '../../error-code.js'
import type { InteractionIntent, Result, StableID } from '../../shared.js'
import { bindCanonicalState, fail, freezeArray, hasCanonicalState, ok } from '../kernel/foundation.js'
import { findEligibleFromEdge } from '../kernel/indexed-sequence.js'

export type CascadeChoiceEvent<ID extends StableID = StableID> =
  | 'next' | 'previous' | 'first' | 'last'
  | 'right' | 'left' | 'select'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select'; readonly id: ID }

export type CascadeChoiceCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'select-value'; readonly id: ID }

export interface CascadeChoiceState<ID extends StableID = StableID> {
  readonly value: ID | null
  readonly highlighted: ID | null
  /** The open branches from the root to the deepest column. The highlighted item is in one of the columns. */
  readonly path: readonly ID[]
}

export interface CascadeChoiceStateInput<ID extends StableID = StableID> {
  readonly value?: ID | null
  /** Defaults to the value. */
  readonly highlighted?: ID | null
  /** Defaults to the branches above the value, or above the highlighted item when those do not show it. */
  readonly path?: readonly ID[]
}

export interface CascadeChoicePolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly selectable?: (id: ID, leaf: boolean) => boolean
}

export interface CascadeChoiceUpdate<ID extends StableID = StableID> {
  readonly state: CascadeChoiceState<ID>
  readonly commands: readonly CascadeChoiceCommand<ID>[]
}

/** What the owner of a cascade gives. A part that is left out follows the rule of the cascade. */
export interface CascadeOwnerInput<ID extends StableID = StableID> extends CascadeChoiceStateInput<ID> {
  /** Whether the cascade holds the focus. The highlight then stays where the person put it. */
  readonly focused?: boolean
}

/** The parts that the owner holds, so a proposal cannot change them. */
export interface CascadeControlledParts {
  readonly value?: boolean
  readonly highlighted?: boolean
}

/** What decides whether choosing an item picks it or only opens its column. */
export interface CascadeIntentContext<ID extends StableID = StableID> extends CascadeChoicePolicies<ID> {
  readonly highlighted: ID | null
}

export interface CascadeChoiceTransition<ID extends StableID = StableID> extends CascadeChoiceUpdate<ID> {
  readonly committed: boolean
}

export interface CascadeChoiceErrorProfile {
  readonly label: string
  readonly valueOutsideTree: CoreErrorCode
  readonly highlightOutsideTree: CoreErrorCode
  readonly pathOutsideTree: CoreErrorCode
  readonly leafInPath: CoreErrorCode
  readonly invalidPath: CoreErrorCode
  readonly targetUnavailable: CoreErrorCode
  readonly targetDisabled: CoreErrorCode
  readonly targetUnselectable: CoreErrorCode
}

export function tryCreateCascadeChoiceState<ID extends StableID>(
  tree: Tree<ID>,
  input: CascadeChoiceStateInput<ID>,
  errors: CascadeChoiceErrorProfile,
): Result<CascadeChoiceState<ID>> {
  const value = input.value ?? null
  const highlighted = input.highlighted === undefined ? value : input.highlighted
  if (value !== null && !tree.has(value)) {
    return fail('construction', errors.valueOutsideTree, `${errors.label} value must exist in the tree.`, { value })
  }
  if (highlighted !== null && !tree.has(highlighted)) {
    return fail('construction', errors.highlightOutsideTree, `${errors.label} highlight must exist in the tree.`, { highlighted })
  }
  if (input.path === undefined) return ok(cascadeState(tree, value, highlighted, impliedPath(tree, value, highlighted)))
  const path = [...input.path]
  const pathError = validatePath(tree, path, errors)
  if (pathError !== null) return pathError
  if (!pathShows(tree, path, highlighted)) {
    return fail('construction', errors.invalidPath, `${errors.label} path must open the column of the highlighted item.`, { highlighted })
  }
  return ok(cascadeState(tree, value, highlighted, path))
}

export function getCascadeChoiceColumns<ID extends StableID>(
  tree: Tree<ID>,
  state: Pick<CascadeChoiceState<ID>, 'path'>,
): readonly (readonly ID[])[] {
  const columns: (readonly ID[])[] = [tree.roots.ids]
  for (const id of state.path) {
    const children = tree.childrenOf(id)?.ids ?? []
    if (children.length > 0) columns.push(children)
  }
  return freezeArray(columns.map((column) => freezeArray(column)))
}

export function getCascadeChoiceValuePath<ID extends StableID>(
  tree: Tree<ID>,
  value: ID | null,
): readonly ID[] {
  return value === null
    ? freezeArray([])
    : freezeArray([...ancestors(tree, value), value])
}

/** Whether choosing an item picks it. Any other item only opens its column. */
export function isCascadeChoiceSelectable<ID extends StableID>(
  tree: Tree<ID>,
  id: ID,
  policies: CascadeChoicePolicies<ID> = {},
): boolean {
  const leaf = tree.isLeaf(id)
  return leaf !== null && (policies.selectable?.(id, leaf) ?? leaf) === true
}

/** Whether an event only moves among the columns or picks a value. */
export function cascadeChoiceIntent<ID extends StableID>(
  tree: Tree<ID>,
  event: CascadeChoiceEvent<ID>,
  context: CascadeIntentContext<ID>,
): InteractionIntent {
  const target = event === 'select'
    ? context.highlighted
    : typeof event === 'object' && event.type === 'select' ? event.id : null
  return target !== null && isCascadeChoiceSelectable(tree, target, context) ? 'mutate' : 'navigate'
}

export function applyCascadeChoiceEvent<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  event: CascadeChoiceEvent<ID>,
  policies: CascadeChoicePolicies<ID>,
  errors: CascadeChoiceErrorProfile,
): Result<CascadeChoiceTransition<ID>> {
  if (!hasCanonicalState(tree, state)) {
    const validation = tryCreateCascadeChoiceState(tree, state, errors)
    if (!validation.ok) return { ok: false, error: { ...validation.error, class: 'transition-rejection' } }
  }
  if (!isCascadeChoiceEvent(event)) {
    return fail('transition-rejection', 'invalid-cascade-event', `${errors.label} event is not part of the accepted vocabulary.`, { event })
  }
  if (event === 'first' || event === 'last') {
    const edge = columnEdge(currentColumn(tree, state), event === 'first' ? 1 : -1, policies)
    return edge.ok ? focusTarget(tree, state, edge.value) : edge
  }
  if (typeof event === 'string' && event !== 'select') {
    if (state.highlighted === null) return enterCascadeChoice(tree, state, event === 'previous' ? -1 : 1, policies)
    if (event === 'left') return leaveColumn(tree, state, state.highlighted, policies)
    if (event === 'next' || event === 'previous') {
      const movement = columnOf(tree, state.highlighted).move(state.highlighted, event === 'next' ? 1 : -1, 'stop', scan(policies))
      return movement.kind === 'resource-rejected'
        ? { ok: false, error: movement.error }
        : focusTarget(tree, state, movement.kind === 'found' ? movement.id : null)
    }
  }
  const id = typeof event === 'object' ? event.id : state.highlighted
  if (id === null) {
    return fail('transition-rejection', 'no-cursor', `${errors.label} selection requires a highlighted item.`)
  }
  if (!tree.has(id)) {
    return fail('transition-rejection', errors.targetUnavailable, `${errors.label} target must exist in the tree.`)
  }
  if (policies.eligible?.(id) === false) {
    return fail('transition-rejection', errors.targetDisabled, `${errors.label} target must be eligible.`)
  }
  if (typeof event === 'object' && event.type === 'focus') return focusTarget(tree, state, id)
  if (event === 'right') {
    return tree.isLeaf(id) === false ? openBranch(tree, state, id, policies) : transition(state)
  }
  if (isCascadeChoiceSelectable(tree, id, policies)) {
    return transition(cascadeState(tree, id, id, ancestors(tree, id)), [{ type: 'select-value', id }], true)
  }
  return tree.isLeaf(id) === true
    ? fail('transition-rejection', errors.targetUnselectable, `${errors.label} policy rejected the target.`)
    : openBranch(tree, state, id, policies)
}

/** Puts the highlight where a person starts: where it is, on the value, or at an edge of the deepest usable column. */
export function enterCascadeChoice<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  direction: -1 | 1,
  policies: CascadeChoicePolicies<ID>,
): Result<CascadeChoiceTransition<ID>> {
  for (const id of [state.highlighted, state.value]) {
    if (id !== null && policies.eligible?.(id) !== false) return focusTarget(tree, state, id)
  }
  // A column without a usable item gives way to the column above it.
  for (let depth = state.path.length; depth >= 0; depth -= 1) {
    const edge = columnEdge(depth === 0 ? tree.roots : tree.childrenOf(state.path[depth - 1]!)!, direction, policies)
    if (!edge.ok) return edge
    if (edge.value !== null) return focusTarget(tree, state, edge.value)
  }
  return transition(state)
}

/** Puts the highlight and the columns back on the value. */
export function restCascadeChoice<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
): CascadeChoiceState<ID> {
  return cascadeState(tree, state.value, state.value, impliedPath(tree, state.value, state.value))
}

/**
 * Takes a new value, a new highlight or a new tree from the owner.
 *
 * A given highlight wins. A new value takes the highlight unless the cascade holds the focus. A
 * highlight whose item is gone goes to the nearest branch that is left above it, and then to the value.
 * The open columns stay as far as the tree still has them, when they show the highlighted item.
 */
export function synchronizeCascadeChoiceState<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  input: CascadeOwnerInput<ID>,
  errors: CascadeChoiceErrorProfile,
): Result<CascadeChoiceState<ID>> {
  const value = input.value !== undefined
    ? input.value
    : state.value !== null && tree.has(state.value) ? state.value : null
  const kept: ID[] = []
  for (const id of state.path) {
    if (tree.isLeaf(id) !== false || tree.parentOf(id) !== (kept[kept.length - 1] ?? null)) break
    kept.push(id)
  }
  const taken = input.value !== undefined && input.value !== null
    && input.value !== state.value && input.focused !== true
  const highlighted = input.highlighted !== undefined
    ? input.highlighted
    : taken
      ? value
      : state.highlighted === null || tree.has(state.highlighted)
        ? state.highlighted
        : kept[kept.length - 1] ?? value
  const path = input.path ?? (!taken && pathShows(tree, kept, highlighted) ? kept : undefined)
  if (
    value === state.value && highlighted === state.highlighted && hasCanonicalState(tree, state)
    && (path === kept || path === state.path)
  ) return ok(state)
  return tryCreateCascadeChoiceState(tree, { value, highlighted, ...(path === undefined ? {} : { path }) }, errors)
}

/** Keeps the parts that the owner holds, and opens the columns that show the highlighted item. */
export function reconcileCascadeChoiceState<ID extends StableID>(
  tree: Tree<ID>,
  previous: CascadeChoiceState<ID>,
  proposed: CascadeChoiceState<ID>,
  controlled: CascadeControlledParts,
): CascadeChoiceState<ID> {
  const value = controlled.value === true ? previous.value : proposed.value
  const highlighted = controlled.highlighted === true ? previous.highlighted : proposed.highlighted
  if (value === proposed.value && highlighted === proposed.highlighted) return proposed
  return cascadeState(tree, value, highlighted,
    pathShows(tree, proposed.path, highlighted) ? proposed.path : previous.path)
}

function focusTarget<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  id: ID | null,
): Result<CascadeChoiceTransition<ID>> {
  if (id === null) return transition(state)
  const above = ancestors(tree, id)
  // The column of the item itself stays open; the columns of the items beside it close.
  const open = above.every((branch, index) => state.path[index] === branch) && state.path[above.length] === id
  const path = open ? [...above, id] : above
  return transition(
    id === state.highlighted && path.length === state.path.length
      ? state
      : cascadeState(tree, state.value, id, path),
    [{ type: 'focus', id }],
  )
}

function openBranch<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  id: ID,
  policies: CascadeChoicePolicies<ID>,
): Result<CascadeChoiceTransition<ID>> {
  const child = columnEdge(tree.childrenOf(id)!, 1, policies)
  if (!child.ok) return child
  const target = child.value ?? id
  return transition(
    cascadeState(tree, state.value, target, [...ancestors(tree, id), id]),
    [{ type: 'focus', id: target }],
  )
}

/** Closes the column of the item, or goes back to the branch above it. A branch that is disabled gives way to an item beside it. */
function leaveColumn<ID extends StableID>(
  tree: Tree<ID>,
  state: CascadeChoiceState<ID>,
  id: ID,
  policies: CascadeChoicePolicies<ID>,
): Result<CascadeChoiceTransition<ID>> {
  if (state.path.includes(id)) {
    return transition(cascadeState(tree, state.value, id, ancestors(tree, id)), [{ type: 'focus', id }])
  }
  for (const branch of tree.ancestorsOf(id) ?? []) {
    let target: ID | null = policies.eligible?.(branch) === false ? null : branch
    for (const direction of [1, -1] as const) {
      if (target !== null) break
      const movement = columnOf(tree, branch).move(branch, direction, 'stop', scan(policies))
      if (movement.kind === 'resource-rejected') return { ok: false, error: movement.error }
      if (movement.kind === 'found') target = movement.id
    }
    if (target !== null) {
      return transition(cascadeState(tree, state.value, target, ancestors(tree, target)), [{ type: 'focus', id: target }])
    }
  }
  return transition(state)
}

function validatePath<ID extends StableID>(
  tree: Tree<ID>,
  path: readonly ID[],
  errors: CascadeChoiceErrorProfile,
): Result<never> | null {
  for (let index = 0; index < path.length; index += 1) {
    const id = path[index]
    if (id === undefined || !tree.has(id)) {
      return fail('construction', errors.pathOutsideTree, `Every ${errors.label.toLowerCase()} path item must exist in the tree.`)
    }
    if (tree.isLeaf(id) !== false) {
      return fail('construction', errors.leafInPath, `${errors.label} paths may contain only branches.`, { id })
    }
    const expectedParent = index === 0 ? null : path[index - 1]
    if (tree.parentOf(id) !== expectedParent) {
      return fail('construction', errors.invalidPath, `${errors.label} path must form a direct root-to-branch chain.`)
    }
  }
  return null
}

/** Whether the columns of a valid path include the item. */
function pathShows<ID extends StableID>(tree: Tree<ID>, path: readonly ID[], id: ID | null): boolean {
  if (id === null) return true
  const parent = tree.has(id) ? tree.parentOf(id) : undefined
  return parent === null || (parent !== undefined && path.includes(parent))
}

function impliedPath<ID extends StableID>(tree: Tree<ID>, value: ID | null, highlighted: ID | null): readonly ID[] {
  const path = value === null ? [] : ancestors(tree, value)
  return highlighted === null || pathShows(tree, path, highlighted) ? path : ancestors(tree, highlighted)
}

function cascadeState<ID extends StableID>(
  tree: Tree<ID>,
  value: ID | null,
  highlighted: ID | null,
  path: readonly ID[],
): CascadeChoiceState<ID> {
  return bindCanonicalState(tree, Object.freeze({ value, highlighted, path: freezeArray(path) }))
}

function transition<ID extends StableID>(
  state: CascadeChoiceState<ID>,
  commands: readonly CascadeChoiceCommand<ID>[] = [],
  committed = false,
): Result<CascadeChoiceTransition<ID>> {
  return ok(Object.freeze({
    state,
    commands: freezeArray(commands.map((command) => Object.freeze({ ...command }))),
    committed,
  }))
}

function ancestors<ID extends StableID>(tree: Tree<ID>, id: ID): readonly ID[] {
  return freezeArray([...(tree.ancestorsOf(id) ?? [])].reverse())
}

/** The column that holds the item. */
function columnOf<ID extends StableID>(tree: Tree<ID>, id: ID): Sequence<ID> {
  const parent = tree.parentOf(id)
  return parent === null ? tree.roots : tree.childrenOf(parent)!
}

/** The column of the highlighted item, or the deepest one when nothing is highlighted. */
function currentColumn<ID extends StableID>(tree: Tree<ID>, state: CascadeChoiceState<ID>): Sequence<ID> {
  if (state.highlighted !== null) return columnOf(tree, state.highlighted)
  const deepest = state.path[state.path.length - 1]
  return deepest === undefined ? tree.roots : tree.childrenOf(deepest)!
}

function columnEdge<ID extends StableID>(
  column: Sequence<ID>,
  direction: -1 | 1,
  policies: CascadeChoicePolicies<ID>,
): Result<ID | null> {
  return findEligibleFromEdge(column, direction, scan(policies))
}

function isCascadeChoiceEvent(value: unknown): value is CascadeChoiceEvent {
  if (typeof value === 'string') {
    return value === 'next' || value === 'previous' || value === 'first' || value === 'last'
      || value === 'right' || value === 'left' || value === 'select'
  }
  return typeof value === 'object' && value !== null && 'type' in value && 'id' in value
    && (value.type === 'focus' || value.type === 'select')
}

function scan<ID extends StableID>(policies: CascadeChoicePolicies<ID>): { readonly eligible?: (id: ID) => boolean } {
  return policies.eligible === undefined ? {} : { eligible: policies.eligible }
}
