import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createCarouselController as createCoreCarouselController,
  createCarouselRotation,
  type CarouselAutoplay,
  type CarouselConfiguration as CoreCarouselConfiguration,
  type CarouselController as CoreCarouselController,
  type CarouselControlledValues,
  type CarouselControllerOptions as CoreCarouselControllerOptions,
  type CarouselEvent,
  type CarouselMove,
  type CarouselPosition,
  type CarouselRotation,
  type CarouselScheduler,
  type CarouselState,
} from '@sectile/core/carousel'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'
import { eventOrigin, protectsNativeInteraction } from './interaction/gesture.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusedElementOf, holdsFocus, leavesRoot, watchFocusLoss } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'

export type {
  CarouselControlledValues, CarouselEvent, CarouselMove, CarouselPolicies, CarouselPosition, CarouselScheduler, CarouselState,
} from '@sectile/core/carousel'

/** How a carousel turns by itself on a page. */
export interface CarouselAutoplayOptions extends CarouselAutoplay {
  /** Whether a slide stays while the pointer is over the carousel. Defaults to true. */
  readonly pauseOnHover?: boolean
  /** Whether a slide stays while the focus is in the carousel. Defaults to true. */
  readonly pauseOnFocus?: boolean
  /** Counts the time in the place of the window. */
  readonly scheduler?: CarouselScheduler
}

/** What an application can change while the carousel is in use. What it leaves out takes its default. */
export interface CarouselConfiguration<ID extends StableID = StableID> extends Omit<CoreCarouselConfiguration<ID>, 'autoplay'> {
  readonly autoplay?: boolean | CarouselAutoplayOptions
  /** The way of the slides, which the arrow keys follow. Defaults to `horizontal`. */
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly indicatorGroupLabel?: string
  /** Names the button that stops and starts the rotation. A name that tells what it does now is its only state. */
  readonly getPauseLabel?: (paused: boolean) => string | undefined
  readonly getSlideLabel?: (id: ID, index: number, count: number) => string | undefined
  readonly getIndicatorLabel?: (id: ID, index: number, count: number) => string | undefined
  /** Whether the connection hides the slides that are not shown. Defaults to true. */
  readonly manageVisibility?: boolean
}

export interface CarouselControllerOptions<ID extends StableID = StableID>
  extends CarouselConfiguration<ID>, Omit<CoreCarouselControllerOptions<ID>, keyof CoreCarouselConfiguration> {}

export interface CarouselController<ID extends StableID = StableID>
  extends Omit<CoreCarouselController<ID, KeyboardInput, never>, 'configure'>,
  PageConfigured<CarouselConfiguration<ID>, CarouselControlledValues<ID>, RevisionSnapshot<CarouselState<ID>>> {}

/** The elements around the slides, each of which an application may leave out. */
export interface CarouselParts {
  /** The element around the slides, which tells assistive technology of a new slide while nothing turns by itself. */
  readonly viewport?: HTMLElement
  readonly previousButton?: HTMLElement
  readonly nextButton?: HTMLElement
  readonly pauseButton?: HTMLElement
  readonly indicatorGroup?: HTMLElement
}

