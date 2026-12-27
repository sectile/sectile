import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUpdate, provide, shallowRef, watch,
  type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectSlider,
  createSliderController,
  getSliderAttributes,
  getSliderInputAttributes,
  type SliderConfiguration,
  type SliderConnection,
  type SliderControlledValues,
  type SliderController,
} from '@sectile/dom/slider'
import type { SliderState } from '@sectile/core/slider'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { normalizeDecimalInput, normalizeRangeInput, percentageOnRange } from './input/decimal-input.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { ownedValue, useCompositeControl } from './internal/composite-control.js'
import { usePartContract, type PartContract } from './internal/part-contract.js'
import { withSubmission } from './internal/template-scope.js'

export interface SliderRootProps {
  readonly min?: number | string
  readonly max?: number | string
  readonly step?: number | string
  readonly modelValue?: number | string
  readonly defaultValue?: number | string
  readonly pageStep?: number
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: 'ltr' | 'rtl'
  /** What the thumb is. It stays what it was when the slider was created. */
  readonly role?: 'slider' | 'separator'
  readonly disabled?: boolean
  readonly?: boolean
  readonly label?: string
  readonly name?: string
  readonly form?: string
  readonly required?: boolean
  readonly formatValue?: (value: string) => string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export type SliderValueFormatter = NonNullable<SliderRootProps['formatValue']>
export interface SliderSlotProps { readonly value: string; readonly percentage: number; readonly disabled: boolean; readonly: boolean }
export interface SliderPartProps { readonly as?: PrimitiveAs; readonly asChild?: boolean }

interface SliderContext {
  readonly state: ComputedRef<SliderSlotProps>
  readonly orientation: ComputedRef<'horizontal' | 'vertical'>
  readonly thumbAttributes: ComputedRef<Readonly<Record<string, string | number | undefined>>>
  readonly spoken: ComputedRef<Readonly<Record<string, unknown>>>
  readonly track: ShallowRef<HTMLElement | undefined>
  readonly setThumb: (node: unknown) => void
  readonly partContract: PartContract
}
const sliderKey = Symbol('SectileSliderRoot')
/** What a reader hears of the slider. The thumb takes the focus and the root has no role, so the thumb says it. */
const SPOKEN = new Set(['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-description', 'aria-errormessage', 'aria-invalid'])
/** The attributes that belong to the thumb, or those that stay with the root. */
const spokenOf = (attributes: Readonly<Record<string, unknown>>, spoken: boolean): Record<string, unknown> =>
  Object.fromEntries(Object.entries(attributes).filter(([name]) => SPOKEN.has(name) === spoken))
const partProps = {
  as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
  asChild: { type: Boolean, default: false },
}

export const SliderRoot = /* @__PURE__ */ defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileSliderRoot',
  inheritAttrs: false,
  props: {
    min: { type: [Number, String], default: 0 },
    max: { type: [Number, String], default: 100 },
    step: { type: [Number, String], default: 1 },
    modelValue: { type: [Number, String], default: undefined },
    // Without a value the slider starts at its lower bound.
    defaultValue: { type: [Number, String], default: undefined },
    pageStep: { type: Number, default: undefined },
    orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
    // Without a direction the slider follows the host's reading direction.
    direction: { type: String as PropType<'ltr' | 'rtl'>, default: undefined },
    role: { type: String as PropType<'slider' | 'separator'>, default: 'slider' },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    label: { type: String, default: undefined },
    name: { type: String, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: false },
    formatValue: { type: Function as PropType<SliderValueFormatter>, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
    asChild: { type: Boolean, default: false },
  },
  emits: { 'update:modelValue': (_value: string): boolean => true },
  slots: Object as SlotsType<{ default: (props: SliderSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props), hostDirection = useHostDirection()
    const root = shallowRef<HTMLElement>(), track = shallowRef<HTMLElement>(), submission = shallowRef<HTMLInputElement>()
    const part = usePartContract('slider', 'root'), thumbPart = { scope: part.scope, part: part.parts['thumb'] ?? 'thumb' }
    let connectedTrack: HTMLElement | undefined
    const { controller, state: held, configuration, reset, connected } = useCompositeControl<
      SliderState, SliderConfiguration, SliderControlledValues, SliderController, SliderConnection
    >({
      configuration: computed<SliderConfiguration>(() => ({
        ...normalizeRangeInput(props),
        ...(props.pageStep === undefined ? {} : { page: props.pageStep }),
        orientation: props.orientation, direction: props.direction ?? hostDirection.value,
        disabled: flags.value.disabled, readOnly: flags.value.readonly,
        ...(props.label === undefined ? {} : { label: props.label }),
        ...(props.formatValue === undefined ? {} : { formatValue: props.formatValue }),
      })),
      values: {
        value: ownedValue<SliderState, SliderConfiguration, string>({
          name: ['SliderRoot', 'modelValue'], initial: normalizeDecimalInput(props.defaultValue ?? props.min),
          read: () => props.modelValue === undefined ? undefined : normalizeDecimalInput(props.modelValue),
          tell: (value) => { emit('update:modelValue', value) },
        }),
      },
      create: (options) => createSliderController({ ...options, role: props.role }),
      connect: (slider, thumb) => {
        connectedTrack = track.value ?? root.value ?? thumb
        return connectSlider({ controller: slider, root: thumb, track: connectedTrack, ...thumbPart })
      },
    })
    watch([track, root], () => {
      if ((track.value ?? root.value) !== connectedTrack) connected.reconnect()
    }, { flush: 'post' })

    const state = computed<SliderSlotProps>(() => {
      const { value } = held.value, { disabled = false, readOnly = false } = configuration.value
      return Object.freeze({ value, percentage: percentageOnRange(controller.range, value), disabled, readonly: readOnly })
    })
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenInputSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: () => root.value ?? null,
      focusTarget: () => connected.element.value ?? null,
      submissions: [{
        element: () => submission.value ?? null,
        capabilities: hiddenInputSubmissionCapabilities,
      }],
      reset: () => {
        reset()
        // The browser put its own input to the middle of the range, where Vue still believes the value to be.
        if (submission.value !== undefined) submission.value.value = state.value.value
      },
    })
    const authored = shallowRef(spokenOf(attrs, true))
    onBeforeUpdate(() => { authored.value = spokenOf(attrs, true) })
    provide<SliderContext>(sliderKey, {
      spoken: computed(() => ({ ...authored.value, ...spokenOf(participation.controlProps.value, true) })),
      state, track, orientation: computed(() => props.orientation), partContract: part, setThumb: connected.setElement,
      thumbAttributes: computed(() => {
        void held.value; void configuration.value
        return getSliderAttributes(controller, thumbPart)
      }),
    })
    return (): VNodeChild => {
      const { percentage, disabled, readonly } = state.value
      const visual = h(Primitive, mergeProps(spokenOf(participation.controlProps.value, false), spokenOf(attrs, false), {
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { root.value = element instanceof HTMLElement ? element : undefined },
        'data-scope': part.scope, 'data-part': part.part,
        'data-orientation': props.orientation,
        'data-disabled': disabled ? '' : undefined,
        'data-readonly': readonly ? '' : undefined,
        style: { '--sectile-slider-percentage': `${percentage}%` },
      }), { default: () => slots['default']?.(state.value) })
      if (props.name === undefined && props.form === undefined && !props.required && !participation.participating) return visual
      return withSubmission(visual, h('input', mergeProps(getSliderInputAttributes(controller) as Record<string, unknown>, {
        ref: (element: unknown) => { submission.value = element instanceof HTMLInputElement ? element : undefined },
        ...submissionProps.value,
        style: visuallyHiddenInputStyle,
      })))
    }
  },
})

