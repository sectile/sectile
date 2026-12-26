import { attemptAll, ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap, failResult, okResult } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import type { InteractionStateInput } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import {
  createTextController as createCoreTextController,
  createTextEditingState,
  normalizeTextEditingState,
  remapTextState,
  type TextController as CoreTextController,
  type TextControlledValues,
  type TextControllerOptions,
  type TextEditingState,
  type TextEvent,
} from '@sectile/core/text'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { unsupportedKey } from './interaction/keyboard.js'
import { toHeldText, withNativeSelection } from './text/controlled-input.js'
import { DOMTextElementBinding } from './text/element-binding.js'
import type { TextElement } from './text/text.contracts.js'

export type { TextControlledValues, TextControllerOptions, TextEvent, TextValueChangeDetails } from '@sectile/core/text'
export type { TextElement } from './text/text.contracts.js'
export { prepareInputs, type DraftPreparation, type DraftReadiness } from './text/draft-submission.js'
export { observeTextInk, type TextInkMetrics, type TextInkConnection } from './text/metrics.js'
export {
  composeSchemeURL,
  connectTextValidity,
  stripScheme,
  type TextFieldIssue,
  type TextIssueChangeHandler,
  type TextIssueDetails,
  type TextValidityConfiguration,
  type TextValidityConnection,
  type TextValidityOptions,
} from './text/validity.js'

export type TextState = TextEditingState

/**
 * The state for a text that an owner gives, with the caret at its end. Half of a character, which no state holds,
 * becomes the character that a form sends for it. An `element` decides on what it can hold: a textarea ends its lines
 * with a line feed, an input has one line, and an address has no space around it. `current` is the state that it shows
 * until now: a caret in use keeps its place in it.
 */
export function createTextState(text = '', element?: TextElement | null, current?: TextState): TextState {
  const held = toHeldText(text.replace(/[\ud800-\udfff]/gu, '\ufffd'), element)
  if (current?.snapshot.text === held) return current
  return current !== undefined && element?.matches?.(':focus') === true
    ? remapTextState(withNativeSelection(current, element), held)
    : createTextEditingState(held, { anchorCodeUnitOffset: held.length, focusCodeUnitOffset: held.length })
}

export type TextControllerValueChangeHandler = NonNullable<TextControllerOptions['onValueChange']>

/** The text of a field without its element. The browser itself writes what a key types, so no key means anything here. */
export type TextController = Omit<CoreTextController<never>, 'handleKeyboardInput'>

export interface TextTransitionDetails {
  readonly event: TextEvent
  readonly result: RevisionResult<TextState, never>
}

export interface TextConnectionOptions {
  readonly controller: TextController
  readonly element: TextElement
  readonly onTransition?: (details: TextTransitionDetails) => void
  readonly onUpdate?: () => void
}

export type TextConnectionTransitionHandler = NonNullable<TextConnectionOptions['onTransition']>
export type TextConnectionUpdateHandler = NonNullable<TextConnectionOptions['onUpdate']>

/** Shows a text in an element. Its state counts in the text as the element holds it, see `createTextState`. */
export interface TextConnection {
  getSnapshot(): RevisionSnapshot<TextState>
  getValue(): string
  /** Answers what the owner was asked for. The element then shows the text of the owner, also when that is the one before. */
  syncControlledValues(values: TextControlledValues): Result<RevisionSnapshot<TextState>>
  /** Says anew whether a person may edit the text. What an input method composes settles in one that can no longer be edited. */
  configure(configuration: InteractionStateInput, values?: TextControlledValues): Result<RevisionSnapshot<TextState>>
  /** Edits the text as a person would. False when the element could not hold the new text exactly as it is. */
  handleEvent(event: TextEvent): boolean
  /** Writes the element again, after something else wrote to it. */
  render(): void
  disconnect(): void
}

export type TextOptions = TextControllerOptions & Omit<TextConnectionOptions, 'controller'>

export interface ClipboardWriteOptions {
  readonly document: Document
  readonly text: string
}
export type ClipboardWriteErrorCode = 'dom.clipboard-invalid' | 'dom.clipboard-unavailable' | 'dom.clipboard-write-failed'

function clipboardWriteCompleted(): Result<void, ClipboardWriteErrorCode> { return okResult<void, ClipboardWriteErrorCode>(undefined) }
function clipboardWriteFailed(): Result<void, ClipboardWriteErrorCode> {
  return failResult('resource-rejection', 'dom.clipboard-write-failed', 'The native clipboard write did not complete')
}

/** Invoke from the activating handler; fulfillment alone confirms the native write. */
export function writeClipboardText(options: ClipboardWriteOptions): Promise<Result<void, ClipboardWriteErrorCode>> {
  let document: Document, text: string
  try {
    if (!options || typeof options !== 'object') throw new TypeError()
    document = options.document; text = options.text
    if (!document || document.nodeType !== 9 || typeof text !== 'string') throw new TypeError()
  } catch {
    return Promise.resolve(failResult('construction', 'dom.clipboard-invalid', 'Clipboard writing requires a document and plain text'))
  }
  try {
    const view = document.defaultView
    if (!view || view.closed || view.document !== document || view.isSecureContext !== true) {
      return Promise.resolve(failResult('construction', 'dom.clipboard-unavailable', 'Clipboard writing requires an active secure document'))
    }
    const clipboard = view.navigator.clipboard, write = clipboard?.writeText
    if (typeof write !== 'function') {
      return Promise.resolve(failResult('construction', 'dom.clipboard-unavailable', 'Native clipboard writing is unavailable'))
    }
    // Keep the call in this stack; settlement callbacks retain no host or text.
    return write.call(clipboard, text).then(clipboardWriteCompleted, clipboardWriteFailed)
  } catch {
    return Promise.resolve(clipboardWriteFailed())
  }
}

