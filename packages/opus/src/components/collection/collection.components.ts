import { CarouselIndicator, CarouselIndicatorGroup, CarouselRoot, CarouselTrack, type CarouselIndicatorLabelResolver, type CarouselRootSlotProps } from "@sectile/vue/carousel";
import { FeedItem, FeedRoot, type FeedRootSlotProps } from "@sectile/vue/feed";
import { defineComponent, h, onMounted, onUpdated, shallowRef, type Component, type ComponentPublicInstance, type PropType, type VNodeChild } from "vue";
import { forwardComponentEvents, omitComponentListeners, valueEvent, type ReplaceEventListeners, type ValueEventContext } from "../../component.events";
import type { TransitionHandler } from "../../component-transitions";
import { createHighlightTransition, type HighlightTransitions } from "../selection/selection-options";
import { withPolicyProps, type WithPolicyProps } from "../shared/policy-props";
import { hasCustomControlContent, usesAsChild } from "../shared/control.attributes"
import { useLabelLanguage } from "../shared/control-labels"
import { UICarouselNext, UICarouselPrevious } from "./carousel.parts";
import UICarouselPause from "./UICarouselPause.vue";
import UICarouselSlide from "./UICarouselSlide.vue";
import UICarouselViewport from "./UICarouselViewport.vue";

type Slide = { id: string; title: string; description?: string };
type Activity = { id: string; title: string; description?: string; time?: string; dateTime?: string; actor?: string; icon?: Component };
const feedRootSelector = '[data-scope="feed"][data-part="root"]';

function feedScrollport(root: HTMLElement) {
  const { ownerDocument } = root;
  const view = ownerDocument.defaultView;
  if (!view) return;
  const item = Array.from(root.querySelectorAll("[data-sectile-feed-item]"))
    .find(candidate => candidate.closest(feedRootSelector) === root);
  for (let parent: HTMLElement | null = item?.parentElement ?? root; parent; parent = parent.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(view.getComputedStyle(parent).overflowY)) return parent;
  }
  const viewport = ownerDocument.scrollingElement;
  return viewport instanceof HTMLElement ? viewport : undefined;
}
type Collection<
  Root extends Component, Key extends PropertyKey, Entry, Options, NamedSlots,
  Events extends { [K in keyof Events]: unknown[] }, OldEvents extends PropertyKey,
> = new () =>
  Root extends abstract new (...args: never[]) => infer Instance
    ? Instance extends { $props: infer Props; $slots: infer Slots }
      ? Omit<Instance, "$props" | "$slots" | "$emit"> & {
        $props: ReplaceEventListeners<Props, Key | OldEvents, Events> & Record<Key, readonly (string | Entry)[]> & Options;
        $slots: Slots & NamedSlots;
      }
      : never
    : never;

const CarouselComposition = defineComponent({
  name: "UICarousel",
  inheritAttrs: false,
  props: {
    slides: { type: Array as PropType<readonly (string | Slide)[]>, required: true },
    indicators: Boolean,
    unmountOnExit: Boolean,
    getIndicatorLabel: Function as PropType<CarouselIndicatorLabelResolver>,
  },
  setup(props, { attrs, slots }) {
    const forward = forwardComponentEvents({ onAnnounce: ["onAnnounce", valueEvent<string>] });
    const language = useLabelLanguage("ko");
    return () => {
      const slides = props.slides.map(slide => typeof slide === "string" ? { id: slide, title: slide } : slide);
      const ids = slides.map(slide => slide.id);
      const bindings = forward(attrs);
      if (hasCustomControlContent(attrs, slots)) {
        return h(CarouselRoot as Component, { ...bindings, slides: ids, getIndicatorLabel: props.getIndicatorLabel }, slots);
      }

      const getIndicatorLabel: CarouselIndicatorLabelResolver = props.getIndicatorLabel ?? ((id, index) => {
        const title = slides[index]?.title ?? id;
        return language.value === "ko" ? `${title} 슬라이드` : `Slide ${title}`;
      });

      return h(CarouselRoot as Component, {
        indicatorGroupLabel: language.value === "ko" ? "슬라이드 선택" : "Choose a slide",
        getSlideLabel: (id: string, index: number) => slides[index]?.title ?? id,
        getIndicatorLabel,
        ...bindings,
        slides: ids,
      }, { default: (state: CarouselRootSlotProps) => [
        h(UICarouselViewport, { active: state.value, animateSize: props.unmountOnExit }, () => h(CarouselTrack, null, () => slides.map(slide =>
          h(UICarouselSlide, { key: slide.id, value: slide.id, unmountOnExit: props.unmountOnExit }, () => slots.slide?.({ slide }) ?? [
            h("strong", slide.title), slide.description && h("span", slide.description),
          ])))),
        slots.controls?.(state) ?? [
          h(UICarouselPrevious),
          props.indicators && h(CarouselIndicatorGroup, null, () => ids.map((id, index) => h(CarouselIndicator, {
            key: id, value: id, "aria-label": getIndicatorLabel(id, index, ids.length),
          }))),
          h(UICarouselNext),
          Boolean(attrs.autoplay || attrs.autoplay === "") && h(UICarouselPause),
        ],
      ] });
    };
  },
}) as unknown as Collection<typeof CarouselRoot, "slides", Slide, { indicators?: boolean; unmountOnExit?: boolean }, {
  slide?: (state: { slide: Slide }) => VNodeChild;
  controls?: (state: CarouselRootSlotProps) => VNodeChild;
}, { "announce": [context: ValueEventContext<string>] }, "onAnnounce">;
const carouselPolicyProps = { wrap: ["wrap", true] } as const;
export const UICarousel: WithPolicyProps<typeof CarouselComposition, typeof carouselPolicyProps> = withPolicyProps(CarouselComposition, carouselPolicyProps);

