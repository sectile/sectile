/** Two lists between which a person moves items, held as one tree whose top nodes are the lists. */
import { choiceEligibility } from './choice-controller.js'
import { sameStableIDOrder } from './identity.js'
import type { InteractionStateInput } from './interaction.js'
import {
  applyListboxEvent,
  listboxIntent,
  tryCreateListboxState,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxState,
  type ListboxStateInput,
} from './internal/composites/listbox.composite.js'
import { asTransitionRejection, fail, normalizeMaxScan, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { reconcileChoiceState, synchronizeChoiceState } from './internal/state/choice.state.js'
import {
  createConfiguredController,
  createOwnedSearch,
  type ConfiguredController,
  type ControlHost,
  type OwnedSearch,
  type OwnedValue,
} from './owned-controller.js'
import {
  applyTreeReorderEvent,
  getTreeReorderHierarchy,
  synchronizeTreeReorderState,
  tryCreateTreeReorderState,
  type TreeReorderState,
} from './reorder.js'
import { unwrap } from './result.js'
import type { RevisionResult } from './revision.js'
import type { InteractionIntent, Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'
import type { TreeNodeInput } from './structures/tree.js'
import type { TypeaheadOptions } from './typeahead.js'

/** The state of one of the two lists, with its parts. */
export type { ListboxState } from './internal/composites/listbox.composite.js'
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'

export type TransferSide = 'source' | 'target'

export interface TransferStateInput<ID extends StableID = StableID> {
  /** The top node whose children are the items of the source. */
  readonly sourceID: ID
  readonly targetID: ID
  readonly source?: ListboxStateInput<ID>
  readonly target?: ListboxStateInput<ID>
}

/** `Node` is the record of the caller, as in a tree that is reordered. */
export interface TransferState<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly nodes: readonly Node[]
  readonly sourceID: ID
  readonly targetID: ID
  readonly source: ListboxState<ID>
  readonly target: ListboxState<ID>
}

export interface TransferPolicies<ID extends StableID = StableID> {
  /** Whether a person may choose and move the item. */
  readonly eligible?: (id: ID) => boolean
  /** Whether the item may go to the other list. */
  readonly canMove?: (id: ID, from: TransferSide, to: TransferSide) => boolean
  /** How many items each list may hold. A move that does not fit as a whole is refused. */
  readonly capacity?: Readonly<Partial<Record<TransferSide, number>>>
  readonly maxScan?: number
}

export type TransferMoveEvent<ID extends StableID = StableID> =
  /**
   * Moves `ids`, all of them or none. Without `ids` it moves the chosen items that `eligible` and `canMove` let go,
   * and the others stay chosen.
   */
  | { readonly type: 'move'; readonly from: TransferSide; readonly ids?: readonly ID[] }
  /** Moves every item of `from` that `eligible` and `canMove` let go. */
  | { readonly type: 'move-all'; readonly from: TransferSide }

export type TransferEvent<ID extends StableID = StableID> =
  | { readonly type: 'listbox'; readonly side: TransferSide; readonly event: ListboxEvent<ID> }
  | TransferMoveEvent<ID>

/** What went from one list to the other, and all nodes after it. */
export interface TransferMove<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly from: TransferSide
  readonly ids: readonly ID[]
  readonly nodes: readonly Node[]
}

export type TransferCommand<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> =
  | { readonly type: 'focus'; readonly side: TransferSide; readonly id: ID | null }
  | { readonly type: 'activate'; readonly side: TransferSide; readonly id: ID }
  | { readonly type: 'items-moved' } & TransferMove<ID, Node>

export type TransferUpdate<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> =
  MachineUpdate<TransferState<ID, Node>, TransferCommand<ID, Node>>

/** What the owner of a list gives. A part that is left out stays, as far as its items are still in the list. */
export interface TransferListInput<ID extends StableID = StableID> {
  readonly selected?: readonly ID[] | undefined
  readonly current?: ID | null | undefined
}

export interface TransferSyncInput<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly nodes?: readonly (Node & TreeNodeInput<ID>)[] | undefined
  readonly sourceID?: ID | undefined
  readonly targetID?: ID | undefined
  readonly source?: TransferListInput<ID> | undefined
  readonly target?: TransferListInput<ID> | undefined
}

