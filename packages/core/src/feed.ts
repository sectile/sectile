import {
  applyCollectionWindowEvent,
  canRequestCollectionWindow,
  createCollectionWindowState,
  synchronizeCollectionWindow,
  tryCreateCollectionWindowState,
  type CollectionWindowDirection,
  type CollectionWindowState,
} from './collection-window.js'
import { sameStableIDOrder } from './identity.js'
import type { InteractionState, InteractionStateInput } from './interaction.js'
import { createCursorState, remainingItem, type CursorState } from './internal/state/cursor.state.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { asTransitionRejection, fail, ok } from './internal/kernel/foundation.js'
import { createOwnedController, type ControlHost, type OwnedController } from './owned-controller.js'
import { unwrap } from './result.js'
import type { RevisionSnapshot } from './revision.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'
import type { InteractionIntent, Result, StableID } from './shared.js'

export type FeedDirection = CollectionWindowDirection

export interface FeedWindowMetadata {
  readonly requestGeneration?: number
  readonly start?: number
  readonly total?: number | null
}

export type { CursorState } from './internal/state/cursor.state.js'
export interface FeedState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
  readonly revision: number
  readonly requestGeneration: number
  readonly start: number
  readonly size: number
  readonly total: number | null
  readonly pending: FeedDirection | null
}

export type FeedEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'request-before'
  | 'request-after'
  /** The request came to nothing. It names its request, because a failure can be late as well as an answer. */
  | { readonly type: 'clear-request'; readonly requestGeneration: number }
  | { readonly type: 'focus'; readonly id: ID }

/** What a feed asks for: the items on one side of the item that stands at that edge of the window. */
export interface FeedWindowRequest<ID extends StableID = StableID> {
  readonly direction: FeedDirection
  /** The first item of the window for the items before it, the last one for the items after it. */
  readonly anchor: ID | null
  readonly revision: number
  readonly requestGeneration: number
}

export type FeedCommand<ID extends StableID = StableID> =
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'request-window' } & FeedWindowRequest<ID>

export interface FeedUpdate<ID extends StableID = StableID> {
  readonly state: FeedState<ID>
  readonly commands: readonly FeedCommand<ID>[]
}

export interface FeedWindowReplacement<ID extends StableID = StableID> {
  /** Newer than the revision of the window that it replaces. Only a window that answers no request may keep it. */
  readonly revision: number
  /** The request that the window answers, or null for one that answers none and leaves a pending request open. */
  readonly requestGeneration?: number | null | undefined
  /** The place of the first item. It has to be given once the total is known or items stand before the window. */
  readonly start?: number | undefined
  /** Null for an unknown total. Left out, it stays as it was. */
  readonly total?: number | null | undefined
  /** Where the person is. Left out, they stay at their item, or go to the nearest one that is left. */
  readonly current?: ID | null | undefined
  /** The items of the window that is replaced, which tell what stood near an item that left. */
  readonly previousItems?: Sequence<ID> | undefined
}

export function createFeedState<ID extends StableID>(
  items: Sequence<ID>,
  current: NoInfer<ID> | null = null,
  revision = 0,
  pending: FeedDirection | null = null,
  metadata: FeedWindowMetadata = {},
): FeedState<ID> {
  return unwrap(tryCreateFeedState(items, current, revision, pending, metadata))
}

export function tryCreateFeedState<ID extends StableID>(
  items: Sequence<ID>,
  current: NoInfer<ID> | null = null,
  revision = 0,
  pending: FeedDirection | null = null,
  metadata: FeedWindowMetadata = {},
): Result<FeedState<ID>> {
  if (current !== null && !items.contains(current)) {
    return fail('construction', 'feed-cursor-outside-window', 'Feed cursor must identify an item in the current window.')
  }
  const requestGeneration = metadata.requestGeneration ?? (pending === null ? 0 : 1)
  const collectionWindow = tryCreateCollectionWindowState({
    revision,
    requestGeneration,
    start: metadata.start ?? 0,
    size: items.size,
    total: metadata.total ?? null,
    pending: pending === null ? null : { generation: requestGeneration, direction: pending, anchor: null, revision },
  })
  if (!collectionWindow.ok) return collectionWindow
  return ok(fromWindow(createCursorState(current), collectionWindow.value))
}

