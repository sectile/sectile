import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  applyColorPickerEvent,
  createColorPickerController as createCoreColorPickerController,
  formatColorValue,
  getColorAreaValue,
  getColorCoordinates,
  getColorPickerText,
  setColorCoordinate,
  type ColorChannel,
  type ColorCoordinate,
  type ColorCoordinateEdit,
  type ColorModel,
  type ColorPickerConfiguration as CoreColorPickerConfiguration,
  type ColorPickerControlledValues,
  type ColorPickerController as CoreColorPickerController,
  type ColorPickerControllerOptions as CoreColorPickerControllerOptions,
  type ColorPickerEvent,
  type ColorPickerState,
  type EditedColor,
} from '@sectile/core/color-picker'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { projectAccessibleLabel, projectFallback, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusedElementOf } from './internal/focus-loss.js'
import { HeldPointer } from './internal/held-pointer.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'
import { settleDraftOnBlur } from './text/draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'
import { DraftText } from './text/draft-text.js'
import { DraftValidity, type DraftMessageOptions } from './text/draft-validity.js'

export {
  formatColorValue, getColorAreaValue, getColorCoordinates, getColorPickerText, parseColorValue, setColorCoordinate,
} from '@sectile/core/color-picker'
export type {
  ColorAreaValue, ColorChannel, ColorCoordinate, ColorCoordinateEdit, ColorCoordinateValue, ColorFormat, ColorModel, ColorPickerControlledValues,
  ColorPickerEvent, ColorPickerPolicies, ColorPickerState, ColorSource, ColorValue, EditedColor,
} from '@sectile/core/color-picker'

/**
 * What an application can change while the color picker is in use. What it leaves out takes its default. The arrow keys
 * move a channel by the steps that are named here, and by those of a native range or number input otherwise.
 */
export interface ColorPickerConfiguration extends CoreColorPickerConfiguration {
  readonly label?: string
}

export interface ColorPickerControllerOptions
  extends ColorPickerConfiguration, Omit<CoreColorPickerControllerOptions, keyof CoreColorPickerConfiguration> {}

export interface ColorPickerController
  extends Omit<CoreColorPickerController<KeyboardInput>, 'configure'>,
  PageConfigured<ColorPickerConfiguration, ColorPickerControlledValues, RevisionSnapshot<ColorPickerState>> {}

