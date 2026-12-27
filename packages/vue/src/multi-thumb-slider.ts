import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef, watch,
  type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectMultiThumbSlider,
  createMultiThumbSliderController,
  getMultiThumbSliderThumbAttributes,
  type MultiThumbSliderConfiguration,
  type MultiThumbSliderConnection,
  type MultiThumbSliderControlledValues,
  type MultiThumbSliderController,
  type MultiThumbSliderPolicies,
  type MultiThumbSliderState,
} from '@sectile/dom/multi-thumb-slider'
import {
  hiddenValueSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProjection,
  useFormControlFlags,
  type FormSubmissionRegistration,
} from './form/control.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import { normalizeDecimalInput, normalizeRangeInput, percentageOnRange } from './input/decimal-input.js'
import { keepIDs, sameIDs } from './internal/collection.js'
import { keepRules, ownedValue, useCompositeControl } from './internal/composite-control.js'
import { useItemElement, type ElementRegistry } from './internal/element-connection.js'
import { withSubmission } from './internal/template-scope.js'

export interface MultiThumbSliderRootProps {
  readonly thumbs: readonly string[]
  readonly modelValue?: readonly (number | string)[]
  readonly defaultValue?: readonly (number | string)[]
  readonly min?: number | string
  readonly max?: number | string
  readonly step?: number | string
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: 'ltr' | 'rtl'
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly getThumbLabel?: (id: string) => string
  readonly formatValue?: (value: string, id: string) => string
  readonly policies?: MultiThumbSliderPolicies
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type MultiThumbSliderThumbLabelResolver = NonNullable<MultiThumbSliderRootProps['getThumbLabel']>
export type MultiThumbSliderValueFormatter = NonNullable<MultiThumbSliderRootProps['formatValue']>
export interface MultiThumbSliderRootSlotProps { readonly values: readonly string[]; readonly percentages: readonly number[]; readonly activeThumb: string | null; readonly disabled: boolean; readonly: boolean }
export interface MultiThumbSliderThumbProps { readonly value: string; readonly as?: PrimitiveAs; readonly asChild?: boolean }
export interface MultiThumbSliderThumbSlotProps extends MultiThumbSliderRootSlotProps { readonly value: string; readonly index: number; readonly percentage: number }
export interface MultiThumbSliderPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface Context {
  readonly state: ComputedRef<MultiThumbSliderRootSlotProps>
  readonly orientation: ComputedRef<'horizontal' | 'vertical'>
  readonly track: ShallowRef<HTMLElement | undefined>
  readonly thumbs: ElementRegistry
  thumbIndex(id: string): number
  attributesFor(id: string): Readonly<Record<string, string | number | undefined>>
}
const key = Symbol('SectileMultiThumbSliderRoot')
const partProps = { as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' }, asChild: { type: Boolean, default: false } }

export const MultiThumbSliderRoot = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileMultiThumbSliderRoot', inheritAttrs: false,
  props: {
    thumbs: { type: Array as PropType<readonly string[]>, required: true },
    modelValue: { type: Array as PropType<readonly (number | string)[]>, default: undefined },
    // Without values every thumb starts as low as the gap lets it be.
    defaultValue: { type: Array as PropType<readonly (number | string)[]>, default: undefined },
    min: { type: [Number, String], default: 0 }, max: { type: [Number, String], default: 100 }, step: { type: [Number, String], default: 1 },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    // Without a direction the slider follows the host's reading direction.
    direction: { type: String as PropType<'ltr' | 'rtl'>, default: undefined },
    disabled: { type: Boolean, default: false }, readonly: { type: Boolean, default: false }, label: { type: String, default: undefined },
    getThumbLabel: { type: Function as PropType<MultiThumbSliderThumbLabelResolver>, default: undefined },
    formatValue: { type: Function as PropType<MultiThumbSliderValueFormatter>, default: undefined },
    policies: { type: Object as PropType<MultiThumbSliderPolicies>, default: undefined },
    name: { type: String, default: undefined }, form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' }, asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_values: readonly string[]): boolean => true },
  slots: Object as SlotsType<{ default: (props: MultiThumbSliderRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    type State = MultiThumbSliderState<string>
    type Configuration = MultiThumbSliderConfiguration<string>
    const flags = useFormControlFlags(props), hostDirection = useHostDirection()
    const track = shallowRef<HTMLElement>(), submissions = new Map<number, HTMLInputElement>()
    const thumbs = computed<readonly string[]>((previous) => keepIDs(previous, props.thumbs))
    const policies = computed<MultiThumbSliderPolicies | undefined>((previous) => keepRules(previous, props.policies))
    const firstThumbs = thumbs.value, firstValues = (props.defaultValue ?? firstThumbs.map(() => props.min)).map(normalizeDecimalInput)
    const values = ownedValue<State, Configuration, readonly string[]>({
      name: ['MultiThumbSliderRoot', 'modelValue'], initial: firstValues,
      read: (previous) => props.modelValue === undefined ? undefined : keepIDs(previous, props.modelValue.map(normalizeDecimalInput)),
      tell: (next) => { emit('update:modelValue', next) },
    })
    let connectedTrack: HTMLElement | undefined
    const { controller, state: held, configuration, reset, connected } = useCompositeControl<
      State, Configuration, MultiThumbSliderControlledValues, MultiThumbSliderController<string>, MultiThumbSliderConnection<string>
    >({
      configuration: computed<Configuration>(() => ({
        ...normalizeRangeInput(props), thumbs: thumbs.value,
        orientation: props.orientation, direction: props.direction ?? hostDirection.value,
        disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(policies.value === undefined ? {} : { policies: policies.value }),
        ...(props.label === undefined ? {} : { label: props.label }),
        ...(props.getThumbLabel === undefined ? {} : { getThumbLabel: props.getThumbLabel }),
        ...(props.formatValue === undefined ? {} : { formatValue: props.formatValue }),
      })),
      values: {
        values: {
          ...values,
          take: (update) => {
            const taken = values.take(update), { thumbs: present, min } = update.next
            // A reset gives each thumb the value that it had at first, also when others came or went since.
            return taken !== firstValues || sameIDs(present, firstThumbs)
              ? taken
              : present.map((id) => firstValues[firstThumbs.indexOf(id)] ?? min)
          },
        },
      },
      create: (options) => createMultiThumbSliderController(options),
      connect: (slider, root) => {
        connectedTrack = track.value
        return connectMultiThumbSlider({ controller: slider, root, ...(connectedTrack === undefined ? {} : { track: connectedTrack }) })
      },
    })
    watch(track, () => { if (track.value !== connectedTrack) connected.reconnect() }, { flush: 'post' })

    const state = computed<MultiThumbSliderRootSlotProps>(() => {
      const { values, cursor } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({
        values, percentages: Object.freeze(values.map((value) => percentageOnRange(controller.range, value))),
        activeThumb: cursor.current, disabled, readonly: readOnly,
      })
    })
    const submissionProps = useFormSubmissionProjection(props)
    const participation = useCompositeFormControl({
      root: () => connected.element.value ?? null,
      focusTarget: () => {
        const root = connected.element.value ?? null
        return root?.querySelector<HTMLElement>('[data-sectile-multi-thumb]') ?? root
      },
      submissions: () => state.value.values.flatMap<FormSubmissionRegistration>((_value, index) => {
        const element = submissions.get(index)
        return element === undefined ? [] : [{
          element: () => element,
          relativeName: [index],
          capabilities: hiddenValueSubmissionCapabilities,
        }]
      }),
      reset,
    })
    provide<Context>(key, {
      state, track, orientation: computed(() => props.orientation),
      thumbs: connected.registry((connection, element, id) => { connection.setThumbAttributes(element, id) },
        (connection, element, id) => { connection.releaseThumb(element, id) }),
      thumbIndex: (id) => { void configuration.value; return controller.domain.indexOf(id) ?? -1 },
      attributesFor: (id) => {
        void held.value; void configuration.value
        return getMultiThumbSliderThumbAttributes(controller, id)
      },
    })
    return (): VNodeChild => {
      const { values, percentages, disabled, readonly } = state.value
      const style = Object.fromEntries(percentages.map((value, index) => [`--sectile-thumb-${index}-percentage`, `${value}%`]))
      const visual = h(Primitive, mergeProps(attrs, participation.controlProps.value, {
        as: props.as, asChild: props.asChild, elementRef: connected.setElement,
        role: 'group', ...(props.label === undefined ? {} : { 'aria-label': props.label }), 'data-scope': 'multi-thumb-slider', 'data-part': 'root',
        'data-orientation': props.orientation, 'data-disabled': disabled ? '' : undefined, 'data-readonly': readonly ? '' : undefined, style,
      }), { default: () => slots['default']?.(state.value) })
      if (props.name === undefined && props.form === undefined && !props.required && !participation.participating) return visual
      return withSubmission(visual, ...values.map((value, index) => h('input', {
        key: index,
        ref: (element: unknown) => {
          if (element instanceof HTMLInputElement) submissions.set(index, element)
          else submissions.delete(index)
        },
        type: 'hidden',
        ...submissionProps({ element: () => null, capabilities: hiddenValueSubmissionCapabilities, relativeName: [index] }),
        value,
      })))
    }
  },
})

export type MultiThumbSliderValueChangeHandler = (values: readonly string[]) => void

export const MultiThumbSliderTrack = /* @__PURE__ */ defineComponent({
  name: 'SectileMultiThumbSliderTrack', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: MultiThumbSliderRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('MultiThumbSliderTrack')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => { root.track.value = node instanceof HTMLElement ? node : undefined },
      'data-scope': 'multi-thumb-slider', 'data-part': 'track', 'data-orientation': root.orientation.value,
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const MultiThumbSliderRange = /* @__PURE__ */ defineComponent({
  name: 'SectileMultiThumbSliderRange', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: MultiThumbSliderRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('MultiThumbSliderRange')
    const style = computed(() => {
      const percentages = root.state.value.percentages
      let start = percentages[0] ?? 0, end = start
      for (const percentage of percentages) { start = Math.min(start, percentage); end = Math.max(end, percentage) }
      return { '--sectile-range-start': `${start}%`, '--sectile-range-end': `${end}%` }
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild, 'aria-hidden': 'true', 'data-scope': 'multi-thumb-slider', 'data-part': 'range',
      style: style.value,
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const MultiThumbSliderThumb = /* @__PURE__ */ defineComponent({
  name: 'SectileMultiThumbSliderThumb', inheritAttrs: false,
  props: { value: { type: String, required: true }, ...partProps },
  slots: Object as SlotsType<{ default: (props: MultiThumbSliderThumbSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useRoot('MultiThumbSliderThumb'), elementRef = useItemElement(() => props.value, root.thumbs)
    const slot = computed<MultiThumbSliderThumbSlotProps>(() => {
      const index = root.thumbIndex(props.value)
      return { ...root.state.value, value: props.value, index, percentage: root.state.value.percentages[index] ?? 0 }
    })
    return (): VNodeChild => h(Primitive, mergeProps(attrs, root.attributesFor(props.value), {
      as: props.as, asChild: props.asChild, elementRef,
      'data-sectile-multi-thumb': props.value, 'data-scope': 'multi-thumb-slider', 'data-part': 'thumb',
      'data-index': slot.value.index, style: { '--sectile-thumb-percentage': `${slot.value.percentage}%` },
    }), { default: () => slots['default']?.(slot.value) })
  },
})

function useRoot(part: string): Context {
  const root = inject<Context>(key)
  if (root === undefined) throw new TypeError(`${part} must be used inside MultiThumbSliderRoot.`)
  return root
}
