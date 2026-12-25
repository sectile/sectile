import type { Result } from '@sectile/core'
import { SectileResultError, okResult, failResult } from '@sectile/core/result'
import type { LayerPolicy } from '@sectile/core/layer-stack'
export type PopupBehaviorErrorCode = import('@sectile/core').CoreErrorCode | 'dom.popup-options-invalid'
import type { InteractionIntent, InteractionStateInput } from '@sectile/core/interaction'
import { getPopupOpenChangeDetails, isPopupInputMethod, requestOpenChange, type LayerCloseReason, type PopupEventCause, type PopupInputMethod, type PopupOpenChangeHandler, type PopupOpenChangeRequestHandler } from '../open-change.js'
export { requestOpenChange } from '../open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../open-change.js'
import type { MachineUpdate, RevisionSnapshot } from '@sectile/core/revision'
import {
  createControlledComponentController,
  type ControlledComponentController,
} from '@sectile/core/adapter-runtime'
import { createDisabledOwner, isTriggerDisabled, setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import {
  getDOMLayerManager,
  type LayerHostConnection,
  type LayerReservation,
  type LayerHostTransferErrorCode,
  type DOMLayerReparentErrorCode,
  type DOMLayerPresentationListener,
  type DOMLayerPresentationSubscription,
} from '../layer/manager.js'
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription, LayerHostConnection, LayerHostTransferErrorCode } from '../layer/manager.js'
import { isFocusReturnTarget } from '../focus.js'
import { OverlayHost } from '../host/overlay-host.js'
import type { OverlayCapabilityFactories, OverlayCloseRequest, OverlayPlacementStrategy, PlacementSwitchable } from '../host/capability.contracts.js'

export interface DOMPopupConnection<State, Event> {
  getSnapshot(): RevisionSnapshot<State>
  /** Native availability, independent of the accepted open value. */
  getActive(): boolean
  /** Current zero-based semantic document-stack index; null when inactive. O(1) expected. */
  getLayerOrder(): number | null
  /** One initial and then affected committed snapshot per admitted generation; closed releases it. */
  subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription
  /** Release only the matching exiting generation; stale or active completion is a no-op. */
  completeLayerExit(generation: number): Result<void>
  /** Reparent this active generation to a unique registered parent surface; null detaches. */
  syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode>
  /** Atomically change paint-host participation and future openings; does not move DOM nodes. */
  syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode>
  /** Update active and future dismissal without replacing the current generation. */
  syncDismissal(options: PopupDismissalOptions): Result<void>
  /** Replace native behavior options without reopening or applying initial focus now. */
  syncBehavior(options: PopupBehaviorOptions): Result<void, PopupBehaviorErrorCode>
  /** Update user interaction without replacing state or the current presentation. */
  syncDisabled(disabled: boolean): Result<void>
  syncControlledValue(open: boolean): Result<RevisionSnapshot<State>>
  /** Request and apply one open-state event; false when it was refused or changed nothing the reducer accepts. */
  handleEvent(event: Event, cause?: PopupEventCause): boolean
  refresh(): void
  /** Capture existing surface focus immediately before moving its retained DOM. */
  prepareMove(): void
  /** Reconcile the completed move without replaying initial focus. False cancels. */
  completeMove(restoreFocus?: boolean): void
  disconnect(): void
  /** Release native presentation resources while preserving the accepted controller. */
  suspend(): void
  /** Re-admit current state as a fresh generation without replaying initial focus. */
  resume(): void
}

export interface PopupDismissalOptions {
  readonly closeOnEscape: boolean
  readonly closeOnInteractOutside: boolean
  /** Acts only while the popup is not modal. */
  readonly closeOnFocusLeave: boolean
}

export interface PopupBehaviorOptions {
  readonly modal: boolean
  readonly autoFocus: boolean
  readonly restoreFocus: boolean
  /** Omit to retain the initiating target; null restores ordinary Trigger fallback. */
  readonly restoreFocusTarget?: HTMLElement | null | undefined
  /** Unset follows `modal`. */
  readonly trapFocus?: boolean | undefined
  readonly label?: string | undefined
  readonly labelledBy?: string | undefined
  readonly describedBy?: string | undefined
  readonly initialFocus?: HTMLElement | undefined
  readonly interactOutsideExclusions?: readonly HTMLElement[] | undefined
}

