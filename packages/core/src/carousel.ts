import type { InteractionIntent, InteractionStateInput } from './interaction.js'
import { fail, freezeArray, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { createCursorState, type CursorState } from './internal/state/cursor.state.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'

/** Why a carousel waits for now. It goes on by itself once every reason is gone. */
export type CarouselPauseReason = 'focus' | 'hover' | 'visibility'

export interface CarouselState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
  /** Whether a person or the owner stopped the rotation. The reasons to wait for a while are kept in `pauseReasons`. */
  readonly paused: boolean
  readonly pauseReasons: readonly CarouselPauseReason[]
}

export interface CarouselStateInput<ID extends StableID = StableID> {
  readonly current?: ID | null
  readonly paused?: boolean
  readonly pauseReasons?: readonly CarouselPauseReason[]
}

export type CarouselMove<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | { readonly type: 'focus'; readonly id: ID }

export type CarouselEvent<ID extends StableID = StableID> =
  | CarouselMove<ID>
  | 'pause'
  | 'resume'
  /** The button that stops and starts the rotation. It starts it also while the focus is on the button. */
  | 'toggle-pause'
  /** A move that a person made, which also stops the rotation where the policy `stopOnInteraction` says so. */
  | { readonly type: 'interact'; readonly move: CarouselMove<ID> }
  | { readonly type: 'pause-for'; readonly reason: CarouselPauseReason }
  | { readonly type: 'resume-for'; readonly reason: CarouselPauseReason }

export interface CarouselPolicies {
  /** Whether the first slide follows the last one. Defaults to true. */
  readonly wrap?: boolean
}

export interface CarouselEventPolicies extends CarouselPolicies {
  /** Whether the rotation stops once a person moves. Defaults to false. */
  readonly stopOnInteraction?: boolean
}

export interface CarouselPosition { readonly index: number | null; readonly count: number }

/** Every move is told by the new state, so a carousel asks its host for nothing else. */
export type CarouselUpdate<ID extends StableID = StableID> = MachineUpdate<CarouselState<ID>, never>

const PAUSE_REASONS: readonly unknown[] = ['focus', 'hover', 'visibility'] satisfies readonly CarouselPauseReason[]

export function createCarouselState<ID extends StableID>(
  slides: Sequence<ID>,
  input: CarouselStateInput<NoInfer<ID>> = {},
): CarouselState<ID> {
  return unwrap(tryCreateCarouselState(slides, input))
}

export function tryCreateCarouselState<ID extends StableID>(
  slides: Sequence<ID>,
  { current = null, paused = false, pauseReasons = [] }: CarouselStateInput<NoInfer<ID>> = {},
): Result<CarouselState<ID>> {
  if (current !== null && !slides.contains(current)) {
    return fail('construction', 'carousel-cursor-outside-slides', 'Carousel cursor must identify a slide.')
  }
  if (typeof paused !== 'boolean' || !Array.isArray(pauseReasons) || !pauseReasons.every((reason) => PAUSE_REASONS.includes(reason))) {
    return fail('construction', 'invalid-carousel-pause', 'A carousel is paused or not, and waits only for the focus, a pointer or its visibility.')
  }
  return ok(Object.freeze({
    cursor: createCursorState(current), paused, pauseReasons: freezeArray([...new Set(pauseReasons)]),
  }))
}

export function getCarouselPosition<ID extends StableID>(slides: Sequence<ID>, state: CarouselState<NoInfer<ID>>): CarouselPosition {
  const { current } = state.cursor
  return Object.freeze({ index: current === null ? null : slides.indexOf(current), count: slides.size })
}

export function isCarouselRotationPaused(state: CarouselState): boolean {
  return state.paused || state.pauseReasons.length > 0
}

/** Whether another slide follows in that direction. */
export function canMoveCarousel(
  { index, count }: CarouselPosition,
  move: 'next' | 'previous',
  policies?: CarouselPolicies,
): boolean {
  if (index === null) return count > 0
  return count > 1 && (policies?.wrap !== false || index !== (move === 'next' ? count - 1 : 0))
}

/** A horizontal swipe measured from its start, in pixels. */
export interface CarouselSwipeInput {
  readonly dx: number
  readonly dy: number
  /** Slide width; it scales the drag cap and the commit distance. */
  readonly extent: number
  readonly direction?: 'ltr' | 'rtl'
  /** True once an earlier move of the same swipe resolved to `dragging`. */
  readonly locked: boolean
  readonly canPrevious: boolean
  readonly canNext: boolean
}

export type CarouselSwipe =
  | { readonly phase: 'pending' }
  /** Vertical intent; the swipe should be abandoned. */
  | { readonly phase: 'rejected' }
  /** Horizontal intent. `offset` follows the pointer, capped and resisted where the carousel cannot move. */
  | { readonly phase: 'dragging'; readonly event: 'next' | 'previous'; readonly offset: number }

