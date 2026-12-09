import { ToolbarRoot } from "@sectile/vue/toolbar";
import { defineComponent, h, mergeProps, type Component, type PropType } from "vue";
import { forwardComponentEvents, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component-events";
import { sequenceBoundary, withPolicyProps, type WithPolicyProps } from "../shared/policy-props";
import { provideCollectionActions, type CollectionActions } from "./collection-actions";

const toolbarPolicyProps = { eligible: true, boundary: sequenceBoundary, maxScan: true } as const;
type ToolbarInstance = InstanceType<WithPolicyProps<typeof ToolbarRoot, typeof toolbarPolicyProps>>;
type ToolbarComponent = new () => Omit<ToolbarInstance, "$props" | "$emit"> & {
  $props: ReplaceEventListeners<ToolbarInstance["$props"], "onInvoke", {
    "invoke": [context: ValueEventContext<string>];
  }> & { actions?: CollectionActions };
};
const Toolbar = withPolicyProps(ToolbarRoot, toolbarPolicyProps);
export const UIToolbar = defineComponent({
  inheritAttrs: false,
  props: { actions: Object as PropType<CollectionActions> },
  setup(props, { attrs, slots }) {
    const scope = provideCollectionActions(() => props.actions);
    const forward = forwardComponentEvents({ onInvoke: ["onInvoke", valueEvent<string>] });
    return () => h(Toolbar as Component, mergeProps(forward(attrs), { onInvoke: scope.invoke }), slots);
  },
}) as unknown as ToolbarComponent;
export { ToolbarSeparator as UIToolbarSeparator } from "@sectile/vue/toolbar";
export { default as UIToolbarItem } from "./UIToolbarItem.vue";