/** Whether a person moves in the feed, or the application ends a request, which a disabled feed takes as well. */
export function feedIntent<ID extends StableID>(event: FeedEvent<ID>): InteractionIntent {
  return typeof event === 'object' && event.type === 'clear-request' ? 'configure' : 'navigate'
}

export function applyFeedEvent<ID extends StableID>(
  items: Sequence<ID>,
  state: FeedState<NoInfer<ID>>,
  event: FeedEvent<NoInfer<ID>>,
): Result<FeedUpdate<ID>> {
  const valid = tryCreateFeedState(
    items,
    state.cursor.current,
    state.revision,
    state.pending,
    { requestGeneration: state.requestGeneration, start: state.start, total: state.total },
  )
  if (!valid.ok) return asTransitionRejection(valid)
  if (state.size !== items.size) {
    return fail(
      'transition-rejection',
      'feed-window-size-mismatch',
      'Feed state size must match the current item window.',
      { stateSize: state.size, itemSize: items.size },
    )
  }

  if (event === 'request-before' || event === 'request-after') {
    const direction = event === 'request-before' ? 'before' : 'after'
    const collectionWindow = toWindow(state)
    const updated = applyCollectionWindowEvent(collectionWindow, {
      type: 'request-window',
      direction,
      anchor: items.at(direction === 'before' ? 0 : items.size - 1),
    })
    if (!updated.ok) return updated
    if (updated.value.state === collectionWindow) return createMachineUpdate(state)
    const commands: FeedCommand<ID>[] = updated.value.commands.map(({ request }) => ({
      type: 'request-window',
      direction: request.direction,
      anchor: request.anchor,
      revision: request.revision,
      requestGeneration: request.generation,
    }))
    return createMachineUpdate(fromWindow(state.cursor, updated.value.state), commands)
  }
  if (typeof event === 'object' && event?.type === 'clear-request') {
    const updated = applyCollectionWindowEvent(toWindow(state), { type: 'clear-request', generation: event.requestGeneration })
    return updated.ok ? createMachineUpdate(fromWindow(state.cursor, updated.value.state)) : updated
  }

  if (event !== 'next' && event !== 'previous' && (typeof event !== 'object' || event?.type !== 'focus')) {
    return fail('transition-rejection', 'invalid-feed-event', 'Feed event must be a move, a focus, a request or the end of one.', { event })
  }
  let id: ID | null
  if (typeof event === 'object') {
    if (!items.contains(event.id)) {
      return fail('transition-rejection', 'feed-target-unavailable', 'Direct feed focus requires an item in the current window.')
    }
    id = event.id
  } else if (state.cursor.current === null) {
    id = items.at(event === 'next' ? 0 : items.size - 1)
  } else {
    const moved = items.move(state.cursor.current, event === 'next' ? 1 : -1, 'stop')
    id = moved.kind === 'found' ? moved.id : state.cursor.current
  }
  return id === null || id === state.cursor.current
    ? createMachineUpdate(state)
    : createMachineUpdate(
        Object.freeze({ ...state, cursor: createCursorState(id) }),
        [{ type: 'focus', id }],
      )
}

