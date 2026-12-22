import type { LayerHostConnection, LayerHostTransferErrorCode, LayerReservation } from './layer-host.js'
import type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'
import type { Result } from '@sectile/core'
import {
  applyDrawerEvent,
  tryCreateDrawerState,
  type DrawerCommand,
  type DrawerEvent,
  type DrawerSide,
  type DrawerState,
} from '@sectile/core/drawer'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { assertPopupWritable, createDOMPopup, type DOMPopupConnection, type DOMLayerReparentErrorCode, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
import { createSwipeGesture, type SwipeGesture, type SwipeSurface, type SwipeThresholds } from './overlay/swipe-gesture.js'
import { dialogCapabilities } from './overlay/host/dialog-capabilities.js'
import { createEdgePlacement, type EdgePlacement } from './overlay/host/edge-placement.js'
import type { PopupEventCause, PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'

export type { DrawerSide } from '@sectile/core/drawer'

export interface DrawerOptions {
  readonly root: HTMLElement
  readonly trigger?: HTMLElement
  readonly overlay?: HTMLElement
  readonly handle?: HTMLElement
  readonly open?: boolean
  readonly defaultOpen?: boolean
  readonly side?: DrawerSide
  readonly disabled?: boolean
  readonly modal?: boolean
  readonly label?: string
  readonly labelledBy?: string
  readonly describedBy?: string
  readonly initialFocus?: HTMLElement
  readonly autoFocus?: boolean
  readonly restoreFocus?: boolean
  readonly restoreFocusTarget?: HTMLElement
  readonly trapFocus?: boolean
  readonly closeOnEscape?: boolean
  readonly closeOnInteractOutside?: boolean
  readonly closeOnFocusLeave?: boolean
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly swipeToDismiss?: boolean
  readonly swipeThreshold?: number
  readonly swipeVelocityThreshold?: number
  readonly onOpenChange?: PopupOpenChangeHandler
  readonly onInitialFocus?: () => void
  readonly onFocusRestore?: () => void
  readonly onUpdate?: () => void
  readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  readonly reservation?: LayerReservation
}

export type DrawerOpenChangeHandler = NonNullable<DrawerOptions['onOpenChange']>
export type DrawerInitialFocusHandler = NonNullable<DrawerOptions['onInitialFocus']>
export type DrawerFocusRestoreHandler = NonNullable<DrawerOptions['onFocusRestore']>
export type DrawerOpenChangeRequestHandler = NonNullable<DrawerOptions['onOpenChangeRequest']>
export type DrawerUpdateHandler = NonNullable<DrawerOptions['onUpdate']>
export interface DrawerGestureOptions {
  readonly side: DrawerSide
  readonly swipeToDismiss: boolean
  readonly swipeThreshold?: number
  readonly swipeVelocityThreshold?: number
}
export type DrawerGestureErrorCode = import('@sectile/core').CoreErrorCode | 'dom.drawer-options-invalid'
export interface DrawerConnection extends DOMPopupConnection<DrawerState, DrawerEvent> {
  /** Replace direction and swipe settings, cancelling any obsolete gesture. */
  syncGesture(options: DrawerGestureOptions): Result<void, DrawerGestureErrorCode>
}

export function createDrawer(options: DrawerOptions): FacadeConnection<DrawerConnection> {
  return unwrap(tryCreateDrawer(options))
}

export function tryCreateDrawer(options: DrawerOptions): Result<FacadeConnection<DrawerConnection>> {
  return createFacadeConnection(options, tryCreateDrawerConnection)
}

function tryCreateDrawerConnection(options: DrawerOptions): Result<DrawerConnection> {
  const side = options.side ?? 'bottom'
  const modal = options.modal ?? true
  const initial = tryCreateDrawerState(options.open ?? options.defaultOpen ?? false, side)
  if (!initial.ok) return initial
  const thresholds = validateSwipeThresholds(options)
  if (!thresholds.ok) return thresholds
  let connection: ManagedDrawer | undefined
  let snapshot = (): DrawerState => initial.value
  const painted = options.overlay === undefined ? [options.root] : [options.root, options.overlay]
  const gestureTarget = options.handle ?? options.root
  const gesture = createSwipeGesture({
    // A handle outside the surface receives its own presses.
    targets: options.root.contains(gestureTarget) ? [options.root] : [gestureTarget, options.root],
    find: () => connection?.swipeSurface(painted),
    thresholds: () => connection!.thresholds,
    protectSelection: true,
    dismiss: (_surface, event) => connection!.handleEvent('close', { inputMethod: 'pointer', reason: 'swipe', event }),
    open: () => snapshot().open,
  })
  const placement = createEdgePlacement({
    side: () => snapshot().side,
    open: () => snapshot().open,
    painted,
    swipe: gesture,
    swipeEnabled: options.swipeToDismiss !== false,
  })
  const popup = createDOMPopup<DrawerState, DrawerEvent, DrawerCommand>({
    root: options.root,
    ...(options.trigger === undefined ? {} : { trigger: options.trigger }),
    role: 'dialog',
    placement,
    capabilities: dialogCapabilities,
    modal,
    ...(options.label === undefined ? {} : { label: options.label }),
    ...(options.labelledBy === undefined ? {} : { labelledBy: options.labelledBy }),
    ...(options.describedBy === undefined ? {} : { describedBy: options.describedBy }),
    controlled: options.open !== undefined,
    initial,
    open: 'open',
    toggle: 'toggle',
    close: 'close',
    reducer: applyDrawerEvent,
    create: (open, state) => tryCreateDrawerState(open, state.side),
    read: (state) => state.open,
    interaction: options,
    interactionIntent: event => typeof event === 'object' && event.type === 'set-side' ? 'configure' : 'mutate',
    ...(options.initialFocus === undefined ? {} : { initialFocus: options.initialFocus }),
    autoFocus: options.autoFocus ?? true,
    restoreFocus: options.restoreFocus ?? true,
    ...(options.restoreFocusTarget === undefined ? {} : { restoreFocusTarget: options.restoreFocusTarget }),
    trapFocus: options.trapFocus ?? modal,
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? true,
    closeOnFocusLeave: options.closeOnFocusLeave ?? false,
    ...(options.overlay === undefined ? {} : { modalBranches: [options.overlay], backdrop: options.overlay }),
    onOpenChangeRequest: options.onOpenChangeRequest,
    ...(options.manageVisibility === undefined ? {} : { manageVisibility: options.manageVisibility }),
    retainExit: options.retainExit, layerHost: options.layerHost, reservation: options.reservation,
    onOpenChange: options.onOpenChange,
    command: (command) => command.type === 'request-initial-focus' ? options.onInitialFocus?.() : options.onFocusRestore?.(),
    onUpdate: () => { placement.update!(); options.onUpdate?.() },
  })
  if (!popup.ok) return popup
  snapshot = () => popup.value.getSnapshot().state
  connection = new ManagedDrawer(popup.value, options, thresholds.value, placement, gesture)
  return { ok: true, value: connection }
}

class ManagedDrawer implements DrawerConnection {
  readonly #popup: DOMPopupConnection<DrawerState, DrawerEvent>
  readonly #options: DrawerOptions
  readonly #placement: EdgePlacement
  readonly #gesture: SwipeGesture
  #thresholds: SwipeThresholds
  #swipeRequested: boolean
  #disabled: boolean
  #connected = true
  #configuring = false

  public constructor(popup: DOMPopupConnection<DrawerState, DrawerEvent>, options: DrawerOptions, thresholds: SwipeThresholds, placement: EdgePlacement, gesture: SwipeGesture) {
    this.#popup = popup
    this.#options = options
    this.#thresholds = thresholds
    this.#placement = placement
    this.#gesture = gesture
    this.#disabled = options.disabled === true
    this.#swipeRequested = options.swipeToDismiss !== false
  }

  public get thresholds(): SwipeThresholds { return this.#thresholds }

  public swipeSurface(painted: readonly HTMLElement[]): SwipeSurface | undefined {
    const { open, side } = this.#popup.getSnapshot().state
    return !open || this.#disabled || !this.#popup.getActive() ? undefined
      : { surface: this.#options.root, handle: this.#options.handle, painted, side }
  }

  public getSnapshot() { return this.#popup.getSnapshot() }
  public getActive(): boolean { return this.#popup.getActive() }
  public getLayerOrder(): number | null { return this.#popup.getLayerOrder() }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription { return this.#popup.subscribeLayerPresentation(listener) }
  public completeLayerExit(generation: number): Result<void> { return this.#popup.completeLayerExit(generation) }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.#popup.syncLayerParent(parent) }
  public syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode> { return this.#popup.syncLayerHost(host) }
  public syncDismissal(options: PopupDismissalOptions): Result<void> { return this.#popup.syncDismissal(options) }
  public syncBehavior(options: import('./overlay/popup/popup.connection.js').PopupBehaviorOptions): Result<void, import('./overlay/popup/popup.connection.js').PopupBehaviorErrorCode> { return this.#popup.syncBehavior(options) }
  public syncDisabled(disabled: boolean): Result<void> {
    const result = this.#popup.syncDisabled(disabled)
    if (result.ok) {
      this.#disabled = disabled
      // Reapplying the same enablement drops the press and its movement.
      if (disabled && this.#gesture.pending) this.#placement.setSwipeEnabled(this.#swipeRequested)
    }
    return result
  }
  public syncGesture(options: DrawerGestureOptions): Result<void, DrawerGestureErrorCode> {
    assertPopupWritable(this.#options.root)
    if (this.#configuring) return failResult('resource-rejection', 'dom.drawer-options-invalid', 'Drawer gesture configuration is already in progress.')
    const side = options.side, enabled = options.swipeToDismiss
    const state = tryCreateDrawerState(this.#popup.getSnapshot().state.open, side)
    if (!state.ok) return state
    const thresholds = validateSwipeThresholds(options)
    if (!thresholds.ok) return thresholds
    if (typeof enabled !== 'boolean') return failResult('construction', 'dom.drawer-options-invalid', 'Swipe enablement must be boolean.')
    const previousSide = this.#popup.getSnapshot().state.side
    if (previousSide === side && enabled === this.#swipeRequested && thresholds.value.distance === this.#thresholds.distance && thresholds.value.velocity === this.#thresholds.velocity) return okResult(undefined)
    let accepted = previousSide === side
    let failed = false, firstError: unknown
    this.#configuring = true
    try {
      if (!accepted) accepted = this.#popup.handleEvent({ type: 'set-side', side })
    } catch (error) { failed = true; firstError = error }
    try {
      // A callback can throw after Core has committed the direction.
      if (this.#connected && (accepted || (previousSide !== side && this.#popup.getSnapshot().state.side === side))) {
        this.#thresholds = thresholds.value
        this.#swipeRequested = enabled
        this.#placement.setSwipeEnabled(enabled)
      }
    } catch (error) { if (!failed) { failed = true; firstError = error } }
    finally { this.#configuring = false }
    if (failed) throw firstError
    return accepted ? okResult(undefined) : failResult('resource-rejection', 'dom.drawer-options-invalid', 'Drawer direction could not be synchronized.')
  }
  public syncControlledValue(open: boolean) {
    const result = this.#popup.syncControlledValue(open)
    this.#placement.update!()
    return result
  }
  public handleEvent(event: DrawerEvent, cause?: PopupEventCause): boolean {
    const handled = this.#popup.handleEvent(event, cause)
    this.#placement.update!()
    return handled
  }
  public refresh(): void { this.#popup.refresh(); this.#placement.update!() }
  public prepareMove(): void { this.#popup.prepareMove() }
  public completeMove(restoreFocus = true): void { this.#popup.completeMove(restoreFocus); if (restoreFocus) this.#placement.update!() }
  public suspend(): void { this.#popup.suspend() }
  public resume(): void { this.#popup.resume() }
  public disconnect(): void {
    assertPopupWritable(this.#options.root)
    this.#connected = false
    this.#popup.disconnect()
  }
}

function validateSwipeThresholds(options: Pick<DrawerOptions, 'swipeThreshold' | 'swipeVelocityThreshold'>): Result<SwipeThresholds> {
  const distance = options.swipeThreshold ?? 80
  const velocity = options.swipeVelocityThreshold ?? 0.5
  if (!Number.isFinite(distance) || distance < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-threshold', message: 'Swipe threshold must be a finite non-negative number.' } }
  if (!Number.isFinite(velocity) || velocity < 0) return { ok: false, error: { class: 'construction', code: 'invalid-swipe-velocity-threshold', message: 'Swipe velocity threshold must be a finite non-negative number.' } }
  return { ok: true, value: Object.freeze({ distance, velocity }) }
}

export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