interface TransferOwner<ID extends StableID> {
  readonly order: TreeReorderState<ID>
  readonly source: Sequence<ID>
  readonly target: Sequence<ID>
}

const owners = new WeakMap<object, TransferOwner<StableID>>()
const SEVERAL = { selectionMode: 'multiple' } as const

export function createTransferState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  nodes: readonly (Node & TreeNodeInput<ID>)[],
  input: TransferStateInput<NoInfer<ID>>,
): TransferState<ID, Node> {
  return unwrap(tryCreateTransferState<ID, Node>(nodes, input))
}

export function tryCreateTransferState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  nodes: readonly (Node & TreeNodeInput<ID>)[],
  input: TransferStateInput<NoInfer<ID>>,
): Result<TransferState<ID, Node>> {
  const { sourceID, targetID } = input
  const order = tryCreateTreeReorderState<ID, Node>(nodes)
  if (!order.ok) return order
  const owner = createOwner(order.value, sourceID, targetID)
  if (!owner.ok) return owner
  const source = tryCreateListboxState(owner.value.source, input.source, 'multiple')
  if (!source.ok) return source
  const target = tryCreateListboxState(owner.value.target, input.target, 'multiple')
  if (!target.ok) return target
  return ok(bindOwner(owner.value, { nodes: order.value.nodes, sourceID, targetID, source: source.value, target: target.value }))
}

/** The items of a list in their order. The sequence stays the same while every node keeps its place. */
export function getTransferItems<ID extends StableID>(state: TransferState<ID>, side: TransferSide): Sequence<ID> {
  if (!isSide(side)) throw new TypeError('Transfer side must be source or target.')
  return unwrap(ownerOf(state))[side]
}

/**
 * Whether a move would take any item along. It asks the policies for each item that the event means, and stops once
 * there are more than the other list has room for.
 */
export function canMoveTransferItems<ID extends StableID>(
  state: TransferState<ID>,
  event: TransferMoveEvent<NoInfer<ID>>,
  policies: TransferPolicies<NoInfer<ID>> = {},
): boolean {
  const owner = unwrap(ownerOf(state))
  unwrap(checkPolicies(policies))
  const ids = admitMove(state, owner, event, policies)
  return ids.ok && ids.value.length > 0
}

/** Whether an event only moves in a list or may change what is chosen or where an item is. */
export function transferIntent<ID extends StableID>(event: TransferEvent<ID>): InteractionIntent {
  return event.type === 'listbox' ? listboxIntent(event.event, SEVERAL) : 'mutate'
}

export function applyTransferEvent<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  state: TransferState<ID, Node>,
  event: TransferEvent<NoInfer<ID>>,
  policies: TransferPolicies<NoInfer<ID>> = {},
): Result<TransferUpdate<ID, Node>> {
  const owner = asTransitionRejection(ownerOf(state))
  if (!owner.ok) return owner
  const policy = asTransitionRejection(checkPolicies(policies))
  if (!policy.ok) return policy
  if (event?.type !== 'listbox') return moveItems(state, owner.value, event, policies)
  const { side } = event
  if (!isSide(side)) return invalidEvent()
  const update = applyListboxEvent<ID>(owner.value[side], state[side], event.event, listPolicies(policies))
  if (!update.ok) return update
  const { state: list, commands } = update.value
  return createMachineUpdate(
    list === state[side] ? state : bindOwner(owner.value, { ...state, [side]: list }),
    commands.map((command) => ({ ...command, side })),
  )
}

/**
 * Takes other nodes, other lists or other values from the owner.
 *
 * An item that left a list takes its place among the chosen ones along, also in a value that the owner still gives. The
 * cursor then goes to the item after it, or else to the one before it. An item that never was there is refused.
 */
export function synchronizeTransferState<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  state: TransferState<ID, Node>,
  input: TransferSyncInput<NoInfer<ID>, NoInfer<Node>>,
  policies: TransferPolicies<NoInfer<ID>> = {},
): Result<TransferState<ID, Node>> {
  const owner = ownerOf(state)
  if (!owner.ok) return owner
  const policy = checkPolicies(policies)
  if (!policy.ok) return policy
  const before = owner.value.order as TreeReorderState<ID, Node>
  const order = input.nodes === undefined || input.nodes === state.nodes
    ? ok(before)
    : synchronizeTreeReorderState<ID, Node>(before, input.nodes)
  return order.ok ? takeOrder(state, owner.value, { ...input, order: order.value }, policies) : order
}

