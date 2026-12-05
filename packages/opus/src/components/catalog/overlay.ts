import * as alert from "@sectile/vue/alert-dialog";
import * as dialog from "@sectile/vue/dialog";
import * as drawer from "@sectile/vue/drawer";
import * as popover from "@sectile/vue/popover";
import * as tooltip from "@sectile/vue/tooltip";
import type {
  ButtonHTMLAttributes, Component, ComponentPublicInstance, HTMLAttributes, PublicProps, VNodeChild,
} from "vue";
import { scopeOverlayComponent } from "../../component-registration"
import { publicComponents } from "../../public-registry"
import AlertDialogContent from "./UIAlertDialogContent.vue"
import DialogContent from "./UIDialogContent.vue"
import DrawerContent from "./UIDrawerContent.vue"
import SheetContent from "./UISheetContent.vue"
import { UIAlertDialog as AlertDialog, UIDialog as Dialog, UIDrawer as Drawer, UIPopover as Popover, UISheet as Sheet } from "./panel-composition"
import { UITooltip as Tooltip } from "./tooltip"
import { withOverlayAnchor, withOverlayTrigger } from "./overlay-trigger";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { withOverlayLayerPart } from "./overlay-layer-style";
import { PopoverPanel, type PopoverCloseButtonOptions } from "./popover-content";

type PopupPart<Attrs extends HTMLAttributes = HTMLAttributes, Slots = object> = new () =>
  Omit<ComponentPublicInstance, "$props" | "$slots" | "$el"> & {
    $props: dialog.DialogPartProps & Attrs & PublicProps;
    $slots: { default?(): VNodeChild } & Slots;
    $el: Node | null;
  };

// Sectile's popup factory erases these declarations to Component. Restore the
// primitive props and native attributes at the boundary without wrapping the parts.
function popupPart<Attrs extends HTMLAttributes = HTMLAttributes, Slots = object>(component: Component): PopupPart<Attrs, Slots> {
  return component as unknown as PopupPart<Attrs, Slots>;
}

function popupButton(component: Component) {
  return popupPart<ButtonHTMLAttributes>(component);
}

export { default as UIToastViewport, type ToastPosition } from "./UIToastViewport.vue";
export { UIToast } from "./toast-composition";

export const UIAlertDialog: typeof AlertDialog = /* @__PURE__ */ scopeOverlayComponent(AlertDialog, publicComponents.AlertDialog)
export const UIAlertDialogContent: typeof AlertDialogContent = /* @__PURE__ */ scopeOverlayComponent(AlertDialogContent, publicComponents.AlertDialogContent)
export const UIAlertDialogTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(alert.AlertDialogTrigger)), publicComponents.AlertDialogTrigger)
export const UIAlertDialogOverlay = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayLayerPart(alert.AlertDialogOverlay)), publicComponents.AlertDialogOverlay)
export const UIAlertDialogTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(alert.AlertDialogTitle), publicComponents.AlertDialogTitle)
export const UIAlertDialogDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(alert.AlertDialogDescription), publicComponents.AlertDialogDescription)
export const UIAlertDialogClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(alert.AlertDialogClose), publicComponents.AlertDialogClose)

export const UIDialog: typeof Dialog = /* @__PURE__ */ scopeOverlayComponent(Dialog, publicComponents.Dialog)
export const UIDialogContent: typeof DialogContent = /* @__PURE__ */ scopeOverlayComponent(DialogContent, publicComponents.DialogContent)
export const UIDialogTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(dialog.DialogTrigger)), publicComponents.DialogTrigger)
export const UIDialogOverlay = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayLayerPart(dialog.DialogOverlay)), publicComponents.DialogOverlay)
export const UIDialogTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(dialog.DialogTitle), publicComponents.DialogTitle)
export const UIDialogDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(dialog.DialogDescription), publicComponents.DialogDescription)
export const UIDialogClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(dialog.DialogClose), publicComponents.DialogClose)

const drawerTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(drawer.DrawerTrigger))
const drawerOverlay = /* @__PURE__ */ popupPart(withOverlayLayerPart(drawer.DrawerOverlay))
const drawerHandle = /* @__PURE__ */ popupPart(drawer.DrawerHandle)
const drawerTitle = /* @__PURE__ */ popupPart(drawer.DrawerTitle)
const drawerDescription = /* @__PURE__ */ popupPart(drawer.DrawerDescription)
const drawerClose = /* @__PURE__ */ popupButton(drawer.DrawerClose)

