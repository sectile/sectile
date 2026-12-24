import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide,
  shallowRef, watch, type ComputedRef, type PropType, type SlotsType, type VNodeChild,
} from 'vue'
import { unwrap } from '@sectile/core/result'
import { tryCreateSequence } from '@sectile/core/sequence'
import {
  createCarousel,
  getCarouselControlAttributes,
  getCarouselControlLabel,
  getCarouselIndicatorAttributes,
  getCarouselIndicatorGroupAttributes,
  getCarouselIndicatorLabel,
  getCarouselPauseAttributes,
  getCarouselRootAttributes,
  getCarouselSlideAttributes,
  type CarouselAutoplayOptions,
  type CarouselConnection,
  type CarouselPolicies,
} from '@sectile/dom/carousel'
import { replaceConnection } from '@sectile/dom/connection'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection, useHostID } from './host-provider.js'
import { reconcileCollectionState } from './internal/collection.js'
import { renderNamedPart } from './internal/part-contract.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'
import {
  conditionalPresenceProps,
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
  readonly paused: boolean
  readonly disabled: boolean
}
export interface CarouselIndicatorSlotProps extends CarouselRootSlotProps { readonly value: string; readonly active: boolean }
/** `present` stays true through an exit transition, so content can unmount once it ends. */
export interface CarouselSlideSlotProps extends CarouselIndicatorSlotProps { readonly present: boolean }
export interface CarouselPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface CarouselSlideProps extends CarouselPartProps, ConditionalPresenceProps { readonly value: string }