const SWIPE_SLOP = 10
const SWIPE_AXIS_RATIO = 1.2

function swipeEvent(input: CarouselSwipeInput): 'next' | 'previous' {
  return (input.dx < 0) !== (input.direction === 'rtl') ? 'next' : 'previous'
}

/** Classify a swipe move: it locks to the horizontal axis once it clearly leads there. */
export function resolveCarouselSwipe(input: CarouselSwipeInput): CarouselSwipe {
  const x = Math.abs(input.dx), y = Math.abs(input.dy)
  if (!input.locked) {
    if (y >= SWIPE_SLOP && y >= x) return { phase: 'rejected' }
    if (x < SWIPE_SLOP || x < y * SWIPE_AXIS_RATIO) return { phase: 'pending' }
  }
  const event = swipeEvent(input)
  const allowed = event === 'next' ? input.canNext : input.canPrevious
  const distance = Math.min(x, Math.max(0, input.extent) * 0.45) * (allowed ? 1 : 0.2)
  return { phase: 'dragging', event, offset: Math.sign(input.dx) * distance }
}

/** The event a released swipe commits, or null when it was too short, too vertical or blocked. */
export function resolveCarouselSwipeEnd(input: CarouselSwipeInput): 'next' | 'previous' | null {
  const x = Math.abs(input.dx)
  const threshold = Math.max(36, Math.min(72, Math.max(0, input.extent) * 0.16))
  if (!input.locked || x < threshold || x < Math.abs(input.dy) * SWIPE_AXIS_RATIO) return null
  const event = swipeEvent(input)
  return (event === 'next' ? input.canNext : input.canPrevious) ? event : null
}

/** Whether an event moves the carousel, or only makes it wait, which a disabled one does as well. */
export function carouselIntent<ID extends StableID>(event: CarouselEvent<ID>): InteractionIntent {
  return typeof event === 'object' && (event.type === 'pause-for' || event.type === 'resume-for') ? 'configure' : 'navigate'
}

export function applyCarouselEvent<ID extends StableID>(
  slides: Sequence<ID>,
  state: CarouselState<NoInfer<ID>>,
  event: CarouselEvent<NoInfer<ID>>,
  policies: CarouselEventPolicies = {},
): Result<CarouselUpdate<ID>> {
  const { cursor: { current }, paused, pauseReasons } = state
  const valid = tryCreateCarouselState(slides, { current, paused, pauseReasons })
  if (!valid.ok) return { ok: false, error: { ...valid.error, class: 'transition-rejection' } }
  if (!isCarouselEvent<ID>(event)) {
    return fail('transition-rejection', 'invalid-carousel-event', 'Carousel event must be a move, a pause or the end of one.', { event })
  }

  if (event === 'pause' || event === 'resume') return createMachineUpdate(change(state, { paused: event === 'pause' }))
  if (event === 'toggle-pause') {
    return createMachineUpdate(change(state, paused
      ? { paused: false, pauseReasons: pauseReasons.filter((reason) => reason !== 'focus') }
      : { paused: true }))
  }
  if (typeof event === 'object' && event.type === 'interact') {
    const moved = applyCarouselEvent(slides, state, event.move, policies)
    return moved.ok && policies.stopOnInteraction === true
      ? createMachineUpdate(change(moved.value.state, { paused: true }))
      : moved
  }
  if (typeof event === 'object' && event.type !== 'focus') {
    const others = pauseReasons.filter((reason) => reason !== event.reason)
    if (event.type === 'resume-for') return createMachineUpdate(change(state, { pauseReasons: others }))
    return createMachineUpdate(others.length < pauseReasons.length ? state : change(state, { pauseReasons: [...others, event.reason] }))
  }

  let id: ID | null
  if (typeof event === 'object') {
    if (!slides.contains(event.id)) {
      return fail('transition-rejection', 'carousel-target-unavailable', 'Direct carousel focus requires a slide.')
    }
    id = event.id
  } else if (event === 'first' || event === 'last' || current === null) {
    id = slides.at(event === 'first' || event === 'next' ? 0 : slides.size - 1)
  } else {
    const moved = slides.move(current, event === 'next' ? 1 : -1, policies.wrap === false ? 'stop' : 'wrap')
    id = moved.kind === 'found' ? moved.id : current
  }
  return createMachineUpdate(id === null ? state : change(state, { current: id }))
}

/** What the owner of a carousel holds, together with the slides that stood there before. */
export interface CarouselOwnerInput<ID extends StableID = StableID> extends Pick<CarouselStateInput<ID>, 'current' | 'paused'> {
  readonly previousSlides?: Sequence<ID> | undefined
}

