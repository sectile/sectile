import {
  computed,
  defineComponent,
  h,
  inject,
  mergeProps,
  provide,
  shallowRef,
  type ComputedRef,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { createSwitchController, type SwitchEvent, type SwitchState } from '@sectile/core/switch'
import { getSwitchAttributes, getSwitchInputAttributes } from '@sectile/dom/switch'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { Primitive, type PrimitiveAs } from './primitive.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { withSubmission } from './internal/template-scope.js'
import { useValueControl } from './internal/value-control.js'

export interface SwitchRootProps {
  readonly modelValue?: boolean
  readonly defaultValue?: boolean
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly name?: string
  readonly value?: string
  readonly form?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface SwitchSlotProps {
  readonly checked: boolean
  readonly disabled: boolean
  readonly: boolean
}

export interface SwitchThumbProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

interface SwitchContext {
  readonly slotProps: ComputedRef<SwitchSlotProps>
  readonly dataState: ComputedRef<string>
}

const switchContextKey = Symbol('SectileSwitch')

export const SwitchRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileSwitchRoot',
  inheritAttrs: false,
  props: {
    modelValue: { type: Boolean, default: undefined },
    defaultValue: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    required: { type: Boolean, default: false },
    name: { type: String, default: undefined },
    value: { type: String, default: 'on' },
    form: { type: String, default: undefined },
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'button' },
    asChild: { type: Boolean, default: false },
  },
  emits: {
    'update:modelValue': (_value: boolean): boolean => true,
  },
  slots: Object as SlotsType<{
    default: (props: SwitchSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const rootElement = shallowRef<HTMLElement | null>(null)
    const inputElement = shallowRef<HTMLInputElement | null>(null)
    const { state, send, reset } = useValueControl<SwitchState, SwitchEvent, boolean>({
      name: ['SwitchRoot', 'modelValue'],
      read: () => props.modelValue,
      initial: props.defaultValue,
      flags: () => flags.value,
      create: (checked, controlled, interaction) => createSwitchController({
        ...(controlled ? { checked } : { defaultChecked: checked }),
        ...interaction,
        onCheckedChange: (next) => { emit('update:modelValue', next) },
      }),
    })
    const submissionProps = useFormSubmissionProps({ element: inputElement, capabilities: hiddenInputSubmissionCapabilities }, props)
    const participation = useCompositeFormControl({
      root: rootElement,
      focusTarget: rootElement,
      submissions: [{
        element: inputElement,
        capabilities: hiddenInputSubmissionCapabilities,
      }],
      reset,
    })

    const slotProps = computed<SwitchSlotProps>(() => Object.freeze({
      checked: state.value.checked,
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    }))
    const attributes = computed(() => getSwitchAttributes(state.value, {
      disabled: flags.value.disabled,
      readOnly: flags.value.readonly,
      required: flags.value.required,
      native: true,
    }))
    const inputAttributes = computed(() => getSwitchInputAttributes(state.value, {
      ...(props.name === undefined ? {} : { name: props.name }),
      value: props.value,
      ...(props.form === undefined ? {} : { form: props.form }),
      required: props.required,
      disabled: props.disabled,
    }))
    const dataState = computed(() => attributes.value['data-state'])
    provide<SwitchContext>(switchContextKey, { slotProps, dataState })

    const handleClick = (event: MouseEvent): void => {
      if (!event.defaultPrevented) send('toggle')
    }

    return (): VNodeChild => {
      const root = h(Primitive, mergeProps(
        attrs,
        attributes.value as unknown as Record<string, unknown>,
        {
          elementRef: (element: unknown) => {
            rootElement.value = element as HTMLElement | null
          },
          as: props.as,
          asChild: props.asChild,
          ...(props.as === 'button' && !props.asChild ? { type: 'button' } : {}),
          onClick: handleClick,
        },
        participation.controlProps.value,
      ), {
        default: () => slots['default']?.(slotProps.value),
      })
      if (!participation.participating
        && props.name === undefined
        && props.form === undefined
        && !props.required) return root
      return withSubmission(root, h('input', mergeProps(
        inputAttributes.value as unknown as Record<string, unknown>,
        submissionProps.value,
        {
          ref: inputElement,
          style: visuallyHiddenInputStyle,
        },
      )))
    }
  },
})

export type SwitchValueChangeHandler = (value: boolean) => void

export const SwitchThumb = defineComponent({
  name: 'SectileSwitchThumb',
  inheritAttrs: false,
  props: {
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    default: (props: SwitchSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, slots }) {
    const context = inject<SwitchContext>(switchContextKey)
    if (context === undefined) throw new TypeError('SwitchThumb must be used inside SwitchRoot.')
    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      'aria-hidden': 'true',
      'data-scope': 'switch',
      'data-part': 'thumb',
      'data-state': context.dataState.value,
    }), {
      default: () => slots['default']?.(context.slotProps.value),
    })
  },
})
