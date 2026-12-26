import type { Result } from '@sectile/core'
import { okResult, failResult } from '@sectile/core/result'
import type { LayerPolicy } from '@sectile/core/layer-stack'
export type PopupBehaviorErrorCode = import('@sectile/core').CoreErrorCode | 'dom.popup-options-invalid'
import type { AlertDialogControllerOptions, AlertDialogEvent } from '@sectile/core/alert-dialog'
import type { InteractionState, InteractionStateInput } from '@sectile/core/interaction'
import { closingInputMethod, isPopupInputMethod, OpenChangeCause, requestOpenChange, type LayerCloseReason, type PopupEventCause, type PopupInputMethod, type PopupOpenChangeHandler, type PopupOpenChangeRequestHandler } from '../open-change.js'
export { requestOpenChange } from '../open-change.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from '../open-change.js'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { attemptAll, ControllerView } from '@sectile/core/adapter-runtime'
import { createDisabledOwner, isTriggerDisabled, setInteractionAttributes } from '../../interaction/interaction.attributes.js'
import type { AnchorElement } from '../../internal/anchor-element.js'
import { ConnectionListeners } from '../../internal/connection-listeners.js'
import { holdsFocus } from '../../internal/focus-loss.js'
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
  readonly restoreFocusTarget?: AnchorElement | null | undefined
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
  readonly trigger: AnchorElement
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

/** The events that every family takes. A close may say its reason, by which the focus goes back or stays. */
type OpenChangeEvent = AlertDialogEvent

/** What a popup needs from the controller of its family. */
interface PopupController<State, Event> {
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  preview(event: Event | OpenChangeEvent): Result<State>
  handleEvent(event: Event | OpenChangeEvent): { readonly ok: boolean }
  syncControlledValue(open: boolean): Result<RevisionSnapshot<State>>
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
}

export interface DOMPopupOptions<State extends { readonly open: boolean }, Event> {
  /** Makes the controller of the family. `admit` refuses an open state that there is no layer for. */
  readonly create: (
    options: AlertDialogControllerOptions, host: { readonly admit: (open: boolean) => Result<unknown> },
  ) => Result<PopupController<State, Event>>
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly onInitialFocus?: (() => void) | undefined
  readonly onFocusRestore?: (() => void) | undefined
  readonly onAnnounce?: (() => void) | undefined
  readonly root: HTMLElement
  readonly trigger?: AnchorElement | undefined
  readonly role: 'dialog' | 'alertdialog' | 'tooltip'
  readonly placement: OverlayPlacementStrategy
  readonly capabilities?: OverlayCapabilityFactories
  readonly modal?: boolean
  readonly label?: string | undefined
  readonly labelledBy?: string | undefined
  readonly describedBy?: string | undefined
  readonly triggerMode?: 'click' | 'focus-hover'
  readonly bindFocusHover?: (hooks: PopupFocusHoverHooks) => PopupFocusHoverBinding
  readonly initialFocus?: HTMLElement | undefined
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  /** Borrowed initiating target, independent of a trigger's event/ARIA ownership. */
  readonly restoreFocusTarget?: AnchorElement | undefined
  /** Unset follows the modality of the current placement. */
  readonly trapFocus?: boolean | undefined
  /** Takes focus that has to be inside when `initialFocus` is unset; default is the first focusable element. */
  readonly focusTarget?: () => HTMLElement | undefined
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  readonly closeOnFocusLeave?: boolean
  /** The positioning reference when it is not the trigger. */
  readonly anchor?: () => AnchorElement | undefined
  readonly interactOutsideExclusions?: readonly HTMLElement[] | undefined
  /** Overlay painted directly below the root by a top-layer host. */
  readonly backdrop?: HTMLElement | undefined
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler | undefined
  readonly onOpenChange?: PopupOpenChangeHandler | undefined
  readonly onUpdate?: (() => void) | undefined
  readonly manageVisibility?: boolean | undefined
  readonly retainExit?: boolean | undefined
  readonly layerHost?: LayerHostConnection | undefined
  readonly reservation?: LayerReservation | undefined
  readonly onPresentationSuspend?: () => void
  readonly onPresentationResume?: () => void
}

/** Wrapper cleanup checks the popup owner before releasing its own resources. */
export function assertPopupWritable(root: HTMLElement): void {
  getDOMLayerManager(root).assertWritable()
}

