import type { LayerHostConnection, LayerReservation } from './layer-host.js'
import type { AnchorElement } from './position.js'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import { createAlertDialogController, type AlertDialogEvent, type AlertDialogState } from '@sectile/core/alert-dialog'
import { createDOMPopup, type DOMPopupConnection, type PopupBehaviorOptions, type PopupBehaviorErrorCode, type PopupDismissalOptions as BaseDismissalOptions } from './overlay/popup/popup.connection.js'
import type { PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'
import { dialogCapabilities } from './overlay/host/dialog-capabilities.js'
import { freePlacement } from './overlay/host/placement-strategy.js'
export type { LayerCloseReason, PopupEventCause, PopupInputMethod, PopupOpenChangeDetails, PopupOpenChangeHandler, PopupOpenChangeRequestDetails, PopupOpenChangeRequestHandler } from './overlay/popup/popup.connection.js'

/** An alert dialog is always modal, so focus cannot leave it. */
export type PopupDismissalOptions = Omit<BaseDismissalOptions, 'closeOnFocusLeave'>
export type { PopupBehaviorOptions, PopupBehaviorErrorCode } from './overlay/popup/popup.connection.js'

export interface AlertDialogOptions {
  readonly root: HTMLElement; readonly trigger?: AnchorElement; readonly open?: boolean; readonly defaultOpen?: boolean; readonly disabled?: boolean
  readonly label?: string; readonly labelledBy?: string; readonly describedBy?: string; readonly initialFocus?: HTMLElement; readonly autoFocus?: boolean
  readonly overlay?: HTMLElement; readonly restoreFocus?: boolean; readonly restoreFocusTarget?: AnchorElement; readonly trapFocus?: boolean; readonly closeOnEscape?: boolean; readonly closeOnInteractOutside?: boolean
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler; readonly onInitialFocus?: () => void
  readonly onFocusRestore?: () => void; readonly onAnnounce?: () => void; readonly onUpdate?: () => void; readonly manageVisibility?: boolean
  readonly retainExit?: boolean
  readonly layerHost?: LayerHostConnection
  readonly reservation?: LayerReservation
}

export type AlertDialogOpenChangeHandler = NonNullable<AlertDialogOptions['onOpenChange']>
export type AlertDialogInitialFocusHandler = NonNullable<AlertDialogOptions['onInitialFocus']>
export type AlertDialogFocusRestoreHandler = NonNullable<AlertDialogOptions['onFocusRestore']>
export type AlertDialogAnnounceHandler = NonNullable<AlertDialogOptions['onAnnounce']>
export type AlertDialogOpenChangeRequestHandler = NonNullable<AlertDialogOptions['onOpenChangeRequest']>
export type AlertDialogUpdateHandler = NonNullable<AlertDialogOptions['onUpdate']>
export type AlertDialogBehaviorOptions = PopupBehaviorOptions & { readonly modal: true }
export interface AlertDialogConnection extends Omit<DOMPopupConnection<AlertDialogState, AlertDialogEvent>, 'syncDismissal'> {
  syncDismissal(options: PopupDismissalOptions): Result<void>
  syncBehavior(options: AlertDialogBehaviorOptions): Result<void, PopupBehaviorErrorCode>
}
export function createAlertDialog(o: AlertDialogOptions): FacadeConnection<AlertDialogConnection> {
  return unwrap(tryCreateAlertDialog(o))
}

export function tryCreateAlertDialog(o: AlertDialogOptions): Result<FacadeConnection<AlertDialogConnection>> {
  return createFacadeConnection(o, tryCreateAlertDialogConnection)
}

function tryCreateAlertDialogConnection(options: AlertDialogOptions): Result<AlertDialogConnection> {
  return createDOMPopup<AlertDialogState, AlertDialogEvent>({
    ...options,
    create: createAlertDialogController,
    role: 'alertdialog',
    placement: freePlacement,
    capabilities: dialogCapabilities,
    backdrop: options.overlay,
    modal: true,
    autoFocus: options.autoFocus ?? true,
    restoreFocus: options.restoreFocus ?? true,
    trapFocus: options.trapFocus ?? true,
    closeOnEscape: options.closeOnEscape ?? true,
    closeOnInteractOutside: options.closeOnInteractOutside ?? false,
    closeOnFocusLeave: false,
  })
}
export type { DOMLayerReparentErrorCode, DOMLayerPresentationErrorCode, DOMLayerPresentationSnapshot, DOMLayerPresentationListener, DOMLayerPresentationSubscription } from './overlay/popup/popup.connection.js'