/** `request` asks as the trigger; false when the change was refused. */
export interface PopupFocusHoverHooks { readOpen(): boolean; request(open: boolean, inputMethod: PopupInputMethod, event?: Event): boolean }
export interface PopupFocusHoverBinding {
  cancelPending(): void
  syncOpen?(open: boolean): void
  /** A controlled state has been accepted and projected. */
  settled?(): void
  /** True while the current opening came from a resting pointer; such an opening neither takes nor returns focus. */
  hoverOpened?(): boolean
  disconnect(): void
}

/** How a trigger on its own reads the open state and asks for another; a connected popup answers in its place. */
export interface PopupTriggerOptions {
  readonly trigger: HTMLElement
  /** The accepted open state. */
  readonly readOpen: () => boolean
  /** Asks to open or close; false when the change was refused. */
  readonly request: (open: boolean, inputMethod: PopupInputMethod, event?: Event) => boolean
}

/**
 * Follows the pointer and the focus of one trigger, whether or not the element of its popup exists. A popup made with
 * it as `triggerConnection` joins it and leaves it when that popup disconnects. The delays and the knowledge of what
 * opened the popup so outlast an element that is mounted only while the popup is open.
 */
export interface PopupTriggerConnection {
  /** Starts to listen. Connecting again does nothing. */
  connect(): void
  /** Takes in an open state that was accepted while no popup was connected. */
  sync(): void
  /** Stops listening and drops what is pending. It can connect again. */
  disconnect(): void
}

export interface DOMPopupOptions<State, Event, Command extends object> {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement | undefined
  readonly role: 'dialog' | 'alertdialog' | 'tooltip'
  readonly placement: OverlayPlacementStrategy
  readonly capabilities?: OverlayCapabilityFactories
  readonly modal?: boolean
  readonly label?: string | undefined
  readonly labelledBy?: string | undefined
  readonly describedBy?: string | undefined
  readonly controlled: boolean
  readonly initial: Result<State>
  readonly open: Event
  readonly toggle: Event
  readonly close: Event
  readonly reducer: (state: State, event: Event) => Result<MachineUpdate<State, Command>>
  readonly create: (open: boolean, state: State) => Result<State>
  readonly read: (state: State) => boolean
  readonly triggerMode?: 'click' | 'focus-hover'
  readonly bindFocusHover?: (hooks: PopupFocusHoverHooks) => PopupFocusHoverBinding
  readonly initialFocus?: HTMLElement | undefined
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  /** Borrowed initiating target, independent of a trigger's event/ARIA ownership. */
  readonly restoreFocusTarget?: HTMLElement | undefined
  /** Unset follows the modality of the current placement. */
  readonly trapFocus?: boolean | undefined
  /** Takes focus that has to be inside when `initialFocus` is unset; default is the first focusable element. */
  readonly focusTarget?: () => HTMLElement | undefined
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  readonly closeOnFocusLeave?: boolean
  /** The positioning reference when it is not the trigger. */
  readonly anchor?: () => HTMLElement | undefined
  readonly interactOutsideExclusions?: readonly HTMLElement[] | undefined
  /** Overlay painted directly below the root by a top-layer host. */
  readonly backdrop?: HTMLElement | undefined
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler | undefined
  readonly onOpenChange?: PopupOpenChangeHandler | undefined
  readonly command?: (command: Command) => void
  readonly onUpdate?: (() => void) | undefined
  readonly interaction: InteractionStateInput
  readonly interactionIntent?: ((event: Event) => InteractionIntent) | undefined
  readonly manageVisibility?: boolean | undefined
  readonly retainExit?: boolean | undefined
  readonly layerHost?: LayerHostConnection | undefined
  readonly reservation?: LayerReservation | undefined
  readonly onPresentationSuspend?: () => void
  readonly onPresentationResume?: () => void
}

export function readPopupOpen(state: { readonly open: boolean }): boolean {
  return state.open
}