/** Puts another window in the place of the one that `state` stands for. A window that changes nothing keeps the state. */
export function synchronizeFeedWindow<ID extends StableID>(
  items: Sequence<ID>,
  state: FeedState<NoInfer<ID>>,
  replacement: FeedWindowReplacement<NoInfer<ID>>,
): Result<FeedState<ID>> {
  const { start, total = state.total, previousItems } = replacement
  if (start === undefined && (total !== null || state.start > 0)) {
    return fail(
      'transition-rejection',
      'feed-start-required',
      'A window of a feed whose place is known must give the place of its first item.',
      { start: state.start, total },
    )
  }
  const synchronized = synchronizeCollectionWindow(toWindow(state), {
    revision: replacement.revision,
    ...(replacement.requestGeneration === undefined
      ? {}
      : { requestGeneration: replacement.requestGeneration }),
    start: start ?? 0,
    size: items.size,
    total,
  })
  if (!synchronized.ok) return synchronized
  const before = state.cursor.current
  const remaining = before === null ? null : remainingItem(previousItems ?? items, before, (id) => items.contains(id))
  const current = replacement.current === undefined ? remaining ?? items.at(0) : replacement.current
  if (current !== null && !items.contains(current)) {
    return fail('transition-rejection', 'feed-cursor-outside-window', 'Replacement cursor must identify an item in the new feed window.')
  }
  const next = fromWindow(current === state.cursor.current ? state.cursor : createCursorState(current), synchronized.value)
  return ok(sameFeedState(state, next) ? state : next)
}

/** The items of a feed now, with what is known of their place in the whole collection. */
export interface FeedWindow<ID extends StableID = StableID>
  extends Pick<FeedWindowReplacement<ID>, 'revision' | 'requestGeneration' | 'start' | 'total'> {
  readonly items: readonly ID[]
  /**
   * Where the person is. Left out, they stay at their item, or go to the nearest one that is left. An owner that holds
   * it gives it with every window, and hears of the nearest one when the window leaves its item out.
   */
  readonly highlightedValue?: ID | null | undefined
}

/** A person reads a feed and changes nothing in it, so there is nothing that could be read-only. */
export type FeedInteraction = Pick<InteractionStateInput, 'disabled'>

export interface FeedControllerOptions<ID extends StableID = StableID> extends FeedInteraction {
  readonly items: readonly ID[]
  readonly revision?: number
  /** The last request of a feed that stood here before, so a late answer to it answers none of this one. Defaults to 0. */
  readonly requestGeneration?: number
  /** The place of the first item in the whole collection. Defaults to 0. */
  readonly start?: number
  /** How many items the whole collection has. A known total ends the requests at both ends. */
  readonly total?: number | null
  /** Where the person is, for an owner that answers each move with `syncWindow`. */
  readonly highlightedValue?: NoInfer<ID> | null
  readonly defaultHighlightedValue?: NoInfer<ID> | null
  readonly onHighlightedValueChange?: (value: NoInfer<ID> | null) => void
  readonly onRequestWindow?: (request: FeedWindowRequest<NoInfer<ID>>) => void
}

/** A feed without a screen. */
export interface FeedController<ID extends StableID, Input, Effect>
  extends OwnedController<FeedState<ID>, FeedEvent<ID>, Input, Effect> {
  readonly items: Sequence<ID>
  getInteraction(): InteractionState
  /** Whether a person may go to the item now: it is in the window, and the feed is not disabled. */
  available(id: ID): boolean
  /** Whether a person may ask for more items on that side now. */
  canRequest(direction: FeedDirection): boolean
  /** Puts another window in the place of the present one. A window that changes nothing makes no revision. */
  syncWindow(window: FeedWindow<ID>): Result<RevisionSnapshot<FeedState<ID>>>
  configure(interaction: FeedInteraction): Result<RevisionSnapshot<FeedState<ID>>>
}

