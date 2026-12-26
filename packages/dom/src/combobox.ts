import { attemptAll, ControllerView, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import type { CoreErrorCode, Result, StableID } from '@sectile/core'
import {
  createComboboxController as createCoreComboboxController,
  type ComboboxChange,
  type ComboboxCommand,
  type ComboboxConfiguration,
  type ComboboxController as CoreComboboxController,
  type ComboboxControllerOptions as CoreComboboxControllerOptions,
  type ComboboxControlledValues,
  type ComboboxEvent,
  type ComboboxState,
} from '@sectile/core/combobox'
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState } from '@sectile/core/text'
import { attachedPopupLayer, ChoiceOpenState, EditableChoicePopup, revealControl, type ChoiceControllerLink, type ChoicePopupLayer, type ChoicePopupOptions, type ChoiceSurfaceLink } from './choice/choice-popup.js'
import { findDelegatedIdentity } from './identity/delegated-event.js'
import { stableIDElementToken, stableIDToken } from './identity.js'
import { setInteractionAttributes, writeAttributes } from './interaction/interaction.attributes.js'
import { unsupportedKey, type KeyboardInput as PlainKeyboardInput } from './interaction/keyboard.js'
import { createHiddenBinding, type HiddenBinding } from './interaction/visibility.js'
import { ConnectionListeners } from './internal/connection-listeners.js'
import type { PopupEventCause, PopupOpenChangeDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
import { textCaretAnchor } from './text/caret.js'
import { DOMTextElementBinding } from './text/element-binding.js'
import { toTextEvent, type TextElement, type TextInput } from './text.js'

export type { ComboboxConfiguration, ComboboxControlledValues, ComboboxItem, ComboboxPolicies } from '@sectile/core/combobox'
export type { ChoicePopupOptions } from './choice/choice-popup.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/open-change.js'
export type { AnchorHiddenPolicy, AnchoredPopupDismissalOptions, PopupPositionOptions } from './overlay/host/anchored-popup.js'

export interface KeyboardInput extends PlainKeyboardInput {
  readonly isComposing?: boolean
}

export type ComboboxEffect<ID extends StableID = StableID> =
  | { readonly type: 'set-active-descendant'; readonly id: ID }
  | { readonly type: 'dispatch-accept'; readonly id: ID }
  | { readonly type: 'close-popup' }

export type ComboboxValueChangeDetails<ID extends StableID = StableID> = ComboboxChange<ID | null>
export type ComboboxInputStateChangeDetails = ComboboxChange<TextEditingState>
export interface ComboboxOpenChangeDetails extends PopupOpenChangeDetails, ComboboxChange<boolean> {}
export type ComboboxHighlightChangeDetails<ID extends StableID = StableID> = ComboboxChange<ID | null>

export interface ComboboxControllerOptions<ID extends StableID = StableID>
  extends Omit<CoreComboboxControllerOptions<ID>, 'onOpenChange'> {
  /** Asked before an input opens or closes the popup; `cancel` keeps it. Typed text and an accepted value stand. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: (change: ComboboxOpenChangeDetails) => void
}

export type ComboboxControllerValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onValueChange']>
export type ComboboxControllerInputStateChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onInputStateChange']>
export type ComboboxControllerSearchHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onSearch']>
export type ComboboxControllerOpenChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onOpenChange']>
export type ComboboxControllerHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onHighlightedValueChange']>
export type ComboboxControllerAcceptHandler<ID extends StableID = StableID> = NonNullable<ComboboxControllerOptions<ID>['onAccept']>

type ComboboxResult<ID extends StableID> = RevisionResult<ComboboxState<ID>, ComboboxEffect<ID>>

export interface ComboboxController<ID extends StableID = StableID>
  extends CoreComboboxController<ID, KeyboardInput, ComboboxEffect<ID>> {
  handleTextInput(input: TextInput, expectedRevision?: number): ComboboxResult<ID>
}

export interface ComboboxTransitionDetails<ID extends StableID = StableID> {
  readonly event: ComboboxEvent<ID>
  readonly result: ComboboxResult<ID>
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
  /** `none` tells assistive technology that the candidates stay the same whatever is typed. Default `list`. */
  readonly autocomplete?: 'list' | 'none'
  /** False borrows an existing editor; native text, selection and flags stay with its owner. */
  readonly manageText?: boolean
  /** Supplement native key events when an external editor owns the IME session. */
  readonly isInputComposing?: () => boolean
  readonly getItemElementID?: (id: NoInfer<ID>) => string
  readonly onTransition?: (details: ComboboxTransitionDetails<NoInfer<ID>>) => void
  readonly onUpdate?: () => void
}

export type ComboboxConnectionItemElementIDResolver<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['getItemElementID']>
export type ComboboxConnectionTransitionHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onTransition']>
export type ComboboxConnectionUpdateHandler<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['onUpdate']>
export type ComboboxConnectionInputComposingPredicate<ID extends StableID = StableID> = NonNullable<ComboboxConnectionOptions<ID>['isInputComposing']>

export interface ComboboxItemAttributes<ID extends StableID = StableID> {
  readonly id: ID
}

export interface ComboboxConnection<ID extends StableID = StableID> extends ChoicePopupLayer {
  /**
   * Replaces the popup, or lets it go when undefined. The input keeps its text, listeners and composition, and the open
   * state stays. `options` replace the popup options given at construction.
   */
  syncPopup(popup: HTMLElement | undefined, options?: ChoicePopupOptions): void
  getSnapshot(): RevisionSnapshot<ComboboxState<ID>>
  /** Answers what the owner was asked for. The input then shows the text of the owner, also when that is the one before. */
  syncControlledValues(values: ComboboxControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<ComboboxState<ID>>>
  /** Puts other candidates and rules in the place of the old ones, together with the values that belong to them. */
  configure(configuration: ComboboxConfiguration<ID>, values?: ComboboxControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<ComboboxState<ID>>>
  setInputAttributes(label?: string): void
  setPopupAttributes(label?: string): void
  /**
   * Gives a candidate its element, which is written again whenever the candidate changes. Assistive technology hears of
   * the current candidate as long as it has an element.
   */
  setItemAttributes(element: HTMLElement, attributes: ComboboxItemAttributes<NoInfer<ID>>): void
  /** Lets go of a candidate whose element leaves the page. */
  releaseItem(element: HTMLElement, id: NoInfer<ID>): void
  /** `cause` names what is behind a change of the open state; without one it is programmatic. */
  handleEvent(event: ComboboxEvent<NoInfer<ID>>, cause?: PopupEventCause): boolean
  /** Whether the control used the key, so the browser must not act on it as well. */
  handleKeyboardEvent(event: KeyboardEvent): boolean
  handleBeforeInput(event: InputEvent): boolean
  /** Writes every element again, after something else wrote to one of them. */
  render(): void
  disconnect(): void
}

export type ComboboxOptions<ID extends StableID = StableID> =
  ComboboxControllerOptions<ID> & Omit<ComboboxConnectionOptions<ID>, 'controller'>

/** Links of controllers this module created, so a connection reports the input it translates into one. */
const comboboxLinks = new WeakMap<ComboboxController<StableID>, ChoiceControllerLink>()

export function createComboboxController<ID extends StableID>(
  { onOpenChange, onOpenChangeRequest, ...options }: ComboboxControllerOptions<ID>,
): Result<ComboboxController<ID>> {
  const popup = new ChoiceOpenState(undefined, onOpenChangeRequest), { cause } = popup
  const link: ChoiceControllerLink = { popup, surface: undefined }
  const created = createCoreComboboxController<ID, KeyboardInput, ComboboxEffect<ID>>({
    ...options,
    ...(onOpenChange === undefined ? {} : {
      onOpenChange: (change: ComboboxChange<boolean>) => { onOpenChange(Object.freeze({ ...cause.told(change.value), ...change })) },
    }),
  }, {
    toEvent: toComboboxEvent<ID>,
    toEffect: toComboboxEffect<ID>,
    unsupported: unsupportedKey,
    admit: (open) => link.surface?.admit(open) ?? okResult(undefined),
    keepsOpen: () => popup.held,
  })
  if (!created.ok) return created
  const core = created.value
  // An event that a callback sends has a cause of its own, while the application still hears of the one before.
  core.follow(() => { cause.show() })

  const handleEvent = (event: ComboboxEvent<ID>, expectedRevision?: number): ComboboxResult<ID> => {
    const chooses = event === 'accept' || (typeof event === 'object' && event.type === 'accept')
    return cause.run(undefined, chooses ? 'select' : undefined, () => {
      const preview = staysOpen(event, core.getSnapshot().state) ? undefined : core.preview(event)
      const { state, revision } = core.getSnapshot()
      const open = preview?.ok === true && (expectedRevision === undefined || expectedRevision === revision)
        ? preview.value.popupOpen : state.popupOpen
      if (open === state.popupOpen) return core.handleEvent(event, expectedRevision)
      let result: ComboboxResult<ID> | undefined
      popup.change({
        revision: () => core.getSnapshot().revision,
        getActive: () => link.surface?.getActive() === true,
      }, open, {
        cause: undefined,
        apply: () => { result = core.handleEvent(event, expectedRevision); return result.ok },
        // Typed text and an accepted value stand on their own.
        keepsRefused: chooses || typeof event === 'object',
      })
      return result ?? rejectRevisionInput(core.getSnapshot(), {
        class: 'transition-rejection', code: 'interaction-disabled', message: 'The change of the open state was refused.',
      })
    })
  }
  const controller: ComboboxController<ID> = Object.freeze({
    ...core,
    handleEvent,
    handleKeyboardInput: (input: KeyboardInput, expectedRevision?: number): ComboboxResult<ID> => {
      const event = toComboboxEvent<ID>(input)
      // Core tells why it leaves a key alone.
      return event === null || (event === 'close' && !core.getSnapshot().state.popupOpen)
        ? core.handleKeyboardInput(input, expectedRevision)
        : cause.run('keyboard', event === 'close' ? 'escape' : undefined, () => handleEvent(event, expectedRevision))
    },
    handleTextInput: (input: TextInput, expectedRevision?: number): ComboboxResult<ID> => {
      const event = toComboboxTextEvent<ID>(input)
      return event === null
        ? rejectRevisionInput(core.getSnapshot(), {
            class: 'transition-rejection', code: 'unsupported-dom-text-input',
            message: 'DOM text input does not map to a combobox semantic event.',
          })
        : cause.run('keyboard', undefined, () => handleEvent(event, expectedRevision))
    },
  })
  comboboxLinks.set(controller as unknown as ComboboxController<StableID>, link)
  return { ok: true, value: controller }
}

/** Typing and moving in an open popup keep it open, so nobody has to be asked. */
function staysOpen<ID extends StableID>(event: ComboboxEvent<ID>, { popupOpen }: ComboboxState<ID>): boolean {
  return popupOpen && (typeof event === 'object' ? event.type === 'text' : event === 'open' || event === 'next' || event === 'previous')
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
  // The controller outlives a disconnected connection, and must not hold the editor of its text.
  const { isInputComposing: _isInputComposing, ...controllerOptions } = options
  const controller = createComboboxController<ID>(controllerOptions)
  if (!controller.ok) return controller
  return { ok: true, value: connectCombobox({ ...options, controller: controller.value }) }
}

function readComboboxAnchorTo(value: unknown): Result<ComboboxAnchorTo, ComboboxConstructionErrorCode> {
  return value === undefined || value === 'input' ? okResult('input') : value === 'caret' ? okResult('caret')
    : failResult('construction', 'dom.combobox-anchor-to', 'Combobox anchorTo requires input or caret.')
}

/** Connects a combobox to its elements. The controller stays with whoever made it. */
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
  switch (command.type) {
    case 'focus': return Object.freeze({ type: 'set-active-descendant', id: command.id })
    case 'accept': return Object.freeze({ type: 'dispatch-accept', id: command.id })
    case 'close-popup': return command
  }
}

class DOMComboboxConnection<ID extends StableID> implements ComboboxConnection<ID> {
  readonly #controller: ComboboxController<ID>
  readonly #input: TextElement
  readonly #inline: boolean
  readonly #managesText: boolean
  readonly #autocomplete: 'list' | 'none'
  #element: HTMLElement | undefined
  #popupOptions: ChoicePopupOptions
  /** Only for an inline list; the host shows and hides a popup. */
  #visibility: HiddenBinding | undefined
  readonly #getItemElementID: (id: ID) => string
  readonly #items = new Map<ID, HTMLElement>()
  readonly #owners = new WeakMap<HTMLElement, ID>()
  readonly #onTransition: ((details: ComboboxTransitionDetails<ID>) => void) | undefined
  readonly #binding: DOMTextElementBinding | undefined
  #isInputComposing: (() => boolean) | undefined
  readonly #popup: EditableChoicePopup
  readonly #view: ControllerView
  /** The state that the elements show. */
  #shown: ComboboxState<ID>
  readonly #listeners = new ConnectionListeners()
  readonly #link: ChoiceControllerLink
  readonly #surface: ChoiceSurfaceLink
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
    const { controller, input, popup, inline, anchorTo, autocomplete, manageText, isInputComposing, getItemElementID, onTransition, onUpdate, ...popupOptions } = options
    // A caller-supplied controller asks and reports by itself; this connection only names the input it translates.
    const link = comboboxLinks.get(controller as unknown as ComboboxController<StableID>)
      ?? { popup: new ChoiceOpenState(undefined, undefined), surface: undefined }
    const caret = unwrap(readComboboxAnchorTo(anchorTo)) === 'caret'
    this.#link = link
    this.#inline = inline === true
    this.#managesText = manageText !== false
    this.#autocomplete = autocomplete ?? 'list'
    this.#controller = controller
    this.#shown = controller.getSnapshot().state
    this.#input = input
    this.#popupOptions = popupOptions
    this.#getItemElementID = getItemElementID ?? ((id): string => `sectile-combobox-${stableIDElementToken(id)}`)
    this.#onTransition = onTransition
    this.#isInputComposing = isInputComposing
    this.#binding = this.#managesText ? new DOMTextElementBinding({
      element: input,
      getState: () => controller.getSnapshot().state.text,
      dispatch: (edit) => this.#edit(edit),
    }) : undefined
    this.#popup = new EditableChoicePopup({
      input,
      state: link.popup,
      ...(caret ? { measureAnchor: textCaretAnchor(input) } : {}),
      readOpen: () => controller.getSnapshot().state.popupOpen,
      revision: () => controller.getSnapshot().revision,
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
    this.#surface = { getActive: () => this.getActive(), admit: (open) => this.#popup.host?.admit(open) ?? okResult(undefined) }
    link.popup.trigger = input
    link.surface = this.#surface
    this.#view = new ControllerView(controller, () => { this.#project() }, onUpdate)
    this.#bindNative()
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
    this.#projectPopup()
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
    if (element !== undefined) this.#listeners.remove(element)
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

  public syncControlledValues(values: ComboboxControlledValues<ID>): Result<RevisionSnapshot<ComboboxState<ID>>> {
    return this.#view.run(() => {
      const result = this.#controller.syncControlledValues(values)
      if (result.ok) this.#binding?.render()
      return result
    })
  }

  public configure(
    configuration: ComboboxConfiguration<ID>, values?: ComboboxControlledValues<ID>,
  ): Result<RevisionSnapshot<ComboboxState<ID>>> {
    return this.#view.run(() => {
      const result = this.#controller.configure(configuration, values)
      if (result.ok) this.render()
      return result
    })
  }

  public setInputAttributes(label?: string): void {
    writeAttributes(this.#input, {
      role: 'combobox', 'aria-autocomplete': this.#autocomplete,
      'aria-expanded': String(this.getActive() && this.#controller.getSnapshot().state.popupOpen),
      'aria-controls': this.#element?.id || undefined, ...(label === undefined ? {} : { 'aria-label': label }),
    })
    this.#projectCurrent()
  }

  #projectCurrent(): void {
    const { popupOpen, cursor: { current } } = this.#controller.getSnapshot().state
    const shows = this.getActive() && popupOpen && current !== null && this.#items.has(current)
    writeAttributes(this.#input, { 'aria-activedescendant': shows ? this.#getItemElementID(current) : undefined })
  }

  public setPopupAttributes(label?: string): void {
    if (this.#element === undefined) return
    writeAttributes(this.#element, { role: 'listbox', ...(label === undefined ? {} : { 'aria-label': label }) })
    this.#visibility?.setHidden(!this.getActive() || !this.#controller.getSnapshot().state.popupOpen)
  }

  public setItemAttributes(element: HTMLElement, { id }: ComboboxItemAttributes<ID>): void {
    if (this.#disconnected) return
    const previous = this.#owners.get(element), displaced = this.#items.get(id)
    if (previous !== undefined && previous !== id && this.#items.get(previous) === element) this.#items.delete(previous)
    if (displaced !== undefined && displaced !== element) this.#owners.delete(displaced)
    this.#items.set(id, element)
    this.#owners.set(element, id)
    this.#projectItem(element, id)
    const { current } = this.#controller.getSnapshot().state.cursor
    if (current !== null && (current === id || current === previous)) this.#projectCurrent()
  }

  public releaseItem(element: HTMLElement, id: ID): void {
    if (this.#items.get(id) !== element) return
    this.#items.delete(id)
    this.#owners.delete(element)
    if (this.#controller.getSnapshot().state.cursor.current === id) this.#projectCurrent()
  }

  #projectItem(element: HTMLElement, id: ID): void {
    const elementID = this.#getItemElementID(id), token = stableIDToken(id)
    if (element.id !== elementID) element.id = elementID
    if (element.dataset['comboboxId'] !== token) element.dataset['comboboxId'] = token
    writeAttributes(element, {
      role: 'option', 'aria-selected': String(this.#controller.getSnapshot().state.value === id),
      'aria-disabled': this.#controller.isDisabled(id) === false ? undefined : 'true',
    })
  }

  public handleKeyboardEvent(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || !this.getActive()) return false
    const { popupOpen, cursor: { current } } = this.#controller.getSnapshot().state
    // Escape belongs to what surrounds an inline list, and to the host of a popup. Enter without a candidate sends the form.
    if (event.key === 'Escape' && (this.#inline || this.#popup.host !== undefined || !popupOpen)) return false
    if (event.key === 'Enter' && (!popupOpen || current === null)) return false
    const semanticEvent = toComboboxEvent<ID>(event)
    if (semanticEvent === null || this.#isComposing() || this.#controller.getInteraction().disabled) return false
    if (this.#element !== undefined && (semanticEvent === 'next' || semanticEvent === 'previous')) revealControl(this.#element, this.#input)
    this.#send(semanticEvent, { event, inputMethod: 'keyboard', reason: semanticEvent === 'close' ? 'escape' : undefined })
    // A key that means something here is used also when it changes nothing, or it would move the caret or send the form.
    return true
  }

  public handleEvent(event: ComboboxEvent<ID>, cause?: PopupEventCause): boolean {
    if (this.#disconnected) return false
    // What an input method still composes goes too, and must not come back with the end of its composition.
    if (event === 'clear') this.#binding?.endComposition()
    return this.#send(event, cause).ok
  }

  #send(event: ComboboxEvent<ID>, cause?: PopupEventCause): ComboboxResult<ID> {
    const handle = (): ComboboxResult<ID> => this.#controller.handleEvent(event)
    return this.#view.run(() => {
      const result = cause === undefined ? handle()
        : this.#link.popup.input(cause.event, cause.inputMethod, cause.reason, handle)
      this.#onTransition?.(Object.freeze({ event, result }))
      return result
    })
  }

  #edit(input: TextInput): boolean {
    const event = toComboboxTextEvent<ID>(input)
    return event !== null && this.#send(event, { event: this.#binding?.event, inputMethod: 'keyboard' }).ok
  }

  public handleBeforeInput(event: InputEvent): boolean {
    return this.#binding?.handleBeforeInput(event) ?? false
  }

  public render(): void {
    if (this.#disconnected) return
    this.#shown = this.#controller.getSnapshot().state
    if (this.#managesText) setInteractionAttributes(this.#input, this.#controller.getInteraction(), true, true)
    this.#binding?.render()
    for (const [id, element] of this.#items) this.#projectItem(element, id)
    this.#projectPopup()
  }

  /** Writes what the accepted state shows in another way than the one before. */
  #project(): void {
    const { state } = this.#controller.getSnapshot(), { text, value } = this.#shown
    this.#shown = state
    // A text that waits for the answer of its owner stays in the input.
    if (state.text !== text) this.#binding?.render()
    if (state.value !== value) for (const id of [value, state.value]) {
      const element = id === null ? undefined : this.#items.get(id)
      if (element !== undefined) this.#projectItem(element, id as ID)
    }
    this.#projectPopup()
  }

  #projectPopup(): void {
    if (this.#disconnected) return
    this.setInputAttributes()
    this.setPopupAttributes()
    this.#popup.project()
  }

  public disconnect(): void {
    if (this.#disconnected) return
    this.#disconnected = true
    this.#isInputComposing = undefined
    if (this.#link.surface === this.#surface) { this.#link.surface = undefined; this.#link.popup.trigger = undefined }
    attemptAll((attempt) => {
      attempt(() => { this.#releasePopup() })
      attempt(() => { this.#suspendResources() })
      attempt(() => { this.#view.disconnect() })
      attempt(() => { this.#binding?.disconnect() })
      this.#items.clear()
    })
  }

  readonly #keydown = (event: KeyboardEvent): void => {
    let used = true
    // A key counts as used also when a callback of the application fails.
    try { used = this.handleKeyboardEvent(event) } finally { if (used) event.preventDefault() }
  }

  readonly #click = (event: MouseEvent): void => {
    const id = event.defaultPrevented ? null : this.#itemAt(event.target)
    if (id === null) return
    // The candidate is taken for the text as it stands, also while an input method still composes it.
    this.#binding?.endComposition()
    this.#send({ type: 'accept', id }, { event, inputMethod: event.detail > 0 ? 'pointer' : 'keyboard' })
  }

  // Pressing an option keeps focus in the input, where typing and the active descendant live.
  readonly #pointerdown = (event: Event): void => {
    if (this.#itemAt(event.target) !== null) event.preventDefault()
  }

  #itemAt(target: EventTarget | null): ID | null {
    return this.getActive() && this.#element !== undefined ? findDelegatedIdentity(target, this.#element, this.#owners) : null
  }

  #bindNative(): void {
    this.#listeners.add(this.#input, 'keydown', this.#keydown)
    if (this.#element !== undefined) this.#bindPopup(this.#element)
  }

  #bindPopup(popup: HTMLElement): void {
    this.#listeners.add(popup, 'click', this.#click)
    this.#listeners.add(popup, 'pointerdown', this.#pointerdown)
  }

  #resumeResources(): void {
    this.#active = true
    this.#bindNative()
    this.#binding?.resume()
    this.render()
    this.#view.tell(true)
  }

  #suspendResources(): void {
    this.#active = false
    this.#binding?.suspend()
    this.#listeners.remove()
    attemptAll((attempt) => {
      attempt(() => { this.setInputAttributes() })
      attempt(() => { if (!this.#disconnected) this.#visibility?.setHidden(true) })
      attempt(() => { this.#view.tell(true) })
    })
  }
}