export interface CarouselConnectionOptions<ID extends StableID = StableID> extends CarouselParts {
  readonly controller: CarouselController<ID>
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

export type CarouselOptions<ID extends StableID = StableID> =
  & CarouselControllerOptions<ID>
  & Omit<CarouselConnectionOptions<ID>, 'controller'>

export type CarouselSlideLabelResolver<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['getSlideLabel']>
export type CarouselIndicatorLabelResolver<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['getIndicatorLabel']>
export type CarouselPauseLabelResolver = NonNullable<CarouselOptions['getPauseLabel']>
export type CarouselValueChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onValueChange']>
export type CarouselPausedChangeHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onPausedChange']>
export type CarouselUpdateHandler<ID extends StableID = StableID> = NonNullable<CarouselOptions<ID>['onUpdate']>

export function getCarouselIndicatorLabel<ID extends StableID>(id: ID, index: number, count: number, resolve?: CarouselIndicatorLabelResolver<ID>): string {
  return resolve?.(id, index, count) ?? `Go to slide ${index + 1}`
}
export function getCarouselControlLabel(
  control: 'previous' | 'next' | 'pause', paused: boolean, resolvePause?: CarouselPauseLabelResolver,
): string {
  if (control === 'previous') return 'Previous slide'
  if (control === 'next') return 'Next slide'
  return resolvePause?.(paused) ?? (paused ? 'Resume automatic rotation' : 'Pause automatic rotation')
}
type CarouselAttributeRecord = Readonly<Record<string, string | number | undefined>>

export interface CarouselRootAttributesOptions {
  readonly label?: string
  readonly direction?: ReadingDirection
  readonly disabled?: boolean
}
export interface CarouselViewportAttributesOptions {
  /** Whether the slides turn by themselves now. */
  readonly rotating: boolean
}
export interface CarouselSlideAttributesOptions {
  /** The carousel root's id, which scopes generated slide ids. */
  readonly rootID: string
  readonly index: number
  readonly count: number
  /** A resolved custom slide name; the default names the position. */
  readonly label?: string
}
export interface CarouselIndicatorGroupAttributesOptions {
  readonly label?: string
  readonly orientation?: 'horizontal' | 'vertical'
}
export interface CarouselIndicatorAttributesOptions {
  readonly rootID: string
  readonly index: number
  readonly selected: boolean
  /** Whether Tab enters the group here. Without a current slide this is the first indicator. Defaults to `selected`. */
  readonly entry?: boolean
  readonly disabled?: boolean
}
export interface CarouselControlAttributesOptions {
  /** Whether the carousel can go on in the direction of the control. */
  readonly available: boolean
}
export interface CarouselPauseAttributesOptions {
  readonly paused: boolean
  readonly disabled?: boolean
}

/** Accessibility attributes the carousel connection projects on its root, for server rendering and hydration. */
export function getCarouselRootAttributes(options: CarouselRootAttributesOptions = {}): CarouselAttributeRecord {
  return Object.freeze({
    role: 'region', 'aria-roledescription': 'carousel', dir: options.direction ?? 'ltr',
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}
/** How the element around the slides tells of a new one: not while they turn by themselves, which would never end. */
export function getCarouselViewportAttributes(options: CarouselViewportAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({ 'aria-live': options.rotating ? 'off' : 'polite', 'aria-atomic': 'false' })
}
/** Accessibility attributes the carousel connection projects on one slide, for server rendering and hydration. */
export function getCarouselSlideAttributes(options: CarouselSlideAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    id: carouselSlideID(options.rootID, options.index),
    role: 'group', 'aria-roledescription': 'slide',
    'aria-label': options.label ?? `${options.index + 1} of ${options.count}`,
  })
}
/** Accessibility attributes the carousel connection projects on its indicator group. */
export function getCarouselIndicatorGroupAttributes(options: CarouselIndicatorGroupAttributesOptions = {}): CarouselAttributeRecord {
  return Object.freeze({
    role: 'tablist', 'aria-label': options.label ?? 'Choose slide', 'aria-orientation': options.orientation ?? 'horizontal',
  })
}
/** Accessibility attributes the carousel connection projects on one indicator; only one of them is a Tab stop. */
export function getCarouselIndicatorAttributes(options: CarouselIndicatorAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    role: 'tab', 'aria-controls': carouselSlideID(options.rootID, options.index),
    'aria-selected': String(options.selected), 'aria-disabled': options.disabled === true ? 'true' : undefined,
    tabindex: options.entry ?? options.selected ? 0 : -1,
  })
}
/**
 * Availability the carousel connection projects on its previous or next control. A control that leads nowhere for now
 * keeps the focus, so only a disabled carousel disables it natively.
 */
export function getCarouselControlAttributes(options: CarouselControlAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({ 'aria-disabled': String(!options.available) })
}
/** Attributes the carousel connection projects on its pause control, whose name tells what it does now. */
export function getCarouselPauseAttributes(options: CarouselPauseAttributesOptions): CarouselAttributeRecord {
  return Object.freeze({
    'data-state': options.paused ? 'paused' : 'playing', 'aria-disabled': options.disabled === true ? 'true' : undefined,
  })
}
function carouselSlideID(rootID: string, index: number): string { return `${rootID}-slide-${index + 1}` }

export interface CarouselConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<CarouselState<ID>>
  getPosition(): CarouselPosition
  syncControlledValues(values: CarouselControlledValues<ID>): Result<RevisionSnapshot<CarouselState<ID>>>
  /** Puts other slides, rules and names in the place of the old ones. A slide that stays keeps the time that it has left. */
  configure(configuration: CarouselConfiguration<ID>, values?: CarouselControlledValues<ID>): Result<RevisionSnapshot<CarouselState<ID>>>
  /** Gives the carousel one of the elements around the slides, or takes it away. */
  setPart(part: keyof CarouselParts, element: HTMLElement | undefined): void
  setSlideAttributes(element: HTMLElement, id: ID): void
  /** Lets go of a slide whose element leaves the page. */
  releaseSlide(element: HTMLElement, id: ID): void
  setIndicatorAttributes(element: HTMLElement, id: ID): void
  releaseIndicator(element: HTMLElement, id: ID): void
  /** Handles an event of the application. What a person does arrives as `interact`. */
  handleEvent(event: CarouselEvent<ID>): boolean
  /** Moves the focus to the indicator of the present slide. */
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