export interface ColorPickerConnectionOptions extends DraftMessageOptions {
  readonly controller: ColorPickerController
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

export type ColorPickerOptions = ColorPickerControllerOptions & Omit<ColorPickerConnectionOptions, 'controller'>

export type ColorPickerValueChangeHandler = NonNullable<ColorPickerOptions['onValueChange']>
export type ColorPickerDraftChangeHandler = NonNullable<ColorPickerOptions['onDraftChange']>
export type ColorPickerFormatChangeHandler = NonNullable<ColorPickerOptions['onFormatChange']>
export type ColorPickerUpdateHandler = NonNullable<ColorPickerOptions['onUpdate']>

/**
 * What an element shows of the color and lets a person change. An area may have a surface that its two dimensions
 * stretch over, a thumb, and a range input for each dimension, which give it names, values and keys.
 */
export type ColorPickerPart = ColorPickerInputPart | ColorPickerShapePart

/** The parts that only an input can be. */
export type ColorPickerInputPart =
  | 'native-input' | 'text-input' | 'hue-slider' | 'alpha-slider' | 'area-saturation' | 'area-brightness'
  | ColorPickerChannelPart | ColorPickerCoordinatePart

/** The parts that any element can be. */
export type ColorPickerShapePart = 'swatch' | 'area' | 'area-surface' | 'area-thumb'

export interface ColorPickerChannelPart { readonly channel: ColorChannel }

export interface ColorPickerCoordinatePart {
  readonly format: ColorModel
  readonly coordinate: ColorCoordinate
  readonly control: 'number' | 'slider'
}

type ColorPickerAttributes = Readonly<Record<string, string | number | undefined>>
type FallbackName = 'role' | 'aria-label' | 'aria-valuetext' | 'aria-description'

export interface ColorPickerPartProjection {
  readonly attributes: ColorPickerAttributes
  /** What the element says while the application says nothing of its own. */
  readonly fallbacks: Readonly<Partial<Record<FallbackName, string>>>
  /** The value of an input. */
  readonly value?: string
  readonly style: Readonly<Record<`--${string}`, string>>
}

export interface ColorPickerConnection {
  getSnapshot(): RevisionSnapshot<ColorPickerState>
  /** The text that is being typed, or that of the color. */
  getText(): string
  getCSSColor(): string
  syncControlledValues(values: ColorPickerControlledValues): Result<RevisionSnapshot<ColorPickerState>>
  /** Puts other rules and names in the place of the old ones. A drag and a typed text go on while they are allowed. */
  configure(configuration: ColorPickerConfiguration, values?: ColorPickerControlledValues): Result<RevisionSnapshot<ColorPickerState>>
  /** Makes an element a part of the color picker, also one outside its root. */
  setPartAttributes(element: HTMLInputElement, part: ColorPickerInputPart): void
  setPartAttributes(element: HTMLElement, part: ColorPickerShapePart): void
  /** Lets go of a part that leaves the page. */
  releasePart(element: HTMLElement): void
  handleEvent(event: ColorPickerEvent): boolean
  /** Commits typed text and waits while the owner of a controlled color answers. False: the text is no color. */
  prepareSubmission(): DraftPreparation
  /** Moves the focus to the part that had it last, or to the first one that a person types or chooses a color in. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the elements. */
  refresh(): void
  disconnect(): void
}

export function createColorPickerController(options: ColorPickerControllerOptions): Result<ColorPickerController> {
  const page: PageConfiguration<ColorPickerConfiguration> = { current: options }
  const created = createCoreColorPickerController<KeyboardInput>(options, {
    toEvent: toColorPickerEvent, toEffect: (command) => command, unsupported: unsupportedKey,
  })
  return created.ok ? { ok: true, value: withPageConfiguration(created.value, page) } : created
}

/** Attributes the connection projects on the root, for server rendering and hydration. */
export function getColorPickerRootAttributes(controller: ColorPickerController): ColorPickerAttributes {
  const { state: { value, format, channel } } = controller.getSnapshot(), { disabled, readOnly } = controller.getInteraction()
  const { label } = controller.configuration
  return Object.freeze({
    role: 'group', ...(label === undefined ? {} : { 'aria-label': label }),
    'aria-disabled': disabled ? 'true' : undefined,
    'data-readonly': readOnly ? '' : undefined,
    'data-color': toCSS(value), 'data-format': format, 'data-channel': channel,
  })
}

/** What the connection projects on a part, for server rendering and hydration. */
export function getColorPickerPartProjection(controller: ColorPickerController, part: ColorPickerPart): ColorPickerPartProjection {
  const { state } = controller.getSnapshot(), { disabled, readOnly } = controller.getInteraction(), { allowAlpha = false } = controller.configuration
  const color = toCSS(state.value), area = unwrap(getColorAreaValue(state))
  const x = Math.round(area.x * 100), y = Math.round(area.y * 100), place = `${x}% saturation, ${y}% brightness`
  const interaction = { disabled: disabled ? '' : undefined, 'aria-readonly': readOnly ? 'true' : undefined }
  const alpha = allowAlpha ? interaction : { ...interaction, disabled: '' }
  const range = (max: number, flags: ColorPickerAttributes = interaction, step = 1) => ({ type: 'range', min: 0, max, step, ...flags })
  const show = (attributes: ColorPickerAttributes, rest: Omit<Partial<ColorPickerPartProjection>, 'attributes'> = {}): ColorPickerPartProjection =>
    Object.freeze({ attributes: Object.freeze(attributes), fallbacks: {}, style: {}, ...rest })
  if (typeof part === 'object') {
    if ('channel' in part) {
      const { channel } = part, value = String(state.value[channel])
      return show({ ...range(255, channel === 'alpha' ? alpha : interaction), 'data-channel': channel }, {
        fallbacks: { 'aria-label': `${channel} channel`, 'aria-valuetext': value }, value,
      })
    }
    const { format, coordinate, control } = part, entry = readCoordinate(state, part)
    if (entry === undefined) throw new TypeError(`The color model "${format}" has no coordinate "${coordinate}".`)
    return show({
      ...range(entry.max, coordinate === 'alpha' ? alpha : interaction, entry.step),
      ...(control === 'number' ? { type: 'number', readonly: readOnly ? '' : undefined } : {}),
      'data-format': format, 'data-coordinate': coordinate,
    }, {
      fallbacks: { 'aria-label': entry.label, 'aria-valuetext': `${entry.value}${entry.unit}` },
      value: String(entry.value), style: { '--sectile-color-coordinate-color': color },
    })
  }
  switch (part) {
    case 'native-input': return show({ type: 'color', ...interaction }, { value: unwrap(formatColorValue({ ...state.value, alpha: 255 })) })
    case 'text-input':
      return show({ type: 'text', inputmode: 'text', ...interaction, readonly: readOnly ? '' : undefined }, { value: getColorPickerText(state) })
    case 'hue-slider': {
      const hue = Math.round(area.hue)
      return show(range(360), { fallbacks: { 'aria-label': 'Hue', 'aria-valuetext': `${hue}°` }, value: String(hue) })
    }
    case 'alpha-slider': {
      const opacity = Math.round(area.alpha * 100)
      return show(range(100, alpha), {
        fallbacks: { 'aria-label': 'Alpha', 'aria-valuetext': `${opacity}%` }, value: String(opacity), style: { '--sectile-color-alpha': color },
      })
    }
    case 'area':
      return show({
        role: 'group', 'aria-disabled': disabled ? 'true' : undefined, 'data-readonly': readOnly ? '' : undefined,
      }, {
        fallbacks: { 'aria-label': 'Color saturation and brightness', 'aria-description': place },
        style: { '--sectile-color-area-hue': `hsl(${area.hue} 100% 50%)` },
      })
    case 'area-saturation': case 'area-brightness': {
      const horizontal = part === 'area-saturation'
      return show({ ...range(100), tabindex: horizontal ? 0 : -1, 'aria-orientation': horizontal ? 'horizontal' : 'vertical' }, {
        fallbacks: { 'aria-label': horizontal ? 'Saturation' : 'Brightness', 'aria-valuetext': place }, value: String(horizontal ? x : y),
      })
    }
    case 'area-surface': return show({})
    case 'area-thumb':
      return show({ 'aria-hidden': 'true', 'data-color': color }, {
        style: { '--sectile-color-area-x': `${area.x * 100}%`, '--sectile-color-area-y': `${(1 - area.y) * 100}%` },
      })
    case 'swatch':
      return show({ 'data-color': color }, { fallbacks: { role: 'img', 'aria-label': unwrap(formatColorValue(state.value, state.format)) } })
    default: throw new TypeError(`The color picker has no part "${String(part)}".`)
  }
}

/** Connects a color picker to its root. Its parts come with `setPartAttributes`. */
export function connectColorPicker(options: ColorPickerConnectionOptions): ColorPickerConnection {
  return new DOMColorPicker(options)
}

export function createColorPicker(options: ColorPickerOptions): FacadeConnection<ColorPickerConnection> {
  return unwrap(tryCreateColorPicker(options))
}

export function tryCreateColorPicker(options: ColorPickerOptions): Result<FacadeConnection<ColorPickerConnection>> {
  return createFacadeConnection(options, (connected: ColorPickerOptions): Result<ColorPickerConnection> => {
    const controller = createColorPickerController(connected)
    return controller.ok ? { ok: true, value: connectColorPicker({ ...connected, controller: controller.value }) } : controller
  })
}

/** The keys of the text. Those of the other parts depend on what they show. */
function toColorPickerEvent({ key, altKey, ctrlKey, metaKey }: KeyboardInput): ColorPickerEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  if (key === 'Enter') return 'commit'
  return key === 'Escape' ? 'cancel' : null
}

