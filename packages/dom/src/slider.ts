import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { QuantizedRange } from '@sectile/core/range'
import { unwrap } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createSliderController as createCoreSliderController,
  type SliderConfiguration as CoreSliderConfiguration,
  type SliderControlledValues,
  type SliderController as CoreSliderController,
  type SliderControllerOptions as CoreSliderControllerOptions,
  type SliderEvent,
  type SliderState,
} from '@sectile/core/slider'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { readTrackPosition, TrackDrag, type TrackLayout } from './internal/track-drag.js'

export type { SliderControlledValues, SliderEvent, SliderState, SliderValueChangeDetails } from '@sectile/core/slider'
export type { KeyboardInput } from './interaction/keyboard.js'

/** What an application can change while the slider is in use. What it leaves out takes its default. */
export interface SliderConfiguration extends CoreSliderConfiguration, TrackLayout {
  readonly label?: string
  /** What assistive technology says for a value. */
  readonly formatValue?: (value: string) => string
}

/** A separator shares the room of the track between the areas on its sides. The value is the part of the first one. */
export type SliderRole = 'slider' | 'separator'

export interface SliderControllerOptions
  extends SliderConfiguration, Omit<CoreSliderControllerOptions, keyof CoreSliderConfiguration> {
  /** Stays for the life of the controller. Defaults to `slider`. */
  readonly role?: SliderRole
}

export interface SliderController
  extends Omit<CoreSliderController<KeyboardInput>, 'configure'>,
  PageConfigured<SliderConfiguration, SliderControlledValues, RevisionSnapshot<SliderState>> {
  readonly role: SliderRole
}

/** The names that a style sheet finds the element by. */
export interface SliderAttributesOptions {
  readonly scope?: string
  readonly part?: string
}

export interface SliderConnectionOptions extends SliderAttributesOptions {
  readonly controller: SliderController
  /** The thumb of the slider, or the separator itself. */
  readonly root: HTMLElement
  /** The element that the values stretch over. A slider without one is its own track. */
  readonly track?: HTMLElement
  readonly onUpdate?: () => void
}

export type SliderOptions = SliderControllerOptions & Omit<SliderConnectionOptions, 'controller'>

export interface SliderInputOptions {
  readonly name?: string
  readonly form?: string
  readonly disabled?: boolean
}

export type SliderValueFormatter = NonNullable<SliderConfiguration['formatValue']>
export type SliderValueChangeHandler = NonNullable<SliderOptions['onValueChange']>
export type SliderUpdateHandler = NonNullable<SliderOptions['onUpdate']>

export interface SliderConnection {
  /** The range that is in place now. */
  readonly range: QuantizedRange
  getSnapshot(): RevisionSnapshot<SliderState>
  syncControlledValues(values: SliderControlledValues): Result<RevisionSnapshot<SliderState>>
  /** Puts another range and other names in the place of the old ones. A drag goes on, unless it is no longer allowed. */
  configure(configuration: SliderConfiguration, values?: SliderControlledValues): Result<RevisionSnapshot<SliderState>>
  handleEvent(event: SliderEvent): boolean
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the element. */
  refresh(): void
  disconnect(): void
}

export function createSliderController(options: SliderControllerOptions): Result<SliderController> {
  const page: PageConfiguration<SliderConfiguration> = { current: options }, { role = 'slider' } = options
  const created = createCoreSliderController<KeyboardInput>(options, {
    toEvent: (input) => toSliderEvent(input, role, page.current),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page, { role }) } : created
}

/** Attributes the connection projects on its element, for server rendering and hydration. */
export function getSliderAttributes(
  controller: SliderController,
  { scope, part }: SliderAttributesOptions = {},
): Readonly<Record<string, string | number | undefined>> {
  const { role, range, configuration: { orientation = 'horizontal', label, formatValue } } = controller
  const { disabled, readOnly } = controller.getInteraction(), { value } = controller.getSnapshot().state
  const separator = role === 'separator'
  return Object.freeze({
    role,
    tabindex: disabled ? -1 : 0,
    'aria-valuemin': range.lower,
    'aria-valuemax': range.upper,
    'aria-valuenow': value,
    'aria-valuetext': formatValue?.(value) ?? value,
    // A separator tells how its line runs, which is across the areas that it divides.
    'aria-orientation': separator ? (orientation === 'horizontal' ? 'vertical' : 'horizontal') : orientation,
    ...(label === undefined ? {} : { 'aria-label': label }),
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-readonly': readOnly && !separator ? 'true' : undefined,
    'data-scope': scope ?? (separator ? 'window-splitter' : 'slider'),
    'data-part': part ?? (separator ? 'handle' : 'thumb'),
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': readOnly ? '' : undefined,
  })
}

export function getSliderInputAttributes(
  { range, getSnapshot }: SliderController,
  options: SliderInputOptions = {},
): Readonly<Record<string, string | number | boolean | undefined>> {
  return Object.freeze({
    type: 'range',
    name: options.name,
    form: options.form,
    min: range.lower,
    max: range.upper,
    step: range.step,
    value: getSnapshot().state.value,
    disabled: options.disabled ?? false,
    tabindex: -1,
    'aria-hidden': 'true',
  })
}