/**
 * Takes new values or other slides from the owner. A slide that is gone has the one that took its place stand in for
 * it, and the last one after the end. A carousel shows a slide whenever there is one, unless its owner names none.
 */
export function synchronizeCarouselState<ID extends StableID>(
  slides: Sequence<ID>,
  state: CarouselState<NoInfer<ID>>,
  { current, paused = state.paused, previousSlides }: CarouselOwnerInput<NoInfer<ID>> = {},
): Result<CarouselState<ID>> {
  let shown = current === undefined ? state.cursor.current : current
  if (shown !== null && !slides.contains(shown)) {
    const index = previousSlides?.indexOf(shown) ?? 0
    shown = slides.at(Math.min(index, slides.size - 1))
  }
  if (current === undefined) shown ??= slides.at(0)
  const next = change(state, { current: shown, paused })
  if (next === state && slides === previousSlides) return ok(state)
  const valid = tryCreateCarouselState(slides, { current: shown, paused, pauseReasons: state.pauseReasons })
  return valid.ok ? ok(next) : valid
}

function change<ID extends StableID>(
  state: CarouselState<ID>,
  { current = state.cursor.current, paused = state.paused, pauseReasons = state.pauseReasons }: CarouselStateInput<ID>,
): CarouselState<ID> {
  const waits = pauseReasons.length === state.pauseReasons.length ? state.pauseReasons : freezeArray(pauseReasons)
  const cursor = current === state.cursor.current ? state.cursor : createCursorState(current)
  return cursor === state.cursor && paused === state.paused && waits === state.pauseReasons
    ? state
    : Object.freeze({ cursor, paused, pauseReasons: waits })
}

function isCarouselMove(value: unknown): boolean {
  return typeof value === 'object' && value !== null
    ? 'type' in value && value.type === 'focus' && 'id' in value
    : value === 'next' || value === 'previous' || value === 'first' || value === 'last'
}

function isCarouselEvent<ID extends StableID>(value: unknown): value is CarouselEvent<ID> {
  if (value === 'pause' || value === 'resume' || value === 'toggle-pause' || isCarouselMove(value)) return true
  if (typeof value !== 'object' || value === null || !('type' in value)) return false
  if (value.type === 'interact') return 'move' in value && isCarouselMove(value.move)
  return (value.type === 'pause-for' || value.type === 'resume-for') && 'reason' in value && PAUSE_REASONS.includes(value.reason)
}

/** How a carousel turns by itself. */
export interface CarouselAutoplay {
  /** How long each slide stays, in milliseconds. Defaults to 5000. */
  readonly delayMs?: number
  /** Whether the rotation stops once a person moves. Defaults to true. */
  readonly stopOnInteraction?: boolean
}

/** What an owner can change while the carousel is in use. What it leaves out takes its default. */
export interface CarouselConfiguration<ID extends StableID = StableID> extends Pick<InteractionStateInput, 'disabled'> {
  readonly slides: readonly ID[]
  readonly policies?: CarouselPolicies
  /** Whether the carousel turns by itself. Defaults to false. */
  readonly autoplay?: boolean | CarouselAutoplay
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface CarouselControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly paused?: boolean
}

export interface CarouselControllerOptions<ID extends StableID = StableID>
  extends CarouselConfiguration<ID>, CarouselControlledValues<NoInfer<ID>> {
  /** The slide to start with. Defaults to the first one. */
  readonly defaultValue?: NoInfer<ID> | null
  readonly defaultPaused?: boolean
  readonly onValueChange?: (value: NoInfer<ID> | null) => void
  readonly onPausedChange?: (paused: boolean) => void
}

/** A carousel without a screen. */
export interface CarouselController<ID extends StableID, Input, Effect> extends ConfiguredController<
  CarouselConfiguration<ID>, CarouselState<ID>, CarouselEvent<ID>, Input, Effect, CarouselControlledValues<ID>
> {
  readonly slides: Sequence<ID>
  getPosition(): CarouselPosition
  /** Whether a person may go on in that direction now. */
  canMove(move: 'next' | 'previous'): boolean
  /** How long the present slide stays, or null while the carousel does not turn by itself. */
  getRotationDelay(): number | null
}

interface CarouselSetup<ID extends StableID> {
  readonly slides: Sequence<ID>
  readonly policies: CarouselEventPolicies
  readonly delayMs: number | null
}

function prepareCarousel<ID extends StableID>(
  { slides: ids, policies, autoplay = false }: CarouselConfiguration<ID>,
): Result<CarouselSetup<ID>> {
  const slides = tryCreateSequence(ids)
  if (!slides.ok) return slides
  const { delayMs = 5000, stopOnInteraction = true } = typeof autoplay === 'object' ? autoplay : {}
  if (!Number.isFinite(delayMs) || delayMs <= 0) {
    return fail('construction', 'carousel-autoplay-delay-invalid', 'Carousel autoplay delay must be a positive finite number.', { delayMs })
  }
  const turns = autoplay !== false
  return ok({ slides: slides.value, policies: { ...policies, stopOnInteraction: turns && stopOnInteraction }, delayMs: turns ? delayMs : null })
}

