import { defineComponent, h, shallowRef, type Component, type PropType } from "vue";
import { errorEvent, forwardComponentEvents, observeEventChange, omitComponentListeners,
  type ErrorEventContext, type ReplaceEventListeners, type StateTransitionContext } from "../../component-events";
import { createTransitionReporter, type TransitionHandler } from "../../component-transitions";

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

export type VirtualTransitions<Props> = {
  plan: LayoutChange<Argument<Props, "onPlanChange">>;
  state: LayoutChange<Argument<Props, "onStateChange">>;
};

export type VirtualTransitionProps<Props> = ReplaceEventListeners<Props, VirtualEventListeners, Pick<VirtualEvents<Props>, "report:error">>
  & { transition?: TransitionHandler<VirtualTransitions<Props>> };

type RuntimeTransitions = VirtualTransitions<{
  onPlanChange?: (value: unknown) => void;
  onStateChange?: (value: unknown) => void;
}>;

export function bindVirtualTransitions(getHandler: () => TransitionHandler<RuntimeTransitions> | undefined) {
  const report = createTransitionReporter<RuntimeTransitions>(getHandler);
  const plan = observeEventChange<unknown, "layout">(undefined, "layout");
  const state = observeEventChange<unknown, "layout">(undefined, "layout");
  const onPlanChange = (value: unknown) => {
    const context = plan(value);
    if (context) report({ name: "plan", ...context });
  };
  const onStateChange = (value: unknown) => {
    const context = state(value);
    if (context) report({ name: "state", ...context });
  };
  const forward = forwardComponentEvents({ onError: ["onReport:error", errorEvent] });

  return (attrs: Record<string, unknown>) => ({
    ...forward(omitComponentListeners(attrs, "onPlanChange", "onStateChange")),
    onPlanChange,
    onStateChange,
  });
}

export function withVirtualTransitions(root: Component, exposedKeys: readonly string[]) {
  return defineComponent({
    inheritAttrs: false,
    props: { transition: Function as PropType<TransitionHandler<RuntimeTransitions>> },
    setup(props, { attrs, slots, expose }) {
      const bind = bindVirtualTransitions(() => props.transition);
      const instance = shallowRef<Record<string, unknown>>();
      const exposed = {};
      for (const key of exposedKeys) {
        Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] });
      }
      expose(exposed);
      return () => h(root, { ...bind(attrs), ref: instance }, slots);
    },
  });
}