/** Connects a popup to its controller of Core: the trigger with its ARIA, and the layer, focus and place of one overlay. */
export function createDOMPopup<State extends { readonly open: boolean }, Event>(options: DOMPopupOptions<State, Event>): Result<DOMPopupConnection<State, Event> & PlacementSwitchable> {
  assertPopupWritable(options.root)
  if (!isFocusReturnTarget(options.restoreFocusTarget)) {
    throw new TypeError('Popup focus return requires an element reference.')
  }
  const prepared = options.placement.prepare?.()
  if (prepared !== undefined && !prepared.ok) return prepared
  return new ConnectedPopup(options).connect()
}

class ConnectedPopup<State extends { readonly open: boolean }, Event> extends OverlayHost implements DOMPopupConnection<State, Event> {
  readonly #options: DOMPopupOptions<State, Event>
  #controller!: PopupController<State, Event>
  #view!: ControllerView
  /** The open state that is shown. */
  #projectedOpen = false
  readonly #cause = new OpenChangeCause()
  readonly #listeners = new ConnectionListeners()
  readonly #click: (event: MouseEvent) => void
  readonly #disableTrigger: (disabled: boolean) => void
  /** The trigger that says whether the popup is open, and whether it said so before. */
  readonly #expander: { readonly element: Element; readonly authored: boolean } | undefined
  #focusHover: PopupFocusHoverBinding | undefined
  #behavior: PopupBehaviorOptions

