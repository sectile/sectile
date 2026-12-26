import { unwrap } from '../../result.js'
import type { InteractionIntent, Result, StableID } from '../../shared.js'
import type { Sequence } from '../../structures/sequence.js'
import type { Tree } from '../../structures/tree.js'
import { adoptState, bindCanonicalState, fail, hasCanonicalState, isStableID, memoizeWeakPair, ok } from '../kernel/foundation.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { firstUsable, keepSelection, takeSelection } from '../state/choice.state.js'
import { createCursorState, type CursorState } from '../state/cursor.state.js'
import {
  createExpansionState,
  reconcileExpansion,
  setExpansionOpen,
  type ExpansionState,
} from '../state/expansion.state.js'
import {
  createSelectionState,
  selectOne,
  toggleMultipleSelection,
  type SelectionSnapshotInput,
  type SelectionState,
} from '../state/selection.state.js'
import { ownsTreeSelection, normalizeTreeSelectionState, proposeTreeSelectionToggle, type TreeSelection } from './tree-selection.composite.js'

export type TreeViewEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'right'
  | 'left'
  | 'toggle-select'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'toggle-select'; readonly id: ID }
  /** Opens or closes any branch of the tree, also one inside a branch that is closed. */
  | { readonly type: 'set-expanded'; readonly id: ID; readonly open: boolean }

export interface TreeViewCommand<ID extends StableID = StableID> {
  readonly type: 'focus'
  readonly id: ID
}

export interface TreeViewState<ID extends StableID = StableID> {
  readonly expansion: ExpansionState<ID>
  readonly cursor: CursorState<ID>
  readonly selection: SelectionState<ID>
}

export interface TreeViewStateInput<ID extends StableID = StableID>
  extends SelectionSnapshotInput<ID> {
  readonly expanded?: Iterable<ID>
  readonly current?: ID | null
}

export interface TreeViewCheckStateInput<ID extends StableID = StableID> extends Omit<TreeViewStateInput<ID>, 'anchor'> {
  readonly anchor?: null
}
/** True keeps that accepted part; otherwise the proposed part is used. */
export interface TreeViewControlledParts {
  readonly selection?: boolean
  readonly expansion?: boolean
  /** A kept cursor that the accepted branches hide gives way to the proposed one. */
  readonly cursor?: boolean
}

export type TreeViewSelectionMode = 'single' | 'multiple'

export interface TreeViewPolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  readonly selectionMode?: TreeViewSelectionMode
}

/** What the owner of a tree gives. A part that is left out follows the rule of the control. */
export interface TreeViewOwnerInput<ID extends StableID = StableID> {
  readonly selected?: readonly ID[]
  readonly expanded?: Iterable<ID>
  readonly current?: ID | null
  /** Whether the control holds the focus. The cursor then stays where the person put it. */
  readonly focused?: boolean
}

export interface TreeViewOwnerPolicies<ID extends StableID = StableID> extends TreeViewPolicies<ID> {
  /** The checked values of a tree with checkboxes, which decide what can be selected. */
  readonly checking?: TreeSelection<ID>
}

export interface TreeViewUpdate<ID extends StableID = StableID> {
  readonly state: TreeViewState<ID>
  readonly commands: readonly TreeViewCommand<ID>[]
}

const treeVisibleViews = new WeakMap<object, WeakMap<object, ReturnType<Tree<StableID>['visible']>>>()

export function createTreeViewState<ID extends StableID>(
  tree: Tree<ID>,
  input: TreeViewStateInput<NoInfer<ID>> = {},
  selectionMode: TreeViewSelectionMode = 'multiple',
): TreeViewState<ID> {
  return unwrap(tryCreateTreeViewState(tree, input, selectionMode))
}

export function tryCreateTreeViewState<ID extends StableID>(
  tree: Tree<ID>,
  input: TreeViewStateInput<NoInfer<ID>> = {},
  selectionMode: TreeViewSelectionMode = 'multiple',
): Result<TreeViewState<ID>> {
  const selection = createSelectionState(tree.preorder(), selectionMode, input)
  return selection.ok ? placeState(tree, input, selection.value) : selection
}

