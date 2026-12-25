import type { FeedCommand, FeedEvent, FeedState, FeedUpdate } from '../../../feed.js'
import type { StableID } from '../../../shared.js'
import type { Sequence } from '../../../structures/sequence.js'

export type ReferenceFeedResult<Value> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function createReferenceFeedState<ID extends StableID>(
  current: ID | null = null,
  revision = 0,
  pending: FeedState<ID>['pending'] = null,
  requestGeneration: number = pending === null ? 0 : 1,
  start: number = 0,
  size: number = 2,
  total: number | null = null,
): FeedState<ID> {
  return Object.freeze({
    cursor: Object.freeze({ current }),
    revision,
    requestGeneration,
    start,
    size,
    total,
    pending,
  })
}

export function applyReferenceFeedEvent<ID extends StableID>(
  items: Sequence<ID>,
  state: FeedState<ID>,
  event: FeedEvent<ID>,
): ReferenceFeedResult<FeedUpdate<ID>> {
  const ids = items.ids
  if (typeof event === 'object' && event.type === 'clear-request') {
    return state.pending !== null && event.requestGeneration === state.requestGeneration
      ? accepted(changed(state, { pending: null }))
      : rejected('collection-window-request-stale')
  }
  if (event === 'request-before' || event === 'request-after') {
    const direction = event === 'request-before' ? 'before' : 'after'
    // Counted item by item, so the rule does not repeat the arithmetic of the window.
    const places = state.total === null ? null : Array.from({ length: state.total }, (_, place) => place)
    const loaded = new Set(ids.map((_, index) => state.start + index))
    const missing = places?.filter((place) => !loaded.has(place) && (direction === 'before' ? place < state.start : place >= state.start))
    if (state.pending !== null || missing?.length === 0) return accepted(state)
    const requestGeneration = state.requestGeneration + 1
    return accepted(changed(state, { pending: direction, requestGeneration }), [{
      type: 'request-window',
      direction,
      anchor: (direction === 'before' ? ids[0] : ids.at(-1)) ?? null,
      revision: state.revision,
      requestGeneration,
    }])
  }
  let id: ID | null
  if (typeof event === 'object') {
    if (!ids.includes(event.id)) return rejected('feed-target-unavailable')
    id = event.id
  } else if (state.cursor.current === null) {
    id = event === 'next' ? ids[0] ?? null : ids.at(-1) ?? null
  } else {
    const index = ids.indexOf(state.cursor.current)
    id = ids[index + (event === 'next' ? 1 : -1)] ?? state.cursor.current
  }
  return id === null || id === state.cursor.current
    ? accepted(state)
    : accepted(changed(state, { cursor: Object.freeze({ current: id }) }), [{ type: 'focus', id }])
}

export interface ReferenceFeedWindow<ID extends StableID> {
  readonly revision: number
  readonly requestGeneration?: number | null
  readonly start?: number
  readonly total?: number | null
  readonly current?: ID | null
}

/** Decides on another window in the order in which Core names what is wrong with it. */
export function synchronizeReferenceFeed<ID extends StableID>(
  previousIDs: readonly ID[],
  ids: readonly ID[],
  state: FeedState<ID>,
  window: ReferenceFeedWindow<ID>,
): ReferenceFeedResult<FeedState<ID>> {
  const total = 'total' in window && window.total !== undefined ? window.total : state.total
  const placed = total !== null || state.start !== 0
  if (window.start === undefined && placed) return rejected('feed-start-required')
  const asked = window.requestGeneration
  if (window.revision < state.revision || (window.revision === state.revision && asked !== null)) {
    return rejected('collection-window-revision-stale')
  }
  if (state.pending !== null && asked === undefined) return rejected('collection-window-request-generation-required')
  if (typeof asked === 'number' && (state.pending === null || asked !== state.requestGeneration)) {
    return rejected('collection-window-request-stale')
  }
  const start = window.start ?? 0
  if (total !== null && ids.some((_, index) => start + index >= total)) {
    return rejected('collection-window-total-invalid', 'construction')
  }
  if (total !== null && start > total) return rejected('collection-window-total-invalid', 'construction')
  let current = window.current
  if (current === undefined) {
    const place = state.cursor.current === null ? -1 : previousIDs.indexOf(state.cursor.current)
    const near = place < 0
      ? []
      : [...previousIDs.slice(place), ...previousIDs.slice(0, place).reverse()].filter((id) => ids.includes(id))
    current = near[0] ?? ids[0] ?? null
  } else if (current !== null && !ids.includes(current)) return rejected('feed-cursor-outside-window')
  return { ok: true, value: createReferenceFeedState(
    current, window.revision, asked === null ? state.pending : null, state.requestGeneration, start, ids.length, total,
  ) }
}

function changed<ID extends StableID>(state: FeedState<ID>, parts: Partial<FeedState<ID>>): FeedState<ID> {
  return Object.freeze({ ...state, ...parts })
}

function accepted<ID extends StableID>(
  state: FeedState<ID>,
  commands: readonly FeedCommand<ID>[] = [],
): ReferenceFeedResult<FeedUpdate<ID>> {
  return { ok: true, value: { state, commands } }
}

function rejected(errorCode: string, errorClass = 'transition-rejection'): ReferenceFeedResult<never> {
  return { ok: false, errorClass, errorCode }
}
