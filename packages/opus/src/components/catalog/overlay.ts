import * as alert from "@sectile/vue/alert-dialog";
import * as dialog from "@sectile/vue/dialog";
import * as drawer from "@sectile/vue/drawer";
import * as popover from "@sectile/vue/popover";
import * as tooltip from "@sectile/vue/tooltip";
import type {
  ButtonHTMLAttributes, Component, ComponentPublicInstance, HTMLAttributes, PublicProps, VNodeChild,
} from "vue";
import { withOverlayAnchor, withOverlayTrigger } from "./overlay-trigger";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { withOverlayLayerPart } from "./overlay-layer-style";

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

export { default as UIAlertDialogContent } from "./UIAlertDialogContent.vue";
export { default as UIDialogContent } from "./UIDialogContent.vue";
export { default as UIDrawerContent } from "./UIDrawerContent.vue";
export { default as UISheetContent } from "./UISheetContent.vue";
export { default as UIToastViewport, type ToastPosition } from "./UIToastViewport.vue";
export { UITooltip } from "./tooltip";
export { UIToast } from "./toast-composition";
export { UIAlertDialog, UIDialog, UIDrawer, UIPopover, UISheet } from "./panel-composition";
export const UIAlertDialogTrigger = popupButton(withOverlayTrigger(alert.AlertDialogTrigger));
export const UIAlertDialogOverlay = popupPart(withOverlayLayerPart(alert.AlertDialogOverlay));
export const UIAlertDialogTitle = popupPart(alert.AlertDialogTitle);
export const UIAlertDialogDescription = popupPart(alert.AlertDialogDescription);
export const UIAlertDialogClose = popupButton(alert.AlertDialogClose);

export const UIDialogTrigger = popupButton(withOverlayTrigger(dialog.DialogTrigger));
export const UIDialogOverlay = popupPart(withOverlayLayerPart(dialog.DialogOverlay));
export const UIDialogTitle = popupPart(dialog.DialogTitle);
export const UIDialogDescription = popupPart(dialog.DialogDescription);
export const UIDialogClose = popupButton(dialog.DialogClose);

export const UIDrawerTrigger = popupButton(withOverlayTrigger(drawer.DrawerTrigger));
export const UIDrawerOverlay = popupPart(withOverlayLayerPart(drawer.DrawerOverlay));
export const UIDrawerHandle = popupPart(drawer.DrawerHandle);
export const UIDrawerTitle = popupPart(drawer.DrawerTitle);
export const UIDrawerDescription = popupPart(drawer.DrawerDescription);
export const UIDrawerClose = popupButton(drawer.DrawerClose);
export {
  UIDrawerTrigger as UISheetTrigger,
  UIDrawerOverlay as UISheetOverlay,
  UIDrawerHandle as UISheetHandle,
  UIDrawerTitle as UISheetTitle,
  UIDrawerDescription as UISheetDescription,
  UIDrawerClose as UISheetClose,
};

export const UIPopoverTrigger = popupButton(withOverlayTrigger(popover.PopoverTrigger));
export const UIPopoverAnchor = popupPart(withOverlayAnchor(popover.PopoverAnchor));
export const UIPopoverContent = popupPart<HTMLAttributes, { actions?(): VNodeChild }>(
  withAnimatedOverlayPart(popover.PopoverContent, { panel: true }),
);
export const UIPopoverTitle = popupPart(popover.PopoverTitle);
export const UIPopoverDescription = popupPart(popover.PopoverDescription);
export const UIPopoverClose = popupButton(popover.PopoverClose);
export const UIPopoverArrow = popupPart(popover.PopoverArrow);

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
export const UITooltipTrigger = popupButton(tooltip.TooltipTrigger);
export const UITooltipContent = popupPart(withAnimatedOverlayPart(tooltip.TooltipContent, { frame: true }));
export const UITooltipArrow = popupPart(tooltip.TooltipArrow);