/** Wrapper cleanup checks the popup owner before releasing its own resources. */
export function assertPopupWritable(root: HTMLElement): void {
  getDOMLayerManager(root).assertWritable()
}

/** The popup controller: open state, controlled mode, trigger click and trigger ARIA over one overlay host. */
export function createDOMPopup<State, Event, Command extends object>(options: DOMPopupOptions<State, Event, Command>): Result<DOMPopupConnection<State, Event> & PlacementSwitchable> {
  assertPopupWritable(options.root)
  if (!isFocusReturnTarget(options.restoreFocusTarget)) {
    throw new TypeError('Popup focus return requires an element reference.')
  }
  const prepared = options.placement.prepare?.()
  if (prepared !== undefined && !prepared.ok) return prepared
  return new PopupController(options).connect()
}

class PopupController<State, Event, Command extends object> extends OverlayHost implements DOMPopupConnection<State, Event> {
  readonly #options: DOMPopupOptions<State, Event, Command>
  #runtime!: ControlledComponentController<State, Event, Command, boolean>
  readonly #listeners = new ConnectionListeners()
  readonly #click: (event: MouseEvent) => void
  readonly #disableTrigger: (disabled: boolean) => void
  #focusHover: PopupFocusHoverBinding | undefined
  #behavior: PopupBehaviorOptions
  #inputMethod: PopupInputMethod = 'programmatic'
  #closeReason: LayerCloseReason = 'programmatic'
  #connected = false
  /** A disabled or read-only popup makes no request. */
  #blocked: boolean

