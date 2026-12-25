import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import { unwrap, failResult, okResult } from '@sectile/core/result'
import type { Result, SectileError } from '@sectile/core'
import {
  type RevisionResult,
  type RevisionSnapshot,
} from '@sectile/core/revision'
import {
  applyTextEvent,
  createTextEditingState,
  normalizeTextEditingState,
  sameTextEditingState,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
} from '@sectile/core/text'
import type { TextElement, TextInput } from './text/text.contracts.js'
import { DOMTextElementBinding } from './text/element-binding.js'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'

export type { TextElement, TextInput } from './text/text.contracts.js'
export { remapTextState } from './text/controlled-input.js'
export type { DraftPreparation, DraftReadiness } from './text/draft-submission.js'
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

export interface TextValueChangeDetails {
  readonly value: TextEditingState
  readonly previousValue: TextEditingState
}

export type TextState = TextEditingState

export function createTextState(value = ''): TextEditingState {
  return createTextEditingState(value, {
    anchorCodeUnitOffset: value.length,
    focusCodeUnitOffset: value.length,
  })
}

export interface TextControllerOptions {
  readonly value?: TextEditingState
  readonly defaultValue?: TextEditingState
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly onValueChange?: (change: TextValueChangeDetails) => void
}

export type TextControllerValueChangeHandler = NonNullable<TextControllerOptions['onValueChange']>

export interface TextControlledValues {
  readonly value: TextEditingState
}

export interface TextController {
  getSnapshot(): RevisionSnapshot<TextEditingState>
  syncControlledValues(
    values: TextControlledValues,
  ): Result<RevisionSnapshot<TextEditingState>>
  handleTextInput(
    input: TextInput,
    expectedRevision?: number,
  ): RevisionResult<TextEditingState, never>
}

export interface TextTransitionDetails {
  readonly input: TextInput
  readonly result: RevisionResult<TextEditingState, never>
}

export interface TextConnectionOptions {
  readonly controller: TextController
  readonly element: TextElement
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly onTransition?: (details: TextTransitionDetails) => void
  readonly onUpdate?: () => void
}

export type TextConnectionTransitionHandler = NonNullable<TextConnectionOptions['onTransition']>
export type TextConnectionUpdateHandler = NonNullable<TextConnectionOptions['onUpdate']>

export interface TextConnection {
  getSnapshot(): RevisionSnapshot<TextEditingState>
  getValue(): string
  syncControlledValues(
    values: TextControlledValues,
  ): Result<RevisionSnapshot<TextEditingState>>
  handleEvent(input: TextInput): boolean
  handleBeforeInput(event: InputEvent): boolean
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
  const requested = options.value !== undefined ? options.value : options.defaultValue
  const initial = requested === undefined
    ? tryCreateTextEditingState()
    : normalizeTextEditingState(requested)
  if (!initial.ok) return initial
  let controller: DOMTextController
  const runtime = createSemanticController<TextEditingState, TextEvent, never, never>({
    initial,
    reducer: (state, event) => controller.reduce(state, event),
    reconcile: (previous, proposed) => controller.reconcile(previous, proposed),
    notify: (previous, proposed) => controller.notify(previous, proposed),
    toEffect: impossibleEffect,
    interaction: options,
    interactionIntent: event => event.type === 'select' ? 'navigate' : 'mutate',
  })
  if (!runtime.ok) return runtime
  controller = new DOMTextController(options, runtime.value)
  return { ok: true, value: controller }
}

export function createText(options: TextOptions): FacadeConnection<TextConnection> {
  return unwrap(tryCreateText(options))
}

export function tryCreateText(options: TextOptions): Result<FacadeConnection<TextConnection>> {
  return createFacadeConnection(options, tryCreateTextConnection)
}

function tryCreateTextConnection(options: TextOptions): Result<TextConnection> {
  const controller = createTextController(options)
  if (!controller.ok) return controller
  return { ok: true, value: connectText({ ...options, controller: controller.value }) }
}

export function connectText(options: TextConnectionOptions): TextConnection {
  return new DOMTextConnection(options)
}

export function toTextEvent(input: TextInput): TextEvent | null {
  if (typeof input !== 'object' || input === null) return null
  if (input.type === 'select') return Object.freeze({ type: 'select', selection: input.selection })
  if (input.type === 'input') {
    if (typeof input.inputType !== 'string' || typeof input.text !== 'string') return null
    return Object.freeze({
      type: 'replace',
      startCodeUnitOffset: input.startCodeUnitOffset,
      endCodeUnitOffset: input.endCodeUnitOffset,
      text: input.text,
      selection: input.selection,
    })
  }
  if (input.type === 'beforeinput') {
    const deletion = input.inputType === 'deleteContentBackward'
      || input.inputType === 'deleteContentForward'
      || input.inputType === 'deleteByCut'
    const insertion = input.inputType === 'insertText'
      || input.inputType === 'insertFromPaste'
      || input.inputType === 'insertReplacementText'
    if (!deletion && !insertion) return null
    if (insertion && typeof input.data !== 'string') return null
    return Object.freeze({
      type: 'replace',
      startCodeUnitOffset: input.startCodeUnitOffset,
      endCodeUnitOffset: input.endCodeUnitOffset,
      text: deletion ? '' : input.data as string,
      selection: input.selection,
    })
  }
  if (input.type === 'composition-start') {
    if (typeof input.text !== 'string') return null
    return Object.freeze({
      type: 'composition-start',
      startCodeUnitOffset: input.startCodeUnitOffset,
      endCodeUnitOffset: input.endCodeUnitOffset,
      text: input.text,
      selection: input.selection,
    })
  }
  if (input.type === 'composition-update') {
    if (typeof input.text !== 'string') return null
    return Object.freeze({
      type: 'composition-update',
      text: input.text,
      selection: input.selection,
    })
  }
  if (input.type === 'composition-commit') return Object.freeze({ type: input.type })
  if (input.type === 'composition-cancel') return Object.freeze({ type: input.type })
  return null
}

