import { defineComponent, h, shallowRef, type Component, type PropType } from "vue";
import { errorEvent, forwardComponentEvents, omitComponentListeners, type ErrorEventContext, type ReplaceEventListeners } from "../../component.events";
import { createTransitionReporter, observeTransitionChange, type StateTransitionContext, type TransitionHandler } from "../../component-transitions";
import { usesAsChild } from "../shared/control.attributes";

type LayoutChange<Value> = StateTransitionContext<Value | undefined, "layout"> & { readonly current: Value };
type Argument<Props, Key extends PropertyKey> = Props extends { [Name in Key]?: (value: infer Value) => unknown } ? Value : never;

export type VirtualTransitions<Props> = {
  plan: LayoutChange<Argument<Props, "onPlanChange">>;
  state: LayoutChange<Argument<Props, "onStateChange">>;
};

export type VirtualTransitionProps<Props> = ReplaceEventListeners<Props, "onPlanChange" | "onStateChange" | "onError", {
  "error": [context: ErrorEventContext<Argument<Props, "onError">>];
}> & { transition?: TransitionHandler<VirtualTransitions<Props>> };

export type RuntimeVirtualTransitions = VirtualTransitions<{
  onPlanChange?: (value: unknown) => void;
  onStateChange?: (value: unknown) => void;
}>;

export function namedVirtualScrollport(attrs: Readonly<Record<string, unknown>>) {
  const name = attrs["aria-label"] ?? attrs["aria-labelledby"];
  if (typeof name !== "string" || !name.trim() || (attrs.as !== undefined && attrs.as !== "div") || usesAsChild(attrs)) return {};
  if (attrs.role !== undefined && attrs.role !== "region") return {};
  const ownScrollport = attrs.scrollport === undefined || attrs.scrollport === "root";
  return {
    role: "region",
    ...(ownScrollport && attrs.tabindex === undefined && attrs.tabIndex === undefined ? { tabindex: 0 } : {}),
  };
}

export function bindVirtualTransitions(getHandler: () => TransitionHandler<RuntimeVirtualTransitions> | undefined) {
  const report = createTransitionReporter<RuntimeVirtualTransitions>(getHandler);
  const plan = observeTransitionChange<unknown, "layout">(undefined, "layout");
  const state = observeTransitionChange<unknown, "layout">(undefined, "layout");
  const onPlanChange = (value: unknown) => {
    const context = plan(value);
    if (context) report({ name: "plan", ...context });
  };
  const onStateChange = (value: unknown) => {
    const context = state(value);
    if (context) report({ name: "state", ...context });
  };
  const forward = forwardComponentEvents({ onError: ["onError", errorEvent] });

  return (attrs: Record<string, unknown>) => ({
    ...forward(omitComponentListeners(attrs, "onPlanChange", "onStateChange")),
    onPlanChange,
    onStateChange,
  });
}

export function withVirtualTransitions(root: Component, exposedKeys: readonly string[]) {
  return defineComponent({
    inheritAttrs: false,
    props: { transition: Function as PropType<TransitionHandler<RuntimeVirtualTransitions>> },
    setup(props, { attrs, slots, expose }) {
      const bind = bindVirtualTransitions(() => props.transition);
      const instance = shallowRef<Record<string, unknown>>();
      const exposed = {};
      for (const key of exposedKeys) {
        Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] });
      }
      expose(exposed);
      return () => h(root, { ...bind(attrs), ...namedVirtualScrollport(attrs), ref: instance }, slots);
    },
  });
}
