import type { Result, StableID } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createMultiThumbSliderController as createCoreMultiThumbSliderController,
  type MultiThumbSliderCommand,
  type MultiThumbSliderConfiguration as CoreMultiThumbSliderConfiguration,
  type MultiThumbSliderControlledValues,
  type MultiThumbSliderController as CoreMultiThumbSliderController,
  type MultiThumbSliderControllerOptions as CoreMultiThumbSliderControllerOptions,
  type MultiThumbSliderEvent,
  type MultiThumbSliderState,
} from '@sectile/core/multi-thumb-slider'
import type { QuantizedRange } from '@sectile/core/range'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import type { Sequence } from '@sectile/core/sequence'
import { projectAccessibleLabel, setInteractionAttributes, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusedElementOf, watchFocusTurn } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { readTrackPosition, TrackDrag, type TrackLayout } from './internal/track-drag.js'

export type {
  MultiThumbSliderControlledValues,
  MultiThumbSliderEvent,
  MultiThumbSliderPolicies,
  MultiThumbSliderState,
} from '@sectile/core/multi-thumb-slider'

/** What an application can change while the slider is in use. What it leaves out takes its default. */
export interface MultiThumbSliderConfiguration<ID extends StableID = StableID>
  extends CoreMultiThumbSliderConfiguration<ID>, TrackLayout {
  readonly label?: string
  readonly getThumbLabel?: (id: ID) => string
  /** What assistive technology says for the value of a thumb. */
  readonly formatValue?: (value: string, id: ID) => string
}

export interface MultiThumbSliderControllerOptions<ID extends StableID = StableID>
  extends MultiThumbSliderConfiguration<ID>,
  Omit<CoreMultiThumbSliderControllerOptions<ID>, keyof CoreMultiThumbSliderConfiguration<ID>> {}

export interface MultiThumbSliderController<ID extends StableID = StableID>
  extends Omit<CoreMultiThumbSliderController<ID, KeyboardInput, MultiThumbSliderCommand<ID>>, 'configure'>,
  PageConfigured<MultiThumbSliderConfiguration<ID>, MultiThumbSliderControlledValues, RevisionSnapshot<MultiThumbSliderState<ID>>> {}

export interface MultiThumbSliderConnectionOptions<ID extends StableID = StableID> {
  readonly controller: MultiThumbSliderController<ID>
  readonly root: HTMLElement
  /** The element that the values stretch over. Defaults to the root. */
  readonly track?: HTMLElement
  readonly onUpdate?: () => void
}

export type MultiThumbSliderOptions<ID extends StableID = StableID> =
  MultiThumbSliderControllerOptions<ID> & Omit<MultiThumbSliderConnectionOptions<ID>, 'controller'>

export type MultiThumbSliderThumbLabelResolver<ID extends StableID = StableID> = NonNullable<MultiThumbSliderConfiguration<ID>['getThumbLabel']>
export type MultiThumbSliderValueFormatter<ID extends StableID = StableID> = NonNullable<MultiThumbSliderConfiguration<ID>['formatValue']>
export type MultiThumbSliderValuesChangeHandler<ID extends StableID = StableID> = NonNullable<MultiThumbSliderOptions<ID>['onValuesChange']>
export type MultiThumbSliderUpdateHandler<ID extends StableID = StableID> = NonNullable<MultiThumbSliderOptions<ID>['onUpdate']>

export interface MultiThumbSliderConnection<ID extends StableID = StableID> {
  /** The range that is in place now. */
  readonly range: QuantizedRange
  /** The thumbs that are in place now. */
  readonly domain: Sequence<ID>
  getSnapshot(): RevisionSnapshot<MultiThumbSliderState<ID>>
  syncControlledValues(values: MultiThumbSliderControlledValues): Result<RevisionSnapshot<MultiThumbSliderState<ID>>>
  /** Puts other thumbs, rules and names in the place of the old ones. A drag goes on while its thumb is there. */
  configure(
    configuration: MultiThumbSliderConfiguration<ID>, values?: MultiThumbSliderControlledValues,
  ): Result<RevisionSnapshot<MultiThumbSliderState<ID>>>
  setThumbAttributes(element: HTMLElement, id: ID): void
  /** Lets go of a thumb whose element leaves the page. */
  releaseThumb(element: HTMLElement, id: ID): void
  handleEvent(event: MultiThumbSliderEvent<ID>): boolean
  /** Moves the focus to the thumb that the keys move. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the elements. */
  refresh(): void
  disconnect(): void
}

