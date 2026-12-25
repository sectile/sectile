import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createPinInputController as createCorePinInputController,
  type PinInputCommand,
  type PinInputConfiguration as CorePinInputConfiguration,
  type PinInputControlledValues,
  type PinInputController as CorePinInputController,
  type PinInputControllerOptions as CorePinInputControllerOptions,
  type PinInputEvent,
  type PinInputState,
} from '@sectile/core/pin-input'
import { unwrap } from '@sectile/core/result'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { projectAccessibleLabel, writeAttributes } from './interaction/interaction.attributes.js'
import { horizontalArrow, takesKey, unsupportedKey, usesKey, type KeyboardInput } from './interaction/keyboard.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import { focusedElementOf, holdsFocus, leavesRoot, watchFocusTurn } from './internal/focus-loss.js'
import { withPageConfiguration, type PageConfiguration, type PageConfigured } from './internal/page-configuration.js'

export type { PinInputControlledValues, PinInputEvent, PinInputPolicies, PinInputState } from '@sectile/core/pin-input'

/** What an application can change while the code is being typed. What it leaves out takes its default. */
export interface PinInputConfiguration extends CorePinInputConfiguration {
  /** The name of the code, which the cells take theirs from. */
  readonly label?: string
}

export interface PinInputControllerOptions
  extends PinInputConfiguration, Omit<CorePinInputControllerOptions, keyof CorePinInputConfiguration> {}

export interface PinInputController
  extends Omit<CorePinInputController<KeyboardInput, PinInputEffect>, 'configure'>,
  PageConfigured<PinInputConfiguration, PinInputControlledValues, RevisionSnapshot<PinInputState>> {}

export interface PinInputConnectionOptions {
  readonly controller: PinInputController
  readonly root: HTMLElement
  readonly onUpdate?: () => void
}

/** The code has as many characters as there are inputs. */
export interface PinInputOptions extends Omit<PinInputControllerOptions, 'length'>, Omit<PinInputConnectionOptions, 'controller'> {
  readonly inputs: readonly HTMLInputElement[]
}

export type PinInputValueChangeHandler = NonNullable<PinInputOptions['onValueChange']>
export type PinInputCompleteHandler = NonNullable<PinInputOptions['onComplete']>
export type PinInputUpdateHandler = NonNullable<PinInputOptions['onUpdate']>
export type PinInputEffect = PinInputCommand

export interface PinInputConnection {
  getSnapshot(): RevisionSnapshot<PinInputState>
  syncControlledValues(values: PinInputControlledValues): Result<RevisionSnapshot<PinInputState>>
  /** Puts another count of cells, other rules and names in the place of the old ones. The person keeps the place. */
  configure(configuration: PinInputConfiguration, values?: PinInputControlledValues): Result<RevisionSnapshot<PinInputState>>
  /** Shows the cell `index` in an input, which has to be inside the root. */
  setInputAttributes(element: HTMLInputElement, index: number): void
  /** Lets go of an input that leaves the page. */
  releaseInput(element: HTMLInputElement, index: number): void
  handleEvent(event: PinInputEvent): boolean
  /** Moves the focus to the cell that the person is in. */
  focusCurrent(options?: FocusOptions): void
  /** Shows the state again after something else wrote to the elements. */
  refresh(): void
  disconnect(): void
}

type PinInputAttributes = Readonly<Record<string, string | number | undefined>>

export function createPinInputController(options: PinInputControllerOptions): Result<PinInputController> {
  const page: PageConfiguration<PinInputConfiguration> = { current: options }
  let controller: PinInputController | undefined
  const created = createCorePinInputController<KeyboardInput, PinInputEffect>(options, {
    toEvent: toPinInputEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    // The focus moves before the application hears of the change, which may send it somewhere else.
    publishEffect: ({ type }) => { if (type === 'focus-cell' && controller !== undefined) FOLLOWERS.get(controller)?.() },
  })
  if (!created.ok) return created
  controller = withPageConfiguration(created.value, page)
  return { ok: true, value: controller }
}

/**
 * Attributes the connection projects on the root, for server rendering and hydration. A code runs from left to right on
 * every page, so its cells and the arrow keys do too.
 */
export function getPinInputRootAttributes(controller: PinInputController): PinInputAttributes {
  const { label } = controller.configuration
  return Object.freeze({
    role: 'group', dir: 'ltr', ...(label === undefined ? {} : { 'aria-label': label }),
    'aria-disabled': controller.getInteraction().disabled ? 'true' : undefined,
  })
}

/**
 * Attributes the connection projects on one cell. Only the current one is a Tab stop. The first one takes a whole code
 * that the browser fills in, and one that is typed in front of its character has room for both.
 */
