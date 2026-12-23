import { createFacadeConnection, createSemanticController, type FacadeConnection, type SemanticController } from '@sectile/core/adapter-runtime'
import { controlledFieldError as fieldError } from '@sectile/core/adapter-runtime'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import type { Result, SectileError, StableID, CoreErrorCode } from '@sectile/core'
import {
  applyComboboxEvent,
  tryCreateComboboxState,
  type ComboboxCommand,
  type ComboboxEvent,
  type ComboboxPolicies,
  type ComboboxState,
} from '@sectile/core/combobox'
export type { ComboboxPolicies } from '@sectile/core/combobox'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { tryCreateSequence, type Sequence } from '@sectile/core/sequence'
import {
  sameTextEditingState,
  tryCreateTextEditingState,
  type TextEditingState,
} from '@sectile/core/text'
import { toTextEvent, type TextInput } from './text.js'
import type { TextElement } from './text.js'
import { DOMTextElementBinding } from './text/element-binding.js'
import { textCaretAnchor } from './text/caret.js'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import type { LayerCloseReason, OpenChangeCause, PopupEventCause, PopupOpenChangeDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
export type { AnchorHiddenPolicy, AnchoredPopupDismissalOptions, PopupPositionOptions } from './overlay/host/anchored-popup.js'
import { attachedPopupLayer, ChoiceOpenState, EditableChoicePopup, revealControl, type ChoiceControllerLink, type ChoicePopupLayer, type ChoicePopupOptions } from './choice/choice-popup.js'
export type { ChoicePopupOptions } from './choice/choice-popup.js'
import { findDelegatedStableID } from './identity/delegated-event.js'
import { stableIDElementToken, stableIDToken } from './identity.js'
import { createHiddenBinding, type HiddenBinding } from './interaction/visibility.js'

export interface KeyboardInput {
  readonly key: string
  readonly altKey?: boolean
  readonly ctrlKey?: boolean
  readonly metaKey?: boolean
  readonly isComposing?: boolean
}

export type ComboboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'set-active-descendant'; readonly id: ID }
  | { readonly type: 'dispatch-accept'; readonly id: ID }

export interface ComboboxValueChangeDetails<ID extends StableID = StableID> {
  readonly value: ID | null
  readonly previousValue: ID | null
}

export interface ComboboxInputStateChangeDetails {
  readonly value: TextEditingState
  readonly previousValue: TextEditingState
}

export interface ComboboxOpenChangeDetails extends PopupOpenChangeDetails {
  readonly value: boolean
  readonly previousValue: boolean
}

export interface ComboboxHighlightChangeDetails<ID extends StableID = StableID> {
  readonly value: ID | null
  readonly previousValue: ID | null
}

export interface ComboboxControllerOptions<ID extends StableID = StableID> {
  readonly domain: Sequence<ID>
  readonly labels: ReadonlyMap<ID, string>
  readonly policies?: ComboboxPolicies<ID>
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly inputState?: TextEditingState
  readonly defaultInputState?: TextEditingState
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly onValueChange?: (change: ComboboxValueChangeDetails<ID>) => void
  readonly onInputStateChange?: (change: ComboboxInputStateChangeDetails) => void
  /** Asked before an input opens or closes the popup; `cancel` keeps it. Typed text and an accepted value stand. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: (change: ComboboxOpenChangeDetails) => void
  readonly onHighlightedValueChange?: (change: ComboboxHighlightChangeDetails<ID>) => void
}

export type ComboboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onValueChange']>
export type ComboboxControllerInputStateChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onInputStateChange']>
export type ComboboxControllerOpenChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onOpenChange']>
export type ComboboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onHighlightedValueChange']>

export interface ComboboxControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly inputState?: TextEditingState
  readonly open?: boolean
  readonly highlightedValue?: ID | null
}

export interface ComboboxController<ID extends StableID = StableID> {
  readonly domain: Sequence<ID>
  readonly labels: ReadonlyMap<ID, string>
  getSnapshot(): RevisionSnapshot<ComboboxState<ID>>
  syncControlledValues(
    values: ComboboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ComboboxState<ID>>>
  handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision?: number,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>>
  handleTextInput(
    input: TextInput,
    expectedRevision?: number,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>>
  handleEvent(
    event: ComboboxEvent<ID>,
    expectedRevision?: number,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>>
}

export interface ComboboxItem<ID extends StableID = StableID> {
  readonly id: ID
  readonly label: string
}

export interface ComboboxTransitionDetails<ID extends StableID = StableID> {
  readonly event: ComboboxEvent<ID>
  readonly result: RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>>
}

export type ComboboxAnchorTo = 'input' | 'caret'
export type ComboboxConstructionErrorCode = CoreErrorCode | 'dom.combobox-anchor-to'
export interface ComboboxConnectionOptions<ID extends StableID = StableID> extends ChoicePopupOptions {
  readonly controller: ComboboxController<ID>
  readonly input: TextElement
  readonly popup?: HTMLElement
  /** True when the list is part of the surrounding content, which then owns Escape and any layer. Default false. */
  readonly inline?: boolean
  /** What the popup is placed against: the whole input or the text caret in it. Default `input`. */
  readonly anchorTo?: ComboboxAnchorTo
  /** False borrows an existing editor; native text, selection and flags stay with its owner. */
  readonly manageText?: boolean
  /** Supplement native key events when an external editor owns the IME session. */
  readonly isInputComposing?: () => boolean
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly getItemElementID?: (id: ID) => string
  /** Gate active-descendant publication without changing the logical choice domain. */
  readonly isItemRendered?: (id: NoInfer<ID>) => boolean
  readonly onAccept?: (id: ID) => void
  readonly onTransition?: (details: ComboboxTransitionDetails<ID>) => void
  readonly onUpdate?: () => void
}