export function createCarouselController<ID extends StableID, Input, Effect>(
  options: CarouselControllerOptions<ID>,
  host: ControlHost<Input, CarouselEvent<ID>, never, Effect, CarouselState<ID>>,
): Result<CarouselController<ID, Input, Effect>> {
  const { value, defaultValue, paused, defaultPaused = false } = options
  const valueControlled = value !== undefined, pausedControlled = paused !== undefined
  const created: Result<ConfiguredRuntime<
    CarouselConfiguration<ID>, CarouselSetup<ID>, CarouselState<ID>, CarouselEvent<ID>, Input, Effect, CarouselControlledValues<ID>
  >> = createConfiguredController<
    CarouselConfiguration<ID>, CarouselSetup<ID>, CarouselState<ID>, CarouselEvent<ID>, never, Input, Effect, CarouselControlledValues<ID>
  >({
    name: 'carousel',
    prepare: prepareCarousel,
    create: ({ slides }) => tryCreateCarouselState(slides, {
      current: valueControlled ? value : defaultValue ?? slides.at(0), paused: paused ?? defaultPaused,
    }),
    values: {
      value: {
        controlled: valueControlled, yields: true,
        read: ({ cursor }) => cursor.current,
        notify: (next) => { options.onValueChange?.(next) },
      },
      paused: {
        controlled: pausedControlled,
        read: (state) => state.paused,
        notify: (next) => { options.onPausedChange?.(next) },
      },
    },
    intent: carouselIntent,
    apply: ({ slides, policies }, state, event) => applyCarouselEvent(slides, state, event, policies),
    reconcile: (_setup, previous, proposed) => ok(change(proposed, {
      ...(valueControlled ? { current: previous.cursor.current } : {}),
      ...(pausedControlled ? { paused: previous.paused } : {}),
    })),
    synchronize: ({ slides }, state, { value: current, paused: stopped }) => {
      const next = synchronizeCarouselState(slides, state, {
        // The slides that are in place until this step is taken.
        previousSlides: created.ok ? created.value.setup().slides : undefined,
        ...(current === undefined ? {} : { current }),
        ...(stopped === undefined ? {} : { paused: stopped }),
      })
      return next.ok ? createMachineUpdate(next.value) : next
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  const getPosition = (): CarouselPosition => getCarouselPosition(setup().slides, controller.getSnapshot().state)
  const canMove = (move: 'next' | 'previous'): boolean => {
    return !controller.getInteraction().disabled && canMoveCarousel(getPosition(), move, setup().policies)
  }
  return ok(Object.freeze({
    ...controller,
    get slides() { return setup().slides },
    getPosition,
    canMove,
    getRotationDelay: () => {
      const { state } = controller.getSnapshot()
      return state.cursor.current === null || isCarouselRotationPaused(state) || !canMove('next') ? null : setup().delayMs
    },
  }))
}

/** Runs a step later, as `setTimeout` does. */
export interface CarouselScheduler {
  schedule(callback: () => void, delayMs: number): unknown
  cancel(token: unknown): void
}

export interface CarouselRotation {
  /** Looks at the carousel after a change. A slide that stays keeps the time that it has left. */
  update(): void
  stop(): void
}

/**
 * Turns a carousel by time. `turn` sends it the event `next`, and `getScheduler` says who counts the time from the next
 * slide on. A slide whose owner did not go on when it was asked is asked again after another delay.
 */
export function createCarouselRotation(
  controller: Pick<CarouselController<StableID, never, unknown>, 'getSnapshot' | 'getRotationDelay'>,
  getScheduler: () => CarouselScheduler,
  turn: () => void,
): CarouselRotation {
  interface Run { readonly slide: StableID | null; readonly delayMs: number; readonly scheduler: CarouselScheduler; token?: unknown }
  let run: Run | null = null, stopped = false
  const halt = (): void => {
    const last = run
    run = null
    last?.scheduler.cancel(last.token)
  }
  const update = (): void => {
    const delayMs = stopped ? null : controller.getRotationDelay()
    const slide = controller.getSnapshot().state.cursor.current
    if (run?.slide === slide && run.delayMs === delayMs) return
    halt()
    if (delayMs === null) return
    const next: Run = { slide, delayMs, scheduler: getScheduler() }
    run = next
    next.token = next.scheduler.schedule(() => {
      // A scheduler may still call after it was told not to.
      if (run !== next) return
      run = null
      try { turn() }
      finally { update() }
    }, delayMs)
  }
  return { update, stop: () => { stopped = true; halt() } }
}
