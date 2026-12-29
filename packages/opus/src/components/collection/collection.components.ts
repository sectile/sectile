import { CarouselIndicator, CarouselIndicatorGroup, CarouselRoot, CarouselSlide, type CarouselIndicatorLabelResolver, type CarouselRootSlotProps } from '@sectile/vue/carousel'
import { FeedItem, FeedRoot, type FeedRootSlotProps } from '@sectile/vue/feed'
import { defineComponent, h, type Component, type PropType, type VNodeChild } from 'vue'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { hasCustomControlContent, usesAsChild } from '../shared/control.attributes'
import { forwardExposed } from '../shared/exposed-members'
import { useMessages } from '../shared/opus.messages'
import { UICarouselNext, UICarouselPrevious } from './carousel.parts'
import { collectionMessages } from './collection.messages'
import UICarouselPause from './UICarouselPause.vue'
import UICarouselScroller from './UICarouselScroller.vue'

type Slide = { id: string; title: string; description?: string }
type Activity = { id: string; title: string; description?: string; time?: string; dateTime?: string; actor?: string; icon?: Component }
type Collection<Root extends Component, Key extends PropertyKey, Entry, Options, NamedSlots> = new () =>
  Root extends abstract new (...args: never[]) => infer Instance
    ? Instance extends { $props: infer Props; $slots: infer Slots }
      ? Omit<Instance, '$props' | '$slots'> & {
        $props: Omit<Props, Key> & Record<Key, readonly (string | Entry)[]> & Options
        $slots: Slots & NamedSlots
      }
      : never
    : never

const CarouselComposition = defineComponent({
  name: 'UICarousel',
  inheritAttrs: false,
  props: {
    slides: { type: Array as PropType<readonly (string | Slide)[]>, required: true },
    /**
     * How wide one slide is, as a CSS length. As many slides are shown together as fit, and the buttons pass that many.
     * Without it one slide fills the width.
     */
    slideWidth: String,
    indicators: Boolean,
    getIndicatorLabel: Function as PropType<CarouselIndicatorLabelResolver>,
  },
  setup(props, { attrs, slots }) {
    const messages = useMessages('collection', collectionMessages)
    return () => {
      const slides = props.slides.map(slide => typeof slide === 'string' ? { id: slide, title: slide } : slide)
      const ids = slides.map(slide => slide.id)
      const bindings = attrs
      if (hasCustomControlContent(attrs, slots)) {
        return h(CarouselRoot as Component, { ...bindings, slides: ids, getIndicatorLabel: props.getIndicatorLabel }, slots)
      }

      const getIndicatorLabel: CarouselIndicatorLabelResolver = props.getIndicatorLabel ?? ((id, index) => {
        const title = slides[index]?.title ?? id
        return messages.value.slide(title)
      })

      return h(CarouselRoot as Component, {
        indicatorGroupLabel: messages.value.chooseSlide,
        getSlideLabel: (id: string, index: number) => slides[index]?.title ?? id,
        getIndicatorLabel,
        ...bindings,
        slides: ids,
        'data-opus-carousel': props.slideWidth ? 'several' : 'single',
      }, { default: (state: CarouselRootSlotProps) => [
        // A person who uses the keyboard can stop the rotation before anything else.
        !slots['controls'] && Boolean(attrs['autoplay'] || attrs['autoplay'] === '') && h(UICarouselPause),
        h(UICarouselScroller, null, () => slides.map(slide => h(CarouselSlide, {
          key: slide.id, value: slide.id, ...props.slideWidth ? { style: { '--opus-carousel-slide-width': props.slideWidth } } : undefined,
        }, () => slots['slide']?.({ slide }) ?? h('div', { class: 'opus-carousel__text' }, [
          h('strong', slide.title), slide.description && h('span', slide.description),
        ])))),
        slots['controls']?.(state) ?? [
          h(UICarouselPrevious),
          props.indicators && h(CarouselIndicatorGroup, null, () => ids.map((id, index) => h(CarouselIndicator, {
            key: id, value: id, 'aria-label': getIndicatorLabel(id, index, ids.length),
          }))),
          h(UICarouselNext),
        ],
      ] })
    }
  },
}) as unknown as Collection<typeof CarouselRoot, 'slides', Slide, { slideWidth?: string; indicators?: boolean }, {
  slide?: (state: { slide: Slide }) => VNodeChild
  controls?: (state: CarouselRootSlotProps) => VNodeChild
}>
const carouselPolicyProps = { wrap: ['wrap', true] } as const
export const UICarousel: WithPolicyProps<typeof CarouselComposition, typeof carouselPolicyProps> = withPolicyProps(CarouselComposition, carouselPolicyProps)


export const UIFeed = defineComponent({
  name: 'UIFeed',
  inheritAttrs: false,
  props: {
    items: { type: Array as PropType<readonly (string | Activity)[]>, required: true },
    // Omitted, FeedRoot keeps the anchor's nearest scrolling ancestor in place.
    scrollport: { type: Object as PropType<HTMLElement | null>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const instance = forwardExposed(expose, ['element', 'focus'])
    return () => {
      const items = props.items.map(item => typeof item === 'string' ? { id: item, title: item } : item)
      const ids = items.map(item => item.id)
      // Everything else, as the highlight model and the request events, reaches the root unchanged.
      const bindings = { ...attrs, items: ids, scrollport: props.scrollport, ref: instance }
      if (slots['default'] || usesAsChild(attrs)) return h(FeedRoot as Component, bindings, slots)

      // Without parts that ask for more, the items are all there is, unless the author says otherwise.
      const whole = attrs['start'] === undefined && attrs['total'] === undefined
      return h(FeedRoot as Component, whole ? { ...bindings, total: ids.length } : bindings, {
        default: (_state: FeedRootSlotProps) => items.map(item => h(FeedItem, {
          key: item.id,
          value: item.id,
          'aria-label': item.title,
        }, () => slots['item']?.({ item }) ?? h('div', { class: 'opus-feed-entry' }, [
          h('div', { class: 'opus-feed-entry__header' }, [
            h('strong', { class: 'opus-feed-entry__title' }, [
              item.icon && h(item.icon, { 'aria-hidden': 'true' }),
              h('span', item.title),
            ]),
            item.time && h('time', { datetime: item.dateTime }, item.time),
          ]),
          item.description && h('p', item.description),
          item.actor && h('small', item.actor),
        ]))),
      })
    }
  },
}) as unknown as Collection<typeof FeedRoot, 'items', Activity, object, {
  item?: (state: { item: Activity }) => VNodeChild
}>
