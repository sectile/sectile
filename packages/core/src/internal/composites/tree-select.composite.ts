import type { InteractionIntent, Result, StableID } from '../../shared.js'
import { unwrap } from '../../result.js'
import { tryCreateTree, type Tree, type TreeNodeInput } from '../../structures/tree.js'
import { fail, ok } from '../kernel/foundation.js'
import { createMachineUpdate } from '../kernel/machine.js'
import { isWellFormedPlainText } from '../editing/text.editing.js'
import { keepSelection, takeSelection } from '../state/choice.state.js'
import { clearEligibleSelection, clearSelection, createSelectionState, selectOne, toggleMultipleSelection, type SelectionState } from '../state/selection.state.js'
import { createExpansionState, reconcileExpansion, setExpansionOpen, type ExpansionState } from '../state/expansion.state.js'
import { applyTreeViewEvent, releaseTreeViewCursor, showTreeView, tryCreateTreeViewState, type TreeViewState, type TreeViewEvent, type TreeViewCommand } from './tree-view.composite.js'

/**
 * The rows that a search shows: its matches, the branches above them, and everything below a matched branch. Values and
 * their eligibility stay with the source tree.
 */
export interface TreeSelectResults<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  /** Application matches in source preorder, without the rows that only show where they stand. */
  readonly matches: readonly ID[]
  isMatch(id: ID): boolean
}
const ownerProof: unique symbol = /* @__PURE__ */ Symbol('sectile.tree-select.issuer')