class DOMTextConnection implements TextConnection {
  readonly #controller: TextController
  readonly #onTransition: ((details: TextTransitionDetails) => void) | undefined
  readonly #onUpdate: (() => void) | undefined
  readonly #binding: DOMTextElementBinding

  public constructor(options: TextConnectionOptions) {
    this.#controller = options.controller
    this.#onTransition = options.onTransition
    this.#onUpdate = options.onUpdate
    this.#binding = new DOMTextElementBinding({
      element: options.element,
      observeSelection: true,
      getState: () => this.#controller.getSnapshot().state,
      dispatch: (input) => this.#dispatch(input).ok,
    })
    setInteractionAttributes(options.element, options, true, true)
  }

  public getSnapshot(): RevisionSnapshot<TextEditingState> {
    return this.#controller.getSnapshot()
  }

  public getValue(): string {
    return this.#controller.getSnapshot().state.snapshot.text
  }

  public syncControlledValues(
    values: TextControlledValues,
  ): Result<RevisionSnapshot<TextEditingState>> {
    const result = this.#controller.syncControlledValues(values)
    if (result.ok) {
      this.render()
      this.#onUpdate?.()
    }
    return result
  }

  public handleBeforeInput(event: InputEvent): boolean {
    return this.#binding.handleBeforeInput(event)
  }

  public handleEvent(input: TextInput): boolean {
    if (input.type === 'input' && input.inputType === 'insertReplacementText'
      && !this.#binding.acceptsReplacement(input)) return false
    const result = this.#dispatch(input)
    if (result.ok) this.render()
    return result.ok
  }

  public render(): void {
    this.#binding.render()
  }

  public disconnect(): void {
    this.#binding.disconnect()
  }

  #dispatch(input: TextInput): RevisionResult<TextEditingState, never> {
    const result = this.#controller.handleTextInput(input)
    this.#onTransition?.(Object.freeze({ input, result }))
    if (result.ok) this.#onUpdate?.()
    return result
  }
}

class DOMTextController implements TextController {
  readonly #controlled: boolean
  readonly #onValueChange: ((change: TextValueChangeDetails) => void) | undefined
  readonly #runtime: SemanticController<TextEditingState, TextEvent, never>
  #pendingInputState: TextEditingState | null = null
  #notificationBase: TextEditingState | null = null

  public constructor(
    options: TextControllerOptions,
    runtime: SemanticController<TextEditingState, TextEvent, never>,
  ) {
    this.#controlled = options.value !== undefined
    this.#onValueChange = options.onValueChange
    this.#runtime = runtime
  }

  public getSnapshot(): RevisionSnapshot<TextEditingState> {
    return this.#runtime.getSnapshot()
  }

  public syncControlledValues(
    values: TextControlledValues,
  ): Result<RevisionSnapshot<TextEditingState>> {
    const error = controlledInputError(this.#controlled)
    if (error !== null) return { ok: false, error }
    const snapshot = this.#runtime.replace(normalizeTextEditingState(values.value))
    if (!snapshot.ok) return snapshot
    this.#notificationBase = null
    this.#pendingInputState = snapshot.value.state.composition === null
      ? null
      : snapshot.value.state
    return snapshot
  }

  public handleTextInput(
    input: TextInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<TextEditingState, never> {
    const event = toTextEvent(input)
    if (event === null) {
      return this.#runtime.reject('unsupported-dom-text-input', 'DOM text input does not map to a semantic text event.')
    }
    return this.#runtime.handle(event, expectedRevision)
  }

  public reduce(state: TextEditingState, event: TextEvent) {
    return applyTextEvent(this.#controlled && this.#pendingInputState !== null ? this.#pendingInputState : state, event)
  }

  public reconcile(previous: TextEditingState, proposed: TextEditingState): Result<TextEditingState> {
    if (this.#controlled) {
      this.#notificationBase = this.#pendingInputState ?? previous
      this.#pendingInputState = proposed
    }
    return normalizeTextEditingState(this.#controlled ? previous : proposed)
  }

  public notify(previous: TextEditingState, proposed: TextEditingState): void {
    const previousValue = this.#controlled
      ? this.#notificationBase ?? previous
      : previous
    this.#notificationBase = null
    if (!sameTextEditingState(previousValue, proposed)) {
      this.#onValueChange?.(Object.freeze({ value: proposed, previousValue }))
    }
  }
}

function controlledInputError(controlled: boolean): SectileError | null {
  return controlled
    ? null
    : {
        class: 'construction',
        code: 'uncontrolled-value-update',
        message: 'Uncontrolled text state cannot be synchronized externally.',
      }
}

function impossibleEffect(command: never): never {
  return command
}