export function createTreeViewCheckState<ID extends StableID>(
  tree: Tree<ID>, checking: TreeSelection<NoInfer<ID>>, input: TreeViewCheckStateInput<NoInfer<ID>> = {},
): TreeViewState<ID> {
  return unwrap(tryCreateTreeViewCheckState(tree, checking, input))
}

/** Pure admission; defaults to the projection's current accepted leaf values. */
export function tryCreateTreeViewCheckState<ID extends StableID>(
  tree: Tree<ID>, checking: TreeSelection<NoInfer<ID>>, input: TreeViewCheckStateInput<NoInfer<ID>> = {},
): Result<TreeViewState<ID>> {
  const selection = normalizeTreeSelectionState(tree, checking, input)
  if (!selection.ok) return selection
  if (input.anchor !== undefined && input.anchor !== null) return fail('construction', 'selection-anchor-outside-domain', 'Checked tree selection does not use a range anchor.')
  return placeState(tree, input, selection.value)
}

/** Takes the cursor away from an issued state, so the next visit starts from the selection. */
export function releaseTreeViewCursor<ID extends StableID>(tree: Tree<ID>, state: TreeViewState<ID>): TreeViewState<ID> {
  return change(tree, state, { current: null })
}

/** Where a cursor goes that cannot stay: to the nearest usable row above it, to a chosen row and then to the first one. */
export interface TreeViewResting<ID extends StableID> {
  readonly selected: readonly ID[]
  readonly eligible?: ((id: ID) => boolean) | undefined
  /** The owner named the row, so it stays also when a person could not use it. */
  readonly given?: boolean
}

/** Shows other branches or another row. A row that they hide has another one stand in for it. */
export function showTreeView<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  parts: { readonly expansion?: ExpansionState<ID>; readonly current?: ID | null },
  resting: TreeViewResting<ID> = { selected: state.selection.selected },
): TreeViewState<ID> {
  const { expansion = state.expansion, current = state.cursor.current } = parts
  return change(tree, state, { expansion, current: placeRow(tree, treeVisible(tree, expansion), current, resting) })
}

/** The rows that are shown now, in the order of the tree. */
export function visibleTreeViewRows<ID extends StableID>(
  tree: Tree<ID>,
  state: Pick<TreeViewState<ID>, 'expansion'>,
): Sequence<ID> {
  return treeVisible(tree, state.expansion)
}

/** Whether an event moves through the tree and opens its branches, or changes the selection. */
export function treeViewIntent<ID extends StableID>(event: TreeViewEvent<ID>): InteractionIntent {
  return (typeof event === 'object' ? event.type : event) === 'toggle-select' ? 'mutate' : 'navigate'
}

/**
 * Takes new values or a new tree from the owner.
 *
 * A cursor that is given wins while its row is shown. A newly chosen row of a single choice takes the cursor, because
 * the next visit enters there, unless the control holds the focus. A cursor whose row is hidden, gone or not usable
 * goes to the nearest row above it, then to a chosen row and then to the first one, also when the owner gave it: the
 * rows can change before the owner knows of its cursor. An empty cursor stays empty.
 */
export function synchronizeTreeViewState<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<NoInfer<ID>>,
  input: TreeViewOwnerInput<NoInfer<ID>> = {},
  policies: TreeViewOwnerPolicies<NoInfer<ID>> = {},
): Result<TreeViewState<ID>> {
  const { checking, eligible, selectionMode = 'multiple' } = policies
  const known = hasCanonicalState(tree, state)
  const selection = ownerSelection(tree, state, input, { checking, selectionMode })
  if (!selection.ok) return selection
  const expansion = known && input.expanded === undefined
    ? state.expansion
    : reconcileExpansion(state.expansion, tree, input.expanded)
  const visible = treeVisible(tree, expansion)
  const chosen = selection.value.selected[0]
  const enters = selectionMode === 'single' && input.selected !== undefined && input.focused !== true
    && chosen !== undefined && chosen !== state.selection.selected[0]
  const wanted = input.current !== undefined
    ? input.current
    : (enters ? firstUsable(visible, [chosen], eligible) : null) ?? state.cursor.current
  const current = placeRow(tree, visible, wanted, {
    selected: selection.value.selected, eligible, given: input.current !== undefined,
  })
  const cursor = current === state.cursor.current ? state.cursor : createCursorState(current)
  return known && cursor === state.cursor && expansion === state.expansion && selection.value === state.selection
    ? ok(state)
    : ok(treeViewState(tree, expansion, cursor, selection.value))
}

