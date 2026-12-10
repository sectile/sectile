import * as alert from '@sectile/vue/alert-dialog'
import * as dialog from '@sectile/vue/dialog'
import * as drawer from '@sectile/vue/drawer'
import * as popover from '@sectile/vue/popover'
import * as tooltip from '@sectile/vue/tooltip'
import type {
  ButtonHTMLAttributes, Component, ComponentPublicInstance, HTMLAttributes, PublicProps, VNodeChild,
} from 'vue'
import AlertDialogContent from './UIAlertDialogContent.vue'
import DialogContent from './UIDialogContent.vue'
import DrawerContent from './UIDrawerContent.vue'
import SheetContent from './UISheetContent.vue'
import { UIAlertDialog as AlertDialog, UIDialog as Dialog, UIDrawer as Drawer, UIPopover as Popover, UISheet as Sheet } from './overlay-panel.composition'
import { TooltipHoverTrigger, TooltipSurface, UITooltip as Tooltip } from './tooltip'
import { withOverlayAnchor, withOverlayTrigger } from './overlay-trigger'
import { withAnimatedOverlayPart } from './overlay-part.motion'
import { withOverlayLayerPart } from './overlay-layer.style'
import { PopoverPanel, type PopoverPanelOptions } from './popover-panel'

type PopupPart<Attrs extends HTMLAttributes = HTMLAttributes, Slots = object> = new () =>
  Omit<ComponentPublicInstance, '$props' | '$slots' | '$el'> & {
    $props: dialog.DialogPartProps & Attrs & PublicProps
    $slots: { default?(): VNodeChild } & Slots
    $el: Node | null
  }

// Sectile's popup factory erases these declarations to Component. Restore the
// primitive props and native attributes at the boundary without wrapping the parts.
function popupPart<Attrs extends HTMLAttributes = HTMLAttributes, Slots = object>(component: Component): PopupPart<Attrs, Slots> {
  return component as unknown as PopupPart<Attrs, Slots>
}

function popupButton(component: Component) {
  return popupPart<ButtonHTMLAttributes>(component)
}

export { default as UIToastViewport, type ToastPosition } from './UIToastViewport.vue'
export { UIToast } from './toast.composition'

// Each Sectile popup scope injects its own root context and rejects parts used outside it.
// Drawer and Sheet share the drawer scope, so their parts are the same components.
export const UIAlertDialog: typeof AlertDialog = AlertDialog
export const UIAlertDialogContent: typeof AlertDialogContent = AlertDialogContent
export const UIAlertDialogTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(alert.AlertDialogTrigger))
export const UIAlertDialogOverlay = /* @__PURE__ */ popupPart(withOverlayLayerPart(alert.AlertDialogOverlay))
export const UIAlertDialogTitle = /* @__PURE__ */ popupPart(alert.AlertDialogTitle)
export const UIAlertDialogDescription = /* @__PURE__ */ popupPart(alert.AlertDialogDescription)
export const UIAlertDialogClose = /* @__PURE__ */ popupButton(alert.AlertDialogClose)

export const UIDialog: typeof Dialog = Dialog
export const UIDialogContent: typeof DialogContent = DialogContent
export const UIDialogTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(dialog.DialogTrigger))
export const UIDialogOverlay = /* @__PURE__ */ popupPart(withOverlayLayerPart(dialog.DialogOverlay))
export const UIDialogTitle = /* @__PURE__ */ popupPart(dialog.DialogTitle)
export const UIDialogDescription = /* @__PURE__ */ popupPart(dialog.DialogDescription)
export const UIDialogClose = /* @__PURE__ */ popupButton(dialog.DialogClose)

export const UIDrawer: typeof Drawer = Drawer
export const UIDrawerContent: typeof DrawerContent = DrawerContent
export const UIDrawerTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(drawer.DrawerTrigger))
export const UIDrawerOverlay = /* @__PURE__ */ popupPart(withOverlayLayerPart(drawer.DrawerOverlay))
export const UIDrawerHandle = /* @__PURE__ */ popupPart(drawer.DrawerHandle)
export const UIDrawerTitle = /* @__PURE__ */ popupPart(drawer.DrawerTitle)
export const UIDrawerDescription = /* @__PURE__ */ popupPart(drawer.DrawerDescription)
export const UIDrawerClose = /* @__PURE__ */ popupButton(drawer.DrawerClose)

export const UISheet: typeof Sheet = Sheet
export const UISheetContent: typeof SheetContent = SheetContent
export const UISheetTrigger = UIDrawerTrigger
export const UISheetOverlay = UIDrawerOverlay
export const UISheetHandle = UIDrawerHandle
export const UISheetTitle = UIDrawerTitle
export const UISheetDescription = UIDrawerDescription
export const UISheetClose = UIDrawerClose

export const UIPopover: typeof Popover = Popover
export const UIPopoverTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(popover.PopoverTrigger))
export const UIPopoverAnchor = /* @__PURE__ */ popupPart(withOverlayAnchor(popover.PopoverAnchor))
export const UIPopoverContent = /* @__PURE__ */ popupPart<HTMLAttributes & PopoverPanelOptions, { actions?(): VNodeChild }>(PopoverPanel)
export const UIPopoverTitle = /* @__PURE__ */ popupPart(popover.PopoverTitle)
export const UIPopoverDescription = /* @__PURE__ */ popupPart(popover.PopoverDescription)
export const UIPopoverClose = /* @__PURE__ */ popupButton(popover.PopoverClose)
export const UIPopoverArrow = /* @__PURE__ */ popupPart(popover.PopoverArrow)

export {
  HostPortal as UIAlertDialogPortal,
  HostPortal as UIDialogPortal,
  HostPortal as UIDrawerPortal,
  HostPortal as UISheetPortal,
  HostPortal as UIPopoverPortal,
  HostPortal as UITooltipPortal,
} from '@sectile/vue/host-provider'
export {
  ToastProvider as UIToastProvider,
  ToastPortal as UIToastPortal,
  ToastTitle as UIToastTitle,
  ToastDescription as UIToastDescription,
  ToastClose as UIToastClose,
  type ToastProviderSlotProps,
} from '@sectile/vue/toast'
export { createTooltipGroup as createUITooltipGroup } from '@sectile/vue/tooltip'
export const UITooltip: typeof Tooltip = Tooltip
export const UITooltipTrigger = /* @__PURE__ */ popupButton(TooltipHoverTrigger)
export const UITooltipContent = /* @__PURE__ */ popupPart(TooltipSurface)
export const UITooltipArrow = /* @__PURE__ */ popupPart(tooltip.TooltipArrow)