function moveItems<ID extends StableID, Node extends TreeNodeInput<ID>>(
  state: TransferState<ID, Node>,
  owner: TransferOwner<ID>,
  event: TransferMoveEvent<ID>,
  policies: TransferPolicies<ID>,
): Result<TransferUpdate<ID, Node>> {
  const admitted = admitMove(state, owner, event, policies)
  if (!admitted.ok) return admitted
  const ids = admitted.value, { from } = event
  if (ids.length === 0) return createMachineUpdate(state)
  const moved = applyTreeReorderEvent<ID, Node>(owner.order as TreeReorderState<ID, Node>, {
    type: 'move-nodes', ids, parentID: from === 'source' ? state.targetID : state.sourceID,
  })
  if (!moved.ok) return moved
  const taken = takeOrder(state, owner, { order: moved.value.state }, policies)
  if (!taken.ok) return taken
  const next = taken.value, { current } = next[from].cursor
  return createMachineUpdate(next, [
    ...(current === state[from].cursor.current ? [] : [{ type: 'focus', side: from, id: current }] as const),
    { type: 'items-moved', from, ids, nodes: next.nodes },
  ])
}

/** The items that a move takes along: none when nothing can go, and a failure when they cannot all go. */
function admitMove<ID extends StableID>(
  state: TransferState<ID>,
  owner: TransferOwner<ID>,
  event: TransferMoveEvent<ID>,
  policies: TransferPolicies<ID>,
): Result<readonly ID[]> {
  if ((event?.type !== 'move' && event?.type !== 'move-all') || !isSide(event.from)) return invalidEvent()
  const { from } = event
  const to = from === 'source' ? 'target' : 'source', items = owner[from]
  const goes = (id: ID): boolean => policies.eligible?.(id) !== false && policies.canMove?.(id, from, to) !== false
  const capacity = policies.capacity?.[to]
  const room = capacity === undefined ? Infinity : Math.max(0, capacity - owner[to].size)
  const named = event.type === 'move' ? event.ids : undefined
  const ids = new Set<ID>()
  if (named !== undefined) {
    if (!Array.isArray(named)) return invalidEvent()
    for (const id of named as readonly ID[]) {
      if (!items.contains(id)) return fail('transition-rejection', 'transfer-item-outside-source', 'A moved item must be in the list that it leaves.', { id, from })
      if (ids.has(id)) return fail('transition-rejection', 'reorder-ids-duplicate', 'Each moved item must occur once.', { id })
      if (!goes(id)) return fail('transition-rejection', 'transfer-target-unavailable', 'Every item that a move names must be free to go.', { id, from, to })
      ids.add(id)
    }
  } else {
    for (const id of event.type === 'move' ? state[from].selection.selected : items.ids) {
      if (goes(id)) ids.add(id)
      if (ids.size > room) break
    }
  }
  return ids.size > room
    ? fail('transition-rejection', 'transfer-capacity-exceeded', 'The other list has no room for all items of the move.', { to, capacity })
    : ok(Object.freeze([...ids]))
}

interface TakenOrder<ID extends StableID, Node extends TreeNodeInput<ID>> extends Omit<TransferSyncInput<ID>, 'nodes'> {
  readonly order: TreeReorderState<ID, Node>
}

/** Puts the items in their new places and keeps each list where the person is in it. */
function takeOrder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  state: TransferState<ID, Node>,
  previous: TransferOwner<ID>,
  { order, sourceID = state.sourceID, targetID = state.targetID, source, target }: TakenOrder<ID, Node>,
  policies: TransferPolicies<ID>,
): Result<TransferState<ID, Node>> {
  const same = order === previous.order && sourceID === state.sourceID && targetID === state.targetID
  const owner = same ? ok(previous) : createOwner(order, sourceID, targetID)
  if (!owner.ok) return owner
  const left = takeList(state.source, { before: previous.source, items: owner.value.source, other: owner.value.target }, source, policies)
  if (!left.ok) return left
  const right = takeList(state.target, { before: previous.target, items: owner.value.target, other: owner.value.source }, target, policies)
  if (!right.ok) return right
  if (same && left.value === state.source && right.value === state.target) return ok(state)
  return ok(bindOwner(owner.value, { nodes: order.nodes, sourceID, targetID, source: left.value, target: right.value }))
}