/** Compose accepted/proposed canonical parts without materializing their values. */
export function reconcileTreeViewState<ID extends StableID>(
  tree: Tree<ID>, previous: TreeViewState<NoInfer<ID>>, proposed: TreeViewState<NoInfer<ID>>,
  controlled: TreeViewControlledParts = {}, selectionMode: TreeViewSelectionMode = 'multiple',
): Result<TreeViewState<ID>> {
  const { selection: keepSelection = false, expansion: keepExpansion = false, cursor: keepCursor = false } = controlled
  if (typeof keepSelection !== 'boolean' || typeof keepExpansion !== 'boolean' || typeof keepCursor !== 'boolean') {
    return fail('construction', 'invalid-option', 'Controlled tree parts must be boolean.')
  }
  if (selectionMode !== 'single' && selectionMode !== 'multiple') return fail('construction', 'invalid-selection-mode', 'Selection mode must be single or multiple.', { mode: selectionMode })
  const before = adoptTreeViewState(tree, previous, 'multiple')
  if (!before.ok) return before
  const after = adoptTreeViewState(tree, proposed, 'multiple')
  if (!after.ok) return after
  const selection = keepSelection ? before.value.selection : after.value.selection
  if (selectionMode === 'single' && selection.size > 1) return fail('construction', 'invalid-selection-cardinality', 'Single selection must contain at most one identity.', { selectedCount: selection.size })
  const expansion = keepExpansion ? before.value.expansion : after.value.expansion
  const wanted = keepCursor ? before.value.cursor : after.value.cursor
  const isShown = (cursor: CursorState<ID>): boolean => cursor.current === null
    || [before.value, after.value].some((state) => state.expansion === expansion && state.cursor.current === cursor.current)
    || treeVisible(tree, expansion).contains(cursor.current)
  const cursor = isShown(wanted) ? wanted
    : isShown(after.value.cursor) ? after.value.cursor
      : createCursorState(placeRow(tree, treeVisible(tree, expansion), wanted.current, { selected: selection.selected }))
  for (const state of [before.value, after.value]) {
    if (selection === state.selection && expansion === state.expansion && cursor === state.cursor) return ok(state)
  }
  return ok(treeViewState(tree, expansion, cursor, selection))
}

