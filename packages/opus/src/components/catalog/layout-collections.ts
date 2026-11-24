import { CarouselIndicator, CarouselIndicatorGroup, CarouselRoot, CarouselTrack, CarouselViewport, type CarouselRootSlotProps } from "@sectile/vue/carousel";
import { FeedItem, FeedRoot } from "@sectile/vue/feed";
import { defineComponent, h, mergeProps, nextTick, shallowRef, watch, type Component, type ComponentPublicInstance, type PropType, type VNodeChild } from "vue";
import { withPolicyProps, type WithPolicyProps } from "../policy-props";
import { controlFlag } from "../clear/clearable";
import { UICarouselNext, UICarouselPrevious } from "./carousel-controls";
import UICarouselPause from "./UICarouselPause.vue";
import UICarouselSlide from "./UICarouselSlide.vue";

type Slide = { id: string; title: string; description?: string };
type Activity = { id: string; title: string; description?: string; time?: string; dateTime?: string; actor?: string; icon?: Component };
const activityID = (item: string | Activity) => typeof item === "string" ? item : item.id;

function feedScrollport(item: HTMLElement) {
  const { ownerDocument } = item;
  const view = ownerDocument.defaultView;
  if (!view) return;
  for (let parent = item.parentElement; parent; parent = parent.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(view.getComputedStyle(parent).overflowY)) return parent;
  }
  return ownerDocument.scrollingElement;
}
type Collection<Root extends Component, Key extends PropertyKey, Entry, Options, NamedSlots> = new () =>
  Root extends abstract new (...args: never[]) => infer Instance
    ? Instance extends { $props: infer Props; $slots: infer Slots }
      ? Omit<Instance, "$props" | "$slots"> & {
        $props: Omit<Props, Key> & Record<Key, readonly (string | Entry)[]> & Options;
        $slots: Slots & NamedSlots;
      }
      : never
    : never;

const CarouselComposition = defineComponent({
  name: "UICarousel",
  inheritAttrs: false,
  props: { slides: { type: Array as PropType<readonly (string | Slide)[]>, required: true }, indicators: Boolean },
  setup(props, { attrs, slots }) {
    return () => {
      const slides = props.slides.map(slide => typeof slide === "string" ? { id: slide, title: slide } : slide);
      const ids = slides.map(slide => slide.id);
      if (slots.default || controlFlag(attrs.asChild ?? attrs["as-child"])) return h(CarouselRoot as Component, { ...attrs, slides: ids }, slots);

      return h(CarouselRoot as Component, {
        indicatorGroupLabel: "슬라이드 선택",
        getSlideLabel: (id: string, index: number) => slides[index]?.title ?? id,
        getIndicatorLabel: (id: string, index: number) => `${slides[index]?.title ?? id} 슬라이드`,
        ...attrs,
        slides: ids,
      }, { default: (state: CarouselRootSlotProps) => [
        h(CarouselViewport, null, () => h(CarouselTrack, null, () => slides.map(slide =>
          h(UICarouselSlide, { key: slide.id, value: slide.id }, () => slots.slide?.({ slide }) ?? [
            h("strong", slide.title), slide.description && h("span", slide.description),
          ])))),
        slots.controls?.(state) ?? [
          h(UICarouselPrevious),
          props.indicators && h(CarouselIndicatorGroup, null, () => ids.map(id => h(CarouselIndicator, { key: id, value: id }))),
          h(UICarouselNext),
          Boolean(attrs.autoplay || attrs.autoplay === "") && h(UICarouselPause),
        ],
      ] });
    };
  },
}) as unknown as Collection<typeof CarouselRoot, "slides", Slide, { indicators?: boolean }, {
  slide?: (state: { slide: Slide }) => VNodeChild;
  controls?: (state: CarouselRootSlotProps) => VNodeChild;
}>;
const carouselPolicyProps = { wrap: ["wrap", true] } as const;
export const UICarousel: WithPolicyProps<typeof CarouselComposition, typeof carouselPolicyProps> = withPolicyProps(CarouselComposition, carouselPolicyProps);

export const UIFeed = defineComponent({
  name: "UIFeed",
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly (string | Activity)[]>, required: true },
    revision: Number,
    requestGeneration: Number,
  },
  setup(props, { attrs, slots }) {
    const root = shallowRef<ComponentPublicInstance>();
    let prepend: { anchor: string; revision: number; generation: number } | undefined;
    function rememberAnchor(direction: "before" | "after", anchor: string | null, revision: number, generation: number) {
      prepend = direction === "before" && anchor !== null ? { anchor, revision, generation } : undefined;
    }
    watch([() => props.revision, () => props.items.map(activityID)], ([revision, next], [, previous]) => {
      if (!prepend || revision === undefined || revision <= prepend.revision) return;
      const { anchor, generation } = prepend;
      prepend = undefined;
      const feed: unknown = root.value?.$el;
      if (props.requestGeneration !== undefined && props.requestGeneration !== generation) return;
      if (!(feed instanceof HTMLElement) || next.indexOf(anchor) <= previous.indexOf(anchor)) return;
      const item = [...feed.querySelectorAll<HTMLElement>(`[data-sectile-feed-item="${CSS.escape(anchor)}"]`)]
        .find(candidate => candidate.closest('[data-scope="feed"][data-part="root"]') === feed);
      const scrollport = item && feedScrollport(item);
      if (!item || !scrollport) return;
      const viewport = () => scrollport === item.ownerDocument.scrollingElement ? 0 : scrollport.getBoundingClientRect().top;
      const before = item.getBoundingClientRect().top - viewport();
      void nextTick(() => {
        if (!item.isConnected || !scrollport.isConnected) return;
        const scale = scrollport instanceof HTMLElement && scrollport !== item.ownerDocument.scrollingElement && scrollport.offsetHeight
          ? scrollport.getBoundingClientRect().height / scrollport.offsetHeight : 1;
        const delta = item.getBoundingClientRect().top - viewport() - before;
        if (scale && Math.abs(delta) >= 0.5) scrollport.scrollBy({ top: delta / scale, behavior: "instant" });
      });
    });
    return () => {
      const items = props.items.map(item => typeof item === "string" ? { id: item, title: item } : item);
      const ids = items.map(item => item.id);
      const bindings = mergeProps({ ref: root, onRequestWindow: rememberAnchor }, attrs, {
        items: ids, revision: props.revision, requestGeneration: props.requestGeneration,
      });
      if (slots.default || controlFlag(attrs.asChild ?? attrs["as-child"])) return h(FeedRoot as Component, bindings, slots);

      return h(FeedRoot as Component, { setSize: ids.length, ...bindings }, {
        default: () => items.map(item => h(FeedItem, {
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
        ]))),
      });
    };
  },
}) as unknown as Collection<typeof FeedRoot, "items", Activity, {}, { item?: (state: { item: Activity }) => VNodeChild }>;