type FeedRequest = Parameters<NonNullable<InstanceType<typeof FeedRoot>["$props"]["onRequestWindow"]>>;
type FeedEvents = { "windowRequest": [context: {
  readonly value: FeedRequest[0];
  readonly detail: { readonly anchor: FeedRequest[1]; readonly revision: number; readonly requestGeneration: number };
}] };

export const UIFeed = defineComponent({
  name: "UIFeed",
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly (string | Activity)[]>, required: true },
    revision: Number,
    requestGeneration: Number,
    scrollport: Object as PropType<HTMLElement>,
    transition: Function as PropType<TransitionHandler<HighlightTransitions>>,
  },
  setup(props, { attrs, slots }) {
    const highlight = createHighlightTransition(() => props.transition);
    const forward = forwardComponentEvents({
      onRequestWindow: ["onWindowRequest", (...[value, anchor, revision, requestGeneration]: FeedRequest) => ({
        value, detail: { anchor, revision, requestGeneration },
      })],
    });
    const root = shallowRef<ComponentPublicInstance>();
    const inferredScrollport = shallowRef<HTMLElement>();
    const scrollport = () => props.scrollport ?? inferredScrollport.value;
    function resolveScrollport() {
      if (props.scrollport) return;
      const feed: unknown = root.value?.$el;
      inferredScrollport.value = feed instanceof HTMLElement ? feedScrollport(feed) : undefined;
    }
    onMounted(resolveScrollport);
    onUpdated(resolveScrollport);

    return () => {
      const items = props.items.map(item => typeof item === "string" ? { id: item, title: item } : item);
      const ids = items.map(item => item.id);
      const bindings = {
        ...forward(omitComponentListeners(attrs, "onHighlight")), ref: root,
        onHighlight: highlight.change,
        items: ids, revision: props.revision, requestGeneration: props.requestGeneration, scrollport: scrollport(),
      };
      if (slots.default) return h(FeedRoot as Component, bindings, { ...slots, default: highlight.trackSlot(slots.default) });
      if (usesAsChild(attrs)) return h(FeedRoot as Component, bindings, slots);

      return h(FeedRoot as Component, { setSize: ids.length, ...bindings }, {
        default: highlight.trackSlot((_state: FeedRootSlotProps) => items.map(item => h(FeedItem, {
          key: item.id,
          value: item.id,
          "aria-label": item.title,
        }, () => slots.item?.({ item }) ?? h("div", { class: "ui-feed-entry" }, [
          h("div", { class: "ui-feed-entry__header" }, [
            h("strong", { class: "ui-feed-entry__title" }, [
              item.icon && h(item.icon, { "aria-hidden": "true" }),
              h("span", item.title),
            ]),
            item.time && h("time", { datetime: item.dateTime }, item.time),
          ]),
          item.description && h("p", item.description),
          item.actor && h("small", item.actor),
        ])))),
      });
    };
  },
}) as unknown as Collection<typeof FeedRoot, "items", Activity, { transition?: TransitionHandler<HighlightTransitions> }, {
  item?: (state: { item: Activity }) => VNodeChild;
}, FeedEvents, "onHighlight" | "onRequestWindow">;