export function applyTreeViewEvent<ID extends StableID>(
  tree: Tree<ID>,
  given: TreeViewState<NoInfer<ID>>,
  event: TreeViewEvent<NoInfer<ID>>,
  policies: TreeViewPolicies<NoInfer<ID>> = {},
): Result<TreeViewUpdate<ID>> {
  if (!isTreeViewEvent(event)) {
    return fail(
      'transition-rejection',
      'invalid-tree-view-event',
      'Tree-view event must be a movement, focus, set-expanded, or toggle-select.',
      { event },
    )
  }
  const { eligible, selectionMode = 'multiple' } = policies
  if (eligible !== undefined && typeof eligible !== 'function') {
    return fail('transition-rejection', 'invalid-eligibility-policy', 'Tree-view eligibility policy must be a function.')
  }
  if (selectionMode !== 'single' && selectionMode !== 'multiple') {
    return fail('transition-rejection', 'invalid-selection-mode', 'Tree-view selection mode must be single or multiple.', { selectionMode })
  }
  const adopted = adoptTreeViewState(tree, given, selectionMode)
  if (!adopted.ok) return adopted
  const state = adopted.value, current = state.cursor.current
  const visible = treeVisible(tree, state.expansion)

  if (typeof event === 'object') {
    const { id } = event
    if (!tree.has(id)) {
      return fail('transition-rejection', 'tree-view-target-outside-tree', 'Direct tree-view events require an identity in the tree.', { id })
    }
    if (event.type !== 'set-expanded' && !visible.contains(id)) {
      return fail('transition-rejection', 'tree-view-target-hidden', 'Direct tree-view focus and selection require a visible identity.', { id })
    }
    if (eligible?.(id) === false) {
      return fail('transition-rejection', 'tree-view-target-ineligible', 'A disabled tree-view item takes no direct event.', { id })
    }
    if (event.type === 'set-expanded') return setExpanded(tree, state, event, eligible)
    const selection = event.type === 'focus' ? state.selection : selectForMode(state.selection, id, tree, selectionMode)
    return createMachineUpdate(change(tree, state, { current: id, selection }), [{ type: 'focus', id }])
  }

  if (event === 'toggle-select') {
    if (current === null) return fail('transition-rejection', 'no-cursor', 'Tree-view selection requires a cursor.')
    if (eligible?.(current) === false) return fail('transition-rejection', 'tree-view-target-ineligible', 'Tree-view selection requires an eligible cursor.', { id: current })
    return createMachineUpdate(change(tree, state, { selection: selectForMode(state.selection, current, tree, selectionMode) }))
  }
  if (event === 'right' || event === 'left') {
    if (current === null) return createMachineUpdate(state)
    const open = event === 'right'
    if (tree.isLeaf(current) === false && state.expansion.has(current) !== open) {
      return eligible?.(current) === false
        ? createMachineUpdate(state)
        : createMachineUpdate(change(tree, state, { expansion: setExpansionOpen(state.expansion, current, open, tree) }))
    }
    return moveTo(tree, state, open
      ? edgeRow(tree.childrenOf(current)!, 1, eligible)
      : usableAncestor(tree, current, eligible))
  }
  return moveTo(tree, state, moveTarget(visible, state, event, eligible))
}

/**
 * Pure checked-tree proposal. The projection shares this Tree and its accepted
 * leaf values; the caller accepts the returned state and updates it separately.
 * Cursor/focus stays independent of the checked selection's null range anchor.
 */
export function applyTreeViewCheckEvent<ID extends StableID>(
  tree: Tree<ID>, state: TreeViewState<NoInfer<ID>>, event: TreeViewEvent<NoInfer<ID>>, checking: TreeSelection<NoInfer<ID>>, policies: TreeViewPolicies<NoInfer<ID>> = {},
): Result<TreeViewUpdate<ID>> {
  if (!ownsTreeSelection(tree, checking)) return fail('transition-rejection', 'tree-selection-owner-mismatch', 'Checked selection must belong to the same tree.')
  const { selectionMode, eligible } = policies
  if (selectionMode !== undefined && selectionMode !== 'multiple') return fail('transition-rejection', 'invalid-selection-mode', 'Checked trees require multiple-value selection.')
  const checkedPolicies: TreeViewPolicies<ID> = { selectionMode: 'multiple', ...(eligible === undefined ? {} : { eligible }) }
  if (event !== 'toggle-select' && (typeof event !== 'object' || event === null || event.type !== 'toggle-select')) {
    return applyTreeViewEvent(tree, state, event, checkedPolicies)
  }
  const id = typeof event === 'object' ? event.id : state.cursor.current
  if (id === null) return applyTreeViewEvent(tree, state, event, checkedPolicies)
  const focused = applyTreeViewEvent(tree, state, { type: 'focus', id }, checkedPolicies)
  if (!focused.ok) return focused
  const selection = proposeTreeSelectionToggle(tree, checking, focused.value.state.selection.selected, id)
  if (!selection.ok) return selection
  return createMachineUpdate(change(tree, focused.value.state, { selection: selection.value }),
    typeof event === 'object' ? focused.value.commands : [])
}

