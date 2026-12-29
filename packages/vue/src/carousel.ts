import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef,
  type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { getCarouselRange } from '@sectile/core/carousel'
import {
  connectCarousel,
  connectCarouselScroller,
  createCarouselController,
  getCarouselControlAttributes,
  getCarouselControlLabel,
  getCarouselIndicatorAttributes,
  getCarouselIndicatorGroupAttributes,
  getCarouselIndicatorLabel,
  getCarouselPauseAttributes,
  getCarouselRootAttributes,
  getCarouselSlideAttributes,
  getCarouselViewportAttributes,
  type CarouselAutoplayOptions,
  type CarouselConfiguration,
  type CarouselConnection,
  type CarouselControlledValues,
  type CarouselController,
  type CarouselParts,
  type CarouselPolicies,
  type CarouselScrollerOptions,
  type CarouselState,
} from '@sectile/dom/carousel'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { keepIDs } from './internal/collection.js'
import { keepRules, ownedCursor, ownedValue, useCompositeControl } from './internal/composite-control.js'
import { useConnectedElements, useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { renderNamedPart } from './internal/part-contract.js'
import {
  conditionalPresenceProps,
  resolvePresenceElement,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export interface CarouselRootProps {
  readonly slides: readonly string[]
  readonly modelValue?: string | null
  readonly defaultValue?: string | null
  readonly paused?: boolean
  readonly defaultPaused?: boolean
  readonly disabled?: boolean
  readonly orientation?: 'horizontal' | 'vertical'
  readonly autoplay?: boolean | CarouselAutoplayOptions
  readonly policies?: CarouselPolicies
  readonly label?: string
  readonly indicatorGroupLabel?: string
  readonly getPauseLabel?: (paused: boolean) => string
  readonly getSlideLabel?: (id: string, index: number, count: number) => string
  readonly getIndicatorLabel?: (id: string, index: number, count: number) => string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}
export type CarouselSlideLabelResolver = NonNullable<CarouselRootProps['getSlideLabel']>
export type CarouselIndicatorLabelResolver = NonNullable<CarouselRootProps['getIndicatorLabel']>
export interface CarouselRootSlotProps {
  readonly value: string | null
  readonly index: number | null
  readonly count: number
  /** How many whole slides a `CarouselScroller` shows together. It is 1 without one, and on the server. */
  readonly visible: number
  readonly paused: boolean
  readonly disabled: boolean
}
export interface CarouselIndicatorSlotProps extends CarouselRootSlotProps {
  readonly value: string
  readonly active: boolean
  /** Whether this slide is shown, alone or together with others. */
  readonly inView: boolean
}
/** `present` stays true through an exit transition, so content can unmount once it ends. */
export interface CarouselSlideSlotProps extends CarouselIndicatorSlotProps { readonly present: boolean }
export interface CarouselPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface CarouselScrollerProps extends CarouselPartProps {
  /**
   * How the slides move for a button, an indicator or the owner. Defaults to `smooth`, and to `instant` for a person who
   * asked for less motion.
   */
  readonly getScrollBehavior?: CarouselScrollBehaviorResolver
}
export type CarouselScrollBehaviorResolver = NonNullable<CarouselScrollerOptions['getScrollBehavior']>
/** `forcePresent` keeps a slide that is not current in the page. Every slide in a `CarouselScroller` stays there. */
export interface CarouselSlideProps extends CarouselPartProps, ConditionalPresenceProps { readonly value: string }

type CarouselPart = keyof CarouselParts
type AttributeRecord = Readonly<Record<string, string | number | undefined>>

interface Context extends Pick<CarouselScrollerOptions<string>, 'controller' | 'handleEvent'> {
  readonly state: ComputedRef<CarouselRootSlotProps>
  orientation(): 'horizontal' | 'vertical'
  itemState(id: string): CarouselIndicatorSlotProps
  readonly parts: ElementRegistry
  readonly slides: ElementRegistry
  readonly indicators: ElementRegistry
  slideAttributes(id: string): AttributeRecord
  indicatorAttributes(id: string): AttributeRecord
  indicatorLabel(id: string, fallback: boolean): string | undefined
  partAttributes(part: CarouselPart): AttributeRecord
  partLabel(part: CarouselPart, fallback: boolean): string | undefined
}
const noAttributes: AttributeRecord = Object.freeze({})
const key = Symbol('SectileCarouselRoot')
/** The elements of the slides that a scroller shows. */
const scrollerKey = Symbol('SectileCarouselScroller')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false } }