export function getPinInputInputAttributes(controller: PinInputController, index: number): PinInputAttributes {
  const { values, current, inserting } = controller.getSnapshot().state, isCurrent = index === current
  return Object.freeze({ tabindex: isCurrent ? 0 : -1, maxlength: index === 0 ? values.length : isCurrent && inserting ? 2 : 1 })
}

/** Connects a pin input to its root. Its cells come with `setInputAttributes`. */
export function connectPinInput(options: PinInputConnectionOptions): PinInputConnection {
  return new DOMPinInput(options)
}

export function createPinInput(options: PinInputOptions): FacadeConnection<PinInputConnection> {
  return unwrap(tryCreatePinInput(options))
}

export function tryCreatePinInput(options: PinInputOptions): Result<FacadeConnection<PinInputConnection>> {
  return createFacadeConnection(options, (connected: PinInputOptions): Result<PinInputConnection> => {
    const controller = createPinInputController({ ...connected, length: connected.inputs.length })
    if (!controller.ok) return controller
    const connection = connectPinInput({ ...connected, controller: controller.value })
    connected.inputs.forEach((input, index) => { connection.setInputAttributes(input, index) })
    return { ok: true, value: connection }
  })
}

function toPinInputEvent({ key, altKey, ctrlKey, metaKey }: KeyboardInput): PinInputEvent | null {
  if (altKey === true || ctrlKey === true || metaKey === true) return null
  if (key === 'Backspace') return 'backspace'
  return key === 'Delete' ? 'delete' : horizontalArrow(key)
}

const LABELS: WeakMap<HTMLElement, string> = /* @__PURE__ */ new WeakMap()
/** What takes the focus to the current cell of a controller, while its elements are on the page. */
const FOLLOWERS: WeakMap<PinInputController, () => void> = /* @__PURE__ */ new WeakMap()

class DOMPinInput implements PinInputConnection {
  readonly #controller: PinInputController
  readonly #root: HTMLElement
  readonly #onUpdate: (() => void) | undefined
  readonly #cells = new Map<HTMLInputElement, number>()
  readonly #listeners = new ConnectionListeners()
  /**
   * What a script, such as a password manager, wrote into cells after the first empty one. It stays there, unreported,
   * until the cells before it are filled, whatever the order in which the script fills them.
   */
  readonly #waiting = new Map<number, string>()
  /** The text that each cell and the state last agreed on. Another one in the cell has yet to be read. */
  readonly #heard = new Map<HTMLInputElement, string>()
  /** The cell whose text belongs to an input method now. */
  #composing: HTMLInputElement | undefined
  #active = true