/** Keeps the cursor while its row is shown. A tree that has no cursor yet gets one at the row that was used. */
function setExpanded<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  event: { readonly id: ID; readonly open: boolean },
  eligible: ((id: ID) => boolean) | undefined,
): Result<TreeViewUpdate<ID>> {
  const expansion = setExpansionOpen(state.expansion, event.id, event.open, tree)
  if (expansion === state.expansion) return createMachineUpdate(state)
  const visible = treeVisible(tree, expansion), current = state.cursor.current
  if (current === null) {
    return createMachineUpdate(change(tree, state, { expansion, current: visible.contains(event.id) ? event.id : null }))
  }
  if (visible.contains(current)) return createMachineUpdate(change(tree, state, { expansion }))
  const target = placeRow(tree, visible, current, { selected: state.selection.selected, eligible })
  return createMachineUpdate(
    change(tree, state, { expansion, current: target }),
    target === null ? [] : [{ type: 'focus', id: target }],
  )
}

function moveTo<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  target: ID | null,
): Result<TreeViewUpdate<ID>> {
  return target === null
    ? createMachineUpdate(state)
    : createMachineUpdate(change(tree, state, { current: target }), [{ type: 'focus', id: target }])
}

function moveTarget<ID extends StableID>(
  visible: ReturnType<Tree<ID>['visible']>,
  state: TreeViewState<ID>,
  event: 'next' | 'previous' | 'first' | 'last',
  eligible: ((id: ID) => boolean) | undefined,
): ID | null {
  const direction = event === 'next' || event === 'first' ? 1 : -1
  if (event === 'first' || event === 'last') return edgeRow(visible, direction, eligible)
  const { current } = state.cursor
  if (current === null) return firstUsable(visible, state.selection.selected, eligible) ?? edgeRow(visible, direction, eligible)
  return usableFrom(visible, visible.indexOf(current)! + direction, direction, eligible)
}

/** The row itself, or the row that stands in for one that is hidden, gone or not usable. */
function placeRow<ID extends StableID>(
  tree: Tree<ID>,
  visible: ReturnType<Tree<ID>['visible']>,
  current: ID | null,
  resting: TreeViewResting<ID>,
): ID | null {
  const { eligible, selected, given = false } = resting
  if (current === null || (visible.contains(current) && (given || eligible?.(current) !== false))) return current
  return usableAncestor(tree, current, (id) => visible.contains(id) && eligible?.(id) !== false)
    ?? firstUsable(visible, selected, eligible)
    ?? edgeRow(visible, 1, eligible)
}

type Rows<ID extends StableID> = { readonly size: number; at(index: number): ID | null }

function edgeRow<ID extends StableID>(rows: Rows<ID>, direction: -1 | 1, eligible: ((id: ID) => boolean) | undefined): ID | null {
  return usableFrom(rows, direction === 1 ? 0 : rows.size - 1, direction, eligible)
}

function usableFrom<ID extends StableID>(
  rows: Rows<ID>,
  start: number,
  direction: -1 | 1,
  eligible: ((id: ID) => boolean) | undefined,
): ID | null {
  for (let index = start; index >= 0 && index < rows.size; index += direction) {
    const id = rows.at(index)
    if (id !== null && eligible?.(id) !== false) return id
  }
  return null
}

function usableAncestor<ID extends StableID>(tree: Tree<ID>, id: ID, eligible: ((id: ID) => boolean) | undefined): ID | null {
  let parent = tree.parentOf(id)
  while (parent !== null && eligible?.(parent) === false) parent = tree.parentOf(parent)
  return parent
}

function ownerSelection<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  input: TreeViewOwnerInput<ID>,
  policies: { readonly checking: TreeSelection<ID> | undefined; readonly selectionMode: TreeViewSelectionMode },
): Result<SelectionState<ID>> {
  const { checking, selectionMode } = policies
  if (checking !== undefined) return normalizeTreeSelectionState(tree, checking, input)
  return input.selected === undefined
    ? keepSelection(tree.preorder(), state.selection, selectionMode)
    : takeSelection(tree.preorder(), state.selection, input.selected, selectionMode)
}