export const CarouselRoot = defineComponent({
  name: 'SectileCarouselRoot', inheritAttrs: false,
  props: {
    slides: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: String as PropType<string | null>, default: undefined }, defaultValue: { type: String as PropType<string | null>, default: undefined },
    paused: { type: Boolean, default: undefined }, defaultPaused: { type: Boolean, default: false }, disabled: { type: Boolean, default: false },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    autoplay: { type: [Boolean, Object] as PropType<boolean | CarouselAutoplayOptions>, default: false },
    policies: { type: Object as PropType<CarouselPolicies>, default: undefined }, label: { type: String, default: undefined },
    getSlideLabel: { type: Function as PropType<CarouselSlideLabelResolver>, default: undefined },
    getIndicatorLabel: { type: Function as PropType<CarouselIndicatorLabelResolver>, default: undefined },
    indicatorGroupLabel: { type: String, default: undefined },
    getPauseLabel: { type: Function as PropType<NonNullable<CarouselRootProps['getPauseLabel']>>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'section' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string | null): boolean => true, 'update:paused': (_value: boolean): boolean => true },
  slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots, expose }) {
    type Configuration = CarouselConfiguration<string>
    type State = CarouselState<string>
    const generatedID = `sectile-carousel-${useHostID()}`
    // The DOM connection scopes slide ids by the rendered root id.
    const rootID = (): string => typeof attrs['id'] === 'string' ? attrs['id'] : generatedID
    const direction = useHostDirection()
    const slideIDs = computed<readonly string[]>((previous) => keepIDs(previous, props.slides))
    const policies = computed<CarouselPolicies | undefined>((previous) => keepRules(previous, props.policies))
    const autoplay = computed<boolean | CarouselAutoplayOptions>((previous) => {
      const { autoplay: rules } = props
      return typeof rules !== 'object' ? rules : keepRules(typeof previous === 'object' ? previous : undefined, rules) ?? true
    })
    const { controller, state: held, configuration, connected } = useCompositeControl<
      State, Configuration, CarouselControlledValues<string>, CarouselController<string>, CarouselConnection<string>
    >({
      configuration: computed<Configuration>(() => ({
        slides: slideIDs.value, disabled: props.disabled, orientation: props.orientation, direction: direction.value,
        autoplay: autoplay.value, manageVisibility: false,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.label === undefined ? {} : { label: props.label }),
        ...(props.indicatorGroupLabel === undefined ? {} : { indicatorGroupLabel: props.indicatorGroupLabel }),
        ...(props.getPauseLabel === undefined ? {} : { getPauseLabel: props.getPauseLabel }),
        ...(props.getSlideLabel === undefined ? {} : { getSlideLabel: props.getSlideLabel }),
        ...(props.getIndicatorLabel === undefined ? {} : { getIndicatorLabel: props.getIndicatorLabel }),
      })),
      values: {
        value: ownedCursor<State, Configuration>({
          name: ['CarouselRoot', 'modelValue'], read: () => props.modelValue, initial: props.defaultValue ?? null,
          kept: (state) => state.cursor.current, has: ({ slides }, id) => slides.includes(id),
          tell: (value) => { emit('update:modelValue', value) },
        }),
        paused: ownedValue<State, Configuration, boolean>({
          name: ['CarouselRoot', 'paused'], read: () => props.paused, initial: props.defaultPaused,
          tell: (value) => { emit('update:paused', value) },
        }),
      },
      create: createCarouselController<string>,
      connect: (carousel, root) => connectCarousel({ controller: carousel, root }),
    })

    /** What the controller makes of its state and its slides, both of which it only holds. */
    const view = computed(() => {
      const { cursor: { current }, paused } = held.value, { disabled = false } = configuration.value, position = controller.getPosition()
      return {
        state: Object.freeze({ value: current, ...position, paused, disabled }) satisfies CarouselRootSlotProps,
        slides: controller.slides,
        range: getCarouselRange(position),
        rotating: controller.getRotationDelay() !== null,
        previousButton: controller.canMove('previous'),
        nextButton: controller.canMove('next'),
      }
    })
    const state = computed<CarouselRootSlotProps>(() => view.value.state)
    provide<Context>(key, {
      state, controller,
      orientation: () => props.orientation,
      // A scroller has its elements before the root has its own.
      handleEvent: (event) => { (connected.current() ?? controller).handleEvent(event) },
      itemState(id) {
        const { slides, range: { start, end }, state: shared } = view.value, index = slides.indexOf(id)
        return { ...shared, value: id, active: shared.value === id, inView: index !== null && start <= index && index < end }
      },
      parts: connected.registry((connection, element, part) => { connection.setPart(part as CarouselPart, element) },
        (connection, _element, part) => { connection.setPart(part as CarouselPart, undefined) }),
      slides: connected.registry((connection, element, id) => { connection.setSlideAttributes(element, id) },
        (connection, element, id) => { connection.releaseSlide(element, id) }),
      indicators: connected.registry((connection, element, id) => { connection.setIndicatorAttributes(element, id) },
        (connection, element, id) => { connection.releaseIndicator(element, id) }),
      slideAttributes(id) {
        const { slides } = view.value, index = slides.indexOf(id)
        if (index === null) return noAttributes
        const label = configuration.value.getSlideLabel?.(id, index, slides.size)
        return getCarouselSlideAttributes({ rootID: rootID(), index, count: slides.size, ...(label === undefined ? {} : { label }) })
      },
      indicatorAttributes(id) {
        const { slides, state: { value, disabled } } = view.value, index = slides.indexOf(id)
        return index === null ? noAttributes : getCarouselIndicatorAttributes({
          rootID: rootID(), index, selected: id === value, entry: id === (value ?? slides.at(0)), disabled,
        })
      },
      indicatorLabel(id, fallback) {
        const { getIndicatorLabel } = configuration.value
        if (!fallback && getIndicatorLabel === undefined) return undefined
        const { slides } = view.value, index = slides.indexOf(id)
        return index === null ? undefined : getCarouselIndicatorLabel(id, index, slides.size, getIndicatorLabel)
      },
      partAttributes(part) {
        const { state: { paused, disabled }, rotating } = view.value, { orientation, indicatorGroupLabel: label } = configuration.value
        if (part === 'viewport') return getCarouselViewportAttributes({ rotating })
        if (part === 'pauseButton') return getCarouselPauseAttributes({ paused, disabled })
        if (part !== 'indicatorGroup') return getCarouselControlAttributes({ available: view.value[part] })
        return getCarouselIndicatorGroupAttributes({
          ...(orientation === undefined ? {} : { orientation }), ...(label === undefined ? {} : { label }),
        })
      },
      partLabel(part, fallback) {
        const { getPauseLabel } = configuration.value
        if (part === 'viewport' || part === 'indicatorGroup' || (!fallback && (part !== 'pauseButton' || getPauseLabel === undefined))) return undefined
        const control = part === 'pauseButton' ? 'pause' : part === 'previousButton' ? 'previous' : 'next'
        return getCarouselControlLabel(control, state.value.paused, getPauseLabel)
      },
    })
    expose(connected.handle)
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: connected.setElement,
      id: rootID(),
      ...getCarouselRootAttributes({ direction: direction.value, disabled: state.value.disabled, ...(props.label === undefined ? {} : { label: props.label }) }),
      'data-scope': 'carousel', 'data-part': 'root', 'data-orientation': props.orientation,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type CarouselValueChangeHandler = (value: string | null) => void
