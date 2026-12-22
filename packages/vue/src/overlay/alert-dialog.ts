import { createAlertDialog, type AlertDialogConnection, type AlertDialogOptions } from '@sectile/dom/alert-dialog'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'
import {
  createPopupComponents,
  type PopupOpenChangeRequestHandler,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootComponent,
  type PopupRootProps,
  type PopupRootSlotProps,
} from './popup.js'
import type { PositionOptions } from '@sectile/dom/position'

const parts = createPopupComponents({
  scope: 'alert-dialog', role: 'alertdialog', modal: true, triggerMode: 'click',
  create: (options: PopupFactoryOptions): AlertDialogConnection => {
    const { modal: _modal, ...alertOptions } = options
    return createAlertDialog(alertOptions as AlertDialogOptions)
  },
})

export const AlertDialogRoot: PopupRootComponent<AlertDialogRootProps> = parts.Root
export type AlertDialogOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type AlertDialogOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export const AlertDialogTrigger = parts.Trigger
export const AlertDialogPortal = parts.Portal
export const AlertDialogOverlay = parts.Overlay
export const AlertDialogContent = parts.Content
export const AlertDialogTitle = parts.Title
export const AlertDialogDescription = parts.Description
export const AlertDialogClose = parts.Close
/** An alert dialog is always modal and is not placed against an element. */
export interface AlertDialogRootProps extends Omit<PopupRootProps,
  keyof PositionOptions | 'position' | 'anchor' | 'whenAnchorHidden' | 'modal' | 'closeOnFocusLeave'> {}
export type AlertDialogRootSlotProps = PopupRootSlotProps
export type AlertDialogPartProps = PopupPartProps
export type AlertDialogPortalProps = PopupPortalProps