/**
 * Passes a state of this tree, and makes one from the plain values of any other object. The selection mode belongs to
 * the call, so a state that Core made for several choices is checked too.
 */
function adoptTreeViewState<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  selectionMode: TreeViewSelectionMode,
): Result<TreeViewState<ID>> {
  if (selectionMode === 'single' && state.selection.size > 1) {
    return fail('transition-rejection', 'invalid-selection-cardinality', 'A single choice must contain at most one identity.', { selectedCount: state.selection.size })
  }
  return adoptState(tree, state, () => tryCreateTreeViewState(tree, {
    expanded: state.expansion.ids,
    current: state.cursor.current,
    selected: state.selection.selected,
    anchor: state.selection.anchor,
  }, selectionMode))
}

function placeState<ID extends StableID>(
  tree: Tree<ID>,
  input: { readonly expanded?: Iterable<ID>; readonly current?: ID | null },
  selection: SelectionState<ID>,
): Result<TreeViewState<ID>> {
  const expansion = createExpansionState(tree, input.expanded ?? []), current = input.current ?? null
  if (current !== null && !tree.has(current)) {
    return fail('construction', 'tree-view-cursor-outside-tree', 'Tree-view cursor must be a row of the tree.', { current })
  }
  if (current !== null && !treeVisible(tree, expansion).contains(current)) {
    return fail('construction', 'tree-view-cursor-hidden', 'Tree-view cursor must be visible under the requested expansion.', { current })
  }
  return ok(treeViewState(tree, expansion, createCursorState(current), selection))
}

function selectForMode<ID extends StableID>(
  state: SelectionState<ID>,
  id: ID,
  tree: Tree<ID>,
  selectionMode: TreeViewSelectionMode,
): SelectionState<ID> {
  return selectionMode === 'single'
    ? selectOne(state, id, tree.preorder())
    : toggleMultipleSelection(state, id, tree.preorder())
}

/** The state with some parts replaced, or the state itself when they are the same. */
function change<ID extends StableID>(
  tree: Tree<ID>,
  state: TreeViewState<ID>,
  parts: { readonly expansion?: ExpansionState<ID>; readonly current?: ID | null; readonly selection?: SelectionState<ID> },
): TreeViewState<ID> {
  const { expansion = state.expansion, selection = state.selection, current = state.cursor.current } = parts
  return expansion === state.expansion && selection === state.selection && current === state.cursor.current
    ? state
    : treeViewState(tree, expansion, current === state.cursor.current ? state.cursor : createCursorState(current), selection)
}

function treeViewState<ID extends StableID>(
  tree: Tree<ID>,
  expansion: ExpansionState<ID>,
  cursor: CursorState<ID>,
  selection: SelectionState<ID>,
): TreeViewState<ID> {
  return bindCanonicalState(tree, Object.freeze({ expansion, cursor, selection }))
}

function treeVisible<ID extends StableID>(tree: Tree<ID>, expansion: ExpansionState<ID>): ReturnType<Tree<ID>['visible']> {
  return memoizeWeakPair(treeVisibleViews, tree, expansion, createTreeVisible) as ReturnType<Tree<ID>['visible']>
}

function createTreeVisible(owner: object, expansion: object): ReturnType<Tree<StableID>['visible']> { return (owner as Tree<StableID>).visible(expansion as ExpansionState<StableID>) }

function isTreeViewEvent<ID extends StableID>(value: unknown): value is TreeViewEvent<ID> {
  if (typeof value === 'string') {
    return value === 'next'
      || value === 'previous'
      || value === 'first'
      || value === 'last'
      || value === 'right'
      || value === 'left'
      || value === 'toggle-select'
  }
  return typeof value === 'object' && value !== null && 'type' in value && 'id' in value
    && isStableID(value.id)
    && (value.type === 'focus' || value.type === 'toggle-select'
      || (value.type === 'set-expanded' && 'open' in value && typeof value.open === 'boolean'))
}