interface ListItems<ID extends StableID> {
  readonly before: Sequence<ID>
  readonly items: Sequence<ID>
  /** The items of the other list. */
  readonly other: Sequence<ID>
}

function takeList<ID extends StableID>(
  list: ListboxState<ID>,
  { before, items, other }: ListItems<ID>,
  { selected, current }: TransferListInput<ID> = {},
  policies: TransferPolicies<ID>,
): Result<ListboxState<ID>> {
  const left = (id: ID): boolean => !items.contains(id) && (before.contains(id) || other.contains(id))
  let place: ID | null | undefined = current
  if (current === undefined || (current !== null && left(current))) {
    const from = current !== undefined && before.contains(current as ID) ? current : list.cursor.current
    const next = neighbourOf(before, items, from, policies)
    if (!next.ok) return next
    place = next.value
  }
  return synchronizeChoiceState(items, list, {
    ...(selected === undefined ? {} : { selected: selected.some(left) ? selected.filter((id) => !left(id)) : selected }),
    ...(place === undefined ? {} : { current: place }),
  }, listPolicies(policies))
}

/** Where a person goes on whose item left the list, or undefined for one whose item is still there. */
function neighbourOf<ID extends StableID>(
  before: Sequence<ID>,
  items: Sequence<ID>,
  current: ID | null,
  { eligible, maxScan }: TransferPolicies<ID>,
): Result<ID | undefined> {
  if (current === null || items.contains(current)) return ok(undefined)
  const stays = { eligible: (id: ID) => items.contains(id) && eligible?.(id) !== false, ...(maxScan === undefined ? {} : { maxScan }) }
  for (const direction of [1, -1] as const) {
    const step = before.move(current, direction, 'stop', stays)
    if (step.kind === 'rejected') return { ok: false, error: step.error }
    if (step.kind === 'found') return ok(step.id)
  }
  return ok(undefined)
}

function listPolicies<ID extends StableID>({ eligible, maxScan }: TransferPolicies<ID>): ListboxPolicies<ID> {
  return { ...SEVERAL, ...(eligible === undefined ? {} : { eligible }), ...(maxScan === undefined ? {} : { maxScan }) }
}

function createOwner<ID extends StableID>(order: TreeReorderState<ID>, sourceID: ID, targetID: ID): Result<TransferOwner<ID>> {
  const tree = getTreeReorderHierarchy(order)
  const source = tree.parentOf(sourceID) === null ? tree.childrenOf(sourceID) : null
  const target = tree.parentOf(targetID) === null ? tree.childrenOf(targetID) : null
  return source === null || target === null || sourceID === targetID
    ? fail('construction', 'transfer-bucket-invalid', 'The two lists must be two top nodes.', { sourceID, targetID })
    : ok({ order, source, target })
}

function bindOwner<ID extends StableID, Node extends TreeNodeInput<ID>>(
  owner: TransferOwner<ID>,
  state: TransferState<ID, Node>,
): TransferState<ID, Node> {
  owners.set(Object.freeze(state), owner as TransferOwner<StableID>)
  return state
}

function ownerOf<ID extends StableID>(state: TransferState<ID>): Result<TransferOwner<ID>> {
  const owner = owners.get(state) as TransferOwner<ID> | undefined
  return owner ? ok(owner) : fail('construction', 'transfer-state-owner-mismatch', 'Transfer state must be issued by its constructor.')
}

function isSide(value: unknown): value is TransferSide { return value === 'source' || value === 'target' }

function invalidEvent(): Result<never> {
  return fail('transition-rejection', 'invalid-transfer-event', 'A transfer takes an event of one of its lists, or a move out of one.')
}

