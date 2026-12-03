import { errorEvent, observeEventChange,
  type ErrorEventContext, type ReplaceEventListeners, type StateTransitionContext } from "../../component-events";

type LayoutChange<Value> = StateTransitionContext<Value | undefined, "layout"> & { readonly current: Value };
export type VirtualEventListeners = "onPlanChange" | "onStateChange" | "onError";
type Argument<Props, Key extends PropertyKey> = Props extends { [Name in Key]?: (value: infer Value) => unknown } ? Value : never;
export type VirtualEvents<Props> = {
  "change:plan": [context: LayoutChange<Argument<Props, "onPlanChange">>];
  "change:state": [context: LayoutChange<Argument<Props, "onStateChange">>];
  "report:error": [context: ErrorEventContext<Argument<Props, "onError">>];
};
export type VirtualEventProps<Props> = ReplaceEventListeners<Props, VirtualEventListeners, VirtualEvents<Props>>;

export function virtualEventRoutes() {
  return {
    onPlanChange: ["onChange:plan", observeEventChange<unknown, "layout">(undefined, "layout")],
    onStateChange: ["onChange:state", observeEventChange<unknown, "layout">(undefined, "layout")],
    onError: ["onReport:error", errorEvent],
  } as const;
}