export type CarouselPausedChangeHandler = (value: boolean) => void

export const CarouselViewport = registeredPart('SectileCarouselViewport', 'viewport', 'viewport', 'div')

/**
 * Shows the slides one after the other in an element that a person scrolls, in the place of `CarouselViewport`. The slides
 * have one size, and as many are shown together as fit. The stylesheet makes the element scroll and snap to the slides.
 */
export const CarouselScroller = defineComponent({
  name: 'SectileCarouselScroller', inheritAttrs: false,
  props: { ...partProps, getScrollBehavior: { type: Function as PropType<CarouselScrollBehaviorResolver>, default: undefined } },
  slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CarouselScroller'), { controller, handleEvent } = root
    const element = shallowRef<HTMLElement>(), setViewport = useItemElement(() => 'viewport', root.parts)
    const connected = useConnectedElements(() => element.value, (scroller) => connectCarouselScroller({
      controller, scroller, handleEvent,
      ...(props.getScrollBehavior === undefined ? {} : { getScrollBehavior: (target) => props.getScrollBehavior?.(target) ?? 'smooth' }),
    }))
    provide(scrollerKey, connected.registry((connection, slide, id) => { connection.setSlide(slide, id) },
      (connection, slide, id) => { connection.releaseSlide(slide, id) }))
    const elementRef = (node: unknown): void => { setViewport(node); element.value = resolvePresenceElement(node) }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef, ...root.partAttributes('viewport'),
      'data-scope': 'carousel', 'data-part': 'scroller', 'data-orientation': root.orientation(),
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const CarouselTrack = defineComponent({
  name: 'SectileCarouselTrack', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CarouselTrack')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'data-scope': 'carousel', 'data-part': 'track',
    }), { default: () => slots['default']?.(root.state.value) })
  },
})
export const CarouselIndicatorGroup = registeredPart('SectileCarouselIndicatorGroup', 'indicatorGroup', 'indicator-group', 'div')
export const CarouselPrevious = registeredPart('SectileCarouselPrevious', 'previousButton', 'previous', 'button')
export const CarouselNext = registeredPart('SectileCarouselNext', 'nextButton', 'next', 'button')
export const CarouselPause = registeredPart('SectileCarouselPause', 'pauseButton', 'pause', 'button')

