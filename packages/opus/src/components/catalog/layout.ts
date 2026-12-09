import { ToolbarRoot } from "@sectile/vue/toolbar";
import { defineComponent, h, mergeProps, type Component, type PropType } from "vue";
import { forwardComponentEvents, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component-events";
import { sequenceBoundary, withPolicyProps, type WithPolicyProps } from "../policy-props";
import { provideCollectionActions, type CollectionActions } from "./collection-actions";

export { UIAccordion } from "../disclosure/accordion-composition";
export { UICarousel, UIFeed } from "./layout-collections";
export {
  CarouselIndicatorGroup as UICarouselIndicatorGroup,
  CarouselIndicator as UICarouselIndicator,
} from "@sectile/vue/carousel";
export { UICarouselNext, UICarouselPrevious } from "./carousel-controls";
export { default as UICarouselPause } from "./UICarouselPause.vue";
export { UIMeter, UIMeterGroup, UITimer } from "./status-composition";
export {
  FeedItem as UIFeedItem,
  FeedLoadEarlier as UIFeedLoadEarlier,
  FeedLoadNewer as UIFeedLoadNewer,
} from "@sectile/vue/feed";
export { UIPaginationFirst, UIPaginationLast } from "../navigation/pagination-controls";
export { default as UIPagination } from "../navigation/UIPagination.vue";
export { TimerActionTrigger as UITimerActionTrigger } from "@sectile/vue/timer";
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
export { WindowSplitterPane as UIWindowSplitterPane } from "@sectile/vue/window-splitter";
export { UIWindowSplitter } from "./window-splitter";
export { default as UIWindowSplitterHandle } from "./UIWindowSplitterHandle.vue";
export { default as UIImage } from "./UIImage.vue";
export { Primitive as UIPrimitive } from "@sectile/vue/primitive";
export { HostProvider as UIHostProvider, HostPortal as UIHostPortal } from "@sectile/vue/host-provider";
