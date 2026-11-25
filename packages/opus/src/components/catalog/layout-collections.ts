import { CarouselIndicator, CarouselIndicatorGroup, CarouselRoot, CarouselTrack, CarouselViewport, type CarouselRootSlotProps } from "@sectile/vue/carousel";
import { FeedItem, FeedRoot } from "@sectile/vue/feed";
import { defineComponent, h, mergeProps, nextTick, onMounted, onUpdated, shallowRef, watch, type Component, type ComponentPublicInstance, type PropType, type VNodeChild } from "vue";
import { withPolicyProps, type WithPolicyProps } from "../policy-props";
import { controlFlag } from "../clear/clearable";
import { UICarouselNext, UICarouselPrevious } from "./carousel-controls";
import UICarouselPause from "./UICarouselPause.vue";
import UICarouselSlide from "./UICarouselSlide.vue";

type Slide = { id: string; title: string; description?: string };
type Activity = { id: string; title: string; description?: string; time?: string; dateTime?: string; actor?: string; icon?: Component };
const feedRootSelector = '[data-scope="feed"][data-part="root"]';
const activityID = (item: string | Activity) => typeof item === "string" ? item : item.id;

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
    scrollport: Object as PropType<HTMLElement>,
  },
  setup(props, { attrs, slots }) {
    const root = shallowRef<ComponentPublicInstance>();
    const inferredScrollport = shallowRef<HTMLElement>();
    const scrollport = () => props.scrollport ?? inferredScrollport.value;
    let earlier: { anchor: string; revision: number; generation: number } | undefined;

    function resolveScrollport() {
      if (props.scrollport) return;
      const feed: unknown = root.value?.$el;
      inferredScrollport.value = feed instanceof HTMLElement ? feedScrollport(feed) : undefined;
    }
    function rememberEarlier(direction: "before" | "after", anchor: string | null, revision: number, generation: number) {
      earlier = direction === "before" && anchor !== null ? { anchor, revision, generation } : undefined;
    }

    onMounted(resolveScrollport);
    onUpdated(resolveScrollport);

    watch([() => props.revision, () => props.items.map(activityID)], ([revision, ids], [, previous], onCleanup) => {
      if (!earlier || revision === undefined || revision <= earlier.revision) return;
      const { anchor, generation } = earlier;
      earlier = undefined;
      if (props.requestGeneration !== undefined && props.requestGeneration !== generation) return;
      const previousIndex = previous.indexOf(anchor);
      if (previousIndex < 0 || ids.indexOf(anchor) <= previousIndex) return;

      const feed: unknown = root.value?.$el;
      const viewport = scrollport();
      if (!(feed instanceof HTMLElement) || !viewport) return;
      const item = Array.from(feed.querySelectorAll<HTMLElement>(`[data-sectile-feed-item="${CSS.escape(anchor)}"]`))
        .find(candidate => candidate.closest(feedRootSelector) === feed);
      if (!item || !viewport.contains(item)) return;
      const documentViewport = viewport === feed.ownerDocument.scrollingElement;
      const offset = () => item.getBoundingClientRect().top - (documentViewport ? 0 : viewport.getBoundingClientRect().top);
      const previousOffset = offset();
      let current = true;
      onCleanup(() => { current = false; });

      // A focus queued for the request can scroll before Sectile restores the accepted window.
      // Measure the remaining offset after Sectile's nextTick restoration.
      void nextTick(() => queueMicrotask(() => {
        if (!current || scrollport() !== viewport || !viewport.isConnected || !viewport.contains(item)) return;
        const delta = offset() - previousOffset;
        if (Math.abs(delta) < 0.5) return;
        const scale = !documentViewport && viewport.offsetHeight
          ? viewport.getBoundingClientRect().height / viewport.offsetHeight : 1;
        if (scale > 0) viewport.scrollBy({ top: delta / scale, behavior: "instant" });
      }));
    });

    return () => {
      const items = props.items.map(item => typeof item === "string" ? { id: item, title: item } : item);
      const ids = items.map(item => item.id);
      const bindings = mergeProps({ ref: root, onRequestWindow: rememberEarlier }, attrs, {
        items: ids, revision: props.revision, requestGeneration: props.requestGeneration, scrollport: scrollport(),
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