  public constructor(options: DOMPopupOptions<State, Event, Command>) {
    super({
      surface: options.root, trigger: options.trigger, backdrop: options.backdrop, placement: options.placement,
      policy: {
        mode: options.role === 'tooltip' ? 'tooltip' : options.modal === true ? 'modal' : 'non-modal',
        dismissOnEscape: options.closeOnEscape !== false,
        dismissOnInteractOutside: options.closeOnInteractOutside === true,
        dismissOnFocusLeave: options.closeOnFocusLeave === true,
      },
      retainExit: options.retainExit === true,
      manageVisibility: options.manageVisibility !== false,
      layerHost: options.layerHost,
      reservation: options.reservation,
    })
    this.#options = options
    this.#blocked = options.interaction.disabled === true || options.interaction.readOnly === true
    this.#behavior = {
      modal: options.modal === true, autoFocus: options.autoFocus === true,
      restoreFocus: options.restoreFocus === true, trapFocus: options.trapFocus,
      restoreFocusTarget: options.restoreFocusTarget,
      initialFocus: options.initialFocus, label: options.label, labelledBy: options.labelledBy,
      describedBy: options.describedBy, interactOutsideExclusions: options.interactOutsideExclusions?.slice(),
    }
    this.#disableTrigger = createDisabledOwner(options.trigger)
    this.#click = (event): void => {
      if (!isTriggerDisabled(options.trigger)) this.handleEvent(options.toggle, { inputMethod: event.detail === 0 ? 'keyboard' : 'pointer', reason: 'trigger', event, trigger: options.trigger })
    }
  }

  /** Accept the initial state, then connect the host before native custom-element callbacks can run. */
  public connect(): Result<DOMPopupConnection<State, Event> & PlacementSwitchable> {
    const options = this.#options, root = options.root
    const admit = (state: Result<State>): Result<State> => {
      this.clearAdmission()
      if (!state.ok) return state
      const admitted = this.admit(options.read(state.value))
      return admitted.ok ? state : admitted
    }
    const runtime = createControlledComponentController<State, Event, Command, boolean>({
      controlled: options.controlled,
      initial: admit(options.initial),
      reducer: options.reducer,
      create: (open, state) => admit(options.create(open, state)),
      read: options.read,
      onChange: (open, previous) => { if (this.#connected) this.#publishCommittedOpen(open, previous) },
      interaction: options.interaction,
      ...(options.interactionIntent === undefined ? {} : { interactionIntent: options.interactionIntent }),
    })
    if (!runtime.ok) return runtime
    this.#runtime = runtime.value
    this.#connected = true
    const behavior = () => this.behavior()
    const { modality, openingFocus, focusReturn, moveFocus, focusLeave, tabExit } = options.capabilities ?? {}
    const focus = { surface: root, trigger: options.trigger, anchor: options.anchor, layers: this.layers, layerID: this.layerID, behavior }
    this.attach({
      modality: modality?.(this.modalityContext()),
      openingFocus: openingFocus?.({ surface: root, behavior, hoverOpened: () => this.#focusHover?.hoverOpened?.() === true }),
      focusReturn: focusReturn?.({ surface: root, trigger: options.trigger, behavior }),
      moveFocus,
      focusLeave: focusLeave?.(focus),
      tabExit: tabExit?.(focus),
    })
    root.setAttribute('role', options.role)
    if (options.modal !== undefined) root.setAttribute('aria-modal', String(options.modal))
    if (options.label !== undefined) root.setAttribute('aria-label', options.label)
    if (options.labelledBy !== undefined) root.setAttribute('aria-labelledby', options.labelledBy)
    if (options.describedBy !== undefined) root.setAttribute('aria-describedby', options.describedBy)
    setInteractionAttributes(root, options.interaction)
    this.#disableTrigger(options.interaction.disabled === true)
    this.bind()
    this.reconcile(false)
    return { ok: true, value: this }
  }

  public readOpen(): boolean { return this.#options.read(this.#runtime.getSnapshot().state) }
  public revision(): number { return this.#runtime.getSnapshot().revision }
  public behavior(): PopupBehaviorOptions & { readonly trapFocus: boolean } {
    const modal = this.presentedModal ?? this.#behavior.modal
    return { ...this.#behavior, modal, trapFocus: this.#behavior.trapFocus ?? modal }
  }
  public focusTarget(): HTMLElement | undefined { return this.#behavior.initialFocus ?? this.#options.focusTarget?.() }
  public requestClose(reason: OverlayCloseRequest, input: globalThis.Event | undefined): boolean {
    // A refused request still consumes its input.
    const inputMethod = reason === 'escape' || input?.type === 'keydown' ? 'keyboard' : reason === 'interact-outside' || reason === 'swipe' ? 'pointer' : 'programmatic'
    return this.#request(this.#options.close, { inputMethod, reason, event: input }) !== false
  }
  protected exclusions(): readonly HTMLElement[] | undefined { return this.#behavior.interactOutsideExclusions }
  protected transition(open: boolean, previous: boolean | undefined): boolean {
    const root = this.#options.root
    // A pointer opening returns focus only when focus has moved into the popup.
    const keepFocus = !open && previous === true && this.#focusHover?.hoverOpened?.() === true
      && !root.contains(root.ownerDocument?.activeElement ?? null)
    this.#focusHover?.syncOpen?.(open)
    if (!open) this.#focusHover?.cancelPending()
    // Focus that left stays where the user put it.
    return this.#closeReason !== 'ancestor-closed' && this.#closeReason !== 'focus-leave' && !keepFocus
  }
  protected project(open: boolean): void {
    const { trigger, triggerMode } = this.#options
    if (trigger !== undefined && triggerMode !== 'focus-hover') trigger.setAttribute('aria-expanded', String(open))
  }
  protected bindFamily(): void {
    const options = this.#options
    if (options.bindFocusHover !== undefined) {
      const binding = options.bindFocusHover({ readOpen: () => this.readOpen(),
        request: (open, inputMethod, event) => this.#request(open ? options.open : options.close,
          { inputMethod, reason: 'trigger', event, trigger: options.trigger }) !== null })
      if (!this.getActive()) { binding.disconnect(); return }
      this.#focusHover = binding
    }
    if (options.triggerMode !== 'focus-hover') this.#listeners.add(options.trigger, 'click', this.#click)
  }
  protected unbindFamily(): void {
    this.#listeners.remove()
    const binding = this.#focusHover; this.#focusHover = undefined; binding?.disconnect()
  }
  protected suspended(): void { this.#options.onPresentationSuspend?.() }
  protected resumed(): void {
    this.#options.onPresentationResume?.()
    this.#options.onUpdate?.()
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#runtime.getSnapshot() }
  /** Controlled requests keep their old state; publish only accepted transitions. */
  #publishCommittedOpen(open: boolean, previous: boolean): void {
    let failed = false, failure: unknown
    try { if (this.readOpen() !== previous) this.reconcile(previous) }
    catch (error) { failed = true; failure = error }
    try { this.#options.onOpenChange?.(open, getPopupOpenChangeDetails(this.#inputMethod, open ? undefined : this.#closeReason)) }
    catch (error) { if (!failed) { failed = true; failure = error } }
    if (failed) throw failure
  }
  protected ancestorClosed(): void {
    const previous = this.#closeReason
    this.#closeReason = 'ancestor-closed'
    let failed = false, failure: unknown
    try {
      try {
        if (!this.#blocked && this.readOpen()) requestOpenChange(this.#options.onOpenChangeRequest, false, { reason: 'ancestor-closed' })
      } catch (error) { failed = true; failure = error }
      try {
        const result = this.#runtime.handle(this.#options.close)
        if (result.ok) for (const command of result.commands) this.#options.command?.(command)
      } catch (error) { if (!failed) { failed = true; failure = error } }
      try {
        // A refused close retains its model, not permission to revive a branch
        // whose canonical ancestor has already closed.
        if (this.readOpen()) this.quarantine()
        else this.reconcile(true)
      } catch (error) { if (!failed) { failed = true; failure = error } }
      try { this.#options.onUpdate?.() }
      catch (error) { if (!failed) { failed = true; failure = error } }
    } finally { this.#closeReason = previous }
    if (failed) throw failure
  }
  public syncDismissal(options: PopupDismissalOptions): Result<void> {
    const result = this.configure({ mode: this.policy.mode,
      dismissOnEscape: options.closeOnEscape,
      // A family that does not offer one of these passes none, and keeps what it was built with.
      dismissOnInteractOutside: options.closeOnInteractOutside ?? this.policy.dismissOnInteractOutside,
      dismissOnFocusLeave: options.closeOnFocusLeave ?? this.policy.dismissOnFocusLeave })
    if (result.ok) this.syncOutside()
    return result
  }
  public syncBehavior(options: PopupBehaviorOptions): Result<void, PopupBehaviorErrorCode> {
    this.layers.assertWritable()
    const next: PopupBehaviorOptions = {
      modal: options.modal, autoFocus: options.autoFocus, restoreFocus: options.restoreFocus, trapFocus: options.trapFocus ?? undefined,
      restoreFocusTarget: options.restoreFocusTarget === undefined ? this.#behavior.restoreFocusTarget : options.restoreFocusTarget,
      label: options.label, labelledBy: options.labelledBy, describedBy: options.describedBy,
      initialFocus: options.initialFocus, interactOutsideExclusions: options.interactOutsideExclusions?.slice(),
    }
    const role = this.#options.role
    if (typeof next.modal !== 'boolean' || typeof next.autoFocus !== 'boolean' || typeof next.restoreFocus !== 'boolean' || (next.trapFocus !== undefined && typeof next.trapFocus !== 'boolean')
      || (next.label !== undefined && typeof next.label !== 'string')
      || (next.labelledBy !== undefined && typeof next.labelledBy !== 'string')
      || (next.describedBy !== undefined && typeof next.describedBy !== 'string')
      || !isFocusReturnTarget(next.restoreFocusTarget)
      || (role === 'alertdialog' && !next.modal)
      || (role === 'tooltip' && (next.modal || next.autoFocus || next.restoreFocus || next.trapFocus))) {
      return failResult('construction', 'dom.popup-options-invalid', 'Popup behavior requires complete boolean flags, valid native labels and its role-owned modality/focus contract.')
    }
    const { dismissOnEscape, dismissOnInteractOutside, dismissOnFocusLeave } = this.policy
    const previous = this.behavior()
    // The current placement may decide the modality instead.
    const modal = this.presentedModal ?? next.modal
    const result = this.configure({ mode: role === 'tooltip' ? 'tooltip' : modal ? 'modal' : 'non-modal', dismissOnEscape, dismissOnInteractOutside, dismissOnFocusLeave } as LayerPolicy)
    if (!result.ok) return result
    this.#behavior = next
    this.syncOutside()
    // Configuration is not a new opening and must not steal the current focus. A new target alone skips nothing: once the
    // opening has moved focus it is not used, and until then, as when the panel is still being drawn, it is the target.
    if (this.readOpen() && previous.autoFocus !== next.autoFocus) this.capabilities.openingFocus?.skip()
    const root = this.#options.root
    if (role !== 'tooltip') root.setAttribute('aria-modal', String(modal))
    for (const [key, attribute] of [['label', 'aria-label'], ['labelledBy', 'aria-labelledby'], ['describedBy', 'aria-describedby']] as const) {
      if (next[key] !== undefined) root.setAttribute(attribute, next[key])
      else if (previous[key] !== undefined) root.removeAttribute(attribute)
    }
    this.capabilities.modality?.update(previous)
    // A modal surface is not hidden with its anchor, so the change asks again.
    if (modal !== previous.modal && this.readOpen()) this.placement.reconcile?.()
    return result
  }
  public syncDisabled(disabled: boolean): Result<void> {
    this.layers.assertWritable()
    const result = this.#runtime.syncInteraction({ disabled })
    if (!result.ok) return result
    this.#blocked = result.value.disabled || result.value.readOnly
    setInteractionAttributes(this.#options.root, result.value)
    this.#disableTrigger(result.value.disabled)
    return okResult(undefined)
  }
  public syncControlledValue(open: boolean): Result<RevisionSnapshot<State>> {
    this.layers.assertWritable()
    const previous = this.readOpen()
    try {
      const result = this.#runtime.syncControlledValue(open)
      if (result.ok) { this.reconcile(previous); this.#options.onUpdate?.(); this.#focusHover?.settled?.() }
      return result
    } finally { this.clearAdmission() }
  }
  public handleEvent(event: Event, cause?: PopupEventCause): boolean {
    return this.#request(event, cause) === true
  }
  /** Request, then dispatch; null when the request refused the change or its handler ended the opening. */
  #request(event: Event, cause: PopupEventCause = {}): boolean | null {
    const { inputMethod = 'programmatic', reason = 'programmatic' } = cause
    if (!isPopupInputMethod(inputMethod)) return false
    this.layers.assertWritable()
    const options = this.#options, open = this.readOpen()
    const next = event === options.open || (event === options.toggle ? !open : event !== options.close && open)
    if (next !== open && !this.#blocked) {
      const revision = this.revision(), active = this.getActive()
      if (!requestOpenChange(options.onOpenChangeRequest, next, { ...cause, inputMethod, reason })) return null
      // The handler may have changed or released this popup itself.
      if (this.revision() !== revision || this.getActive() !== active) return null
    }
    const previousMethod = this.#inputMethod
    const previousReason = this.#closeReason
    this.#inputMethod = inputMethod
    this.#closeReason = reason
    try { return this.#handleEvent(event) }
    finally { this.#inputMethod = previousMethod; this.#closeReason = previousReason }
  }
  #handleEvent(event: Event): boolean {
    const previous = this.readOpen()
    let accepted = false
    let failed = false
    let firstError: unknown
    try {
      const result = this.#runtime.handle(event)
      accepted = result.ok
      if (result.ok) for (const command of result.commands) this.#options.command?.(command)
    } catch (error) { failed = true; firstError = error }
    // The controller may have committed before an application callback failed.
    // Complete its host projection and retain the original failure.
    try {
      this.reconcile(previous)
      if (accepted) this.#options.onUpdate?.()
    } catch (error) { if (!failed) { failed = true; firstError = error } }
    this.clearAdmission()
    if (failed) throw firstError
    return accepted
  }
  public refresh(): void {
    this.layers.assertWritable()
    this.reconcile(undefined)
    this.placement.reconcile?.()
  }
  public override completeMove(restoreFocus = true): void {
    super.completeMove(restoreFocus)
    if (restoreFocus) this.placement.reconcile?.()
  }
  public override disconnect(): void {
    try { super.disconnect() }
    finally { this.#disableTrigger(false) }
  }
}
