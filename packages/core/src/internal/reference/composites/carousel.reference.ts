import type { StableID } from '../../../shared.js'
import type { CarouselEvent, CarouselEventPolicies, CarouselPauseReason, CarouselState, CarouselStateInput } from '../../../carousel.js'

export type ReferenceCarouselResult<ID extends StableID> =
  | { readonly ok: true; readonly value: CarouselState<ID> }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function createReferenceCarouselState<ID extends StableID>(
  { current = null, visible = 1, paused = false, pauseReasons = [] }: CarouselStateInput<ID>,
): CarouselState<ID> {
  return Object.freeze({
    cursor: Object.freeze({ current }), visible, paused, pauseReasons: Object.freeze([...new Set(pauseReasons)]),
  })
}

/** Decides on an event from the list of the slides, which it walks as a person would turn the pages. */
export function applyReferenceCarouselEvent<ID extends StableID>(
  ids: readonly ID[],
  state: CarouselState<ID>,
  event: CarouselEvent<ID>,
  policies: CarouselEventPolicies = {},
): ReferenceCarouselResult<ID> {
  const { cursor: { current }, paused, pauseReasons } = state
  if (event === 'pause') return accepted(state, { paused: true })
  if (event === 'resume') return accepted(state, { paused: false })
  if (event === 'toggle-pause') {
    // The button that starts the rotation has the focus, which would keep it waiting.
    return accepted(state, { paused: !paused, pauseReasons: paused ? pauseReasons.filter((reason) => reason !== 'focus') : pauseReasons })
  }
  if (typeof event === 'object') {
    if (event.type === 'fit') return accepted(state, { visible: event.visible })
    if (event.type === 'pause-for') return accepted(state, { pauseReasons: [...pauseReasons, event.reason] })
    if (event.type === 'resume-for') return accepted(state, { pauseReasons: pauseReasons.filter((reason) => reason !== event.reason) })
    if (event.type === 'interact') {
      const moved = applyReferenceCarouselEvent(ids, state, event.move, policies)
      return moved.ok ? accepted(moved.value, { paused: policies.stopOnInteraction === true || paused }) : moved
    }
    return ids.includes(event.id) ? accepted(state, { current: event.id }) : rejected('carousel-target-unavailable')
  }
  if (event === 'first' || (event === 'next' && current === null)) return accepted(state, { current: ids[0] ?? null })
  if (event === 'last' || current === null) return accepted(state, { current: ids.at(-1) ?? null })

  // The slides that can stand first in the place, as every one after it that is shown has to be there.
  const pages = ids.filter((_, index) => index === 0 || index + state.visible <= ids.length)
  const shown = pages.filter((id) => ids.indexOf(id) <= ids.indexOf(current)).at(-1) as ID
  const way = event === 'next' ? pages : [...pages].reverse()
  let place = way.indexOf(shown)
  if (way.length === 1 || (place === way.length - 1 && policies.wrap === false)) return accepted(state, {})
  if (place === way.length - 1) return accepted(state, { current: way[0] as ID })
  for (let slide = 0; slide < state.visible && place < way.length - 1; slide += 1) place += 1
  return accepted(state, { current: way[place] as ID })
}

/** Every slide and the place where it begins, which the end of the way limits. */
export interface ReferenceCarouselScroll {
  readonly count: number
  /** The size of one slide, the space after it, and the size of the place that shows them. */
  readonly size: number
  readonly gap: number
  readonly extent: number
}

/** Counts the slides that lie whole in the place at the start of the way. */
export function countReferenceCarouselFit({ count, size, gap, extent }: ReferenceCarouselScroll): number {
  let whole = 0
  for (let index = 0; index < count; index += 1) if (index * (size + gap) + size <= extent) whole += 1
  return Math.max(1, whole)
}

/** Looks at every slide for the nearest one. The present one stays while no other is nearer. */
export function resolveReferenceCarouselScroll(
  { count, size, gap, extent }: ReferenceCarouselScroll, current: number | null, offset: number,
): number | null {
  const limit = Math.max(0, count * (size + gap) - gap - extent)
  const distances = Array.from({ length: count }, (_, index) => Math.abs(Math.min(index * (size + gap), limit) - offset))
  const near = distances.flatMap((distance, index) => distance === Math.min(...distances) ? [index] : [])
  return current !== null && near.includes(current) ? current : near[0] ?? null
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
  const next = (current: ID | null): CarouselState<ID> =>
    createReferenceCarouselState({ ...state, current, paused: owner.paused ?? state.paused })
  if (wanted === null) return next('current' in owner ? null : ids[0] ?? null)
  if (ids.includes(wanted)) return next(wanted)
  // The slides up to the lost one tell its place. Of the new ones, that many are passed over.
  const before = previousIDs.includes(wanted) ? previousIDs.slice(0, previousIDs.indexOf(wanted)) : []
  return next(ids.slice(before.length)[0] ?? ids.at(-1) ?? null)
}

function accepted<ID extends StableID>(state: CarouselState<ID>, change: CarouselStateInput<ID>): ReferenceCarouselResult<ID> {
  return { ok: true, value: createReferenceCarouselState({ current: state.cursor.current, ...state, ...change }) }
}

function rejected<ID extends StableID>(errorCode: string): ReferenceCarouselResult<ID> {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}