export function createTextController(options: TextControllerOptions = {}): Result<TextController> {
  return createCoreTextController<never>(options, {
    toEvent: () => null, toEffect: (command) => command, unsupported: unsupportedKey,
  })
}

export function createText(options: TextOptions): FacadeConnection<TextConnection> {
  return unwrap(tryCreateText(options))
}

export function tryCreateText(options: TextOptions): Result<FacadeConnection<TextConnection>> {
  return createFacadeConnection(options, tryCreateTextConnection)
}

function tryCreateTextConnection(options: TextOptions): Result<TextConnection> {
  // The controller outlives a disconnected connection, and must not hold its element.
  const { element: _element, onTransition: _onTransition, onUpdate: _onUpdate, ...controllerOptions } = options
  const controller = createTextController(controllerOptions)
  return controller.ok ? okResult(connectText({ ...options, controller: controller.value })) : controller
}

/** Connects a text to its element. The controller stays with whoever made it. */
export function connectText(options: TextConnectionOptions): TextConnection {
  return new DOMTextConnection(options)
}

/** The state of an owner as the element holds its text. One that is no state goes on as it is, for Core to refuse. */
function holdTextState(given: TextState, element: TextElement): TextState {
  const checked = normalizeTextEditingState(given)
  if (!checked.ok) return given
  const { text } = checked.value.snapshot, held = toHeldText(text, element)
  return held === text ? checked.value : remapTextState(checked.value, held)
}

class DOMTextConnection implements TextConnection {
  readonly #controller: TextController
  readonly #element: TextElement
  readonly #onTransition: ((details: TextTransitionDetails) => void) | undefined
  readonly #binding: DOMTextElementBinding
  readonly #view: ControllerView
  /** The state that the element shows. */
  #shown: TextState
  /** Whether the next new state is what the element already shows, because a person wrote it there. */
  #written = false
  #active = true

  public constructor({ controller, element, onTransition, onUpdate }: TextConnectionOptions) {
    this.#controller = controller
    this.#element = element
    this.#onTransition = onTransition
    const { state } = controller.getSnapshot(), value = holdTextState(state, element)
    if (value !== state) unwrap(controller.configure(controller.getInteraction(), { value }))
    this.#shown = value
    this.#binding = new DOMTextElementBinding({
      element,
      observeSelection: true,
      getState: () => controller.getSnapshot().state,
      dispatch: (event) => {
        this.#written = true
        try { return this.#send(event).ok } finally { this.#written = false }
      },
    })
    this.#view = new ControllerView(controller, () => { this.#project() }, onUpdate)
    setInteractionAttributes(element, controller.getInteraction(), true, true)
  }

  public getSnapshot(): RevisionSnapshot<TextState> { return this.#controller.getSnapshot() }
  public getValue(): string { return this.getSnapshot().state.snapshot.text }

  public syncControlledValues(values: TextControlledValues): Result<RevisionSnapshot<TextState>> {
    return this.#take(() => this.#controller.syncControlledValues(this.#hold(values)))
  }

  public configure(configuration: InteractionStateInput, values?: TextControlledValues): Result<RevisionSnapshot<TextState>> {
    // The browser may never tell the end of a composition in an element that it no longer edits.
    if (configuration.disabled === true || configuration.readOnly === true) this.#binding.endComposition()
    return this.#take(() => this.#controller.configure(configuration, values === undefined ? values : this.#hold(values)))
  }

  public handleEvent(event: TextEvent): boolean {
    if (!this.#active || (event?.type === 'replace' && !this.#binding.holds(event))) return false
    return this.#send(event).ok
  }

  public render(): void {
    if (!this.#active) return
    this.#shown = this.getSnapshot().state
    setInteractionAttributes(this.#element, this.#controller.getInteraction(), true, true)
    this.#binding.render()
  }

  public disconnect(): void {
    if (!this.#active) return
    attemptAll((attempt) => {
      // Nobody hears of the end of a composition once the element is left, and an owner's text waits for it.
      attempt(() => { this.#binding.endComposition() })
      // The owner may have disconnected the text on hearing of it.
      if (!this.#active) return
      this.#active = false
      attempt(() => { this.#view.disconnect() })
      attempt(() => { this.#binding.disconnect() })
    })
  }

  #hold({ value }: TextControlledValues): TextControlledValues {
    return value === undefined ? {} : { value: holdTextState(value, this.#element) }
  }

  #send(event: TextEvent): RevisionResult<TextState, never> {
    return this.#view.run(() => {
      const result = this.#controller.handleEvent(event)
      this.#onTransition?.(Object.freeze({ event, result }))
      return result
    })
  }

  /** The element shows what the owner answers, also when that is the state from before. */
  #take(step: () => Result<RevisionSnapshot<TextState>>): Result<RevisionSnapshot<TextState>> {
    return this.#view.run(() => {
      const result = step()
      if (result.ok) this.render()
      return result
    })
  }

  #project(): void {
    const { state } = this.getSnapshot(), written = this.#written
    this.#written = false
    // A text that waits for the answer of its owner stays in the element.
    if (state !== this.#shown && !written) this.#binding.render()
    this.#shown = state
  }
}