export const CarouselSlide = defineComponent({
  name: 'SectileCarouselSlide', inheritAttrs: false,
  props: { value: { type: String, required: true }, ...partProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: CarouselSlideSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CarouselSlide'), scroller = inject<ElementRegistry | undefined>(scrollerKey, undefined)
    const active = computed(() => root.state.value.value === props.value)
    // A scroller shows more than the current slide, and its connection says which ones nobody can see.
    const forcePresent = computed(() => props.forcePresent || scroller !== undefined)
    const presence = useConditionalPresence(active, forcePresent)
    const connect = useItemElement(() => props.value, root.slides)
    const scroll = scroller === undefined ? undefined : useItemElement(() => props.value, scroller)
    const elementRef = (node: unknown): void => {
      const element = presence.register(node)
      connect(element)
      scroll?.(element)
    }
    const state = computed<CarouselSlideSlotProps>(() => ({ ...root.itemState(props.value), present: presence.present.value }))
    return (): VNodeChild => {
      const inactivePresent = scroller === undefined && !active.value && presence.present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as, asChild: props.asChild, elementRef,
        ...root.slideAttributes(props.value),
        hidden: presence.hidden.value,
        ...(inactivePresent ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-sectile-carousel-slide': props.value,
        'data-scope': 'carousel',
        'data-part': 'slide',
        'data-state': active.value ? 'active' : 'inactive',
      }), { default: () => slots['default']?.(state.value) })
    }
  },
})

export const CarouselIndicator = defineComponent({
  name: 'SectileCarouselIndicator', inheritAttrs: false,
  props: { value: { type: String, required: true }, as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' }, asChild: { type: Boolean, default: false } },
  slots: Object as SlotsType<{ default: (props: CarouselIndicatorSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CarouselIndicator')
    const elementRef = useItemElement(() => props.value, root.indicators)
    const state = computed<CarouselIndicatorSlotProps>(() => root.itemState(props.value))
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      type: props.as === 'button' ? 'button' : undefined, elementRef,
      ...root.indicatorAttributes(props.value),
      'data-sectile-carousel-indicator': props.value, 'data-scope': 'carousel', 'data-part': 'indicator',
      'data-state': state.value.active ? 'active' : 'inactive', 'data-in-view': state.value.inView ? '' : undefined,
    }), { default: () => slots['default']?.(state.value) ?? [] },
    emptyButton => root.indicatorLabel(props.value, emptyButton || slots['default'] === undefined))
  },
})

function registeredPart(name: string, part: CarouselPart, dataPart: string, defaultAs: PrimitiveAs) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { ...partProps, as: { ...partProps.as, default: defaultAs } },
    slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      const elementRef = useItemElement(() => part, root.parts)
      return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
        type: props.as === 'button' ? 'button' : undefined,
        // Only a disabled carousel disables the button. One that leads nowhere for now stays, with the focus.
        disabled: props.as === 'button' ? root.state.value.disabled : undefined,
        elementRef, ...root.partAttributes(part),
        'data-scope': 'carousel', 'data-part': dataPart,
      }), { default: () => slots['default']?.(root.state.value) ?? [] },
      emptyButton => root.partLabel(part, emptyButton || slots['default'] === undefined))
    },
  })
}
function useRoot(part: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${part.replace(/^Sectile/u, '')} must be used inside CarouselRoot.`)
  return root
}