export type ComboboxConnectionItemElementIDResolver<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['getItemElementID']>
export type ComboboxConnectionItemRenderedPredicate<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['isItemRendered']>
export type ComboboxConnectionAcceptHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onAccept']>
export type ComboboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onTransition']>
export type ComboboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onUpdate']>
export type ComboboxConnectionInputComposingPredicate<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['isInputComposing']>

export interface ComboboxItemAttributes<ID extends StableID = StableID> {
  readonly id: ID
  readonly disabled?: boolean
}

export interface ComboboxConnection<ID extends StableID = StableID> extends ChoicePopupLayer {
  /**
   * Replaces the popup, or lets it go when undefined. The input keeps its text, listeners and composition, and the open
   * state stays. `options` replace the popup options given at construction.
   */
  syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void
  readonly domain: Sequence<ID>
  readonly labels: ReadonlyMap<ID, string>
  getSnapshot(): RevisionSnapshot<ComboboxState<ID>>
  syncControlledValues(
    values: ComboboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ComboboxState<ID>>>
  setInputAttributes(label?: string): void
  setPopupAttributes(label?: string): void
  setItemAttributes(element: HTMLElement, attributes: ComboboxItemAttributes<ID>): void
  /** `cause` names what is behind a change of the open state; without one it is programmatic. */
  handleEvent(event: ComboboxEvent<ID>, cause?: PopupEventCause): boolean
  handleKeyboardEvent(event: KeyboardEvent): boolean
  handleBeforeInput(event: InputEvent): boolean
  render(): void
  disconnect(): void
}

export type ComboboxOptions<ID extends StableID = StableID> =
  Omit<ComboboxControllerOptions<ID>, 'domain' | 'labels'>
  & Omit<ComboboxConnectionOptions<ID>, 'controller'>
  & { readonly items: readonly ComboboxItem<ID>[] }

export function createComboboxController<ID extends StableID>(
  options: ComboboxControllerOptions<ID>,
): Result<ComboboxController<ID>> {
  const value = options.value !== undefined ? options.value : options.defaultValue ?? null
  const requestedInput = options.inputState !== undefined
    ? options.inputState
    : options.defaultInputState
  const inputState = requestedInput === undefined
    ? tryCreateTextEditingState()
    : { ok: true as const, value: requestedInput }
  if (!inputState.ok) return inputState
  const initial = tryCreateComboboxState(options.domain, {
    text: inputState.value,
    popupOpen: options.open !== undefined ? options.open : options.defaultOpen ?? false,
    current: options.highlightedValue !== undefined
      ? options.highlightedValue
      : options.defaultHighlightedValue ?? null,
    selected: value === null ? [] : [value],
    anchor: value,
  })
  if (!initial.ok) return initial
  let controller: DOMComboboxController<ID>
  const popup = new ChoiceOpenState(undefined, options.onOpenChangeRequest)
  const link: ChoiceControllerLink = { popup, surface: undefined }
  const runtime = createSemanticController<ComboboxState<ID>, ComboboxEvent<ID>, ComboboxCommand<ID>, ComboboxEffect<ID>>({
    initial,
    reducer: (state, event) => controller.reduce(state, event),
    reconcile: (previous, proposed) => controller.reconcile(previous, proposed),
    notify: [
      (previous, proposed) => controller.notifyInput(previous, proposed),
      ...comboboxNotifiers(options, popup),
    ],
    toEffect: toComboboxEffect,
    interaction: options,
    interactionIntent: comboboxIntent,
  })
  if (!runtime.ok) return runtime
  controller = new DOMComboboxController(options, runtime.value, link)
  comboboxLinks.set(controller, link)
  return { ok: true, value: controller }
}

/** Links of controllers this module created, so a connection reports the input it translates into one. */
const comboboxLinks = new WeakMap<ComboboxController<StableID>, ChoiceControllerLink>()

function comboboxCloseReason<ID extends StableID>(event: ComboboxEvent<ID>): LayerCloseReason | undefined {
  return event === 'accept' || (typeof event === 'object' && event.type === 'accept') ? 'select' : undefined
}

export function createCombobox<ID extends StableID>(
  options: ComboboxOptions<ID>,
): FacadeConnection<ComboboxConnection<ID>> {
  return unwrap(tryCreateCombobox(options))
}

export function tryCreateCombobox<ID extends StableID>(
  options: ComboboxOptions<ID>,
): Result<FacadeConnection<ComboboxConnection<ID>>, ComboboxConstructionErrorCode> {
  return createFacadeConnection(options, tryCreateComboboxConnection)
}

function tryCreateComboboxConnection<ID extends StableID>(
  options: ComboboxOptions<ID>,
): Result<ComboboxConnection<ID>, ComboboxConstructionErrorCode> {
  const anchorTo = readComboboxAnchorTo(options.anchorTo)
  if (!anchorTo.ok) return anchorTo
  const domain = tryCreateSequence(options.items.map((item) => item.id))
  if (!domain.ok) return domain
  const labels = new Map(options.items.map((item) => [item.id, item.label] as const))
  const { isItemRendered: _isItemRendered, isInputComposing: _isInputComposing, ...controllerOptions } = options
  const controller = createComboboxController({ ...controllerOptions, domain: domain.value, labels })
  if (!controller.ok) return controller
  return { ok: true, value: connectCombobox({ ...options, controller: controller.value }) }
}

function readComboboxAnchorTo(value: unknown): Result<ComboboxAnchorTo, ComboboxConstructionErrorCode> {
  return value === undefined || value === 'input' ? okResult('input') : value === 'caret' ? okResult('caret')
    : failResult('construction', 'dom.combobox-anchor-to', 'Combobox anchorTo requires input or caret.')
}

export function connectCombobox<ID extends StableID>(
  options: ComboboxConnectionOptions<ID>,
): ComboboxConnection<ID> {
  return new DOMComboboxConnection(options)
}

export function toComboboxEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
): ComboboxEvent<ID> | null {
  if (input.isComposing === true) return null
  if (input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  if (input.key === 'Escape') return 'close'
  if (input.key === 'Enter') return 'accept'
  return null
}

export function toComboboxTextEvent<ID extends StableID = StableID>(
  input: TextInput,
): ComboboxEvent<ID> | null {
  const event = toTextEvent(input)
  return event === null ? null : Object.freeze({ type: 'text', event })
}

export function toComboboxEffect<ID extends StableID>(
  command: ComboboxCommand<ID>,
): ComboboxEffect<ID> {
  return Object.freeze(command.type === 'focus'
    ? { type: 'set-active-descendant', id: command.id }
    : { type: 'dispatch-accept', id: command.id })
}

class DOMComboboxConnection<ID extends StableID> implements ComboboxConnection<ID> {
  public readonly domain: Sequence<ID>
  public readonly labels: ReadonlyMap<ID, string>
  readonly #controller: ComboboxController<ID>
  readonly #input: TextElement
  readonly #inline: boolean
  #element: HTMLElement | undefined
  #popupOptions: ChoicePopupOptions
  /** Only for an inline list; the host shows and hides a popup. */
  #visibility: HiddenBinding | undefined
  readonly #getItemElementID: (id: ID) => string
  #isItemRendered: ((id: ID) => boolean) | undefined
  readonly #onAccept: ((id: ID) => void) | undefined
  readonly #onTransition: ((details: ComboboxTransitionDetails<ID>) => void) | undefined
  readonly #onUpdate: (() => void) | undefined
  readonly #binding: DOMTextElementBinding | undefined
  #isInputComposing: (() => boolean) | undefined
  readonly #popup: EditableChoicePopup
  readonly #handleKeydown: (event: Event) => void
  readonly #handleClick: (event: MouseEvent) => void
  // Pressing an option keeps focus in the input, where typing and the active descendant live.
  readonly #handlePointerdown = (event: Event): void => {
    if (this.getActive() && this.#element !== undefined && findDelegatedStableID(event.target, this.#element, 'comboboxId') !== null) event.preventDefault()
  }
  readonly #link: ChoiceControllerLink
  readonly #surface: NonNullable<ChoiceControllerLink['surface']>
  readonly getLayerOrder: ChoicePopupLayer['getLayerOrder']
  readonly subscribeLayerPresentation: ChoicePopupLayer['subscribeLayerPresentation']
  readonly syncLayerParent: ChoicePopupLayer['syncLayerParent']
  readonly syncLayerHost: ChoicePopupLayer['syncLayerHost']
  readonly syncDismissal: ChoicePopupLayer['syncDismissal']
  readonly completeLayerExit: ChoicePopupLayer['completeLayerExit']
  readonly syncPosition: ChoicePopupLayer['syncPosition']
  readonly prepareMove: ChoicePopupLayer['prepareMove']
  readonly completeMove: ChoicePopupLayer['completeMove']
  #active = true
  #disconnected = false

  public constructor(options: ComboboxConnectionOptions<ID>) {
    // Nothing below may capture `options`, which a held disconnected connection would then keep alive.
    const { controller, popup, inline, anchorTo, isItemRendered: _rendered, isInputComposing: _composing, ...popupOptions } = options
    // A caller-supplied controller asks and reports by itself; this connection only names the input it translates.
    const link = comboboxLinks.get(controller as ComboboxController<StableID>)
      ?? { popup: new ChoiceOpenState(undefined, undefined), surface: undefined }
    const caret = unwrap(readComboboxAnchorTo(anchorTo)) === 'caret'
    this.#link = link
    this.#inline = inline === true
    this.#controller = controller
    this.domain = controller.domain
    this.labels = controller.labels
    this.#input = options.input
    this.#popupOptions = popupOptions
    this.#getItemElementID = options.getItemElementID
      ?? ((id): string => `sectile-combobox-${stableIDElementToken(id)}`)
    this.#isItemRendered = options.isItemRendered
    this.#onAccept = options.onAccept
    this.#onTransition = options.onTransition
    this.#onUpdate = options.onUpdate
    this.#isInputComposing = options.isInputComposing
    this.#binding = options.manageText === false ? undefined : new DOMTextElementBinding({
      element: this.#input,
      getState: () => this.#controller.getSnapshot().state.text,
      dispatch: (input) => this.#dispatchTextInput(input).ok,
    })
    this.#popup = new EditableChoicePopup({
      input: this.#input,
      state: link.popup,
      disabled: options.disabled === true,
      ...(caret ? { measureAnchor: textCaretAnchor(this.#input) } : {}),
      readOpen: () => this.#controller.getSnapshot().state.popupOpen,
      revision: () => this.#controller.getSnapshot().revision,
      getActive: () => this.getActive(),
      isComposing: () => this.#isComposing(),
      close: (cause) => { this.handleEvent('close', cause) },
      forceClose: () => { this.handleEvent('close') },
      suspend: () => { this.#suspendResources() },
      resume: () => { this.#resumeResources() },
    })
    const layer = attachedPopupLayer(() => this.#popup.host)
    this.getLayerOrder = layer.getLayerOrder
    this.subscribeLayerPresentation = layer.subscribeLayerPresentation
    this.syncLayerParent = layer.syncLayerParent
    this.syncLayerHost = layer.syncLayerHost
    this.syncDismissal = layer.syncDismissal
    this.completeLayerExit = layer.completeLayerExit
    this.syncPosition = layer.syncPosition
    this.prepareMove = layer.prepareMove
    this.completeMove = layer.completeMove
    this.#handleKeydown = (event): void => {
      if (this.handleKeyboardEvent(event as KeyboardEvent)) event.preventDefault()
    }
    this.#handleClick = (event): void => {
      if (event.defaultPrevented || !this.getActive() || this.#element === undefined) return
      const id = findDelegatedStableID(event.target, this.#element, 'comboboxId')
      if (id !== null) link.popup.input(event, event.detail > 0 ? 'pointer' : 'keyboard', undefined, () => this.handleEvent({ type: 'accept', id: id as ID }))
    }
    this.#surface = { getActive: () => this.getActive(), admit: (open) => this.#popup.host?.admit(open) ?? okResult(undefined) }
    link.popup.trigger = this.#input
    link.surface = this.#surface
    this.#bindNative()
    if (options.manageText !== false) setInteractionAttributes(this.#input, options, true, true)
    try {
      this.#attachPopup(popup)
      this.render()
    } catch (error) {
      try { this.disconnect() } catch { /* Preserve the construction failure. */ }
      throw error
    }
  }

  public syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void {
    if (this.#disconnected || (popup === this.#element && options === undefined)) return
    if (options !== undefined) this.#popupOptions = options
    this.#releasePopup()
    this.#attachPopup(popup)
    this.#renderPopupState()
  }

  #attachPopup(popup: HTMLElement | undefined): void {
    this.#element = popup
    if (popup === undefined) return
    if (!this.#inline) this.#popup.attach(popup, this.#popupOptions)
    else if (this.#popupOptions.manageVisibility !== false) this.#visibility = createHiddenBinding(popup)
    if (this.#active) this.#bindPopup(popup)
  }

  #releasePopup(): void {
    const element = this.#element, visibility = this.#visibility
    this.#element = undefined
    this.#visibility = undefined
    if (element !== undefined) this.#unbindPopup(element)
    try { this.#popup.release() }
    finally { visibility?.disconnect() }
  }

  public getSnapshot(): RevisionSnapshot<ComboboxState<ID>> {
    return this.#controller.getSnapshot()
  }

  public getActive(): boolean { return this.#active && !this.#disconnected }
  public suspend(): void { if (this.getActive()) this.#popup.suspend() }
  public resume(): void { if (!this.#disconnected && !this.#active) this.#popup.resume() }

  #isComposing(): boolean { return this.#binding?.isComposing === true || this.#isInputComposing?.() === true }

  public syncControlledValues(
    values: ComboboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ComboboxState<ID>>> {
    const result = this.#controller.syncControlledValues(values)
    if (result.ok) {
      this.render()
      this.#onUpdate?.()
    }
    return result
  }

  public setInputAttributes(label?: string): void {
    const state = this.#controller.getSnapshot().state
    this.#input.setAttribute('role', 'combobox')
    this.#input.setAttribute('aria-autocomplete', 'list')
    this.#input.setAttribute('aria-expanded', String(state.popupOpen))
    if (this.#element?.id) this.#input.setAttribute('aria-controls', this.#element.id)
    else this.#input.removeAttribute('aria-controls')
    if (state.cursor.current === null || this.#isItemRendered?.(state.cursor.current) === false) this.#input.removeAttribute('aria-activedescendant')
    else {
      this.#input.setAttribute(
        'aria-activedescendant',
        this.#getItemElementID(state.cursor.current),
      )
    }
    if (label === undefined) this.#input.removeAttribute('aria-label')
    else this.#input.setAttribute('aria-label', label)
  }

  public setPopupAttributes(label?: string): void {
    if (this.#element === undefined) return
    this.#element.setAttribute('role', 'listbox')
    this.#visibility?.setHidden(!this.getActive() || !this.#controller.getSnapshot().state.popupOpen)
    if (label === undefined) this.#element.removeAttribute('aria-label')
    else this.#element.setAttribute('aria-label', label)
  }

  public setItemAttributes(
    element: HTMLElement,
    attributes: ComboboxItemAttributes<ID>,
  ): void {
    const state = this.#controller.getSnapshot().state
    element.id = this.#getItemElementID(attributes.id)
    element.dataset['comboboxId'] = stableIDToken(attributes.id)
    element.setAttribute('role', 'option')
    element.setAttribute('aria-selected', String(state.selection.has(attributes.id)))
    if (attributes.disabled === true) element.setAttribute('aria-disabled', 'true')
    else element.removeAttribute('aria-disabled')
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || !this.getActive()) return false
    // Escape belongs to what surrounds an inline list, and to the host of a popup.
    if (event.key === 'Escape' && (this.#inline || this.#popup.host !== undefined || !this.#controller.getSnapshot().state.popupOpen)) return false
    const input: KeyboardInput = {
      key: event.key,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      isComposing: event.isComposing || this.#isComposing(),
    }
    if (!this.getActive()) return false
    const semanticEvent = toComboboxEvent<ID>(input)
    if (semanticEvent === null) return false
    if (this.#element !== undefined && (semanticEvent === 'next' || semanticEvent === 'previous')) revealControl(this.#element, this.#input)
    return this.#link.popup.input(event, 'keyboard', event.key === 'Escape' ? 'escape' : undefined, () => this.handleEvent(semanticEvent))
  }

  public handleEvent(event: ComboboxEvent<ID>, cause?: PopupEventCause): boolean {
    const result = cause === undefined ? this.#controller.handleEvent(event)
      : this.#link.popup.input(cause.event, cause.inputMethod, cause.reason, () => this.#controller.handleEvent(event))
    if (result.ok) this.#applyEffects(result.commands)
    this.#onTransition?.(Object.freeze({ event, result }))
    this.render()
    if (result.ok) this.#onUpdate?.()
    return result.ok
  }

  public handleBeforeInput(event: InputEvent): boolean {
    return this.#binding?.handleBeforeInput(event) ?? false
  }

  public render(): void {
    this.#binding?.render()
    this.#renderPopupState()
  }

  #renderPopupState(): void {
    if (this.#disconnected) return
    this.setInputAttributes(this.#input.getAttribute('aria-label') ?? undefined)
    this.setPopupAttributes(this.#element?.getAttribute('aria-label') ?? undefined)
    this.#popup.project()
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    this.#isItemRendered = undefined
    this.#isInputComposing = undefined
    if (this.#link.surface === this.#surface) { this.#link.surface = undefined; this.#link.popup.trigger = undefined }
    let failed = false, failure: unknown
    for (const step of [() => { this.#releasePopup() }, () => { this.#suspendResources() }, () => { this.#binding?.disconnect() }]) {
      try { step() } catch (error) { if (!failed) { failed = true; failure = error } }
    }
    if (failed) throw failure
  }

  #bindNative(): void {
    this.#input.addEventListener('keydown', this.#handleKeydown)
    if (this.#element !== undefined) this.#bindPopup(this.#element)
  }

  #bindPopup(popup: HTMLElement): void {
    popup.addEventListener('click', this.#handleClick)
    popup.addEventListener('pointerdown', this.#handlePointerdown)
  }

  #unbindPopup(popup: HTMLElement): void {
    popup.removeEventListener('click', this.#handleClick)
    popup.removeEventListener('pointerdown', this.#handlePointerdown)
  }

  #resumeResources(): void {
    this.#active = true
    this.#bindNative()
    this.#binding?.resume()
    this.render()
    this.#onUpdate?.()
  }

  #suspendResources(): void {
    this.#active = false
    this.#binding?.suspend()
    this.#input.removeEventListener('keydown', this.#handleKeydown)
    if (this.#element !== undefined) this.#unbindPopup(this.#element)
    let failed = false, failure: unknown
    try { if (!this.#disconnected) this.#visibility?.setHidden(true) } catch (error) { if (!failed) { failed = true; failure = error } }
    try { this.#onUpdate?.() } catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }

  #dispatchTextInput(
    input: TextInput,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>> {
    const event = toComboboxTextEvent<ID>(input)
    const result = this.#link.popup.input(this.#binding?.event, 'keyboard', undefined, () => event === null
      ? this.#controller.handleTextInput(input)
      : this.#controller.handleEvent(event))
    if (result.ok) this.#applyEffects(result.commands)
    if (event !== null) this.#onTransition?.(Object.freeze({ event, result }))
    this.#renderPopupState()
    if (result.ok) this.#onUpdate?.()
    return result
  }

  #applyEffects(effects: readonly ComboboxEffect<ID>[]): void {
    if (!this.getActive()) return
    for (const effect of effects) {
      if (effect.type === 'dispatch-accept') this.#onAccept?.(effect.id)
    }
  }
}

class DOMComboboxController<ID extends StableID> implements ComboboxController<ID> {
  public readonly domain: Sequence<ID>
  public readonly labels: ReadonlyMap<ID, string>
  readonly #domain: Sequence<ID>
  readonly #labels: ReadonlyMap<ID, string>
  readonly #policies: ComboboxPolicies<ID>
  readonly #valueControlled: boolean
  readonly #inputStateControlled: boolean
  readonly #openControlled: boolean
  readonly #highlightControlled: boolean
  readonly #options: ComboboxControllerOptions<ID>
  readonly #runtime: SemanticController<ComboboxState<ID>, ComboboxEvent<ID>, ComboboxEffect<ID>>
  #pendingInputState: TextEditingState | null = null
  #inputNotificationBase: TextEditingState | null = null
  #handlingTextEvent = false
  readonly #link: ChoiceControllerLink
  readonly #cause: OpenChangeCause

  public constructor(
    options: ComboboxControllerOptions<ID>,
    runtime: SemanticController<ComboboxState<ID>, ComboboxEvent<ID>, ComboboxEffect<ID>>,
    link: ChoiceControllerLink,
  ) {
    this.#link = link
    this.#cause = link.popup.cause
    this.domain = options.domain
    this.labels = options.labels
    this.#domain = options.domain
    this.#labels = options.labels
    this.#policies = options.policies ?? {}
    this.#valueControlled = options.value !== undefined
    this.#inputStateControlled = options.inputState !== undefined
    this.#openControlled = options.open !== undefined
    this.#highlightControlled = options.highlightedValue !== undefined
    this.#options = options
    this.#runtime = runtime
  }

  public getSnapshot(): RevisionSnapshot<ComboboxState<ID>> {
    return this.#runtime.getSnapshot()
  }

  public syncControlledValues(
    values: ComboboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ComboboxState<ID>>> {
    const error = controlledInputError(
      this.#valueControlled,
      this.#inputStateControlled,
      this.#openControlled,
      this.#highlightControlled,
      values,
    )
    if (error !== null) return { ok: false, error }
    const selected = this.#valueControlled
      ? (values.value as ID | null)
      : selectedValue(this.#runtime.getSnapshot().state)
    const state = tryCreateComboboxState(this.#domain, {
      text: this.#inputStateControlled
        ? values.inputState as TextEditingState
        : this.#runtime.getSnapshot().state.text,
      popupOpen: this.#openControlled
        ? values.open as boolean
        : this.#runtime.getSnapshot().state.popupOpen,
      current: this.#highlightControlled
        ? values.highlightedValue as ID | null
        : this.#runtime.getSnapshot().state.cursor.current,
      selected: selected === null ? [] : [selected],
      anchor: this.#valueControlled ? selected : this.#runtime.getSnapshot().state.selection.anchor,
    })
    const snapshot = this.#runtime.replace(this.#admit(state))
    if (!snapshot.ok) return snapshot
    this.#inputNotificationBase = null
    if (this.#inputStateControlled) {
      const inputState = values.inputState as TextEditingState
      this.#pendingInputState = inputState.composition === null ? null : inputState
    }
    return snapshot
  }

  public handleKeyboardInput(
    input: KeyboardInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>> {
    const event = toComboboxEvent<ID>(input)
    return event === null
      ? this.#runtime.reject('unsupported-dom-key', 'DOM keyboard input does not map to a combobox semantic event.', { key: input.key })
      : this.#cause.run('keyboard', input.key === 'Escape' ? 'escape' : undefined, () => this.handleEvent(event, expectedRevision))
  }

  public handleTextInput(
    input: TextInput,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>> {
    const event = toComboboxTextEvent<ID>(input)
    return event === null
      ? this.#runtime.reject('unsupported-dom-text-input', 'DOM text input does not map to a combobox semantic event.')
      : this.#cause.run('keyboard', undefined, () => this.handleEvent(event, expectedRevision))
  }

  public handleEvent(
    event: ComboboxEvent<ID>,
    expectedRevision = this.#runtime.getSnapshot().revision,
  ): RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>> {
    return this.#cause.run(undefined, comboboxCloseReason(event), () => {
      const apply = () => this.#runtime.handle(event, expectedRevision)
      const { revision } = this.#runtime.getSnapshot()
      const open = expectedRevision === revision ? this.#nextOpen(event) : undefined
      if (open === undefined) return apply()
      let result: RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>> | undefined
      this.#link.popup.change({
        revision: () => this.#runtime.getSnapshot().revision,
        getActive: () => this.#link.surface?.getActive() === true,
      }, open, {
        cause: undefined,
        apply: () => { result = apply(); return result.ok },
        // Typed text and an accepted value stand on their own.
        keepsRefused: typeof event === 'object' || event === 'accept',
      })
      return result ?? this.#runtime.reject('interaction-disabled', 'The change of the open state was refused.')
    })
  }

  /** The open state an accepted event would change to; undefined when it changes nothing or is rejected. */
  #nextOpen(event: ComboboxEvent<ID>): boolean | undefined {
    const { disabled, readOnly } = this.#options
    const { state } = this.#runtime.getSnapshot()
    // While open, typing and moving keep it open.
    if ((state.popupOpen && event !== 'close' && event !== 'accept' && !(typeof event === 'object' && event.type === 'accept'))
      || disabled === true || (readOnly === true && comboboxIntent(event) === 'mutate')) return undefined
    const preview = this.#apply(state, event)
    return preview.ok && preview.value.state.popupOpen !== state.popupOpen ? preview.value.state.popupOpen : undefined
  }

  /** Layer capacity is checked before the state that needs the layer is accepted. */
  #admit(state: Result<ComboboxState<ID>>): Result<ComboboxState<ID>> {
    if (!state.ok) return state
    const admitted = this.#link.surface?.admit(state.value.popupOpen)
    return admitted === undefined || admitted.ok ? state : admitted
  }

  public reduce(state: ComboboxState<ID>, event: ComboboxEvent<ID>) {
    this.#handlingTextEvent = isComboboxTextEvent(event)
    return this.#apply(state, event)
  }

  #apply(state: ComboboxState<ID>, event: ComboboxEvent<ID>) {
    const base = this.#inputStateControlled && this.#pendingInputState !== null && isComboboxTextEvent(event)
      ? unwrap(tryCreateComboboxState(this.#domain, {
          text: this.#pendingInputState,
          popupOpen: state.popupOpen,
          current: state.cursor.current,
          selected: state.selection.selected,
          anchor: state.selection.anchor,
        }))
      : state
    return applyComboboxEvent(this.#domain, this.#labels, base, event, this.#policies)
  }

  public reconcile(previous: ComboboxState<ID>, proposed: ComboboxState<ID>): Result<ComboboxState<ID>> {
    if (this.#inputStateControlled && this.#handlingTextEvent) {
      this.#inputNotificationBase = this.#pendingInputState ?? previous.text
      this.#pendingInputState = proposed.text
    }
    return this.#admit(controlledState(
      this.#domain,
      previous,
      proposed,
      this.#valueControlled,
      this.#inputStateControlled,
      this.#openControlled || this.#link.popup.held,
      this.#highlightControlled,
    ))
  }

  public notifyInput(previous: ComboboxState<ID>, proposed: ComboboxState<ID>): void {
    const previousValue = this.#inputStateControlled && this.#handlingTextEvent
      ? this.#inputNotificationBase ?? previous.text
      : previous.text
    this.#inputNotificationBase = null
    if (!sameTextEditingState(previousValue, proposed.text)) {
      this.#options.onInputStateChange?.(Object.freeze({
        value: proposed.text,
        previousValue,
      }))
    }
  }
}

function comboboxNotifiers<ID extends StableID>(
  options: ComboboxControllerOptions<ID>,
  popup: ChoiceOpenState,
): readonly ((previous: ComboboxState<ID>, proposed: ComboboxState<ID>) => void)[] {
  return Object.freeze([
    (previous, proposed) => {
      const previousValue = selectedValue(previous)
      const value = selectedValue(proposed)
      if (previousValue !== value) options.onValueChange?.(Object.freeze({ value, previousValue }))
    },
    (previous, proposed) => {
      if (previous.popupOpen !== proposed.popupOpen && !popup.held) {
        options.onOpenChange?.(Object.freeze({
          ...popup.cause.details(proposed.popupOpen),
          value: proposed.popupOpen,
          previousValue: previous.popupOpen,
        }))
      }
    },
    (previous, proposed) => {
      if (previous.cursor.current !== proposed.cursor.current) {
        options.onHighlightedValueChange?.(Object.freeze({
          value: proposed.cursor.current,
          previousValue: previous.cursor.current,
        }))
      }
    },
  ])
}

function isComboboxTextEvent<ID extends StableID>(event: ComboboxEvent<ID>): boolean {
  return typeof event === 'object' && event.type === 'text'
}

function comboboxIntent<ID extends StableID>(event: ComboboxEvent<ID>): 'navigate' | 'mutate' {
  return event === 'next' || event === 'previous' || event === 'close' ? 'navigate' : 'mutate'
}

function controlledState<ID extends StableID>(
  domain: Sequence<ID>,
  previous: ComboboxState<ID>,
  proposed: ComboboxState<ID>,
  valueControlled: boolean,
  inputStateControlled: boolean,
  openControlled: boolean,
  highlightControlled: boolean,
): Result<ComboboxState<ID>> {
  return tryCreateComboboxState(domain, {
    text: inputStateControlled ? previous.text : proposed.text,
    popupOpen: openControlled ? previous.popupOpen : proposed.popupOpen,
    current: highlightControlled ? previous.cursor.current : proposed.cursor.current,
    selected: valueControlled ? previous.selection.selected : proposed.selection.selected,
    anchor: valueControlled ? previous.selection.anchor : proposed.selection.anchor,
  })
}

function selectedValue<ID extends StableID>(state: ComboboxState<ID>): ID | null {
  return state.selection.selected[0] ?? null
}

function controlledInputError<ID extends StableID>(
  valueControlled: boolean,
  inputStateControlled: boolean,
  openControlled: boolean,
  highlightControlled: boolean,
  values: ComboboxControlledValues<ID>,
): SectileError | null {
  return fieldError(valueControlled, values.value !== undefined, 'value', 'combobox value')
    ?? fieldError(
      inputStateControlled,
      values.inputState !== undefined,
      'input-state',
      'combobox input state',
    )
    ?? fieldError(openControlled, values.open !== undefined, 'open', 'combobox open state')
    ?? fieldError(
      highlightControlled,
      values.highlightedValue !== undefined,
      'highlighted-value',
      'combobox highlight',
    )
}