  public constructor(options: DOMPopupOptions<State, Event>) {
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
    const { trigger } = options
    this.#options = options
    this.#expander = trigger === undefined || options.triggerMode === 'focus-hover'
      ? undefined
      : { element: trigger, authored: trigger.getAttribute('aria-expanded') !== null }
    this.#behavior = {
      modal: options.modal === true, autoFocus: options.autoFocus === true,
      restoreFocus: options.restoreFocus === true, trapFocus: options.trapFocus,
      restoreFocusTarget: options.restoreFocusTarget,
      initialFocus: options.initialFocus, label: options.label, labelledBy: options.labelledBy,
      describedBy: options.describedBy, interactOutsideExclusions: options.interactOutsideExclusions?.slice(),
    }
    this.#disableTrigger = createDisabledOwner(trigger)
    this.#click = (event): void => {
      if (!isTriggerDisabled(trigger)) this.#request('toggle', { inputMethod: event.detail === 0 ? 'keyboard' : 'pointer', reason: 'trigger', event, trigger })
    }
  }

  /** Accept the initial state, then connect the host before native custom-element callbacks can run. */
  public connect(): Result<DOMPopupConnection<State, Event> & PlacementSwitchable> {
    const options = this.#options, { root, open, defaultOpen, disabled = false } = options
    const created = options.create({
      ...(open === undefined ? {} : { open }),
      ...(defaultOpen === undefined ? {} : { defaultOpen }),
      disabled,
      onOpenChange: (next) => { options.onOpenChange?.(next, this.#cause.told(next)) },
      onInitialFocus: () => { options.onInitialFocus?.() },
      onFocusRestore: () => { options.onFocusRestore?.() },
      onAnnounce: () => { options.onAnnounce?.() },
    }, { admit: (next) => this.admit(next) })
    if (!created.ok) return created
    this.#controller = created.value
    this.#projectedOpen = this.readOpen()
    this.#view = new ControllerView(created.value, () => { this.#show() }, () => { options.onUpdate?.() })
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
    setInteractionAttributes(root, { disabled })
    this.#disableTrigger(disabled)
    this.bind()
    this.reconcile(false)
    return { ok: true, value: this }
  }

  public readOpen(): boolean { return this.getSnapshot().state.open }
  public revision(): number { return this.getSnapshot().revision }
  public behavior(): PopupBehaviorOptions & { readonly trapFocus: boolean } {
    const modal = this.presentedModal ?? this.#behavior.modal
    return { ...this.#behavior, modal, trapFocus: this.#behavior.trapFocus ?? modal }
  }
  public focusTarget(): HTMLElement | undefined { return this.#behavior.initialFocus ?? this.#options.focusTarget?.() }
  public requestClose(reason: OverlayCloseRequest, input: globalThis.Event | undefined): boolean {
    // A refused request still consumes its input.
    return this.#request('close', { inputMethod: closingInputMethod(reason, input), reason, event: input }) !== false
  }
  protected exclusions(): readonly HTMLElement[] | undefined { return this.#behavior.interactOutsideExclusions }
  protected transition(open: boolean, previous: boolean | undefined): boolean {
    const root = this.#options.root
    // A pointer opening returns focus only when focus has moved into the popup.
    const keepFocus = !open && previous === true && this.#focusHover?.hoverOpened?.() === true
      && !holdsFocus(root)
    this.#focusHover?.syncOpen?.(open)
    if (!open && previous === true) this.#focusHover?.cancelPending()
    return this.#cause.returnsFocus() && !keepFocus
  }
  protected project(open: boolean): void { this.#expander?.element.setAttribute('aria-expanded', String(open)) }
  protected bindFamily(): void {
    const options = this.#options
    if (options.bindFocusHover !== undefined) {
      const binding = options.bindFocusHover({ readOpen: () => this.readOpen(),
        request: (open, inputMethod, event) => this.#request(open ? 'open' : 'close',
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
    this.#view.tell(true)
  }

  public getSnapshot(): RevisionSnapshot<State> { return this.#controller.getSnapshot() }
  /** Shows an accepted state, before a callback of the application hears of it. */
  #show(): void {
    this.#cause.show()
    const previous = this.#projectedOpen
    this.#projectedOpen = this.readOpen()
    this.reconcile(previous)
  }
  protected ancestorClosed(): void {
    const reason = 'ancestor-closed'
    this.#view.run(() => this.#cause.run('programmatic', reason, () => {
      attemptAll((attempt) => {
        attempt(() => { if (this.readOpen()) requestOpenChange(this.#options.onOpenChangeRequest, false, { reason }) })
        attempt(() => { this.#controller.handleEvent({ type: 'set-open', open: false, reason }) })
        // A refused close keeps its model, not the right to show a branch whose ancestor closed.
        attempt(() => { if (this.readOpen()) this.quarantine() })
      })
    }))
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
    const result = this.#controller.syncInteraction({ disabled })
    if (!result.ok) return result
    setInteractionAttributes(this.#options.root, result.value)
    this.#disableTrigger(result.value.disabled)
    return okResult(undefined)
  }
  public syncControlledValue(open: boolean): Result<RevisionSnapshot<State>> {
    this.layers.assertWritable()
    try {
      const result = this.#view.run(() => this.#controller.syncControlledValue(open))
      if (result.ok) this.#focusHover?.settled?.()
      return result
    } finally { this.clearAdmission() }
  }
  public handleEvent(event: Event, cause?: PopupEventCause): boolean {
    return this.#request(event, cause) === true
  }
  /** Asks before the popup opens or closes, then sends the event. Null when it was refused or its handler led elsewhere. */
  #request(event: Event | OpenChangeEvent, cause: PopupEventCause = {}): boolean | null {
    const { inputMethod = 'programmatic', reason = reasonOf(event) ?? 'programmatic' } = cause
    if (!isPopupInputMethod(inputMethod)) return false
    this.layers.assertWritable()
    const lead = this.#controller.preview(event), { revision, state } = this.getSnapshot()
    let sent = event
    if (lead.ok && lead.value.open !== state.open) {
      const { open } = lead.value, active = this.getActive()
      if (!requestOpenChange(this.#options.onOpenChangeRequest, open, { ...cause, inputMethod, reason })) return null
      // The handler may have changed or released this popup itself.
      if (this.revision() !== revision || this.getActive() !== active) return null
      if (!open) sent = { type: 'set-open', open, reason }
    }
    try {
      return this.#view.run(() => this.#cause.run(inputMethod, reason, () => this.#controller.handleEvent(sent).ok))
    } finally { this.clearAdmission() }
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
  protected override released(): void {
    this.#view.disconnect()
    this.#disableTrigger(false)
    // Nothing is open any more. A trigger that said nothing before goes back to that.
    if (this.#expander?.authored === true) this.project(false)
    else this.#expander?.element.removeAttribute('aria-expanded')
  }
}

function reasonOf(event: unknown): LayerCloseReason | undefined {
  return typeof event === 'object' ? (event as { readonly reason?: LayerCloseReason } | null)?.reason : undefined
}