export function createFeedController<ID extends StableID, Input, Effect>(
  options: FeedControllerOptions<ID>,
  host: ControlHost<Input, FeedEvent<ID>, FeedCommand<ID>, Effect, FeedState<ID>>,
): Result<FeedController<ID, Input, Effect>> {
  const sequence = tryCreateSequence(options.items)
  if (!sequence.ok) return sequence
  let items = sequence.value
  const { defaultHighlightedValue = items.at(0), revision = 0, requestGeneration = 0, start = 0, total = null } = options
  const { highlightedValue: first = defaultHighlightedValue } = options, controlled = options.highlightedValue !== undefined
  const created = createOwnedController<FeedState<ID>, FeedEvent<ID>, FeedCommand<ID>, Input, Effect, { readonly highlightedValue?: ID | null }>({
    name: 'feed',
    initial: tryCreateFeedState(items, first, revision, null, { requestGeneration, start, total }),
    values: { highlightedValue: {
      controlled, yields: true,
      read: (state) => state.cursor.current,
      notify: (value) => { options.onHighlightedValueChange?.(value) },
    } },
    apply: (state, event) => applyFeedEvent(items, state, event),
    // An event either moves or is about a request, so a move that waits for its owner leaves everything as it was.
    reconcile: (previous, proposed) => ok(controlled && proposed.cursor !== previous.cursor ? previous : proposed),
    intent: feedIntent,
    report: (command) => {
      if (command.type !== 'request-window') return
      const { type: _type, ...request } = command
      options.onRequestWindow?.(Object.freeze(request))
    },
  }, options, host)
  if (!created.ok) return created
  const { take, ...controller } = created.value
  const { getInteraction, getSnapshot } = controller
  return ok(Object.freeze({
    ...controller,
    get items() { return items },
    available: (id: ID) => !getInteraction().disabled && items.contains(id),
    canRequest: (direction: FeedDirection) => {
      const { state } = getSnapshot()
      return !getInteraction().disabled && state.pending === null && canRequestCollectionWindow(state, direction)
    },
    syncWindow: ({ items: ids, highlightedValue, ...place }: FeedWindow<ID>) => {
      const next = tryCreateSequence(ids)
      if (!next.ok) return next
      const given = controlled && highlightedValue !== undefined ? { highlightedValue } : {}, held = given.highlightedValue ?? null
      // An owner cannot know yet that the item it holds left with the window before.
      const current = held === null || next.value.contains(held) || !items.contains(held)
        ? highlightedValue
        : remainingItem(items, held, (id) => next.value.contains(id)) ?? next.value.at(0)
      const step = (state: FeedState<ID>): ReturnType<typeof createMachineUpdate<FeedState<ID>, FeedCommand<ID>>> => {
        const synchronized = synchronizeFeedWindow(next.value, state, { ...place, current, previousItems: items })
        return synchronized.ok ? createMachineUpdate(synchronized.value) : synchronized
      }
      return sameStableIDOrder(items.ids, next.value.ids)
        ? take(given, step)
        : take(given, step, { interaction: getInteraction(), commit: () => { items = next.value } })
    },
    configure: (interaction: FeedInteraction) => take(
      controlled ? { highlightedValue: getSnapshot().state.cursor.current } : {},
      (state) => createMachineUpdate(state), { interaction, commit: () => {} },
    ),
  }))
}

function sameFeedState<ID extends StableID>(left: FeedState<ID>, right: FeedState<ID>): boolean {
  return left.cursor === right.cursor
    && left.revision === right.revision
    && left.requestGeneration === right.requestGeneration
    && left.start === right.start
    && left.size === right.size
    && left.total === right.total
    && left.pending === right.pending
}

function toWindow<ID extends StableID>(
  state: FeedState<ID>,
): CollectionWindowState<ID> {
  return createCollectionWindowState<ID>({
    revision: state.revision,
    requestGeneration: state.requestGeneration,
    start: state.start,
    size: state.size,
    total: state.total,
    pending: state.pending === null ? null : {
      generation: state.requestGeneration,
      direction: state.pending,
      anchor: null,
      revision: state.revision,
    },
  })
}

function fromWindow<ID extends StableID>(
  cursor: CursorState<ID>,
  collectionWindow: CollectionWindowState,
): FeedState<ID> {
  return Object.freeze({
    cursor,
    revision: collectionWindow.revision,
    requestGeneration: collectionWindow.requestGeneration,
    start: collectionWindow.start,
    size: collectionWindow.size,
    total: collectionWindow.total,
    pending: collectionWindow.pending?.direction ?? null,
  })
}