function toCSS(value: ColorPickerState['value']): string { return unwrap(formatColorValue(value, 'rgb')) }

function readCoordinate(color: EditedColor, { format, coordinate }: Pick<ColorCoordinateEdit, 'format' | 'coordinate'>) {
  return unwrap(getColorCoordinates(color, format)).find((entry) => entry.coordinate === coordinate)
}

/** Two objects that name the same part have the same key. */
function keyOf(part: ColorPickerPart): string {
  if (typeof part === 'string') return part
  return 'channel' in part ? part.channel : `${part.control} ${part.format} ${part.coordinate}`
}

/** The channel that the arrow keys of a part step through. */
function channelOf(part: ColorPickerPart): ColorChannel | null {
  if (typeof part === 'string') return part === 'alpha-slider' ? 'alpha' : null
  if ('channel' in part) return part.channel
  return part.format === 'rgb' || part.coordinate === 'alpha' ? part.coordinate as ColorChannel : null
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const ROLES: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const VALUE_TEXTS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
const DESCRIPTIONS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()

type AreaAxis = 'area-saturation' | 'area-brightness'
/** Where an arrow key goes in an area, which is the same for every reader because the colors are. */
const AREA_KEYS: ReadonlyMap<string, readonly [axis: AreaAxis, step: number]> = /* @__PURE__ */ new Map([
  ['ArrowLeft', ['area-saturation', -0.01]], ['ArrowRight', ['area-saturation', 0.01]],
  ['ArrowDown', ['area-brightness', -0.01]], ['ArrowUp', ['area-brightness', 0.01]],
])

interface ConnectedPart {
  readonly part: ColorPickerPart
  readonly key: string
  readonly text?: DraftText
  readonly validity?: DraftValidity
  readonly pointer?: HeldPointer<true>
}

class DOMColorPicker implements ColorPickerConnection {
  readonly #controller: ColorPickerController
  readonly #root: HTMLElement
  readonly #message: DraftMessageOptions['message']
  readonly #onUpdate: (() => void) | undefined
  readonly #listeners = new ConnectionListeners()
  readonly #parts = new Map<HTMLElement, ConnectedPart>()
  readonly #submission = bindDraftSubmission({
    inputs: () => [...this.#elements('text-input')] as HTMLInputElement[], settle: () => this.#settle(),
    committedText: () => unwrap(formatColorValue(this.getSnapshot().state.value)),
  })
  /** The inputs that a person has just changed, whose owner has yet to answer. */
  readonly #answering = new Set<HTMLElement>()
  /** What the state may say of a number that is being typed, without a change to its text. */
  readonly #typed = new Map<HTMLElement, readonly string[]>()
  #axis: AreaAxis = 'area-saturation'
  #current: HTMLElement | undefined
  #active = true

  public constructor({ controller, root, message, onUpdate }: ColorPickerConnectionOptions) {
    this.#controller = controller
    this.#root = root
    this.#message = message
    this.#onUpdate = onUpdate
    this.#project()
  }

  public getSnapshot(): RevisionSnapshot<ColorPickerState> { return this.#controller.getSnapshot() }
  public getText(): string { return getColorPickerText(this.getSnapshot().state) }
  public getCSSColor(): string { return toCSS(this.getSnapshot().state.value) }

  public syncControlledValues(values: ColorPickerControlledValues): Result<RevisionSnapshot<ColorPickerState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(
    configuration: ColorPickerConfiguration, values?: ColorPickerControlledValues,
  ): Result<RevisionSnapshot<ColorPickerState>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public setPartAttributes(element: HTMLElement, part: ColorPickerPart): void {
    if (!this.#active) return
    const key = keyOf(part)
    if (this.#parts.get(element)?.key !== key) {
      this.releasePart(element)
      this.#parts.set(element, { part, key, ...this.#connect(element, part) })
    }
    this.#projectPart(element)
    this.#projectRelated(key)
    if (focusedElementOf(element) === element) this.#enter(element)
  }

  public releasePart(element: HTMLElement): void {
    const held = this.#parts.get(element)
    if (held === undefined) return
    if (held.text !== undefined) this.#submission()
    this.#listeners.remove(element)
    this.#leave(element, held)
    this.#parts.delete(element)
    if (this.#current === element) this.#current = undefined
    this.#projectRelated(held.key)
  }

  public handleEvent(event: ColorPickerEvent): boolean {
    if (!this.#active) return false
    this.#answering.clear()
    return this.#act(() => this.#controller.handleEvent(event), event === 'commit').ok
  }

  public prepareSubmission(): DraftPreparation { return this.#submission.prepare() }

  public focusCurrent(options?: FocusOptions): void {
    if (!this.#active) return
    const [first] = [...this.#elements('text-input'), ...this.#elements('native-input')], [area] = this.#elements('area')
    if (this.#current === undefined && first === undefined && area !== undefined) this.#focusArea(area, this.#axis)
    else (this.#current ?? first)?.focus(options)
  }

  public refresh(): void {
    if (!this.#active) return
    this.#answering.clear()
    this.#typed.clear()
    for (const { text } of this.#parts.values()) text?.refresh()
    this.#project()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    this.#submission()
    this.#listeners.remove()
    projectAccessibleLabel(this.#root, LABELS, () => undefined)
    for (const [element, held] of this.#parts) this.#leave(element, held)
    this.#parts.clear()
    this.#current = undefined
  }

  /** Lets a part tell of what a person does with it. */
  #connect(element: HTMLElement, part: ColorPickerPart): Pick<ConnectedPart, 'text' | 'validity' | 'pointer'> {
    const listeners = this.#listeners, input = element as HTMLInputElement, channel = channelOf(part)
    const change = (toEvent: (value: number) => ColorPickerEvent): void => {
      listeners.add(element, 'input', () => { this.#send(element, toEvent(Number(input.value))) })
    }
    listeners.add(element, 'focus', () => { this.#enter(element) })
    if (channel !== null) listeners.add(element, 'keydown', (event) => { this.#stepChannel(event, element, channel) })
    if (typeof part === 'object') {
      if ('channel' in part) change((value) => ({ type: 'set-channel', channel: part.channel, value }))
      else if (part.control === 'slider') change((value) => ({ type: 'set-coordinate', format: part.format, coordinate: part.coordinate, value }))
      else this.#connectNumber(input, part)
      return {}
    }
    switch (part) {
      case 'native-input': listeners.add(element, 'input', () => { this.#send(element, { type: 'set-rgb', value: input.value }) }); break
      case 'hue-slider': change((value) => ({ type: 'set-hue', value })); break
      case 'alpha-slider': change((value) => ({ type: 'set-alpha', value: value / 100 })); break
      case 'area-saturation': change((value) => ({ type: 'set-area', x: value / 100, y: this.#area().y })); break
      case 'area-brightness': change((value) => ({ type: 'set-area', x: this.#area().x, y: value / 100 })); break
      case 'text-input': return this.#connectText(input)
      case 'area': return { pointer: this.#connectArea(element) }
      default: break
    }
    return {}
  }

  #connectText(input: HTMLInputElement): Required<Pick<ConnectedPart, 'text' | 'validity'>> {
    const listeners = this.#listeners, validity = new DraftValidity(input, { message: this.#message }, () => ({}))
    const text = new DraftText(listeners, input, {
      text: () => this.getText(),
      type: (typed) => {
        // A report is about the text that was refused, so it ends with the next change.
        this.#settleValidity()
        this.#publish(() => this.#controller.handleEvent({ type: 'input', text: typed }))
      },
    })
    listeners.add(input, 'keydown', (event) => {
      if (text.composing || !takesKey(event)) return
      const { key, altKey, ctrlKey, metaKey } = event
      if (usesKey(this.#act(() => this.#controller.handleKeyboardInput({ key, altKey, ctrlKey, metaKey }), true))) event.preventDefault()
    })
    listeners.add(input, 'blur', () => {
      if (!text.composing) settleDraftOnBlur(() => this.handleEvent('commit'), () => this.handleEvent('cancel'))
    })
    return { text, validity }
  }

  /** A number is not written over while it is being typed. An empty or half typed one changes nothing. */
  #connectNumber(input: HTMLInputElement, { format, coordinate }: ColorPickerCoordinatePart): void {
    this.#listeners.add(input, 'input', () => {
      const edit = { format, coordinate, value: input.value === '' ? Number.NaN : Number(input.value) }, { state } = this.getSnapshot()
      const edited = setColorCoordinate(state, edit), shown = [state, ...(edited.ok ? [edited.value] : [])]
      this.#typed.set(input, shown.map((color) => String(readCoordinate(color, edit)?.value)))
      if (edited.ok) this.#send(input, { type: 'set-coordinate', ...edit })
    })
    const settle = (): void => {
      if (this.#typed.delete(input)) this.#projectPart(input)
    }
    this.#listeners.add(input, 'change', settle)
    this.#listeners.add(input, 'blur', settle)
  }

  #connectArea(element: HTMLElement): HeldPointer<true> {
    this.#listeners.add(element, 'keydown', (event) => {
      const { key, altKey, ctrlKey, metaKey, target } = event, found = AREA_KEYS.get(key)
      if (found === undefined || !takesKey(event) || altKey || ctrlKey || metaKey || this.#controller.getInteraction().disabled) return
      const [axis, step] = found, { x, y } = this.#area(), horizontal = axis === 'area-saturation'
      if (target !== element && !this.#axesOf(element).includes(target as HTMLElement)) return
      event.preventDefault()
      this.#move(horizontal ? x + step : x, horizontal ? y : y + step)
      this.#focusArea(element, axis)
    })
    return new HeldPointer(this.#listeners, element, {
      take: (event) => this.#isEditable() && this.#readPlace(element, event) !== null ? true : null,
      press: () => { this.#focusArea(element, this.#axis) },
      move: (_held, event) => {
        const place = this.#readPlace(element, event)
        if (place !== null) this.#move(...place)
      },
      accepts: () => this.#isEditable(),
    })
  }

  /** Where a pointer is on the surface of an area, or null for a surface that takes no room. */
  #readPlace(area: HTMLElement, { clientX, clientY }: PointerEvent): readonly [x: number, y: number] | null {
    const surface = this.#elements('area-surface').find((element) => area.contains(element)) ?? area
    const { left, top, width, height } = surface.getBoundingClientRect()
    return width > 0 && height > 0 ? [(clientX - left) / width, 1 - (clientY - top) / height] : null
  }

  #move(x: number, y: number): void {
    const limit = (value: number): number => Math.min(1, Math.max(0, value))
    this.#act(() => this.#controller.handleEvent({ type: 'set-area', x: limit(x), y: limit(y) }))
  }

  /** Moves the focus to the input of one dimension, or to the area itself while it has none. */
  #focusArea(area: HTMLElement, axis: AreaAxis): void {
    const axes = this.#axesOf(area), next = axes.find((element) => this.#parts.get(element)?.key === axis) ?? axes[0] ?? area
    if (this.#active && focusedElementOf(area) !== next) next.focus({ preventScroll: true })
  }

  #axesOf(area: HTMLElement): readonly HTMLElement[] {
    return [...this.#elements('area-saturation'), ...this.#elements('area-brightness')].filter((element) => area.contains(element))
  }

  /** Steps through a channel as far as the application says. Without a word from it, the native input steps by itself. */
  #stepChannel(event: KeyboardEvent, element: HTMLElement, channel: ColorChannel): void {
    const { channelStep, alphaStep } = this.#controller.configuration, { key, altKey, ctrlKey, metaKey } = event
    if ((channel === 'alpha' ? alphaStep : channelStep) === undefined || !takesKey(event) || altKey || ctrlKey || metaKey) return
    const range = (element as HTMLInputElement).type === 'range', direction = range && getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr'
    const arrow = range ? horizontalArrow(key, direction) : null
    const step = key === 'ArrowUp' || arrow === 'next' ? 'increment' : key === 'ArrowDown' || arrow === 'previous' ? 'decrement' : null
    if (step === null) return
    event.preventDefault()
    this.#typed.delete(element)
    this.#enter(element)
    this.#send(element, step)
  }

  /** Notes where the person is. */
  #enter(element: HTMLElement): void {
    const held = this.#parts.get(element)
    if (held === undefined) return
    const { part } = held, channel = channelOf(part)
    this.#current = element
    if (part === 'area-saturation' || part === 'area-brightness') {
      this.#axis = part
      this.#projectRelated(part)
    }
    if (channel !== null && channel !== this.getSnapshot().state.channel) {
      this.#act(() => this.#controller.handleEvent({ type: 'focus-channel', channel }))
    }
  }

  /** Tells of a change that a person made to a native input, which shows it until the owner has answered. */
  #send(element: HTMLElement, event: ColorPickerEvent): void {
    this.#answering.add(element)
    try { this.#act(() => this.#controller.handleEvent(event)) }
    finally {
      // An owner renders in a microtask that was asked for before this one.
      queueMicrotask(() => {
        this.#answering.delete(element)
        this.#projectPart(element)
      })
    }
  }

  /** Handles what is no typed text. It ends the wait for an answer to one, so the field shows at once what became of it. */
  #act(step: () => RevisionResult<ColorPickerState, never>, commits = false): RevisionResult<ColorPickerState, never> {
    for (const { text } of this.#parts.values()) text?.settle()
    const result = this.#publish(step)
    if (result.ok) this.#settleValidity()
    else if (commits && result.error.code === 'color-text-invalid') for (const { validity } of this.#parts.values()) validity?.report(result)
    return result
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    try { return step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.#project()
        this.#onUpdate?.()
      }
    }
  }

  #settle(): DraftSettlement {
    const { state } = this.getSnapshot()
    if (state.draft === null) return 'settled'
    // A composing field has no settled text to submit.
    for (const { text } of this.#parts.values()) if (text?.composing === true) return 'refused'
    const typed = applyColorPickerEvent(state, 'commit', this.#controller.configuration)
    if (!this.handleEvent('commit') || !typed.ok) return 'refused'
    const { value, draft } = this.getSnapshot().state, color = toCSS(typed.value.state.value)
    // The owner of the text may still show it, which says nothing about a color that stays the same.
    return toCSS(value) === color && (draft === null || color === toCSS(state.value)) ? 'settled' : 'unanswered'
  }

  #settleValidity(): void { for (const { validity } of this.#parts.values()) validity?.settle() }

  #area() { return unwrap(getColorAreaValue(this.getSnapshot().state)) }

  #elements(part: Extract<ColorPickerPart, string>): readonly HTMLElement[] {
    return [...this.#parts].flatMap(([element, { key }]) => key === part ? [element] : [])
  }

  #isEditable(): boolean {
    const { disabled, readOnly } = this.#controller.getInteraction()
    return !disabled && !readOnly
  }

  #project(): void {
    const { 'aria-label': label, ...attributes } = getColorPickerRootAttributes(this.#controller), editable = this.#isEditable()
    writeAttributes(this.#root, attributes)
    projectAccessibleLabel(this.#root, LABELS, () => label as string | undefined)
    for (const [element, { pointer }] of this.#parts) {
      this.#projectPart(element)
      if (!editable) pointer?.end()
    }
    if (this.getSnapshot().state.draft === null) this.#settleValidity()
    this.#projectRelated('text-input')
  }

  /** Shows what depends on the other parts that are there. */
  #projectRelated(key: string): void {
    if (!this.#active) return
    if (key === 'text-input') this.#submission((this.#elements(key)[0] as HTMLInputElement | undefined)?.form ?? null)
    if (!key.startsWith('area')) return
    for (const area of this.#elements('area')) {
      const axes = this.#axesOf(area), current = axes.find((element) => this.#parts.get(element)?.key === this.#axis) ?? axes[0]
      for (const element of axes) element.tabIndex = element === current ? 0 : -1
      if (current !== undefined) area.removeAttribute('tabindex')
      else area.tabIndex = this.#controller.getInteraction().disabled ? -1 : 0
    }
  }

  #projectPart(element: HTMLElement): void {
    const held = this.#parts.get(element)
    if (held === undefined || !this.#active) return
    const { part, key, text } = held, { attributes, fallbacks, value, style } = getColorPickerPartProjection(this.#controller, part)
    writeAttributes(element, attributes)
    projectFallbacks(element, key === 'swatch' ? getSwatchFallbacks(element, fallbacks) : fallbacks)
    for (const [name, next] of Object.entries(style)) element.style.setProperty(name, next)
    if (key === 'area') this.#projectRelated(key)
    if (text !== undefined) text.project()
    else if (value !== undefined && !this.#answering.has(element)) this.#projectValue(element as HTMLInputElement, value)
  }

  #projectValue(input: HTMLInputElement, value: string): void {
    if (this.#typed.get(input)?.includes(value) === true) return
    this.#typed.delete(input)
    if (input.value !== value) input.value = value
  }

  #leave(element: HTMLElement, { text, validity, pointer }: ConnectedPart): void {
    text?.disconnect()
    validity?.settle()
    pointer?.disconnect()
    this.#typed.delete(element)
    this.#answering.delete(element)
    projectFallbacks(element, {})
  }
}

function projectFallbacks(element: HTMLElement, fallbacks: ColorPickerPartProjection['fallbacks']): void {
  projectAccessibleLabel(element, LABELS, () => fallbacks['aria-label'])
  projectFallback(element, 'role', ROLES, () => fallbacks.role)
  projectFallback(element, 'aria-valuetext', VALUE_TEXTS, () => fallbacks['aria-valuetext'])
  projectFallback(element, 'aria-description', DESCRIPTIONS, () => fallbacks['aria-description'])
}

/** A swatch that is nothing but a sample is an image of its color. One with a content or a meaning of its own speaks for itself. */
function getSwatchFallbacks(element: HTMLElement, fallbacks: ColorPickerPartProjection['fallbacks']): ColorPickerPartProjection['fallbacks'] {
  if (element.getAttribute('aria-hidden') === 'true' || element.hasAttribute('hidden')) return {}
  const { tagName } = element, role = element.getAttribute('role'), generated = role === null || role === ROLES.get(element)
  if (tagName === 'IMG' ? (role === null || role === 'img') && !element.hasAttribute('alt') : role === 'img' && !generated) {
    return { 'aria-label': fallbacks['aria-label'] as string }
  }
  const plain = generated && (tagName === 'SPAN' || tagName === 'DIV') && element.childElementCount === 0 && !element.textContent?.trim()
  return plain ? fallbacks : {}
}