interface ProjectionParts<ID extends StableID> {
  readonly tree: Tree<ID>
  readonly matches: ID[]
  readonly membership: Set<ID>
  /** The branches above a match. They are open when the results arrive; any other branch is closed. */
  readonly opened: ExpansionState<ID>
}
class SearchProjection<ID extends StableID> implements TreeSelectResults<ID> {
  readonly #owner: Tree<ID>
  readonly #matches: ReadonlySet<ID>
  readonly #opened: ExpansionState<ID>
  public readonly tree: Tree<ID>
  public readonly matches: readonly ID[]
  public constructor(proof: typeof ownerProof, owner: Tree<ID>, parts: ProjectionParts<ID>) {
    if (proof !== ownerProof) throw new TypeError('TreeSelect projections must be issued by their owner.')
    this.#owner = owner; this.tree = parts.tree; this.matches = Object.freeze(parts.matches); this.#matches = parts.membership
    this.#opened = parts.opened
    Object.freeze(this)
  }
  public static owns(tree: object, value: unknown): boolean {
    return typeof value === 'object' && value !== null && #owner in value && value.#owner === tree
  }
  public static openedOf<ID extends StableID>(results: TreeSelectResults<ID>): ExpansionState<ID> {
    return (results as SearchProjection<ID>).#opened
  }
  public isMatch(id: ID): boolean { return this.#matches.has(id) }
}

/** Private provenance check for the combined search/selection protocol. */
export function ownsTreeSelectResults<ID extends StableID>(tree: Tree<ID>, results: TreeSelectResults<ID>): boolean {
  return SearchProjection.owns(tree, results)
}

export function createTreeSelectResults<ID extends StableID>(tree: Tree<ID>, matches: readonly NoInfer<ID>[]): TreeSelectResults<ID> {
  return unwrap(tryCreateTreeSelectResults(tree, matches))
}

/** One explicit search-result boundary; never run this per rendered item. */
export function tryCreateTreeSelectResults<ID extends StableID>(tree: Tree<ID>, matches: readonly NoInfer<ID>[]): Result<TreeSelectResults<ID>> {
  if (!Array.isArray(matches)) return fail('construction', 'invalid-boundary', 'TreeSelect matches require an array of distinct tree identities.')
  const order = tree.preorder(), count = matches.length
  if (!Number.isSafeInteger(count) || count < 0) return fail('construction', 'invalid-boundary', 'TreeSelect matches require a safe array length.')
  if (count > order.size) return fail('resource-rejection', 'item-ceiling-exceeded', 'TreeSelect matches exceed the source tree size.', { count, maxItems: order.size })
  const membership = new Set<ID>()
  for (let index = 0; index < count; index++) {
    const id = matches[index]!
    if (!order.contains(id)) return fail('construction', 'tree-select-match-outside-tree', 'Search matches must belong to the source tree.', { id })
    if (membership.has(id)) return fail('construction', 'tree-select-duplicate-match', 'Search matches must have distinct stable identities.', { id })
    membership.add(id)
  }
  const above = new Set<ID>()
  for (const match of membership) {
    let id = tree.parentOf(match)
    while (id !== null && !above.has(id)) {
      if (!order.contains(id)) return fail('construction', 'invalid-boundary', 'TreeSelect requires coherent source parents.')
      above.add(id); id = tree.parentOf(id)
    }
  }
  // A parent stands before its children, so one pass also finds everything below a matched branch.
  const inside = new Set<ID>(), nodes: TreeNodeInput<ID>[] = [], canonical: ID[] = []
  for (let index = 0; index < order.size; index++) {
    const id = order.at(index)
    if (id === null) return fail('construction', 'invalid-boundary', 'TreeSelect requires a coherent source preorder.')
    const parentID = tree.parentOf(id), matched = membership.has(id)
    if (matched) canonical.push(id)
    if (matched || parentID !== null && inside.has(parentID)) inside.add(id)
    if (inside.has(id) || above.has(id)) nodes.push({ id, parentID })
  }
  if (canonical.length !== membership.size) {
    return fail('construction', 'invalid-boundary', 'TreeSelect source preorder must contain its distinct matches.')
  }
  const projected = nodes.length === order.size ? ok(tree) : tryCreateTree(nodes, {
    maxItems: order.maxItems, maxIDCodeUnits: order.maxIDCodeUnits, maxDepth: Math.max(1, nodes.length),
  })
  return projected.ok ? ok(new SearchProjection(ownerProof, tree, { tree: projected.value, matches: canonical, membership,
    opened: createExpansionState(projected.value, above) })) : projected
}

declare const searchRequest: unique symbol
export interface TreeSelectSearchRequest { readonly query: string; readonly [searchRequest]: true }
export interface TreeSelectState<ID extends StableID = StableID> {
  readonly open: boolean
  readonly selectionMode: 'single' | 'multiple'
  readonly selection: SelectionState<ID>
  /** The branches that a person opened in the full source tree. */
  readonly expansion: ExpansionState<ID>
  /** What the popup shows. A search and a chosen value open further branches here, which a person did not open. */
  readonly view: Pick<TreeViewState<ID>, 'cursor' | 'expansion'>
  readonly request: TreeSelectSearchRequest
  readonly pending: boolean
  /** Last accepted projection; pending results are not interactive. Null means the full source tree. */
  readonly results: TreeSelectResults<ID> | null
}
export interface TreeSelectStateInput<ID extends StableID = StableID> {
  readonly open?: boolean; readonly selectionMode?: 'single' | 'multiple'; readonly selected?: readonly ID[]
  readonly expanded?: readonly ID[]; readonly current?: ID | null; readonly query?: string
  readonly results?: TreeSelectResults<ID>
}
type NavigationEvent<ID extends StableID> = Exclude<TreeViewEvent<ID>, 'toggle-select' | { readonly type: 'toggle-select'; readonly id: ID }>
export type TreeSelectEvent<ID extends StableID = StableID> = NavigationEvent<ID> | 'open' | 'close' | 'toggle' | 'select' | 'clear'
  /** Chooses the row. A branch that cannot be chosen opens or closes instead. */
  | { readonly type: 'select'; readonly id: ID }
  /** A changed query opens the popup, as typing in a combobox does. */
  | { readonly type: 'query'; readonly query: string }
  | { readonly type: 'results'; readonly request: TreeSelectSearchRequest; readonly results: TreeSelectResults<ID> | readonly ID[] }
export interface TreeSelectPolicies<ID extends StableID = StableID> {
  readonly eligible?: (id: ID) => boolean
  /** Defaults to source leaves; independent from focus/expansion eligibility. */
  readonly selectable?: (id: ID, leaf: boolean) => boolean
  /** Defaults to true for single selection, false for multiple. */
  readonly closeOnSelect?: boolean
}
export type TreeSelectCommand<ID extends StableID = StableID> = TreeViewCommand<ID>
  | { readonly type: 'close-popup' } | { readonly type: 'search'; readonly request: TreeSelectSearchRequest }
export interface TreeSelectUpdate<ID extends StableID = StableID> { readonly state: TreeSelectState<ID>; readonly commands: readonly TreeSelectCommand<ID>[] }
export interface TreeSelectControlledParts {
  readonly selection?: boolean; readonly open?: boolean; readonly query?: boolean
  /** Holds the branches that a person opens. What a search opens or closes stays with the popup. */
  readonly expansion?: boolean
  /** A kept cursor that the shown rows do not have gives way to the proposed one. */
  readonly cursor?: boolean
}
/** What the owner of a tree select gives. A part that is left out follows the rule of the control. */
export interface TreeSelectSyncInput<ID extends StableID = StableID> {
  readonly selected?: readonly ID[]; readonly expanded?: readonly ID[]; readonly current?: ID | null
  readonly selectionMode?: 'single' | 'multiple'
  readonly open?: boolean; readonly query?: string
  readonly results?: { readonly request: TreeSelectSearchRequest; readonly results: TreeSelectResults<ID> | readonly ID[] }
  /**
   * What matches the query that this update leaves, also an empty one, from an owner that finds it without a request.
   * It counts before `results`.
   */
  readonly matches?: TreeSelectResults<ID> | readonly ID[]
}
type StateData<ID extends StableID> = Omit<TreeSelectState<ID>, 'view'> & { readonly view: TreeViewState<ID> }
class SelectSnapshot<ID extends StableID> implements TreeSelectState<ID> {
  readonly #owner: Tree<ID>
  public readonly open: boolean; public readonly selectionMode: 'single' | 'multiple'; public readonly selection: SelectionState<ID>
  public readonly expansion: ExpansionState<ID>; public readonly view: TreeViewState<ID>
  public readonly request: TreeSelectSearchRequest; public readonly pending: boolean; public readonly results: TreeSelectResults<ID> | null
  public constructor(proof: typeof ownerProof, owner: Tree<ID>, data: StateData<ID>) {
    if (proof !== ownerProof) throw new TypeError('TreeSelect states must be issued by their owner.')
    this.#owner = owner; this.open = data.open; this.selectionMode = data.selectionMode; this.selection = data.selection
    this.expansion = data.expansion; this.view = data.view; this.request = data.request; this.pending = data.pending; this.results = data.results
    Object.freeze(this)
  }
  public static owns(owner: object, value: unknown): boolean {
    return SelectSnapshot.issued(value) && (value as SelectSnapshot<StableID>).#owner === owner
  }
  public static issued(value: unknown): boolean { return typeof value === 'object' && value !== null && #owner in value }
}
function issueRequest(query: string): TreeSelectSearchRequest { return Object.freeze({ query }) as TreeSelectSearchRequest }
const noIDs: readonly never[] = /* @__PURE__ */ Object.freeze([])
function captureIDs<ID extends StableID>(values: readonly ID[], maximum: number): Result<readonly ID[]> {
  if (!Array.isArray(values)) return fail('construction', 'invalid-boundary', 'TreeSelect requires indexed identity arrays.')
  const size = values.length
  if (!Number.isSafeInteger(size) || size < 0) return fail('construction', 'invalid-boundary', 'TreeSelect requires a safe array length.')
  if (size > maximum) return fail('resource-rejection', 'item-ceiling-exceeded', 'TreeSelect input exceeds the source tree ceiling.')
  const output: ID[] = []
  for (let index = 0; index < size; index++) output.push(values[index]!)
  return ok(output)
}
/** The rows of the source tree or of a search, before a row is current. */
function createView<ID extends StableID>(tree: Tree<ID>, expansion: ExpansionState<ID>, results: TreeSelectResults<ID> | null): TreeViewState<ID> {
  const domain = results?.tree ?? tree
  return showTreeView(domain, unwrap(tryCreateTreeViewState(domain, {}, 'single')), { expansion: results ? SearchProjection.openedOf(results) : expansion })
}
export function createTreeSelectState<ID extends StableID>(tree: Tree<ID>, input: TreeSelectStateInput<NoInfer<ID>> = {}): TreeSelectState<ID> {
  return unwrap(tryCreateTreeSelectState(tree, input))
}
export function tryCreateTreeSelectState<ID extends StableID>(tree: Tree<ID>, input: TreeSelectStateInput<NoInfer<ID>> = {}): Result<TreeSelectState<ID>> {
  const results = input.results ?? null
  if (results !== null && !ownsTreeSelectResults(tree, results)) return fail('construction', 'tree-select-results-owner-mismatch', 'TreeSelect results require their exact source tree.')
  const { open = false, selectionMode = 'single', query = '', selected = noIDs, expanded = noIDs, current = null } = input
  if (typeof open !== 'boolean' || !isSelectionMode(selectionMode)) return fail('construction', 'invalid-boundary', 'TreeSelect requires boolean open and a single/multiple selection mode.')
  if (!isWellFormedPlainText(query)) return fail('construction', 'invalid-tree-select-query', 'TreeSelect query must be well-formed plain text.')
  const maximum = tree.preorder().maxItems, selectedInput = captureIDs(selected, maximum)
  if (!selectedInput.ok) return selectedInput
  const expansionInput = captureIDs(expanded, maximum)
  if (!expansionInput.ok) return expansionInput
  const selection = createSelectionState(tree.preorder(), selectionMode, { selected: selectedInput.value })
  if (!selection.ok) return selection
  const expansion = createExpansionState(tree, expansionInput.value), blank = createView(tree, expansion, results)
  const view = current === null ? blank : showTreeView(results?.tree ?? tree, blank, { current })
  if (current !== null && !tree.has(current)) return fail('construction', 'tree-view-cursor-outside-tree', 'TreeSelect cursor must be a row of the tree.', { current })
  if (view.cursor.current !== current) return fail('construction', 'tree-view-cursor-hidden', 'TreeSelect cursor must be a row that the popup shows.', { current })
  return ok(new SelectSnapshot(ownerProof, tree, { open, selectionMode, selection: selection.value, expansion, view,
    request: issueRequest(query), pending: query !== '' && results === null, results }))
}
function updateState<ID extends StableID>(tree: Tree<ID>, state: SelectSnapshot<ID>, patch: Partial<StateData<ID>>): SelectSnapshot<ID> {
  const { open = state.open, selectionMode = state.selectionMode, selection = state.selection, expansion = state.expansion,
    view = state.view, request = state.request, pending = state.pending, results = state.results } = patch
  return open === state.open && selectionMode === state.selectionMode && selection === state.selection && expansion === state.expansion && view === state.view
    && request === state.request && pending === state.pending && results === state.results && SelectSnapshot.owns(tree, state) ? state
    : new SelectSnapshot(ownerProof, tree, { open, selectionMode, selection, expansion, view, request, pending, results })
}

/** Whether an event moves through the popup, changes the value or the query, or may always happen. */
export function treeSelectIntent<ID extends StableID>(event: TreeSelectEvent<ID>): InteractionIntent {
  switch (typeof event === 'object' ? event.type : event) {
    case 'close': case 'results': return 'configure'
    case 'select': case 'clear': case 'query': return 'mutate'
    default: return 'navigate'
  }
}

/** The rows a visit may start from, best first, and the end that is left when none of them can be used. */
interface Entry<ID extends StableID> {
  readonly candidates: readonly (readonly ID[])[]
  readonly eligible: ((id: ID) => boolean) | undefined
  readonly edge?: 'first' | 'last'
}
/** Starts a visit and opens the branches above its row, so the row is seen. */
function enterView<ID extends StableID>(domain: Tree<ID>, view: TreeViewState<ID>, entry: Entry<ID>): Result<{ readonly state: TreeViewState<ID>; readonly commands: readonly TreeViewCommand<ID>[] }> {
  const { candidates, eligible, edge = 'first' } = entry
  for (const ids of candidates) for (const id of ids) {
    if (!domain.has(id) || eligible?.(id) === false) continue
    const closed = (domain.ancestorsOf(id) ?? noIDs).filter(parent => !view.expansion.has(parent))
    const expansion = closed.length === 0 ? view.expansion : createExpansionState(domain, [...view.expansion.ids, ...closed])
    return createMachineUpdate(showTreeView(domain, view, { expansion, current: id }), [{ type: 'focus', id }])
  }
  return applyTreeViewEvent(domain, view, edge, eligible === undefined ? {} : { eligible })
}
/** A visit starts at the row that was current, then at the chosen value and then at the first match of a search. */
function visitCandidates<ID extends StableID>(current: ID | null, selection: SelectionState<ID>, results: TreeSelectResults<ID> | null): readonly (readonly ID[])[] {
  return [current === null ? noIDs : [current], selection.selected, results?.matches ?? noIDs]
}
/** New results keep the current row while it matches and otherwise go to their first match. */
function resultCandidates<ID extends StableID>(current: ID | null, results: TreeSelectResults<ID>): readonly (readonly ID[])[] {
  return [current !== null && results.isMatch(current) ? [current] : noIDs, results.matches]
}
/** A closed popup shows the value. It lets go of its row and of the branches that it opened by itself. */
function closeView<ID extends StableID>(tree: Tree<ID>, view: TreeViewState<ID>, state: Pick<TreeSelectState<ID>, 'results' | 'expansion'>): TreeViewState<ID> {
  return state.results === null ? createClosedView(tree, view, state.expansion) : releaseTreeViewCursor(state.results.tree, view)
}
function createClosedView<ID extends StableID>(tree: Tree<ID>, view: TreeViewState<ID>, expansion: ExpansionState<ID>): TreeViewState<ID> {
  return showTreeView(tree, view, { expansion: view.expansion === expansion || sameIDs(view.expansion.ids, expansion.ids) ? view.expansion : expansion, current: null })
}
/** Repeats in the shown branches what changed between two sets of branches that a person opened. */
function followExpansion<ID extends StableID>(domain: Tree<ID>, shown: ExpansionState<ID>, before: ExpansionState<ID>, after: ExpansionState<ID>): ExpansionState<ID> {
  if (before === after) return shown
  if (shown === before) return after
  const kept = shown.ids.filter(id => after.has(id) || !before.has(id))
  return reconcileExpansion(shown, domain, [...kept, ...after.ids.filter(id => !before.has(id))])
}
function admitResults<ID extends StableID>(tree: Tree<ID>, supplied: TreeSelectResults<ID> | readonly ID[]): Result<TreeSelectResults<ID>> {
  if (Array.isArray(supplied)) return tryCreateTreeSelectResults(tree, supplied as readonly ID[])
  return ownsTreeSelectResults(tree, supplied as TreeSelectResults<ID>) ? ok(supplied as TreeSelectResults<ID>)
    : fail('construction', 'tree-select-results-owner-mismatch', 'Search results require the same full source tree.')
}
export function applyTreeSelectEvent<ID extends StableID>(tree: Tree<ID>, accepted: TreeSelectState<NoInfer<ID>>,
  event: TreeSelectEvent<NoInfer<ID>>, policies: TreeSelectPolicies<NoInfer<ID>> = {}): Result<TreeSelectUpdate<ID>> {
  if (!SelectSnapshot.owns(tree, accepted)) return fail('transition-rejection', 'tree-select-state-owner-mismatch', 'TreeSelect state requires its exact source tree.')
  const state = accepted as SelectSnapshot<ID>, { eligible } = policies, navigation = eligible === undefined ? {} : { eligible }
  if (eligible !== undefined && typeof eligible !== 'function' || policies.selectable !== undefined && typeof policies.selectable !== 'function'
    || policies.closeOnSelect !== undefined && typeof policies.closeOnSelect !== 'boolean') return fail('transition-rejection', 'invalid-boundary', 'TreeSelect policies require predicates and boolean closeOnSelect.')
  if (typeof event === 'object' && event !== null && event.type === 'query') {
    const query = event.query
    if (!isWellFormedPlainText(query)) return fail('transition-rejection', 'invalid-tree-select-query', 'TreeSelect query must be well-formed plain text.')
    if (query === state.request.query) return createMachineUpdate(state)
    const request = issueRequest(query)
    if (query !== '') return createMachineUpdate(updateState(tree, state, { request, pending: true, open: true }), [{ type: 'search', request }])
    // The row that was current in the search stays in sight in the whole tree.
    const entered = enterView(tree, createView(tree, state.expansion, null), { candidates: visitCandidates(state.view.cursor.current, state.selection, null), eligible })
    return entered.ok ? createMachineUpdate(updateState(tree, state, { request, results: null, pending: false, view: entered.value.state, open: true }), entered.value.commands) : entered
  }
  if (typeof event === 'object' && event !== null && event.type === 'results') {
    if (event.request !== state.request) return fail('transition-rejection', 'tree-select-stale-results', 'Search results belong to an older request.')
    const admitted = admitResults(tree, event.results)
    if (!admitted.ok) return admitted.error.class === 'construction' ? { ok: false, error: { ...admitted.error, class: 'transition-rejection' } } : admitted
    const results = admitted.value
    if (showsResults(state, results)) return createMachineUpdate(state)
    const view = createView(tree, state.expansion, results)
    if (!state.open) return createMachineUpdate(updateState(tree, state, { results, pending: false, view }))
    const entered = enterView(results.tree, view, { candidates: resultCandidates(state.view.cursor.current, results), eligible })
    return entered.ok ? createMachineUpdate(updateState(tree, state, { results, pending: false, view: entered.value.state }), entered.value.commands) : entered
  }
  if (event === 'clear') return createMachineUpdate(updateState(tree, state, { selection: state.selectionMode === 'multiple'
    ? clearEligibleSelection(state.selection, tree.preorder(), eligible) : clearSelection(state.selection) }))
  const domain = state.results?.tree ?? tree, current = state.view.cursor.current
  if (event === 'close' || event === 'toggle' && state.open) return state.open
    ? createMachineUpdate(updateState(tree, state, { open: false, view: closeView(tree, state.view, state) }), [{ type: 'close-popup' }]) : createMachineUpdate(state)
  const steps = event === 'next' || event === 'previous'
  // An arrow key opens a closed popup where a person starts, and moves only once a row is current.
  if (event === 'open' || event === 'toggle' || !state.open && (steps || event === 'right' || event === 'left') || steps && current === null && !state.pending) {
    if (state.pending || state.open && !steps) return createMachineUpdate(updateState(tree, state, { open: true }))
    const entered = enterView(domain, state.view, { candidates: visitCandidates(current, state.selection, state.results), eligible, edge: event === 'previous' ? 'last' : 'first' })
    return entered.ok ? createMachineUpdate(updateState(tree, state, { open: true, view: entered.value.state }), entered.value.commands) : entered
  }
  if (state.pending) return fail('transition-rejection', 'tree-select-search-pending', 'Pending search rows cannot receive navigation or selection.')
  if (event === 'select' || typeof event === 'object' && event !== null && event.type === 'select') {
    if (!state.open) return fail('transition-rejection', 'tree-select-popup-closed', 'TreeSelect selection requires an open popup.')
    const id = event === 'select' ? current : event.id
    if (id === null) return fail('transition-rejection', 'no-cursor', 'TreeSelect selection requires a current row.')
    const focused = applyTreeViewEvent(domain, state.view, { type: 'focus', id }, navigation)
    if (!focused.ok) return focused
    const leaf = tree.isLeaf(id)
    if (leaf === null || !(policies.selectable ? policies.selectable(id, leaf) : leaf)) {
      if (leaf !== false) return fail('transition-rejection', 'tree-select-target-unselectable', 'TreeSelect target is not selectable.')
      const view = showTreeView(domain, focused.value.state, { expansion: setExpansionOpen(state.view.expansion, id, !state.view.expansion.has(id), domain) })
      return createMachineUpdate(moveView(tree, state, view, id), focused.value.commands)
    }
    const selection = (state.selectionMode === 'single' ? selectOne : toggleMultipleSelection)(state.selection, id, tree.preorder())
    const close = policies.closeOnSelect ?? state.selectionMode === 'single'
    return createMachineUpdate<TreeSelectState<ID>, TreeSelectCommand<ID>>(updateState(tree, state, { selection, view: focused.value.state, open: !close }), close ? [{ type: 'close-popup' }] : focused.value.commands)
  }
  if (typeof event === 'string' ? !['next', 'previous', 'first', 'last', 'right', 'left'].includes(event)
    : event === null || typeof event !== 'object' || event.type !== 'focus' && event.type !== 'set-expanded') {
    return fail('transition-rejection', 'invalid-tree-select-event', 'TreeSelect event is outside its accepted vocabulary.')
  }
  const navigated = applyTreeViewEvent(domain, state.view, event as NavigationEvent<ID>, navigation)
  if (!navigated.ok) return navigated
  return createMachineUpdate(moveView(tree, state, navigated.value.state, typeof event === 'object' ? event.id : current), navigated.value.commands)
}
/** An open popup after a step in its rows. A branch that a person opened or closed at `id` counts for the source tree too. */
function moveView<ID extends StableID>(tree: Tree<ID>, state: SelectSnapshot<ID>, view: TreeViewState<ID>, id: ID | null): SelectSnapshot<ID> {
  if (view.expansion === state.view.expansion || id === null) return updateState(tree, state, { view, open: true })
  const expansion = state.view.expansion === state.expansion ? view.expansion : setExpansionOpen(state.expansion, id, view.expansion.has(id), tree)
  return updateState(tree, state, { view, expansion, open: true })
}

/** Reconcile accepted parts before a host publishes revisions or executes effects. */
export function reconcileTreeSelectState<ID extends StableID>(tree: Tree<ID>, previous: TreeSelectState<NoInfer<ID>>,
  proposed: TreeSelectState<NoInfer<ID>>, controlled: TreeSelectControlledParts = {}): Result<TreeSelectState<ID>> {
  if (!SelectSnapshot.owns(tree, previous) || !SelectSnapshot.owns(tree, proposed)) return fail('construction', 'tree-select-state-owner-mismatch', 'TreeSelect reconciliation requires issued states of the same source tree.')
  const { selection: keepSelection = false, open: keepOpen = false, query: keepQuery = false, expansion: keepExpansion = false, cursor: keepCursor = false } = controlled
  if (typeof keepSelection !== 'boolean' || typeof keepOpen !== 'boolean' || typeof keepQuery !== 'boolean'
    || typeof keepExpansion !== 'boolean' || typeof keepCursor !== 'boolean' || previous.selectionMode !== proposed.selectionMode) {
    return fail('construction', 'invalid-boundary', 'TreeSelect requires boolean controlled parts and an unchanged selection mode.')
  }
  const before = previous as SelectSnapshot<ID>, next = proposed as SelectSnapshot<ID>
  const refusedQuery = keepQuery && before.request !== next.request, { request, pending, results } = refusedQuery ? before : next
  const selection = keepSelection ? before.selection : next.selection, open = keepOpen ? before.open : next.open
  const expansion = keepExpansion ? before.expansion : next.expansion, domain = results?.tree ?? tree
  // A popup that stays open against a request to close keeps what it shows.
  const stays = open && !next.open && next.view.cursor.current === null && before.results === results
  const shown = refusedQuery || stays ? before : next
  const branches = results === null ? followExpansion(tree, shown.view.expansion, shown.expansion, expansion) : shown.view.expansion
  const wanted = keepCursor ? before.view.cursor.current : shown.view.cursor.current
  let view = showTreeView(domain, shown.view, { expansion: branches, current: wanted }, { selected: selection.selected })
  if (view.cursor.current !== wanted) {
    const other = next.view.cursor.current
    if (!open) view = releaseTreeViewCursor(domain, view)
    else if (other !== null && domain.has(other)) view = showTreeView(domain, view, { current: other }, { selected: selection.selected })
  }
  // A popup that closes on a refused value starts from the accepted value the next time.
  if (!open && before.open && !keepCursor && selection !== next.selection) view = releaseTreeViewCursor(domain, view)
  if (results === before.results && view.expansion === before.view.expansion && view.cursor.current === before.view.cursor.current) view = before.view
  if (selection === next.selection && open === next.open && expansion === next.expansion && view === next.view && !refusedQuery) return ok(next)
  return ok(updateState(tree, before, { selection, open, expansion, view, request, pending, results }))
}

/**
 * Takes new values, a new search answer or a new tree from the owner.
 *
 * The parts of one update count together, whatever their order. The popup shows its rows once, from the values that the
 * update leaves, and its row then follows the rule of the event that the update stands for. A row that is hidden, gone or
 * not usable goes to the nearest row above it, then to a chosen row and then to the first one. An answer that is shown
 * already changes nothing.
 */
export function synchronizeTreeSelectState<ID extends StableID>(tree: Tree<ID>, accepted: TreeSelectState<NoInfer<ID>>,
  input: TreeSelectSyncInput<NoInfer<ID>>, policies: TreeSelectPolicies<NoInfer<ID>> = {}): Result<TreeSelectUpdate<ID>> {
  if (!SelectSnapshot.issued(accepted)) return fail('construction', 'tree-select-state-owner-mismatch', 'TreeSelect synchronization requires a state that TreeSelect made.')
  const before = accepted as SelectSnapshot<ID>, moved = !SelectSnapshot.owns(tree, accepted)
  const { open = before.open, selectionMode = before.selectionMode, query = before.request.query, results: answer, matches } = input
  if (typeof open !== 'boolean' || !isSelectionMode(selectionMode)) return fail('construction', 'invalid-boundary', 'TreeSelect requires boolean open and a single/multiple selection mode.')
  if (!isWellFormedPlainText(query)) return fail('construction', 'invalid-tree-select-query', 'TreeSelect query must be well-formed plain text.')
  const selection = ownerSelection(tree, before, input.selected, selectionMode)
  if (!selection.ok) return selection
  const expansion = ownerExpansion(tree, before.expansion, input.expanded, moved)
  if (!expansion.ok) return expansion

  const asked = query !== before.request.query, request = asked ? issueRequest(query) : before.request
  let held = before.results
  if (held !== null && moved) {
    const matches = tryCreateTreeSelectResults(tree, held.matches.filter(id => tree.has(id)))
    if (!matches.ok) return matches; held = matches.value
  }
  let pending = asked ? query !== '' : before.pending, results = asked && query === '' ? null : held
  if (matches === undefined && answer !== undefined && answer.request !== request) return fail('construction', 'tree-select-stale-results', 'Search results belong to an older request.')
  const found = matches ?? answer?.results
  if (found !== undefined) {
    const admitted = admitResults(tree, found)
    if (!admitted.ok) return admitted
    if (!showsResults({ pending, results }, admitted.value)) { results = admitted.value; pending = false }
  }

  const { eligible } = policies, domain = results?.tree ?? tree
  // Rows that go on being shown keep their open branches. Other rows start with the branches of their own.
  const continues = results === held
  const base = !continues ? createView(tree, expansion.value, results) : moved ? moveTree(domain, before.view) : before.view
  const branches = continues ? followExpansion(domain, base.expansion, before.expansion, expansion.value) : base.expansion
  const given = input.current !== undefined, current = given ? input.current : before.view.cursor.current
  let view: TreeViewState<ID>, entered = false
  if (!open && (!given || current === null) && (before.open || selection.value !== before.selection || !continues)) {
    view = closeView(tree, showTreeView(domain, base, { expansion: branches, current: null }), { results, expansion: expansion.value })
  } else if (open && !pending && (!before.open || !given && !continues)) {
    const candidates = before.open && results !== null ? resultCandidates(current, results) : visitCandidates(current, selection.value, results)
    const start = enterView(domain, showTreeView(domain, base, { expansion: branches, current: null }), { candidates, eligible })
    if (!start.ok) return start; view = start.value.state; entered = true
  } else view = showTreeView(domain, base, { expansion: branches, current }, { selected: selection.value.selected, eligible, given })
  const state = updateState(tree, before, { selectionMode, selection: selection.value, expansion: expansion.value, view, open, request, pending, results })
  const commands: TreeSelectCommand<ID>[] = asked && pending ? [{ type: 'search', request }] : []
  if (before.open && !open) commands.push({ type: 'close-popup' })
  else if (open && !pending && view.cursor.current !== null && (entered || view.cursor.current !== before.view.cursor.current)) commands.push({ type: 'focus', id: view.cursor.current })
  return createMachineUpdate(state, commands)
}
function moveTree<ID extends StableID>(domain: Tree<ID>, view: TreeViewState<ID>): TreeViewState<ID> {
  return unwrap(tryCreateTreeViewState(domain, { expanded: view.expansion.ids }, 'single'))
}
function ownerSelection<ID extends StableID>(tree: Tree<ID>, state: SelectSnapshot<ID>, selected: readonly ID[] | undefined, mode: 'single' | 'multiple'): Result<SelectionState<ID>> {
  const domain = tree.preorder()
  if (selected === undefined) {
    return mode === 'single' && state.selection.size > 1
      ? createSelectionState(domain, mode, { selected: state.selection.selected.filter(id => domain.contains(id)).slice(0, 1) })
      : keepSelection(domain, state.selection, mode)
  }
  if (selected === state.selection.selected && state.selectionMode === mode) return keepSelection(domain, state.selection, mode)
  const captured = captureIDs(selected, domain.maxItems)
  return captured.ok ? takeSelection(domain, state.selection, captured.value, mode) : captured
}
function ownerExpansion<ID extends StableID>(tree: Tree<ID>, state: ExpansionState<ID>, expanded: readonly ID[] | undefined, moved: boolean): Result<ExpansionState<ID>> {
  if (expanded === undefined || expanded === state.ids) return ok(moved ? createExpansionState(tree, state.ids) : state)
  const captured = captureIDs(expanded, tree.preorder().maxItems)
  return captured.ok ? ok(reconcileExpansion(state, tree, captured.value)) : captured
}
function showsResults<ID extends StableID>(state: Pick<TreeSelectState<ID>, 'pending' | 'results'>, results: TreeSelectResults<ID>): boolean {
  return !state.pending && state.results !== null && (state.results === results || sameIDs(state.results.matches, results.matches))
}
function sameIDs<ID extends StableID>(left: readonly ID[], right: readonly ID[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}
function isSelectionMode(value: unknown): value is 'single' | 'multiple' { return value === 'single' || value === 'multiple' }
