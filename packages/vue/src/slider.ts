import {
  computed, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, provide, shallowRef, watch,
  type ComputedRef, type PropType, type ShallowRef, type SlotsType, type VNodeChild,
} from 'vue'
import {
  connectSlider,
  createSliderControllerFromRange,
  getSliderAttributes,
  getSliderInputAttributes,
  type SliderConnection,
  type SliderController,
} from '@sectile/dom/slider'
import { replaceConnection } from '@sectile/dom/connection'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { useHostDirection } from './host-provider.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { usePartContract, type PartContract } from './internal/part-contract.js'
import { useControlledStateInvariant } from './internal/controlled-state.js'

export interface SliderRootProps {
  readonly min?: number | string
  readonly max?: number | string
  readonly step?: number | string
  readonly modelValue?: number | string
  readonly defaultValue?: number | string
  readonly pageStep?: number
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: 'ltr' | 'rtl'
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
  readonly controller: ShallowRef<SliderController>
  readonly state: ComputedRef<SliderSlotProps>
  readonly orientation: ComputedRef<'horizontal' | 'vertical'>
  readonly direction: ComputedRef<'ltr' | 'rtl'>
  readonly role: ComputedRef<'slider' | 'separator'>
  readonly root: ShallowRef<HTMLElement | undefined>
  readonly track: ShallowRef<HTMLElement | undefined>
  readonly thumb: ShallowRef<HTMLElement | undefined>
  readonly connection: ShallowRef<SliderConnection | undefined>
  readonly label: ComputedRef<string | undefined>
  readonly formatValue: ComputedRef<((value: string) => string) | undefined>
  readonly partContract: PartContract
  refresh(): void
}
const sliderKey = Symbol('SectileSliderRoot')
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
    defaultValue: { type: [Number, String], default: 0 },
    pageStep: { type: Number, default: 10 },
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
    const flags = useFormControlFlags(props)
    const controlled = useControlledStateInvariant('SliderRoot', 'modelValue', () => props.modelValue)
    const createController = (value: string): SliderController => {
      const result = createSliderControllerFromRange({
        min: String(props.min),
        max: String(props.max),
        step: String(props.step),
        page: props.pageStep,
        ...(controlled ? { value } : { defaultValue: value }),
        disabled: flags.value.disabled,
        readOnly: flags.value.readonly,
        onValueChange: ({ value: next }) => emit('update:modelValue', String(next)),
      })
      if (!result.ok) throw new TypeError(result.error.message)
      return result.value
    }
    const initialValue = String(controlled ? props.modelValue : props.defaultValue)
    const controller = shallowRef(createController(initialValue))
    const snapshot = shallowRef(controller.value.getSnapshot())
    const rootElement = shallowRef<HTMLElement>()
    const track = shallowRef<HTMLElement>()
    const thumb = shallowRef<HTMLElement>()
    const submission = shallowRef<HTMLInputElement>()
    const connection = shallowRef<SliderConnection>()
    const refresh = (): void => { snapshot.value = controller.value.getSnapshot() }
    watch([() => props.min, () => props.max, () => props.step, () => props.pageStep,
      () => flags.value.disabled, () => flags.value.readonly, () => props.modelValue], (next, previous) => {
      if (next[0] !== previous[0] || next[1] !== previous[1] || next[2] !== previous[2] || next[3] !== previous[3]
        || next[4] !== previous[4] || next[5] !== previous[5]) {
        const current = controlled ? String(props.modelValue) : controller.value.range.valueAt(snapshot.value.state.tick) as string
        controller.value = createController(current)
        snapshot.value = controller.value.getSnapshot()
        return
      }
      if (!controlled || props.modelValue === undefined) return
      const tick = controller.value.range.tickOf(String(props.modelValue))
      if (tick === null) throw new TypeError('Slider modelValue must be an exact value in the configured range.')
      const synced = controller.value.syncControlledValues({ value: tick })
      if (!synced.ok) throw new TypeError(synced.error.message)
      snapshot.value = synced.value
      connection.value?.refreshAttributes()
    })
    const value = computed(() => controller.value.range.valueAt(snapshot.value.state.tick) as string)
    const state = computed<SliderSlotProps>(() => ({
      value: value.value,
      percentage: controller.value.range.count === 0 ? 0 : snapshot.value.state.tick / controller.value.range.count * 100,
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    }))
    const orientation = computed(() => props.orientation)
    const hostDirection = useHostDirection(), direction = computed(() => props.direction ?? hostDirection.value)
    const role = computed(() => props.role)
    const label = computed(() => props.label)
    const formatValue = computed(() => props.formatValue)
    const part = usePartContract('slider', 'root')
    let mounted = false, resetScheduled = false
    onMounted(() => { mounted = true })
    onBeforeUnmount(() => {
      mounted = false; resetScheduled = false
      connection.value?.disconnect(); connection.value = undefined
      rootElement.value = undefined; track.value = undefined; thumb.value = undefined; submission.value = undefined
    })
    const submissionProps = useFormSubmissionProps({ element: submission, capabilities: hiddenInputSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: () => rootElement.value ?? null,
      focusTarget: () => thumb.value ?? null,
      submissions: [{
        element: () => submission.value ?? null,
        capabilities: hiddenInputSubmissionCapabilities,
      }],
      reset: () => {
        if (controlled || resetScheduled) return
        resetScheduled = true
        queueMicrotask(() => {
          resetScheduled = false
          if (!mounted) return
          controller.value = createController(initialValue)
          snapshot.value = controller.value.getSnapshot()
        })
      },
    })
    provide<SliderContext>(sliderKey, { controller, state, orientation, direction, role, root: rootElement, track, thumb, connection, label, formatValue, partContract: part, refresh })
    return (): VNodeChild => {
      const root = h(Primitive, mergeProps(participation.controlProps.value, attrs, {
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { rootElement.value = element instanceof HTMLElement ? element : undefined },
        'data-scope': part.scope, 'data-part': part.part,
        'data-orientation': props.orientation,
        'data-disabled': flags.value.disabled ? '' : undefined,
        'data-readonly': flags.value.readonly ? '' : undefined,
        style: { '--sectile-slider-percentage': `${state.value.percentage}%` },
      }), { default: () => slots['default']?.(state.value) })
      if (props.name === undefined && props.form === undefined && !props.required && !participation.participating) return root
      return [root, h('input', mergeProps(getSliderInputAttributes(controller.value, {
        ...(props.name === undefined ? {} : { name: props.name }),
        ...(props.form === undefined ? {} : { form: props.form }),
        disabled: props.disabled,
      }) as Record<string, unknown>, {
        ref: (element: unknown) => { submission.value = element instanceof HTMLInputElement ? element : undefined },
        ...submissionProps.value,
        style: visuallyHiddenInputStyle,
      }))]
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
    const part = { scope: root.partContract.scope, part: root.partContract.parts['thumb'] ?? 'thumb' }
    const element = shallowRef<HTMLElement>()
    let mounted = false, owned: SliderConnection | undefined
    const disconnect = (): void => {
      owned?.disconnect()
      if (root.connection.value === owned) root.connection.value = undefined
      owned = undefined
    }
    const connect = (): void => replaceConnection(() => {
      disconnect()
      if (!mounted || element.value === undefined) return
      owned = connectSlider({
        controller: root.controller.value,
        root: element.value,
        track: root.track.value ?? root.root.value ?? element.value,
        scope: part.scope,
        part: part.part,
        orientation: root.orientation.value,
        direction: root.direction.value,
        role: root.role.value,
        disabled: root.state.value.disabled,
        readOnly: root.state.value.readonly,
        ...(root.label.value === undefined ? {} : { label: root.label.value }),
        ...(root.formatValue.value === undefined ? {} : { formatValue: root.formatValue.value }),
        onUpdate: root.refresh,
      })
      root.connection.value = owned
    })
    onMounted(() => { mounted = true; connect() })
    onBeforeUnmount(() => {
      mounted = false; disconnect()
      if (root.thumb.value === element.value) root.thumb.value = undefined
      element.value = undefined
    })
    watch([root.controller, root.track, root.root, root.orientation, root.direction, root.role, root.label, root.formatValue, element], connect, { flush: 'post' })
    const attributes = computed(() => getSliderAttributes(root.controller.value, {
      scope: part.scope,
      part: part.part,
      orientation: root.orientation.value,
      role: root.role.value,
      disabled: root.state.value.disabled,
      readOnly: root.state.value.readonly,
      ...(root.label.value === undefined ? {} : { label: root.label.value }),
      ...(root.formatValue.value === undefined ? {} : { formatValue: root.formatValue.value }),
    }))
    return (): VNodeChild => h(Primitive, mergeProps(attrs, attributes.value as Record<string, unknown>, {
      as: props.as, asChild: props.asChild,
      elementRef: (node: unknown) => {
        element.value = node instanceof HTMLElement ? node : undefined
        root.thumb.value = element.value
      },
      'data-scope': part.scope,
      'data-part': part.part,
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
