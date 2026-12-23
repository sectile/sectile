import { createDialog, type DialogConnection, type DialogOptions } from '@sectile/dom/dialog'
export type { LayerCloseReason, PopupOpenChangeRequestDetails } from './popup.js'
/** For an owner of the open state that opens from input of its own, which asks like any other. */
export { requestOpenChange } from '@sectile/dom/dialog'
import {
  type PopupOpenChangeRequestHandler,
  createPopupComponents,
  type PopupFactoryOptions,
  type PopupPartProps,
  type PopupPortalProps,
  type PopupRootComponent,
  type PopupRootEmits,
  type SwitchingPopupRootProps,
  type SwitchingPopupRootSlotProps,
} from './popup.js'
import type { PositionOptions } from '@sectile/dom/position'
import { swipeToDismiss } from '@sectile/dom/placement'
import { createSheet } from './sheet.js'
import { createHandlePart } from './surface-parts.js'

const parts = createPopupComponents({
  scope: 'dialog', role: 'dialog', modal: true, triggerMode: 'click', closeOnInteractOutside: true, sheet: createSheet,
  create: (options: PopupFactoryOptions): DialogConnection => createDialog(options as DialogOptions),
})

export const DialogRoot = parts.Root as unknown as PopupRootComponent<DialogRootProps, PopupRootEmits, DialogRootSlotProps>
export type DialogOpenChangeHandler = PopupFactoryOptions['onOpenChange']
export type DialogOpenChangeRequestHandler = PopupOpenChangeRequestHandler
export const DialogTrigger = parts.Trigger
export const DialogPortal = parts.Portal
export const DialogOverlay = parts.Overlay
export const DialogContent = parts.Content
/** The grip of the dialog while it is a sheet. While it is mounted, swiping that sheet down closes it. */
export const DialogHandle = /* @__PURE__ */ createHandlePart('SectileDialogHandle', (part) => parts.useRoot(part), swipeToDismiss)
export const DialogTitle = parts.Title
export const DialogDescription = parts.Description
export const DialogClose = parts.Close
/** A dialog is not placed against an element, so it takes no anchored option. */
export interface DialogRootProps extends Omit<SwitchingPopupRootProps, keyof PositionOptions | 'position' | 'anchor' | 'whenAnchorHidden'> {}
export type DialogRootSlotProps = SwitchingPopupRootSlotProps
export type DialogPartProps = PopupPartProps
export type DialogPortalProps = PopupPortalProps