export const UIDrawer: typeof Drawer = /* @__PURE__ */ scopeOverlayComponent(Drawer, publicComponents.Drawer)
export const UIDrawerContent: typeof DrawerContent = /* @__PURE__ */ scopeOverlayComponent(DrawerContent, publicComponents.DrawerContent)
export const UIDrawerTrigger = /* @__PURE__ */ scopeOverlayComponent(drawerTrigger, publicComponents.DrawerTrigger)
export const UIDrawerOverlay = /* @__PURE__ */ scopeOverlayComponent(drawerOverlay, publicComponents.DrawerOverlay)
export const UIDrawerHandle = /* @__PURE__ */ scopeOverlayComponent(drawerHandle, publicComponents.DrawerHandle)
export const UIDrawerTitle = /* @__PURE__ */ scopeOverlayComponent(drawerTitle, publicComponents.DrawerTitle)
export const UIDrawerDescription = /* @__PURE__ */ scopeOverlayComponent(drawerDescription, publicComponents.DrawerDescription)
export const UIDrawerClose = /* @__PURE__ */ scopeOverlayComponent(drawerClose, publicComponents.DrawerClose)

export const UISheet: typeof Sheet = /* @__PURE__ */ scopeOverlayComponent(Sheet, publicComponents.Sheet)
export const UISheetContent: typeof SheetContent = /* @__PURE__ */ scopeOverlayComponent(SheetContent, publicComponents.SheetContent)
export const UISheetTrigger = /* @__PURE__ */ scopeOverlayComponent(drawerTrigger, publicComponents.SheetTrigger)
export const UISheetOverlay = /* @__PURE__ */ scopeOverlayComponent(drawerOverlay, publicComponents.SheetOverlay)
export const UISheetHandle = /* @__PURE__ */ scopeOverlayComponent(drawerHandle, publicComponents.SheetHandle)
export const UISheetTitle = /* @__PURE__ */ scopeOverlayComponent(drawerTitle, publicComponents.SheetTitle)
export const UISheetDescription = /* @__PURE__ */ scopeOverlayComponent(drawerDescription, publicComponents.SheetDescription)
export const UISheetClose = /* @__PURE__ */ scopeOverlayComponent(drawerClose, publicComponents.SheetClose)

export const UIPopover: typeof Popover = /* @__PURE__ */ scopeOverlayComponent(Popover, publicComponents.Popover)
export const UIPopoverTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(popover.PopoverTrigger)), publicComponents.PopoverTrigger)
export const UIPopoverAnchor = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayAnchor(popover.PopoverAnchor)), publicComponents.PopoverAnchor)
export const UIPopoverContent = /* @__PURE__ */ scopeOverlayComponent(
  popupPart<HTMLAttributes & PopoverCloseButtonOptions, { actions?(): VNodeChild }>(PopoverPanel),
  publicComponents.PopoverContent,
)
export const UIPopoverTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverTitle), publicComponents.PopoverTitle)
export const UIPopoverDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverDescription), publicComponents.PopoverDescription)
export const UIPopoverClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(popover.PopoverClose), publicComponents.PopoverClose)
export const UIPopoverArrow = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverArrow), publicComponents.PopoverArrow)

export {
  HostPortal as UIAlertDialogPortal,
  HostPortal as UIDialogPortal,
  HostPortal as UIDrawerPortal,
  HostPortal as UISheetPortal,
  HostPortal as UIPopoverPortal,
  HostPortal as UITooltipPortal,
} from "@sectile/vue/host-provider";
export {
  ToastProvider as UIToastProvider,
  ToastPortal as UIToastPortal,
  ToastTitle as UIToastTitle,
  ToastDescription as UIToastDescription,
  ToastClose as UIToastClose,
  type ToastProviderSlotProps,
} from "@sectile/vue/toast";
export { createTooltipGroup as createUITooltipGroup } from "@sectile/vue/tooltip";
export const UITooltip: typeof Tooltip = /* @__PURE__ */ scopeOverlayComponent(Tooltip, publicComponents.Tooltip)
export const UITooltipTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(tooltip.TooltipTrigger), publicComponents.TooltipTrigger)
export const UITooltipContent = /* @__PURE__ */ scopeOverlayComponent(popupPart(withAnimatedOverlayPart(tooltip.TooltipContent, { frame: true })), publicComponents.TooltipContent)
export const UITooltipArrow = /* @__PURE__ */ scopeOverlayComponent(popupPart(tooltip.TooltipArrow), publicComponents.TooltipArrow)