export function createMultiThumbSliderController<ID extends StableID>(
  options: MultiThumbSliderControllerOptions<ID>,
): Result<MultiThumbSliderController<ID>> {
  const page: PageConfiguration<MultiThumbSliderConfiguration<ID>> = { current: options }
  const created = createCoreMultiThumbSliderController<ID, KeyboardInput, MultiThumbSliderCommand<ID>>(options, {
    toEvent: (input) => toMultiThumbSliderEvent(input, page.current),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/**
 * Attributes the connection projects on a thumb, for server rendering and hydration. The bounds are those that the
 * neighbors of the thumb leave to it now.
 */
export function getMultiThumbSliderThumbAttributes<ID extends StableID>(
  controller: MultiThumbSliderController<ID>, id: NoInfer<ID>,
): Readonly<Record<string, string | number | undefined>> {
  const bounds = controller.getThumbBounds(id)
  if (bounds === null) throw new TypeError(`The slider has no thumb "${id}".`)
  const { range, configuration: { orientation = 'horizontal', getThumbLabel, formatValue } } = controller
  const { disabled, readOnly } = controller.getInteraction()
  const value = controller.getSnapshot().state.values[bounds.index] as string
  return Object.freeze({
    role: 'slider',
    tabindex: disabled ? -1 : 0,
    'aria-valuemin': range.valueAt(bounds.lowerTick) as string,
    'aria-valuemax': range.valueAt(bounds.upperTick) as string,
    'aria-valuenow': value,
    'aria-valuetext': formatValue?.(value, id) ?? value,
    'aria-orientation': orientation,
    ...(getThumbLabel === undefined ? {} : { 'aria-label': getThumbLabel(id) }),
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': readOnly ? 'true' : undefined,
  })
}

/** Connects a slider with several thumbs to its elements. */
export function connectMultiThumbSlider<ID extends StableID>(options: MultiThumbSliderConnectionOptions<ID>): MultiThumbSliderConnection<ID> {
  return new DOMMultiThumbSlider(options)
}

export function createMultiThumbSlider<ID extends StableID>(options: MultiThumbSliderOptions<ID>): FacadeConnection<MultiThumbSliderConnection<ID>> {
  return unwrap(tryCreateMultiThumbSlider(options))
}

export function tryCreateMultiThumbSlider<ID extends StableID>(
  options: MultiThumbSliderOptions<ID>,
): Result<FacadeConnection<MultiThumbSliderConnection<ID>>> {
  return createFacadeConnection(options, (connected: MultiThumbSliderOptions<ID>): Result<MultiThumbSliderConnection<ID>> => {
    const controller = createMultiThumbSliderController(connected)
    return controller.ok ? { ok: true, value: connectMultiThumbSlider({ ...connected, controller: controller.value }) } : controller
  })
}

function toMultiThumbSliderEvent(
  { key, altKey, ctrlKey, metaKey }: KeyboardInput, { orientation, direction }: TrackLayout,
): Extract<MultiThumbSliderEvent, string> | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  if (key === 'Home') return 'home'
  if (key === 'End') return 'end'
  const arrow = horizontalArrow(key, orientation === 'vertical' ? 'ltr' : direction)
  if (arrow === 'next' || key === 'ArrowUp') return 'increment'
  return arrow === 'previous' || key === 'ArrowDown' ? 'decrement' : null
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

/** The thumb that a pointer moves. */
interface PressedThumb<ID extends StableID> {
  readonly id: ID
  /** Whether the pointer has yet to say which one of several thumbs on one place it takes, by the side that it moves to. */
  readonly open: boolean
}

class DOMMultiThumbSlider<ID extends StableID> implements MultiThumbSliderConnection<ID> {
  readonly #controller: MultiThumbSliderController<ID>
  readonly #root: HTMLElement
  readonly #onUpdate: (() => void) | undefined
  readonly #thumbs = new Map<HTMLElement, ID>()
  readonly #listeners = new ConnectionListeners()
  readonly #drag: TrackDrag<PressedThumb<ID>>
  #active = true

  public constructor({ controller, root, track = root, onUpdate }: MultiThumbSliderConnectionOptions<ID>) {
    this.#controller = controller
    this.#root = root
    this.#onUpdate = onUpdate
    this.#listeners.add(root, 'keydown', this.#keydown)
    this.#listeners.add(root, 'focusin', ({ target }) => { this.#enter(this.#thumbs.get(target as HTMLElement)) })
    this.#drag = new TrackDrag(this.#listeners, track, {
      position: (event) => readTrackPosition(track, event, controller.configuration),
      take: (event, position) => this.#isEditable() ? this.#pressedThumb(event, position) : null,
      press: ({ id }) => { this.handleEvent({ type: 'focus', id }) },
      move: (thumb, position) => { this.#moveThumb(thumb, position) },
      accepts: ({ id }) => this.#isEditable() && this.domain.contains(id),
    })
    this.refresh()
  }

  public get range(): QuantizedRange { return this.#controller.range }
  public get domain(): Sequence<ID> { return this.#controller.domain }
  public getSnapshot(): RevisionSnapshot<MultiThumbSliderState<ID>> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: MultiThumbSliderControlledValues): Result<RevisionSnapshot<MultiThumbSliderState<ID>>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: MultiThumbSliderConfiguration<ID>, values?: MultiThumbSliderControlledValues,
  ): Result<RevisionSnapshot<MultiThumbSliderState<ID>>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public setThumbAttributes(element: HTMLElement, id: ID): void {
    if (!this.#active || !this.domain.contains(id)) return
    this.#thumbs.set(element, id)
    this.#projectThumb(element, id)
    if (focusedElementOf(element) === element) this.#enter(id)
  }

  public releaseThumb(element: HTMLElement, id: ID): void {
    if (this.#thumbs.get(element) === id) this.#thumbs.delete(element)
  }

  public handleEvent(event: MultiThumbSliderEvent<ID>): boolean {
    return this.#active && this.#act(() => this.#controller.handleEvent(event)).ok
  }

  public focusCurrent(options?: FocusOptions): void {
    if (!this.#active) return
    const { current } = this.getSnapshot().state.cursor
    for (const [element, id] of this.#thumbs) if (id === current) { element.focus(options); return }
  }

  public refresh(): void {
    if (!this.#active) return
    this.#root.setAttribute('role', 'group')
    setInteractionAttributes(this.#root, this.#controller.getInteraction())
    projectAccessibleLabel(this.#root, LABELS, () => this.#controller.configuration.label)
    for (const [element, id] of this.#thumbs) {
      if (this.domain.contains(id)) this.#projectThumb(element, id)
      else this.#thumbs.delete(element)
    }
    if (!this.#isEditable()) this.#drag.end()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#listeners.remove()
    this.#drag.disconnect()
    this.#thumbs.clear()
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    const { key, altKey, ctrlKey, metaKey } = event
    if (takesKey(event) && usesKey(this.#act(() => this.#controller.handleKeyboardInput({ key, altKey, ctrlKey, metaKey })))) {
      event.preventDefault()
    }
  }

  /** Follows the focus, which a person or the application moved to a thumb. */
  #enter(id: ID | undefined): void {
    if (id !== undefined && id !== this.getSnapshot().state.cursor.current) this.handleEvent({ type: 'focus', id })
  }

  /** The thumb under the pointer, which stays where it is, or the nearest one, which comes to the pointer. */
  #pressedThumb({ target, clientX, clientY }: PointerEvent, position: number): { readonly part: PressedThumb<ID>; readonly at?: number } | null {
    const { range } = this
    let id: ID | null = null, least = Number.POSITIVE_INFINITY
    for (const [element, thumb] of this.#thumbs) {
      const pressed = element.contains(target as Node | null)
      const { left, right, top, bottom } = element.getBoundingClientRect()
      // Large targets may lie over each other. The thumb whose middle is nearest has the place that they share.
      if (!pressed && !(clientX >= left && clientX < right && clientY >= top && clientY < bottom)) continue
      const distance = Math.hypot((left + right) / 2 - clientX, (top + bottom) / 2 - clientY)
      if (distance < least || (pressed && distance === least)) { id = thumb; least = distance }
    }
    if (id !== null) {
      const { tick } = this.#controller.getThumbBounds(id) as { readonly tick: number }
      return { part: { id, open: this.#controller.getPressedThumb(tick) === null }, at: tick / Math.max(1, range.count) }
    }
    const tick = range.tickAtPosition(position) as number, nearest = this.#controller.getPressedThumb(tick)
    if (nearest !== null) return { part: { id: nearest, open: false } }
    const { ids } = this.domain, { current } = this.getSnapshot().state.cursor
    const stacked = ids.filter((thumb) => this.#controller.getThumbBounds(thumb)?.tick === tick)
    const [first] = stacked
    return first === undefined ? null : { part: { id: current !== null && stacked.includes(current) ? current : first, open: true } }
  }

  #moveThumb({ id, open }: PressedThumb<ID>, position: number): void {
    const tick = this.range.tickAtPosition(position) as number, bounds = this.#controller.getThumbBounds(id)
    if (bounds === null) { this.#drag.end(); return }
    const taken = open ? this.#controller.getPressedThumb(bounds.tick, tick) : id
    if (taken === null) return
    if (open) this.#drag.hold({ id: taken, open: false })
    this.handleEvent({ type: 'set-tick', id: taken, tick })
  }

  #isEditable(): boolean {
    const { disabled, readOnly } = this.#controller.getInteraction()
    return !disabled && !readOnly
  }

  /** Follows an event with the focus, which the application may have given to something else meanwhile. */
  #act(step: () => RevisionResult<MultiThumbSliderState<ID>, MultiThumbSliderCommand<ID>>) {
    const mayFocus = watchFocusTurn(this.#root), result = this.#publish(step)
    if (result.ok && result.commands.length > 0 && mayFocus()) this.focusCurrent({ preventScroll: true })
    return result
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.refresh()
        this.#onUpdate?.()
      }
    }
  }

  #projectThumb(element: HTMLElement, id: ID): void {
    const { tabindex, 'aria-label': label, ...attributes } = getMultiThumbSliderThumbAttributes(this.#controller, id)
    writeAttributes(element, attributes)
    element.tabIndex = tabindex as number
    projectAccessibleLabel(element, LABELS, () => label as string | undefined)
  }
}
