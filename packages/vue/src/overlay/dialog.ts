import { createDialog, type DialogConnection, type DialogOptions } from '@sectile/dom/dialog'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'
import {
  type PopupOpenChangeRequestHandler,
  createPopupComponents,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootComponent,
  type PopupRootProps,
  type PopupRootSlotProps,
} from './popup.js'
import type { PositionOptions } from '@sectile/dom/position'

const parts = createPopupComponents({
  scope: 'dialog', role: 'dialog', modal: true, triggerMode: 'click', closeOnInteractOutside: true,
  create: (options: PopupFactoryOptions): DialogConnection => createDialog(options as DialogOptions),
})

export const DialogRoot: PopupRootComponent<DialogRootProps> = parts.Root
export type DialogOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type DialogOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export const DialogTrigger = parts.Trigger
export const DialogPortal = parts.Portal
export const DialogOverlay = parts.Overlay
export const DialogContent = parts.Content
export const DialogTitle = parts.Title
export const DialogDescription = parts.Description
export const DialogClose = parts.Close
/** A dialog is not placed against an element, so it takes no anchored option. */
export interface DialogRootProps extends Omit<PopupRootProps, keyof PositionOptions | 'position' | 'anchor' | 'whenAnchorHidden'> {}
export type DialogRootSlotProps = PopupRootSlotProps
export type DialogPartProps = PopupPartProps
export type DialogPortalProps = PopupPortalProps