function checkPolicies<ID extends StableID>({ eligible, canMove, capacity, maxScan }: TransferPolicies<ID>): Result<void> {
  if ((eligible !== undefined && typeof eligible !== 'function') || (canMove !== undefined && typeof canMove !== 'function')) {
    return fail('construction', 'invalid-eligibility-policy', 'Transfer eligibility policies must be functions.')
  }
  if (capacity !== undefined && (capacity === null || typeof capacity !== 'object' || Array.isArray(capacity))) {
    return fail('construction', 'invalid-option', 'Transfer capacity must name source and target limits.')
  }
  const scan = normalizeMaxScan(maxScan)
  if (typeof scan !== 'number') return { ok: false, error: scan }
  for (const side of ['source', 'target'] as const) {
    const limit = capacity?.[side]
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) {
      return fail('construction', 'invalid-count', 'Transfer capacities must be safe nonnegative integers.', { side, capacity: limit })
    }
  }
  return ok(undefined)
}

/** The two lists and the rules for them. */
export interface TransferConfiguration<ID extends StableID = StableID> extends InteractionStateInput {
  readonly sourceID: ID
  readonly targetID: ID
  /** Items that stay where they are and cannot be chosen. One that is in neither list disables nothing. */
  readonly disabledItems?: readonly ID[]
  readonly policies?: TransferPolicies<ID>
  /** Finds an item by the text that a person types in its list. */
  readonly typeahead?: TypeaheadOptions<ID>
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface TransferControlledValues<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly nodes?: readonly (Node & TreeNodeInput<ID>)[]
  readonly sourceValue?: readonly ID[]
  readonly targetValue?: readonly ID[]
  readonly sourceHighlightedValue?: ID | null
  readonly targetHighlightedValue?: ID | null
}

export interface TransferChange<Value> {
  readonly value: Value
  readonly previousValue: Value
}

/**
 * An owner that holds the nodes answers a move with `syncControlledValues`. What the move does to the chosen and the
 * current items is told once the owner has taken the nodes, and never for a move that it refuses.
 */
export interface TransferControllerOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>
  extends TransferConfiguration<NoInfer<ID>>, TransferControlledValues<NoInfer<ID>, NoInfer<Node>> {
  readonly nodes?: readonly (Node & TreeNodeInput<ID>)[]
  readonly defaultNodes?: readonly (Node & TreeNodeInput<ID>)[]
  readonly defaultSourceValue?: readonly NoInfer<ID>[]
  readonly defaultTargetValue?: readonly NoInfer<ID>[]
  readonly defaultSourceHighlightedValue?: NoInfer<ID> | null
  readonly defaultTargetHighlightedValue?: NoInfer<ID> | null
  readonly onNodesChange?: (change: TransferChange<readonly NoInfer<Node>[]>) => void
  readonly onSourceValueChange?: (change: TransferChange<readonly NoInfer<ID>[]>) => void
  readonly onTargetValueChange?: (change: TransferChange<readonly NoInfer<ID>[]>) => void
  readonly onSourceHighlightedValueChange?: (change: TransferChange<NoInfer<ID> | null>) => void
  readonly onTargetHighlightedValueChange?: (change: TransferChange<NoInfer<ID> | null>) => void
  /** Runs for a move of a person, also when the owner of the nodes has yet to take it. */
  readonly onMove?: (move: TransferMove<NoInfer<ID>, NoInfer<Node>>) => void
  /** Runs for an item that a person activated, after the owner has heard of the new value. */
  readonly onActivate?: (side: TransferSide, id: NoInfer<ID>) => void
}

/** A key that a person presses in one of the lists. */
export interface TransferKey<Input> {
  readonly side: TransferSide
  readonly input: Input
}

/** What a host adds to a transfer: how it reads its keys and how it names what the machine asks for. */
export type TransferHost<
  ID extends StableID, Input, Effect, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>,
> = ControlHost<TransferKey<Input>, TransferEvent<ID>, TransferCommand<ID, Node>, Effect, TransferState<ID, Node>>

/** A transfer without a screen. */
export interface TransferController<
  ID extends StableID, Input, Effect, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>,
