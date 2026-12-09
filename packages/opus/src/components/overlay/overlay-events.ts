import type { DialogInteractOutsideHandler, PopupCloseReason } from "@sectile/vue/dialog";
import { forwardComponentEvents, valueEvent, type ValueEventContext } from "../../component-events";

type OutsideEvent = Parameters<DialogInteractOutsideHandler>[0];
export type OverlayEvents = {
  "closeRequest": [context: { readonly reason: PopupCloseReason }];
  "afterClose": [context: Record<string, never>];
  "interactOutside": [context: ValueEventContext<OutsideEvent>];
};
export type OverlayRootListeners = "onCloseRequest" | "onAfterClose" | "onInteractOutside";

export function forwardOverlayEvents(resolveCloseReason?: (reason: PopupCloseReason) => PopupCloseReason) {
  return forwardComponentEvents({
    onCloseRequest: ["onCloseRequest", (reason: PopupCloseReason) => ({ reason: resolveCloseReason?.(reason) ?? reason })],
    onAfterClose: ["onAfterClose", () => ({})],
    onInteractOutside: ["onInteractOutside", valueEvent<OutsideEvent>],
  });
}
