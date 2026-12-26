import type { LayerHostConnection, LayerHostTransferErrorCode, LayerReservation } from './layer-host.js'
import type { AnchorElement } from './position.js'
import type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupDismissalOptions } from './overlay/popup/popup.connection.js'
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'
import type { Result } from '@sectile/core'
import {
  createDrawerController,
  tryCreateDrawerState,
  type DrawerEvent,
  type DrawerSide,
  type DrawerState,
} from '@sectile/core/drawer'
import { failResult, okResult, unwrap } from '@sectile/core/result'
import { attemptAll, createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { assertPopupWritable, createDOMPopup, type DOMPopupConnection, type DOMLayerReparentErrorCode, type DOMLayerPresentationListener, type DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
import { createSurfaceSwipe, resolveSwipeThresholds } from './overlay/surface-swipe.js'
import type { SwipeThresholds } from './overlay/swipe-gesture.js'
import { dialogCapabilities } from './overlay/host/dialog-capabilities.js'
import { createEdgePlacement, type EdgePlacement } from './overlay/host/edge-placement.js'
import type { PopupEventCause, PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'

export type { DrawerSide } from '@sectile/core/drawer'

export interface DrawerOptions {
  readonly root: HTMLElement
  readonly trigger?: AnchorElement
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
  readonly restoreFocusTarget?: AnchorElement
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
  const initial = tryCreateDrawerState(options.open ?? options.defaultOpen ?? false, side)
  if (!initial.ok) return initial
  const thresholds = resolveSwipeThresholds(options.swipeThreshold, options.swipeVelocityThreshold)
  if (!thresholds.ok) return thresholds
  let connection: ManagedDrawer | undefined
  let snapshot = (): DrawerState => initial.value
  const painted = options.overlay === undefined ? [options.root] : [options.root, options.overlay]
  const gesture = createSurfaceSwipe({
    surface: options.root, handle: options.handle, painted,
    side: () => snapshot().side,
    open: () => snapshot().open,
    thresholds: () => connection!.thresholds,
    swipeable: () => connection?.swipeable === true,
    dismiss: (event) => connection!.handleEvent('close', { inputMethod: 'pointer', reason: 'swipe', event }),
  })
  const placement = createEdgePlacement({
    side: () => snapshot().side,
    open: () => snapshot().open,
    painted,
    swipe: gesture,
    swipeEnabled: options.swipeToDismiss !== false,
  })
  const popup = createDOMPopup<DrawerState, DrawerEvent>({
    ...options,
    create: (values, host) => createDrawerController({ ...values, side }, host),
    role: 'dialog',
    placement,
    capabilities: dialogCapabilities,
    backdrop: options.overlay,
    modal: options.modal ?? true,
    autoFocus: options.autoFocus ?? true,
    restoreFocus: options.restoreFocus ?? true,
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? true,
    closeOnFocusLeave: options.closeOnFocusLeave ?? false,
    onUpdate: () => { placement.update!(); options.onUpdate?.() },
  })
  if (!popup.ok) return popup
  snapshot = () => popup.value.getSnapshot().state
  connection = new ManagedDrawer(popup.value, options, thresholds.value, placement)
  return { ok: true, value: connection }
}

class ManagedDrawer implements DrawerConnection {
  readonly #popup: DOMPopupConnection<DrawerState, DrawerEvent>
  readonly #options: DrawerOptions
  readonly #placement: EdgePlacement
  #thresholds: SwipeThresholds
  #swipeRequested: boolean
  #connected = true
  #configuring = false

  public constructor(popup: DOMPopupConnection<DrawerState, DrawerEvent>, options: DrawerOptions, thresholds: SwipeThresholds, placement: EdgePlacement) {
    this.#popup = popup
    this.#options = options
    this.#thresholds = thresholds
    this.#placement = placement
    this.#swipeRequested = options.swipeToDismiss !== false
  }

  public get thresholds(): SwipeThresholds { return this.#thresholds }

  /** A disabled drawer can be swiped away too, as it can be closed in every other way. */
  public get swipeable(): boolean { return this.#popup.getActive() && this.#popup.getSnapshot().state.open }

  public getSnapshot() { return this.#popup.getSnapshot() }
  public getActive(): boolean { return this.#popup.getActive() }
  public getLayerOrder(): number | null { return this.#popup.getLayerOrder() }
  public subscribeLayerPresentation(listener: DOMLayerPresentationListener): DOMLayerPresentationSubscription { return this.#popup.subscribeLayerPresentation(listener) }
  public completeLayerExit(generation: number): Result<void> { return this.#popup.completeLayerExit(generation) }
  public syncLayerParent(parent: HTMLElement | null): Result<void, DOMLayerReparentErrorCode> { return this.#popup.syncLayerParent(parent) }
  public syncLayerHost(host: LayerHostConnection | undefined): Result<void, LayerHostTransferErrorCode> { return this.#popup.syncLayerHost(host) }
  public syncDismissal(options: PopupDismissalOptions): Result<void> { return this.#popup.syncDismissal(options) }
  public syncBehavior(options: import('./overlay/popup/popup.connection.js').PopupBehaviorOptions): Result<void, import('./overlay/popup/popup.connection.js').PopupBehaviorErrorCode> { return this.#popup.syncBehavior(options) }
  public syncDisabled(disabled: boolean): Result<void> { return this.#popup.syncDisabled(disabled) }
  public syncGesture(options: DrawerGestureOptions): Result<void, DrawerGestureErrorCode> {
    assertPopupWritable(this.#options.root)
    if (this.#configuring) return failResult('resource-rejection', 'dom.drawer-options-invalid', 'Drawer gesture configuration is already in progress.')
    const side = options.side, enabled = options.swipeToDismiss
    const state = tryCreateDrawerState(this.#popup.getSnapshot().state.open, side)
    if (!state.ok) return state
    const thresholds = resolveSwipeThresholds(options.swipeThreshold, options.swipeVelocityThreshold)
    if (!thresholds.ok) return thresholds
    if (typeof enabled !== 'boolean') return failResult('construction', 'dom.drawer-options-invalid', 'Swipe enablement must be boolean.')
    const previousSide = this.#popup.getSnapshot().state.side
    if (previousSide === side && enabled === this.#swipeRequested && thresholds.value.distance === this.#thresholds.distance && thresholds.value.velocity === this.#thresholds.velocity) return okResult(undefined)
    let accepted = previousSide === side
    this.#configuring = true
    try {
      attemptAll((attempt) => {
        attempt(() => { if (!accepted) accepted = this.#popup.handleEvent({ type: 'set-side', side }) })
        attempt(() => {
          // A callback can throw after Core has committed the direction.
          if (!this.#connected || !(accepted || (previousSide !== side && this.#popup.getSnapshot().state.side === side))) return
          this.#thresholds = thresholds.value
          this.#swipeRequested = enabled
          this.#placement.setSwipeEnabled(enabled)
        })
      })
    } finally { this.#configuring = false }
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

export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
