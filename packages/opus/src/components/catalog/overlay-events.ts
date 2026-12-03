import type { DialogInteractOutsideHandler, PopupCloseReason } from "@sectile/vue/dialog";
import { forwardComponentEvents, valueEvent, type ValueEventContext } from "../../component-events";

type OutsideEvent = Parameters<DialogInteractOutsideHandler>[0];
export type OverlayEvents = {
  "request:close": [context: { readonly reason: PopupCloseReason }];
  "complete:close": [context: Record<string, never>];
  "interact:outside": [context: ValueEventContext<OutsideEvent>];
};
export type LegacyOverlayListeners = "onCloseRequest" | "onAfterClose" | "onInteractOutside";

export function forwardOverlayEvents() {
  return forwardComponentEvents({
    onCloseRequest: ["onRequest:close", (reason: PopupCloseReason) => ({ reason })],
    onAfterClose: ["onComplete:close", () => ({})],
    onInteractOutside: ["onInteract:outside", valueEvent<OutsideEvent>],
  });
}
