import * as alert from "@sectile/vue/alert-dialog";
import * as dialog from "@sectile/vue/dialog";
import * as drawer from "@sectile/vue/drawer";
import * as popover from "@sectile/vue/popover";
import * as tooltip from "@sectile/vue/tooltip";
import type {
  ButtonHTMLAttributes, Component, ComponentPublicInstance, HTMLAttributes, PublicProps, VNodeChild,
} from "vue";
import { scopeOverlayComponent } from "../../component-registration"
import AlertDialogContent from "./UIAlertDialogContent.vue"
import DialogContent from "./UIDialogContent.vue"
import DrawerContent from "./UIDrawerContent.vue"
import SheetContent from "./UISheetContent.vue"
import { UIAlertDialog as AlertDialog, UIDialog as Dialog, UIDrawer as Drawer, UIPopover as Popover, UISheet as Sheet } from "./overlay-panel.composition"
import { TooltipHoverTrigger, TooltipSurface, UITooltip as Tooltip } from "./tooltip"
import { withOverlayAnchor, withOverlayTrigger } from "./overlay-trigger";
import { withAnimatedOverlayPart } from "./overlay-part.motion";
import { withOverlayLayerPart } from "./overlay-layer.style";
import { PopoverPanel, type PopoverPanelOptions } from "./popover-panel";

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

type OverlayOwner = "AlertDialog" | "Dialog" | "Drawer" | "Sheet" | "Popover" | "Tooltip";

// These match the entries in public-registry.ts. Importing the registry here would
// put every component's metadata in the startup bundle of any app that uses overlays.
function root(owner: OverlayOwner) {
  return { kind: "component", owner } as const;
}

function part(owner: OverlayOwner) {
  return { kind: "part", owner } as const;
}

export { default as UIToastViewport, type ToastPosition } from "./UIToastViewport.vue";
export { UIToast } from "./toast.composition";

export const UIAlertDialog: typeof AlertDialog = /* @__PURE__ */ scopeOverlayComponent(AlertDialog, root("AlertDialog"))
export const UIAlertDialogContent: typeof AlertDialogContent = /* @__PURE__ */ scopeOverlayComponent(AlertDialogContent, part("AlertDialog"))
export const UIAlertDialogTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(alert.AlertDialogTrigger)), part("AlertDialog"))
export const UIAlertDialogOverlay = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayLayerPart(alert.AlertDialogOverlay)), part("AlertDialog"))
export const UIAlertDialogTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(alert.AlertDialogTitle), part("AlertDialog"))
export const UIAlertDialogDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(alert.AlertDialogDescription), part("AlertDialog"))
export const UIAlertDialogClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(alert.AlertDialogClose), part("AlertDialog"))

export const UIDialog: typeof Dialog = /* @__PURE__ */ scopeOverlayComponent(Dialog, root("Dialog"))
export const UIDialogContent: typeof DialogContent = /* @__PURE__ */ scopeOverlayComponent(DialogContent, part("Dialog"))
export const UIDialogTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(dialog.DialogTrigger)), part("Dialog"))
export const UIDialogOverlay = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayLayerPart(dialog.DialogOverlay)), part("Dialog"))
export const UIDialogTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(dialog.DialogTitle), part("Dialog"))
export const UIDialogDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(dialog.DialogDescription), part("Dialog"))
export const UIDialogClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(dialog.DialogClose), part("Dialog"))

const drawerTrigger = /* @__PURE__ */ popupButton(withOverlayTrigger(drawer.DrawerTrigger))
const drawerOverlay = /* @__PURE__ */ popupPart(withOverlayLayerPart(drawer.DrawerOverlay))
const drawerHandle = /* @__PURE__ */ popupPart(drawer.DrawerHandle)
const drawerTitle = /* @__PURE__ */ popupPart(drawer.DrawerTitle)
const drawerDescription = /* @__PURE__ */ popupPart(drawer.DrawerDescription)
const drawerClose = /* @__PURE__ */ popupButton(drawer.DrawerClose)

export const UIDrawer: typeof Drawer = /* @__PURE__ */ scopeOverlayComponent(Drawer, root("Drawer"))
export const UIDrawerContent: typeof DrawerContent = /* @__PURE__ */ scopeOverlayComponent(DrawerContent, part("Drawer"))
export const UIDrawerTrigger = /* @__PURE__ */ scopeOverlayComponent(drawerTrigger, part("Drawer"))
export const UIDrawerOverlay = /* @__PURE__ */ scopeOverlayComponent(drawerOverlay, part("Drawer"))
export const UIDrawerHandle = /* @__PURE__ */ scopeOverlayComponent(drawerHandle, part("Drawer"))
export const UIDrawerTitle = /* @__PURE__ */ scopeOverlayComponent(drawerTitle, part("Drawer"))
export const UIDrawerDescription = /* @__PURE__ */ scopeOverlayComponent(drawerDescription, part("Drawer"))
export const UIDrawerClose = /* @__PURE__ */ scopeOverlayComponent(drawerClose, part("Drawer"))

export const UISheet: typeof Sheet = /* @__PURE__ */ scopeOverlayComponent(Sheet, root("Sheet"))
export const UISheetContent: typeof SheetContent = /* @__PURE__ */ scopeOverlayComponent(SheetContent, part("Sheet"))
export const UISheetTrigger = /* @__PURE__ */ scopeOverlayComponent(drawerTrigger, part("Sheet"))
export const UISheetOverlay = /* @__PURE__ */ scopeOverlayComponent(drawerOverlay, part("Sheet"))
export const UISheetHandle = /* @__PURE__ */ scopeOverlayComponent(drawerHandle, part("Sheet"))
export const UISheetTitle = /* @__PURE__ */ scopeOverlayComponent(drawerTitle, part("Sheet"))
export const UISheetDescription = /* @__PURE__ */ scopeOverlayComponent(drawerDescription, part("Sheet"))
export const UISheetClose = /* @__PURE__ */ scopeOverlayComponent(drawerClose, part("Sheet"))

export const UIPopover: typeof Popover = /* @__PURE__ */ scopeOverlayComponent(Popover, root("Popover"))
export const UIPopoverTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(withOverlayTrigger(popover.PopoverTrigger)), part("Popover"))
export const UIPopoverAnchor = /* @__PURE__ */ scopeOverlayComponent(popupPart(withOverlayAnchor(popover.PopoverAnchor)), part("Popover"))
export const UIPopoverContent = /* @__PURE__ */ scopeOverlayComponent(
  popupPart<HTMLAttributes & PopoverPanelOptions, { actions?(): VNodeChild }>(PopoverPanel),
  part("Popover"),
)
export const UIPopoverTitle = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverTitle), part("Popover"))
export const UIPopoverDescription = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverDescription), part("Popover"))
export const UIPopoverClose = /* @__PURE__ */ scopeOverlayComponent(popupButton(popover.PopoverClose), part("Popover"))
export const UIPopoverArrow = /* @__PURE__ */ scopeOverlayComponent(popupPart(popover.PopoverArrow), part("Popover"))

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
export const UITooltip: typeof Tooltip = /* @__PURE__ */ scopeOverlayComponent(Tooltip, root("Tooltip"))
export const UITooltipTrigger = /* @__PURE__ */ scopeOverlayComponent(popupButton(TooltipHoverTrigger), part("Tooltip"))
export const UITooltipContent = /* @__PURE__ */ scopeOverlayComponent(popupPart(TooltipSurface), part("Tooltip"))
export const UITooltipArrow = /* @__PURE__ */ scopeOverlayComponent(popupPart(tooltip.TooltipArrow), part("Tooltip"))