export function createCarouselController<ID extends StableID>(options: CarouselControllerOptions<ID>): Result<CarouselController<ID>> {
  const page: PageConfiguration<CarouselConfiguration<ID>> = { current: options }
  const created = createCoreCarouselController<ID, KeyboardInput, never>(options, {
    toEvent: (input) => toCarouselEvent<ID>(input, page.current),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/** Connects a carousel to its elements. */
export function connectCarousel<ID extends StableID>(options: CarouselConnectionOptions<ID>): CarouselConnection<ID> {
  return new DOMCarousel(options)
}

export function createCarousel<ID extends StableID>(options: CarouselOptions<ID>): FacadeConnection<CarouselConnection<ID>> {
  return unwrap(tryCreateCarousel(options))
}

export function tryCreateCarousel<ID extends StableID>(options: CarouselOptions<ID>): Result<FacadeConnection<CarouselConnection<ID>>> {
  return createFacadeConnection(options, (connected: CarouselOptions<ID>): Result<CarouselConnection<ID>> => {
    const controller = createCarouselController(connected)
    return controller.ok ? { ok: true, value: connectCarousel({ ...connected, controller: controller.value }) } : controller
  })
}

function toCarouselEvent<ID extends StableID>(
  input: KeyboardInput,
  { orientation, direction }: Pick<CarouselConfiguration<ID>, 'orientation' | 'direction'>,
): CarouselEvent<ID> | null {
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  if (input.key === ' ') return 'toggle-pause'
  const move = input.key === 'Home' ? 'first'
    : input.key === 'End' ? 'last'
      : orientation !== 'vertical' ? horizontalArrow(input.key, direction)
        : input.key === 'ArrowDown' ? 'next' : input.key === 'ArrowUp' ? 'previous' : null
  return move === null ? null : { type: 'interact', move }
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const PARTS = ['viewport', 'previousButton', 'nextButton', 'pauseButton', 'indicatorGroup'] as const
let nextCarouselID = 1

/** Whether a person is there, which makes a carousel wait that turns by itself. */
type Presence = 'focus' | 'hover'

class DOMCarousel<ID extends StableID> implements CarouselConnection<ID> {
  readonly #controller: CarouselController<ID>
  readonly #root: HTMLElement
  readonly #onUpdate: (() => void) | undefined
  readonly #listeners = new ConnectionListeners()
  readonly #parts = new Map<keyof CarouselParts, HTMLElement>()
  readonly #slides = new Map<ID, HTMLElement>()
  readonly #indicators = new Map<ID, HTMLElement>()
  readonly #rotation: CarouselRotation
  readonly #stopWatching: () => void
  readonly #present: Record<Presence, boolean>
  /** What the carousel was last told to wait for. A person who starts it again is not made to wait for the same twice. */
  readonly #waits: Record<Presence, boolean> = { focus: false, hover: false }
  #active = true

  public constructor(options: CarouselConnectionOptions<ID>) {
    const { controller, root, onUpdate } = options
    this.#controller = controller
    this.#root = root
    this.#onUpdate = onUpdate
    if (!root.id) root.id = `sectile-carousel-${nextCarouselID++}`
    this.#rotation = createCarouselRotation(controller, () => this.#scheduler(), () => { this.handleEvent('next') })
    this.#listeners.add(root, 'keydown', this.#keydown)
    // A finger that is lifted leaves as well, while the mouse events that a browser makes of it would not tell so.
    this.#listeners.add(root, 'pointerenter', () => { this.#notice('hover', true) })
    this.#listeners.add(root, 'pointerleave', () => { this.#notice('hover', false) })
    this.#listeners.add(root, 'focusin', () => { this.#notice('focus', true) })
    this.#listeners.add(root, 'focusout', (event) => { if (leavesRoot(root, event)) this.#notice('focus', false) })
    // Firefox sends no `focusout` for a focused element that is removed.
    this.#stopWatching = watchFocusLoss(root, { place: () => undefined, lost: () => { this.#notice('focus', false) } })
    // A person may be there already, as when another connection was here before.
    this.#present = { focus: holdsFocus(root), hover: root.matches?.(':hover') === true }
    for (const part of PARTS) this.setPart(part, options[part])
    this.#project()
    this.#wait()
    this.#rotation.update()
  }

  public getSnapshot(): RevisionSnapshot<CarouselState<ID>> { return this.#controller.getSnapshot() }
  public getPosition(): CarouselPosition { return this.#controller.getPosition() }

  public syncControlledValues(values: CarouselControlledValues<ID>): Result<RevisionSnapshot<CarouselState<ID>>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: CarouselConfiguration<ID>, values?: CarouselControlledValues<ID>,
  ): Result<RevisionSnapshot<CarouselState<ID>>> {
    const result = this.#publish(() => this.#controller.configure(configuration, values))
    this.#wait()
    return result
  }

  public setPart(part: keyof CarouselParts, element: HTMLElement | undefined): void {
    if (!this.#active) return
    const previous = this.#parts.get(part)
    if (previous !== element) {
      if (previous !== undefined) {
        this.#listeners.remove(previous)
        projectAccessibleLabel(previous, LABELS, () => undefined)
      }
      if (element === undefined) this.#parts.delete(part)
      else {
        this.#parts.set(part, element)
        this.#listeners.add(element, 'click', () => { this.#press(part) })
      }
    }
    if (element !== undefined) this.#projectPart(part, element)
  }

  public setSlideAttributes(element: HTMLElement, id: ID): void {
    if (!this.#active || !this.#controller.slides.contains(id)) return
    this.#slides.set(id, element)
    this.#projectSlide(element, id)
  }

  public releaseSlide(element: HTMLElement, id: ID): void {
    if (this.#slides.get(id) === element) this.#slides.delete(id)
  }

  public setIndicatorAttributes(element: HTMLElement, id: ID): void {
    if (!this.#active || !this.#controller.slides.contains(id)) return
    const previous = this.#indicators.get(id)
    if (previous !== element) {
      if (previous !== undefined) this.releaseIndicator(previous, id)
      this.#indicators.set(id, element)
      this.#listeners.add(element, 'click', () => { this.handleEvent({ type: 'interact', move: { type: 'focus', id } }) })
    }
    this.#projectIndicator(element, id)
  }

  public releaseIndicator(element: HTMLElement, id: ID): void {
    if (this.#indicators.get(id) !== element) return
    this.#indicators.delete(id)
    this.#listeners.remove(element)
    projectAccessibleLabel(element, LABELS, () => undefined)
  }

  public handleEvent(event: CarouselEvent<ID>): boolean {
    return this.#active && this.#publish(() => this.#controller.handleEvent(event)).ok
  }

  public focusCurrent(options?: FocusOptions): void {
    const { current } = this.getSnapshot().state.cursor
    if (this.#active && current !== null) this.#indicators.get(current)?.focus(options)
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#rotation.stop()
    this.#listeners.remove()
    this.#stopWatching()
    for (const element of this.#indicators.values()) projectAccessibleLabel(element, LABELS, () => undefined)
    projectAccessibleLabel(this.#root, LABELS, () => undefined)
    this.#slides.clear()
    this.#indicators.clear()
    this.#parts.clear()
    // Nobody can be told here that the person left, so the next connection looks for itself.
    for (const reason of ['focus', 'hover'] as const) if (this.#waits[reason]) this.#controller.handleEvent({ type: 'resume-for', reason })
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (!takesKey(event)) return
    const root = this.#root
    const origin = typeof event.composedPath === 'function' ? eventOrigin(event) : undefined
    const onIndicator = this.#ownIndicator(origin)
    if (!onIndicator && origin !== undefined && origin !== root && protectsNativeInteraction(origin, root)) return
    if (event.key === ' ' && event.target !== root) return
    if (!usesKey(this.#publish(() => this.#controller.handleKeyboardInput(event)))) return
    event.preventDefault()
    // An owner that renders its answer does so in a microtask that was asked for before this one.
    if (onIndicator) queueMicrotask(() => { if (this.#ownIndicator(focusedElementOf(root))) this.focusCurrent() })
  }

  #ownIndicator(element: Element | null | undefined): boolean {
    if (element == null) return false
    for (const indicator of this.#indicators.values()) if (indicator === element || indicator.contains(element)) return true
    return false
  }

  #press(part: keyof CarouselParts): void {
    if (part === 'pauseButton') this.handleEvent('toggle-pause')
    const move: CarouselMove<ID> | null = part === 'previousButton' ? 'previous' : part === 'nextButton' ? 'next' : null
    if (move !== null && this.#controller.canMove(move)) this.handleEvent({ type: 'interact', move })
  }

  #notice(presence: Presence, present: boolean): void {
    this.#present[presence] = present
    this.#wait()
  }

  #wait(): void {
    if (!this.#active) return
    const autoplay = this.#autoplay()
    const wanted: Record<Presence, boolean> = {
      focus: autoplay !== null && autoplay.pauseOnFocus !== false && this.#present.focus,
      hover: autoplay !== null && autoplay.pauseOnHover !== false && this.#present.hover,
    }
    for (const reason of ['focus', 'hover'] as const) {
      if (wanted[reason] === this.#waits[reason]) continue
      this.#waits[reason] = wanted[reason]
      this.handleEvent({ type: wanted[reason] ? 'pause-for' : 'resume-for', reason })
    }
  }

  #autoplay(): CarouselAutoplayOptions | null {
    const { autoplay = false } = this.#controller.configuration
    return autoplay === false ? null : autoplay === true ? {} : autoplay
  }

  #scheduler(): CarouselScheduler {
    const scheduler = this.#autoplay()?.scheduler
    if (scheduler !== undefined) return scheduler
    const view = this.#root.ownerDocument?.defaultView ?? globalThis
    return {
      schedule: (callback, delayMs) => view.setTimeout(callback, delayMs),
      cancel: (token) => { view.clearTimeout(token as number) },
    }
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.#project()
        this.#rotation.update()
        this.#onUpdate?.()
      }
    }
  }

  #project(): void {
    const { direction, label } = this.#controller.configuration, { disabled } = this.#controller.getInteraction()
    writeAttributes(this.#root, getCarouselRootAttributes({ disabled, ...(direction === undefined ? {} : { direction }) }))
    projectAccessibleLabel(this.#root, LABELS, () => label)
    for (const [part, element] of this.#parts) this.#projectPart(part, element)
    for (const [id, element] of this.#slides) this.#projectSlide(element, id)
    for (const [id, element] of this.#indicators) this.#projectIndicator(element, id)
  }

  #projectPart(part: keyof CarouselParts, element: HTMLElement): void {
    const { orientation, indicatorGroupLabel, getPauseLabel } = this.#controller.configuration
    if (part === 'viewport') {
      writeAttributes(element, getCarouselViewportAttributes({ rotating: this.#controller.getRotationDelay() !== null }))
      return
    }
    if (part === 'indicatorGroup') {
      writeAttributes(element, getCarouselIndicatorGroupAttributes({
        ...(indicatorGroupLabel === undefined ? {} : { label: indicatorGroupLabel }),
        ...(orientation === undefined ? {} : { orientation }),
      }))
      return
    }
    const { paused } = this.getSnapshot().state, { disabled } = this.#controller.getInteraction()
    const control = part === 'pauseButton' ? 'pause' : part === 'previousButton' ? 'previous' : 'next'
    writeAttributes(element, control === 'pause'
      ? getCarouselPauseAttributes({ paused, disabled })
      : getCarouselControlAttributes({ available: this.#controller.canMove(control) }))
    if ('disabled' in element) (element as HTMLButtonElement).disabled = disabled
    const named = control === 'pause' && getPauseLabel !== undefined
    projectAccessibleLabel(element, LABELS, () =>
      named || !element.textContent?.trim() ? getCarouselControlLabel(control, paused, getPauseLabel) : undefined)
  }

  #projectSlide(element: HTMLElement, id: ID): void {
    const { slides, configuration: { getSlideLabel, manageVisibility } } = this.#controller
    const index = slides.indexOf(id)
    if (index === null) return
    const label = getSlideLabel?.(id, index, slides.size)
    writeAttributes(element, getCarouselSlideAttributes({
      rootID: this.#root.id, index, count: slides.size, ...(label === undefined ? {} : { label }),
    }))
    if (manageVisibility !== false) element.hidden = id !== this.getSnapshot().state.cursor.current
  }

  #projectIndicator(element: HTMLElement, id: ID): void {
    const { slides, configuration: { getIndicatorLabel } } = this.#controller, { current } = this.getSnapshot().state.cursor
    const index = slides.indexOf(id)
    if (index === null) return
    const attributes = getCarouselIndicatorAttributes({
      rootID: this.#root.id, index, selected: id === current, entry: id === (current ?? slides.at(0)),
      disabled: this.#controller.getInteraction().disabled,
    })
    writeAttributes(element, attributes)
    element.tabIndex = attributes['tabindex'] as number
    projectAccessibleLabel(element, LABELS, () =>
      getIndicatorLabel !== undefined || !element.textContent?.trim()
        ? getCarouselIndicatorLabel(id, index, slides.size, getIndicatorLabel)
        : undefined)
  }
}
