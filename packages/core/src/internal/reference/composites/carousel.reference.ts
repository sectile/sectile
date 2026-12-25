import type { StableID } from '../../../shared.js'
import type { CarouselEvent, CarouselEventPolicies, CarouselPauseReason, CarouselState } from '../../../carousel.js'

export type ReferenceCarouselResult<ID extends StableID> =
  | { readonly ok: true; readonly value: CarouselState<ID> }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function createReferenceCarouselState<ID extends StableID>(
  current: ID | null = null,
  paused = false,
  pauseReasons: readonly CarouselPauseReason[] = [],
): CarouselState<ID> {
  return Object.freeze({ cursor: Object.freeze({ current }), paused, pauseReasons: Object.freeze([...new Set(pauseReasons)]) })
}

/** Decides on an event from the list of the slides, which it walks as a person would turn the pages. */
export function applyReferenceCarouselEvent<ID extends StableID>(
  ids: readonly ID[],
  state: CarouselState<ID>,
  event: CarouselEvent<ID>,
  policies: CarouselEventPolicies = {},
): ReferenceCarouselResult<ID> {
  const { cursor: { current }, paused, pauseReasons } = state
  if (event === 'pause') return accepted(current, true, pauseReasons)
  if (event === 'resume') return accepted(current, false, pauseReasons)
  if (event === 'toggle-pause') {
    // The button that starts the rotation has the focus, which would keep it waiting.
    return accepted(current, !paused, paused ? pauseReasons.filter((reason) => reason !== 'focus') : pauseReasons)
  }
  if (typeof event === 'object') {
    if (event.type === 'pause-for') return accepted(current, paused, [...pauseReasons, event.reason])
    if (event.type === 'resume-for') return accepted(current, paused, pauseReasons.filter((reason) => reason !== event.reason))
    if (event.type === 'interact') {
      const moved = applyReferenceCarouselEvent(ids, state, event.move, policies)
      if (!moved.ok) return moved
      return accepted(moved.value.cursor.current, policies.stopOnInteraction === true || paused, pauseReasons)
    }
    return ids.includes(event.id) ? accepted(event.id, paused, pauseReasons) : rejected('carousel-target-unavailable')
  }
  const order = event === 'next' || event === 'first' ? ids : [...ids].reverse()
  const place = current === null || event === 'first' || event === 'last' ? -1 : order.indexOf(current)
  const following = order[place + 1] ?? (policies.wrap === false ? current : order[0])
  return accepted(following ?? null, paused, pauseReasons)
}

export interface ReferenceCarouselOwner<ID extends StableID> {
  readonly current?: ID | null
  readonly paused?: boolean
}

/** Puts other slides and the values of the owner in place of the present ones. */
export function synchronizeReferenceCarousel<ID extends StableID>(
  previousIDs: readonly ID[],
  ids: readonly ID[],
  state: CarouselState<ID>,
  owner: ReferenceCarouselOwner<ID>,
): CarouselState<ID> {
  const wanted = 'current' in owner ? owner.current ?? null : state.cursor.current
  const paused = owner.paused ?? state.paused
  if (wanted === null) return createReferenceCarouselState('current' in owner ? null : ids[0] ?? null, paused, state.pauseReasons)
  if (ids.includes(wanted)) return createReferenceCarouselState(wanted, paused, state.pauseReasons)
  // The slides up to the lost one tell its place. Of the new ones, that many are passed over.
  const before = previousIDs.includes(wanted) ? previousIDs.slice(0, previousIDs.indexOf(wanted)) : []
  return createReferenceCarouselState(ids.slice(before.length)[0] ?? ids.at(-1) ?? null, paused, state.pauseReasons)
}

function accepted<ID extends StableID>(
  current: ID | null,
  paused: boolean,
  pauseReasons: readonly CarouselPauseReason[],
): ReferenceCarouselResult<ID> {
  return { ok: true, value: createReferenceCarouselState(current, paused, pauseReasons) }
}

function rejected<ID extends StableID>(errorCode: string): ReferenceCarouselResult<ID> {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}