export type SliderValueChangeHandler = (value: string) => void

export const SliderTrack = /* @__PURE__ */ defineComponent({
  name: 'SectileSliderTrack', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: SliderSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useSlider('SliderTrack')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['track'] ?? 'track' }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      elementRef: (element: unknown) => { root.track.value = element instanceof HTMLElement ? element : undefined },
      'data-scope': part.scope, 'data-part': part.part, 'data-orientation': root.orientation.value,
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const SliderRange = /* @__PURE__ */ defineComponent({
  name: 'SectileSliderRange', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: SliderSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useSlider('SliderRange')
    const part = { scope: root.partContract.scope, part: root.partContract.parts['range'] ?? 'range' }
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as, asChild: props.asChild,
      'aria-hidden': 'true', 'data-scope': part.scope, 'data-part': part.part,
      'data-percentage': String(root.state.value.percentage),
      style: { '--sectile-slider-percentage': `${root.state.value.percentage}%` },
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

export const SliderThumb = /* @__PURE__ */ defineComponent({
  name: 'SectileSliderThumb', inheritAttrs: false, props: partProps,
  slots: Object as SlotsType<{ default: (props: SliderSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const root = useSlider('SliderThumb')
    return (): VNodeChild => h(Primitive, mergeProps(root.spoken.value, attrs, root.thumbAttributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild, elementRef: root.setThumb,
      'data-percentage': String(root.state.value.percentage),
      style: { '--sectile-slider-percentage': `${root.state.value.percentage}%` },
    }), { default: () => slots['default']?.(root.state.value) })
  },
})

function useSlider(part: string): SliderContext {
  const root = inject<SliderContext>(sliderKey)
  if (root === undefined) throw new TypeError(`${part} must be used inside SliderRoot.`)
  return root
}