> extends Omit<ConfiguredController<
    TransferConfiguration<ID>, TransferState<ID, Node>, TransferEvent<ID>, TransferKey<Input>, Effect, TransferControlledValues<ID, Node>
  >, 'handleKeyboardInput'> {
  handleKeyboardInput(side: TransferSide, input: Input, expectedRevision?: number): RevisionResult<TransferState<ID, Node>, Effect>
  /** Whether a person may choose the item now: it is in a list, not disabled, and the control is not either. */
  available(id: ID): boolean
  /** Whether a person can make the move now, so that a button for it has something to do. */
  canMove(event: TransferMoveEvent<ID>): boolean
}

interface TransferSetup<ID extends StableID, Node extends TreeNodeInput<ID>> {
  readonly sourceID: ID
  readonly targetID: ID
  readonly policies: TransferPolicies<ID> & { readonly eligible: (id: ID) => boolean }
  readonly search: OwnedSearch<TransferState<ID, Node>, TransferEvent<ID>> | undefined
}

export function createTransferController<
  ID extends StableID, Input, Effect, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>,
>(
  options: TransferControllerOptions<ID, Node>,
  { toText, ...host }: TransferHost<ID, Input, Effect, Node>,
): Result<TransferController<ID, Input, Effect, Node>> {
  type State = TransferState<ID, Node>
  type Values = TransferControlledValues<ID, Node>
  const { nodes, defaultNodes = [], sourceValue, targetValue, sourceHighlightedValue, targetHighlightedValue } = options
  /** The list that a person types in. */
  let typedIn: TransferSide = 'source'
  const searchIn = createOwnedSearch<ID, State>(options.typeahead)
  /** Choices and places await the items, which leave them out when they go. */
  const chosen = (
    side: TransferSide, given: readonly ID[] | undefined, tell: ((change: TransferChange<readonly ID[]>) => void) | undefined,
  ): OwnedValue<State, readonly ID[], TransferEvent<ID>> => ({
    controlled: given !== undefined, same: sameStableIDOrder, awaits: 'nodes', yields: true, follows: true,
    read: (state) => state[side].selection.selected,
    notify: (value, previousValue) => { tell?.({ value, previousValue }) },
  })
  const highlighted = (
    side: TransferSide, given: ID | null | undefined, tell: ((change: TransferChange<ID | null>) => void) | undefined,
  ): OwnedValue<State, ID | null, TransferEvent<ID>> => ({
    controlled: given !== undefined, awaits: 'nodes', yields: true, follows: true,
    read: (state) => state[side].cursor.current,
    notify: (value, previousValue) => { tell?.({ value, previousValue }) },
  })
  const created = createConfiguredController<
    TransferConfiguration<ID>, TransferSetup<ID, Node>, State, TransferEvent<ID>, TransferCommand<ID, Node>, TransferKey<Input>, Effect, Values
  >({
    name: 'transfer',
    prepare: ({ sourceID, targetID, disabledItems, policies, typeahead }) => {
      const eligible = choiceEligibility<ID>({ contains: () => true }, {
        ...(disabledItems === undefined ? {} : { disabledItems }), ...(policies === undefined ? {} : { policies }),
      })
      if (!eligible.ok) return eligible
      const rules = { ...policies, eligible: eligible.value }
      const checked = checkPolicies(policies ?? {})
      if (!checked.ok) return checked
      const search = searchIn(typeahead, (state) => ({
        items: getTransferItems(state, typedIn), current: state[typedIn].cursor.current, eligible: rules.eligible, maxScan: rules.maxScan,
      }))
      if (!search.ok) return search
      const found = search.value
      return ok({ sourceID, targetID, policies: rules, search: found && {
        type: (key, state) => {
          const event = found.type(key, state)
          return event?.ok === true ? ok({ type: 'listbox', side: typedIn, event: event.value }) : event
        },
        end: found.end,
      } })
    },
    create: ({ sourceID, targetID }) => tryCreateTransferState<ID, Node>(nodes ?? defaultNodes, {
      sourceID, targetID,
      source: {
        selected: sourceValue ?? options.defaultSourceValue ?? [],
        current: sourceHighlightedValue === undefined ? options.defaultSourceHighlightedValue ?? null : sourceHighlightedValue,
      },
      target: {
        selected: targetValue ?? options.defaultTargetValue ?? [],
        current: targetHighlightedValue === undefined ? options.defaultTargetHighlightedValue ?? null : targetHighlightedValue,
      },
    }),
    values: {
      sourceValue: chosen('source', sourceValue, options.onSourceValueChange),
      targetValue: chosen('target', targetValue, options.onTargetValueChange),
      sourceHighlightedValue: highlighted('source', sourceHighlightedValue, options.onSourceHighlightedValueChange),
      targetHighlightedValue: highlighted('target', targetHighlightedValue, options.onTargetHighlightedValueChange),
      nodes: {
        controlled: nodes !== undefined, read: (state) => state.nodes,
        notify: (value, previousValue) => { options.onNodesChange?.({ value, previousValue }) },
      },
    },
    intent: transferIntent,
    apply: ({ policies }, state, event) => applyTransferEvent<ID, Node>(state, event, policies),
    reconcile: (_setup, previous, proposed) => {
      // A move is taken as a whole or not at all.
      if (proposed.nodes !== previous.nodes) return ok(nodes === undefined ? proposed : previous)
      const owner = unwrap(ownerOf(proposed))
      const source = reconcileChoiceState(owner.source, previous.source, proposed.source, {
        selected: sourceValue !== undefined, current: sourceHighlightedValue !== undefined,
      })
      const target = reconcileChoiceState(owner.target, previous.target, proposed.target, {
        selected: targetValue !== undefined, current: targetHighlightedValue !== undefined,
      })
      if (source === proposed.source && target === proposed.target) return ok(proposed)
      return ok(source === previous.source && target === previous.target
        ? previous
        : bindOwner(owner, { ...proposed, source, target }))
    },
    fits: (command, state) => command.type !== 'focus' || command.id === state[command.side].cursor.current,
    synchronize: ({ sourceID, targetID, policies }, state, values) => {
      const next = synchronizeTransferState<ID, Node>(state, {
        nodes: values.nodes, sourceID, targetID,
        source: { selected: values.sourceValue, current: values.sourceHighlightedValue },
        target: { selected: values.targetValue, current: values.targetHighlightedValue },
      }, policies)
      return next.ok ? createMachineUpdate(next.value) : next
    },
    // An Escape with nothing to clear belongs to whatever is around the lists.
    refine: (event, state) => event.type === 'listbox' && event.event === 'clear' && !clears(event, state) ? null : event,
    report: (command) => {
      if (command.type === 'activate') options.onActivate?.(command.side, command.id)
      else if (command.type === 'items-moved') options.onMove?.({ from: command.from, ids: command.ids, nodes: command.nodes })
    },
    search: ({ search }) => search,
  }, options, {
    ...host,
    toText: toText === undefined ? undefined : (key) => {
      // What was typed in one list is no part of a name in the other one.
      if (key.side !== typedIn) setup().search?.end()
      typedIn = key.side
      return toText(key)
    },
  })
  if (!created.ok) return created
  const { controller, setup } = created.value
  const { configure, follow, getInteraction, getSnapshot, handleEvent, syncControlledValues } = controller
  const clears = (event: Extract<TransferEvent<ID>, { readonly type: 'listbox' }>, state: State): boolean => {
    const cleared = getInteraction().readOnly ? undefined : applyTransferEvent<ID, Node>(state, event, setup().policies)
    return cleared?.ok === true && cleared.value.state[event.side].selection.size < state[event.side].selection.size
  }
  return ok(Object.freeze({
    configure, follow, getInteraction, getSnapshot, handleEvent, syncControlledValues,
    handleKeyboardInput: (side: TransferSide, input: Input, expectedRevision?: number) =>
      controller.handleKeyboardInput({ side, input }, expectedRevision),
    available: (id: ID) => {
      const { state } = getSnapshot()
      return !getInteraction().disabled && setup().policies.eligible(id)
        && (getTransferItems(state, 'source').contains(id) || getTransferItems(state, 'target').contains(id))
    },
    canMove: (event: TransferMoveEvent<ID>) => {
      const { disabled, readOnly } = getInteraction()
      return !disabled && !readOnly && canMoveTransferItems(getSnapshot().state, event, setup().policies)
    },
  }))
}