  public constructor({ controller, root, onUpdate }: PinInputConnectionOptions) {
    this.#controller = controller
    this.#root = root
    this.#onUpdate = onUpdate
    this.#listeners.add(root, 'keydown', this.#keydown)
    this.#listeners.add(root, 'beforeinput', this.#beforeInput)
    this.#listeners.add(root, 'input', (event) => {
      if (this.#composing === undefined && (event as InputEvent).isComposing !== true) this.#read(event)
    })
    this.#listeners.add(root, 'paste', this.#paste)
    this.#listeners.add(root, 'compositionstart', ({ target }) => {
      if (this.#cells.has(target as HTMLInputElement)) this.#composing = target as HTMLInputElement
    })
    this.#listeners.add(root, 'compositionend', (event) => {
      if (this.#composing === undefined) return
      this.#composing = undefined
      this.#read(event)
    })
    this.#listeners.add(root, 'mousedown', this.#press)
    // The browser put its caret where the press was.
    this.#listeners.add(root, 'click', () => { this.#showPlace() })
    this.#listeners.add(root, 'focusin', ({ target }) => {
      const index = this.#cellOf(target)
      if (index === undefined) return
      this.#enter(index)
      this.#showPlace()
    })
    this.#listeners.add(root, 'focusout', (event) => {
      if (this.#waiting.size === 0 || !leavesRoot(root, event)) return
      // A script may take the focus out of a cell just before it gives it back.
      queueMicrotask(() => { if (this.#active && !holdsFocus(root)) this.#dropWaiting() })
    })
    FOLLOWERS.set(controller, this.#follow)
    this.#project()
  }

  public getSnapshot(): RevisionSnapshot<PinInputState> { return this.#controller.getSnapshot() }

  public syncControlledValues(values: PinInputControlledValues): Result<RevisionSnapshot<PinInputState>> {
    return this.#publish(() => this.#controller.syncControlledValues(values))
  }

  public configure(configuration: PinInputConfiguration, values?: PinInputControlledValues): Result<RevisionSnapshot<PinInputState>> {
    return this.#publish(() => this.#controller.configure(configuration, values))
  }

  public setInputAttributes(element: HTMLInputElement, index: number): void {
    if (!this.#active) return
    this.#cells.set(element, index)
    this.#heard.set(element, element.value)
    this.#projectCell(element, index)
    this.#show()
    if (this.#cellOf(focusedElementOf(element)) === index) this.#enter(index)
  }

  public releaseInput(element: HTMLInputElement, index: number): void {
    if (this.#cells.get(element) !== index) return
    this.#cells.delete(element)
    this.#heard.delete(element)
    if (this.#composing === element) this.#composing = undefined
  }

  /** An application that sends an event brings the person to the cell where it leads. */
  public handleEvent(event: PinInputEvent): boolean {
    if (!this.#active) return false
    const mayFocus = watchFocusTurn(this.#root), result = this.#send(event)
    if (result.ok && result.commands.some(({ type }) => type === 'focus-cell') && !holdsFocus(this.#root) && mayFocus()) this.focusCurrent()
    return result.ok
  }

  public focusCurrent(options?: FocusOptions): void {
    if (!this.#active) return
    const { current } = this.getSnapshot().state
    for (const [element, index] of this.#cells) if (index === current) { element.focus(options); return }
  }

  public refresh(): void {
    if (!this.#active) return
    for (const element of this.#cells.keys()) this.#heard.set(element, element.value)
    this.#project()
  }

  public disconnect(): void {
    if (!this.#active) return
    this.#active = false
    if (FOLLOWERS.get(this.#controller) === this.#follow) FOLLOWERS.delete(this.#controller)
    this.#listeners.remove()
    for (const element of [this.#root, ...this.#cells.keys()]) projectAccessibleLabel(element, LABELS, () => undefined)
    this.#cells.clear()
    this.#heard.clear()
    this.#waiting.clear()
    this.#composing = undefined
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    if (this.#composing !== undefined || !takesKey(event) || !this.#visit(event)) return
    const { key, altKey, ctrlKey, metaKey } = event
    if (usesKey(this.#publish(() => this.#controller.handleKeyboardInput({ key, altKey, ctrlKey, metaKey })))) event.preventDefault()
  }

  /**
   * A filled cell has no room for a typed character, and a phone may tell of a removal only here. Whatever cannot be
   * stopped is read from the cell afterwards.
   */
  readonly #beforeInput = (event: InputEvent): void => {
    if (!event.cancelable || event.defaultPrevented || event.isComposing || this.#composing !== undefined) return
    const { inputType, data } = event
    const named: PinInputEvent | null = inputType === 'deleteContentBackward' ? 'backspace'
      : inputType === 'deleteContentForward' ? 'delete'
        : inputType === 'insertText' && data ? { type: 'input', value: data } : null
    if (named === null || !this.#visit(event)) return
    event.preventDefault()
    this.#send(named)
  }

  readonly #paste = (event: ClipboardEvent): void => {
    const value = event.clipboardData?.getData('text')
    if (!value || event.defaultPrevented || !this.#visit(event)) return
    event.preventDefault()
    this.#send({ type: 'input', value })
  }

  /** A press on a cell that nothing can be typed in yet leads to the first empty one, before any cell takes the focus. */
  readonly #press = (event: MouseEvent): void => {
    const index = this.#cellOf(event.target)
    if (index === undefined || event.button !== 0 || event.defaultPrevented || this.#controller.getInteraction().disabled) return
    if (event.isTrusted) this.#dropWaiting()
    const end = this.#end()
    if (index <= end) return
    event.preventDefault()
    for (const [element, cell] of this.#cells) if (cell === end) element.focus()
  }

  /** The cell that an element shows, unless the code has none for it. */
  #cellOf(element: unknown): number | undefined {
    const index = this.#cells.get(element as HTMLInputElement)
    return index !== undefined && index in this.getSnapshot().state.values ? index : undefined
  }

  /** Whether an event is meant for a cell. The person is in that cell from then on. */
  #visit(event: Event): boolean {
    const index = this.#cellOf(event.target)
    if (index === undefined) return false
    if (event.isTrusted) this.#dropWaiting()
    this.#enter(index)
    return true
  }

  #enter(index: number): void {
    if (index !== this.getSnapshot().state.current) this.#send({ type: 'focus', index })
  }

  /** Takes what the browser, an input method or a script left in a cell. */
  #read(event: Event): void {
    const element = event.target as HTMLInputElement, index = this.#cellOf(element)
    if (index === undefined) return
    const { values } = this.getSnapshot().state, held = values[index] as string, text = element.value
    this.#heard.set(element, text)
    if (text === held || text === this.#waiting.get(index)) return
    const { disabled, readOnly } = this.#controller.getInteraction()
    if (!event.isTrusted && !disabled && !readOnly && index > this.#end() && Array.from(text).length === 1) {
      this.#waiting.set(index, text)
      return
    }
    this.#visit(event)
    this.#send(text === '' ? 'delete' : { type: 'input', value: addedText(text, held, values.length) })
    // A refused text leaves the cell again.
    if (this.#active) this.#show()
  }

  #send(event: PinInputEvent): RevisionResult<PinInputState, PinInputEffect> {
    return this.#publish(() => this.#controller.handleEvent(event))
  }

  /** Goes along to the current cell, unless the person is elsewhere, or an input method has their cell. */
  readonly #follow = (): void => {
    if (this.#composing === undefined && this.#cells.has(focusedElementOf(this.#root) as HTMLInputElement)) this.focusCurrent()
  }

  /** Shows what a step changed, also when a callback of the application failed in it. */
  #publish<Outcome>(step: () => Outcome): Outcome {
    const before = this.getSnapshot()
    let outcome: Outcome
    try { outcome = step() }
    finally {
      if (this.#active && this.getSnapshot() !== before) {
        this.#project()
        this.#onUpdate?.()
      }
    }
    this.#fill()
    return outcome
  }

  /** Takes the character that waited for the cells before it. */
  #fill(): void {
    const index = this.#end(), value = this.#waiting.get(index)
    if (value === undefined) return
    this.#waiting.delete(index)
    this.#enter(index)
    this.#send({ type: 'input', value })
    if (this.#active) this.#show()
  }

  #dropWaiting(): void {
    if (this.#waiting.size === 0) return
    this.#waiting.clear()
    this.#show()
  }

  /** The first empty cell, or the count of cells of a full code. */
  #end(): number {
    const { values } = this.getSnapshot().state, end = values.indexOf('')
    return end < 0 ? values.length : end
  }

  #project(): void {
    const { 'aria-label': label, ...attributes } = getPinInputRootAttributes(this.#controller)
    writeAttributes(this.#root, attributes)
    projectAccessibleLabel(this.#root, LABELS, () => label as string | undefined)
    for (const [element, index] of this.#cells) this.#projectCell(element, index)
    this.#show()
  }

  #projectCell(element: HTMLInputElement, index: number): void {
    const { configuration: { label = 'PIN' } } = this.#controller, { disabled, readOnly } = this.#controller.getInteraction()
    const { values } = this.getSnapshot().state
    const { tabindex, ...attributes } = getPinInputInputAttributes(this.#controller, index)
    writeAttributes(element, attributes)
    element.tabIndex = tabindex as number
    if (!element.hasAttribute('inputmode')) element.setAttribute('inputmode', 'numeric')
    // An input that the code has no place for rests until the code is longer or the input leaves the page.
    element.disabled = disabled || !(index in values)
    element.readOnly = readOnly
    projectAccessibleLabel(element, LABELS, () => index in values ? `${label} digit ${index + 1} of ${values.length}` : undefined)
  }

  #show(): void {
    const { values } = this.getSnapshot().state
    for (const [element, index] of this.#cells) {
      if (element === this.#composing) continue
      const waiting = this.#waiting.get(index)
      // A form that is reset empties its inputs, and then nothing waits in them any more.
      if (waiting !== undefined && (values[index] !== '' || element.value !== waiting)) this.#waiting.delete(index)
      const value = values[index] || this.#waiting.get(index) || '', heard = this.#heard.get(element)
      // An application that renders in its own listener gets here before the text was read, which its answer replaces.
      if (element.value !== heard && value === heard) continue
      if (element.value !== value) element.value = value
      this.#heard.set(element, value)
    }
    this.#showPlace()
  }

  /** Shows what a typed character does: it takes the place of the selected one, or goes in front of the one at the caret. */
  #showPlace(): void {
    const { current, inserting } = this.getSnapshot().state, focused = focusedElementOf(this.#root) as HTMLInputElement
    if (focused === this.#composing || this.#cells.get(focused) !== current || focused.value === '') return
    focused.setSelectionRange(0, inserting ? 0 : focused.value.length)
  }
}

/** What was typed beside the character of a cell. A text that fills the whole code is new altogether. */
function addedText(text: string, held: string, length: number): string {
  if (held === '' || Array.from(text).length >= length) return text
  if (text.startsWith(held)) return text.slice(held.length)
  return text.endsWith(held) ? text.slice(0, -held.length) : text
}