/** Connects a slider or a separator to its elements. */
export function connectSlider(options: SliderConnectionOptions): SliderConnection {
  return new DOMSlider(options)
}

export function createSlider(options: SliderOptions): FacadeConnection<SliderConnection> { return unwrap(tryCreateSlider(options)) }

export function tryCreateSlider(options: SliderOptions): Result<FacadeConnection<SliderConnection>> {
  return createFacadeConnection(options, (connected: SliderOptions): Result<SliderConnection> => {
    const controller = createSliderController(connected)
    return controller.ok ? { ok: true, value: connectSlider({ ...connected, controller: controller.value }) } : controller
  })
}

function toSliderEvent(
  { key, altKey, ctrlKey, metaKey }: KeyboardInput, role: SliderRole, { orientation, direction }: TrackLayout,
): SliderEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  // The areas beside a separator grow downwards, so its keys go the way that its line goes.
  const downwards = growsDownwards(role, orientation)
  switch (key) {
    case 'ArrowUp': return downwards ? 'decrement' : 'increment'
    case 'ArrowDown': return downwards ? 'increment' : 'decrement'
    case 'PageUp': return downwards ? 'page-down' : 'page-up'
    case 'PageDown': return downwards ? 'page-up' : 'page-down'
    case 'Home': return 'home'
    case 'End': return 'end'
  }
  const arrow = horizontalArrow(key, orientation === 'vertical' ? 'ltr' : direction)
  return arrow === null ? null : arrow === 'next' ? 'increment' : 'decrement'
}

function growsDownwards(role: SliderRole, orientation: TrackLayout['orientation']): boolean {
  return role === 'separator' && orientation === 'vertical'
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

class DOMSlider implements SliderConnection {
  readonly #controller: SliderController
  readonly #root: HTMLElement
  readonly #names: SliderAttributesOptions
  readonly #onUpdate: (() => void) | undefined
  readonly #listeners = new ConnectionListeners()
  readonly #drag: TrackDrag<null>
  #active = true

  public constructor({ controller, root, track = root, scope, part, onUpdate }: SliderConnectionOptions) {
    this.#controller = controller
    this.#root = root
    this.#names = { ...(scope === undefined ? {} : { scope }), ...(part === undefined ? {} : { part }) }
    this.#onUpdate = onUpdate
    const separator = controller.role === 'separator'
    this.#listeners.add(root, 'keydown', this.#keydown)
    this.#drag = new TrackDrag<null>(this.#listeners, separator ? root : track, {
      position: (event) => {
        const { orientation, direction } = controller.configuration
        return readTrackPosition(track, event, {
          downwards: growsDownwards(controller.role, orientation),
          ...(orientation === undefined ? {} : { orientation }), ...(direction === undefined ? {} : { direction }),
        })
      },
      take: ({ target }) => {
        if (!this.#isEditable()) return null
        const { range } = controller
        return separator || (track !== root && root.contains(target as Node | null))
          ? { part: null, at: (range.tickOf(controller.getSnapshot().state.value) as number) / Math.max(1, range.count) }
          : { part: null }
      },
      press: () => { root.focus({ preventScroll: true }) },
      move: (_, position) => { this.handleEvent({ type: 'set-tick', tick: controller.range.tickAtPosition(position) as number }) },
      accepts: () => this.#isEditable(),
    })
    this.refresh()
  }

  public get range(): QuantizedRange { return this.#controller.range }
  public getSnapshot(): RevisionSnapshot<SliderState> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: SliderControlledValues): Result<RevisionSnapshot<SliderState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(configuration: SliderConfiguration, values?: SliderControlledValues): Result<RevisionSnapshot<SliderState>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public handleEvent(event: SliderEvent): boolean {
    return this.#active && this.#publish(() => this.#controller.handleEvent(event)).ok
  }

  public focusCurrent(options?: FocusOptions): void { if (this.#active) this.#root.focus(options) }

  public refresh(): void {
    if (!this.#active) return
    const { tabindex, 'aria-label': label, ...attributes } = getSliderAttributes(this.#controller, this.#names)
    writeAttributes(this.#root, attributes)
    this.#root.tabIndex = tabindex as number
    projectAccessibleLabel(this.#root, LABELS, () => label as string | undefined)
    if (!this.#isEditable()) this.#drag.end()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#listeners.remove()
    this.#drag.disconnect()
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    const { key, altKey, ctrlKey, metaKey } = event
    if (takesKey(event) && usesKey(this.#publish(() => this.#controller.handleKeyboardInput({ key, altKey, ctrlKey, metaKey })))) {
      event.preventDefault()
    }
  }

  #isEditable(): boolean {
    const { disabled, readOnly } = this.#controller.getInteraction()
    return !disabled && !readOnly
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
}