interface Context {
  readonly state: ComputedRef<CarouselRootSlotProps>
  indicatorLabel(id: string, fallback: boolean): string | undefined
  controlLabel(part: 'previous' | 'next' | 'pause', fallback: boolean): string | undefined
  slideAttributes(id: string): AttributeRecord
  indicatorAttributes(id: string, selected: boolean): AttributeRecord
  partAttributes(part: 'previous' | 'next' | 'pause' | 'indicators'): AttributeRecord
  register(part: 'root' | 'previous' | 'next' | 'pause' | 'indicators', element?: HTMLElement): void
  registerSlide(element: HTMLElement, id: string): void
  registerIndicator(element: HTMLElement, id: string): void
}
type AttributeRecord = Readonly<Record<string, string | number | undefined>>
const noAttributes: AttributeRecord = Object.freeze({})
const key = Symbol('SectileCarouselRoot')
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
  emits: { 'update:modelValue': (_value: string | null): boolean => true, 'update:paused': (_value: boolean): boolean => true, announce: (_value: string): boolean => true },
  slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const generatedID = `sectile-carousel-${useHostID()}`
    // The DOM connection scopes slide ids by the rendered root id.
    const rootID = (): string => typeof attrs['id'] === 'string' ? attrs['id'] : generatedID
    const direction = useHostDirection()
    const elements = new Map<string, HTMLElement>(); const connection = shallowRef<CarouselConnection<string>>()
    const localValue = shallowRef<string | null>(props.modelValue !== undefined ? props.modelValue : props.defaultValue ?? props.slides[0] ?? null)
    const localPaused = shallowRef(props.paused ?? props.defaultPaused)
    const slideOrder = computed(() => unwrap(tryCreateSequence(props.slides)))
    const controlled = {
      value: useControlledStateInvariant('CarouselRoot', 'modelValue', () => props.modelValue),
      paused: useControlledStateInvariant('CarouselRoot', 'paused', () => props.paused),
    }
    const state = computed<CarouselRootSlotProps>(() => {
      const value = props.modelValue !== undefined ? props.modelValue : localValue.value
      const index = value === null ? null : slideOrder.value.indexOf(value)
      return Object.freeze({ value, index, count: slideOrder.value.size, paused: props.paused ?? localPaused.value, disabled: props.disabled })
    })
    const refreshParts = (): void => {
      const root = elements.get('root'); if (root === undefined || connection.value === undefined) return
      root.querySelectorAll<HTMLElement>('[data-sectile-carousel-slide]').forEach((element) => { const id = element.dataset['sectileCarouselSlide']; if (id !== undefined) connection.value?.setSlideAttributes(element, id) })
      root.querySelectorAll<HTMLElement>('[data-sectile-carousel-indicator]').forEach((element) => { const id = element.dataset['sectileCarouselIndicator']; if (id !== undefined) connection.value?.setIndicatorAttributes(element, id) })
    }
    const refresh = (): void => {
      const snapshot = connection.value?.getSnapshot().state; if (snapshot === undefined) return
      localValue.value = snapshot.cursor.current; localPaused.value = snapshot.paused; refreshParts()
    }
    const connect = (): void => replaceConnection(() => {
      connection.value?.disconnect(); const root = elements.get('root'); if (root === undefined) return
      const requestedValue = controlled.value ? props.modelValue as string | null : localValue.value
      const reconciled = reconcileCollectionState(
        props.slides,
        requestedValue === null ? [] : [requestedValue],
        requestedValue,
        [],
        'single',
        { preserveNullCurrent: true },
      )
      const value = reconciled.current
      localValue.value = value
      if (controlled.value && requestedValue !== value) emit('update:modelValue', value)
      connection.value = createCarousel({
        root, slides: props.slides, manageVisibility: false,
        ...(controlled.value ? { value } : { defaultValue: value }),
        ...(controlled.paused ? { paused: props.paused as boolean } : { defaultPaused: localPaused.value }),
        disabled: props.disabled, orientation: props.orientation, direction: direction.value, autoplay: props.autoplay,
        ...(props.policies === undefined ? {} : { policies: props.policies }), ...(props.label === undefined ? {} : { label: props.label }),
        ...(props.getSlideLabel === undefined ? {} : { getSlideLabel: props.getSlideLabel }),
        ...(props.getIndicatorLabel === undefined ? {} : { getIndicatorLabel: props.getIndicatorLabel }),
        ...(props.indicatorGroupLabel === undefined ? {} : { indicatorGroupLabel: props.indicatorGroupLabel }),
        ...(props.getPauseLabel === undefined ? {} : { getPauseLabel: props.getPauseLabel }),
        ...(elements.get('previous') === undefined ? {} : { previousButton: elements.get('previous') as HTMLElement }),
        ...(elements.get('next') === undefined ? {} : { nextButton: elements.get('next') as HTMLElement }),
        ...(elements.get('pause') === undefined ? {} : { pauseButton: elements.get('pause') as HTMLElement }),
        ...(elements.get('indicators') === undefined ? {} : { indicatorGroup: elements.get('indicators') as HTMLElement }),
        onValueChange: (value) => { localValue.value = value; emit('update:modelValue', value) },
        onPausedChange: (value) => { localPaused.value = value; emit('update:paused', value) },
        onAnnounce: (value) => emit('announce', value), onUpdate: refresh,
      })
      refreshParts(); refresh()
    })
    provide<Context>(key, {
      state,
      indicatorLabel(id, fallback) {
        if (!fallback && props.getIndicatorLabel === undefined) return undefined
        const sequence = slideOrder.value
        const index = sequence.indexOf(id)
        return index === null ? undefined : getCarouselIndicatorLabel(id, index, sequence.size, props.getIndicatorLabel)
      },
      controlLabel(part, fallback) {
        if (!fallback && (part !== 'pause' || props.getPauseLabel === undefined)) return undefined
        return getCarouselControlLabel(part, state.value.paused, props.getPauseLabel)
      },
      slideAttributes(id) {
        const sequence = slideOrder.value
        const index = sequence.indexOf(id)
        if (index === null) return noAttributes
        const label = props.getSlideLabel?.(id, index, sequence.size)
        return getCarouselSlideAttributes({ rootID: rootID(), index, count: sequence.size, ...(label === undefined ? {} : { label }) })
      },
      indicatorAttributes(id, selected) {
        const index = slideOrder.value.indexOf(id)
        return index === null ? noAttributes : getCarouselIndicatorAttributes({ rootID: rootID(), index, selected })
      },
      partAttributes(part) {
        if (part === 'indicators') {
          return getCarouselIndicatorGroupAttributes({ orientation: props.orientation, ...(props.indicatorGroupLabel === undefined ? {} : { label: props.indicatorGroupLabel }) })
        }
        const { index, count, paused, disabled } = state.value
        if (part === 'pause') return getCarouselPauseAttributes({ paused, disabled })
        const wrap = props.policies?.wrap
        return getCarouselControlAttributes({ control: part, index, count, disabled, ...(wrap === undefined ? {} : { wrap }) })
      },
      register: (part, element) => { if (element === undefined) elements.delete(part); else elements.set(part, element) },
      registerSlide: (element, id) => connection.value?.setSlideAttributes(element, id),
      registerIndicator: (element, id) => connection.value?.setIndicatorAttributes(element, id),
    })
    onMounted(connect); onBeforeUnmount(() => connection.value?.disconnect())
    watch([() => props.slides, () => props.disabled, () => props.orientation, () => props.autoplay,
      () => props.policies, () => props.label, () => props.getSlideLabel,
      () => props.getIndicatorLabel, () => props.indicatorGroupLabel, () => props.getPauseLabel, direction], connect)
    watch([() => props.modelValue, () => props.paused], () => {
      if (connection.value === undefined) return
      const result = connection.value.syncControlledValues({ ...(controlled.value ? { value: props.modelValue } : {}), ...(controlled.paused ? { paused: props.paused } : {}) })
      if (!result.ok) throw new TypeError(result.error.message); refresh()
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, elementRef: (node: unknown) => { if (node instanceof HTMLElement) elements.set('root', node) },
      id: rootID(),
      ...getCarouselRootAttributes({ direction: direction.value, disabled: props.disabled, ...(props.label === undefined ? {} : { label: props.label }) }),
      'data-scope': 'carousel', 'data-part': 'root', 'data-orientation': props.orientation,
    }), { default: () => slots['default']?.(state.value) })
  },
})

