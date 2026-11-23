import { ToolbarRoot } from "@sectile/vue/toolbar";
import { sequenceBoundary, withPolicyProps, type WithPolicyProps } from "../policy-props";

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
export { UIPaginationFirst, UIPaginationLast } from "./pagination-controls";
export { default as UIPagination } from "./UIPagination.vue";
export { TimerActionTrigger as UITimerActionTrigger } from "@sectile/vue/timer";
const toolbarPolicyProps = { eligible: true, boundary: sequenceBoundary, maxScan: true } as const;
export const UIToolbar: WithPolicyProps<typeof ToolbarRoot, typeof toolbarPolicyProps> = withPolicyProps(ToolbarRoot, toolbarPolicyProps);
export { ToolbarSeparator as UIToolbarSeparator } from "@sectile/vue/toolbar";
export { default as UIToolbarItem } from "./UIToolbarItem.vue";
export { WindowSplitterPane as UIWindowSplitterPane } from "@sectile/vue/window-splitter";
export { UIWindowSplitter } from "./window-splitter";
export { default as UIWindowSplitterHandle } from "./UIWindowSplitterHandle.vue";
export { default as UIImage } from "./UIImage.vue";
export { Primitive as UIPrimitive } from "@sectile/vue/primitive";
export { HostProvider as UIHostProvider, HostPortal as UIHostPortal } from "@sectile/vue/host-provider";