export type CarouselValueChangeHandler = (value: string | null) => void
export type CarouselPausedChangeHandler = (value: boolean) => void
export type CarouselAnnounceHandler = (value: string) => void

export const CarouselViewport = part('SectileCarouselViewport', 'viewport', 'div')
export const CarouselTrack = part('SectileCarouselTrack', 'track', 'div')
export const CarouselIndicatorGroup = registeredPart('SectileCarouselIndicatorGroup', 'indicators', 'indicator-group', 'div')
export const CarouselPrevious = registeredPart('SectileCarouselPrevious', 'previous', 'previous', 'button')
export const CarouselNext = registeredPart('SectileCarouselNext', 'next', 'next', 'button')
export const CarouselPause = registeredPart('SectileCarouselPause', 'pause', 'pause', 'button')

export const CarouselSlide = defineComponent({
  name: 'SectileCarouselSlide', inheritAttrs: false,
  props: { value: { type: String, required: true }, ...partProps, ...conditionalPresenceProps },
  slots: Object as SlotsType<{ default: (props: CarouselSlideSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('CarouselSlide')
    const active = computed(() => root.state.value.value === props.value)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(active, forcePresent)
    const state = computed<CarouselSlideSlotProps>(() => ({ ...root.state.value, value: props.value, active: active.value, present: presence.present.value }))
    return (): VNodeChild => {
      const inactivePresent = !active.value && presence.present.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: (node: unknown) => {
          const element = presence.register(node)
          if (element !== undefined) root.registerSlide(element, props.value)
        },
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
    const state = computed<CarouselIndicatorSlotProps>(() => ({ ...root.state.value, value: props.value, active: root.state.value.value === props.value }))
    return (): VNodeChild => renderNamedPart(props, mergeProps(attrs, {
      type: props.as === 'button' ? 'button' : undefined,
      elementRef: (node: unknown) => { if (node instanceof HTMLElement) root.registerIndicator(node, props.value) },
      ...root.indicatorAttributes(props.value, state.value.active),
      'data-sectile-carousel-indicator': props.value, 'data-scope': 'carousel', 'data-part': 'indicator',
      'data-state': state.value.active ? 'active' : 'inactive',
    }), { default: () => slots['default']?.(state.value) ?? [] },
    emptyButton => root.indicatorLabel(props.value, emptyButton || slots['default'] === undefined))
  },
})

function part(name: string, dataPart: string, defaultAs: PrimitiveAs) { return defineComponent({ name, inheritAttrs: false, props: { ...partProps, as: { ...partProps.as, default: defaultAs } }, slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>, setup(props, { attrs, slots }) { const root = useRoot(name); return (): VNodeChild => h(Primitive, mergeProps(attrs, { as: props.as, asChild: props.asChild, 'data-scope': 'carousel', 'data-part': dataPart }), { default: () => slots['default']?.(root.state.value) }) } }) }
function registeredPart(name: string, registration: 'previous' | 'next' | 'pause' | 'indicators', dataPart: string, defaultAs: PrimitiveAs) {
  return defineComponent({
    name, inheritAttrs: false,
    props: { ...partProps, as: { ...partProps.as, default: defaultAs } },
    slots: Object as SlotsType<{ default: (props: CarouselRootSlotProps) => VNodeChild }>,
    setup(props, { attrs, slots }) {
      const root = useRoot(name)
      return (): VNodeChild => {
        const projected = root.partAttributes(registration)
        const movement = registration === 'previous' || registration === 'next'
        return renderNamedPart(props, mergeProps(attrs, {
          type: props.as === 'button' ? 'button' : undefined,
          disabled: props.as === 'button' ? movement ? projected['aria-disabled'] === 'true' : root.state.value.disabled : undefined,
          elementRef: (node: unknown) => root.register(registration, node instanceof HTMLElement ? node : undefined),
          ...projected,
          'data-scope': 'carousel', 'data-part': dataPart,
        }), { default: () => slots['default']?.(root.state.value) ?? [] },
        emptyButton => registration === 'indicators' ? undefined : root.controlLabel(registration, emptyButton || slots['default'] === undefined))
      }
    },
  })
}
function useRoot(partName: string): Context { const root = inject<Context>(key); if (root === undefined) throw new TypeError(`${partName} must be used inside CarouselRoot.`); return root }
