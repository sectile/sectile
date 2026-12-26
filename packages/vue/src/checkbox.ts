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
import {
  createCheckboxController, type CheckboxEvent, type CheckboxState, type CheckboxValue as DOMCheckboxValue,
} from '@sectile/core/checkbox'
import { getCheckboxAttributes, getCheckboxInputAttributes } from '@sectile/dom/checkbox'
import { Primitive, type PrimitiveAs } from './primitive.js'
import { visuallyHiddenInputStyle } from './input/native-input.js'
import { usePartContract, type PartContract } from './internal/part-contract.js'
import {
  hiddenInputSubmissionCapabilities,
  useCompositeFormControl,
  useFormSubmissionProps,
  useFormControlFlags,
} from './form/control.js'
import { useValueControl } from './internal/value-control.js'
import {
  conditionalPresenceProps,
  useConditionalPresence,
  type ConditionalPresenceProps,
} from './presence/conditional-presence.js'

export type CheckboxValue = boolean | 'indeterminate'

export interface CheckboxRootProps {
  readonly modelValue?: CheckboxValue
  readonly defaultValue?: CheckboxValue
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly name?: string
  readonly value?: string
  readonly form?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface CheckboxSlotProps {
  readonly checked: CheckboxValue
  readonly isChecked: boolean
  readonly isIndeterminate: boolean
  readonly disabled: boolean
  readonly: boolean
}

interface CheckboxContext {
  readonly slotProps: ComputedRef<CheckboxSlotProps>
  readonly dataState: ComputedRef<string>
  readonly partContract: PartContract
}

const checkboxContextKey = Symbol('SectileCheckbox')

export const CheckboxRoot = defineComponent({
  __sectileFormLabelMode: 'labelledby',
  name: 'SectileCheckboxRoot',
  inheritAttrs: false,
  props: {
    modelValue: { type: [Boolean, String] as PropType<CheckboxValue>, default: undefined },
    defaultValue: { type: [Boolean, String] as PropType<CheckboxValue>, default: false },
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
    'update:modelValue': (_value: CheckboxValue): boolean => true,
  },
  slots: Object as SlotsType<{
    default: (props: CheckboxSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, emit, slots }) {
    const flags = useFormControlFlags(props)
    const rootElement = shallowRef<HTMLElement | null>(null)
    const inputElement = shallowRef<HTMLInputElement | null>(null)
    const { state, send, reset } = useValueControl<CheckboxState, CheckboxEvent, DOMCheckboxValue>({
      name: ['CheckboxRoot', 'modelValue'],
      read: () => props.modelValue === undefined ? undefined : toDOMValue(props.modelValue),
      initial: toDOMValue(props.defaultValue),
      flags: () => flags.value,
      create: (value, controlled, interaction) => createCheckboxController({
        ...(controlled ? { value } : { defaultValue: value }),
        ...interaction,
        onValueChange: (next) => { emit('update:modelValue', fromDOMValue(next)) },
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

    const slotProps = computed<CheckboxSlotProps>(() => Object.freeze({
      checked: fromDOMValue(state.value.checked),
      isChecked: state.value.checked === true,
      isIndeterminate: state.value.checked === 'mixed',
      disabled: flags.value.disabled,
      readonly: flags.value.readonly,
    }))
    const attributes = computed(() => getCheckboxAttributes(state.value, {
      disabled: flags.value.disabled,
      readOnly: flags.value.readonly,
      required: flags.value.required,
      native: true,
    }))
    const inputAttributes = computed(() => getCheckboxInputAttributes(state.value, {
      ...(props.name === undefined ? {} : { name: props.name }),
      value: props.value,
      ...(props.form === undefined ? {} : { form: props.form }),
      required: props.required,
      disabled: props.disabled,
    }))
    const dataState = computed(() => attributes.value['data-state'])
    const part = usePartContract('checkbox', 'root')
    provide<CheckboxContext>(checkboxContextKey, { slotProps, dataState, partContract: part })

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
          'data-scope': part.scope,
          'data-part': part.part,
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
      return [root, h('input', mergeProps(
        inputAttributes.value as unknown as Record<string, unknown>,
        submissionProps.value,
        {
          ref: inputElement,
          style: visuallyHiddenInputStyle,
        },
      ))]
    }
  },
})

export type CheckboxValueChangeHandler = (value: CheckboxValue) => void

export interface CheckboxIndicatorProps extends ConditionalPresenceProps {
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export const CheckboxIndicator = defineComponent({
  name: 'SectileCheckboxIndicator',
  inheritAttrs: false,
  props: {
    ...conditionalPresenceProps,
    as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'span' },
    asChild: { type: Boolean, default: false },
  },
  slots: Object as SlotsType<{
    default: (props: CheckboxSlotProps) => VNodeChild
  }>,
  setup(props, { attrs, slots }) {
    const context = inject<CheckboxContext>(checkboxContextKey)
    if (context === undefined) {
      throw new TypeError('CheckboxIndicator must be used inside CheckboxRoot.')
    }
    const part = { scope: context.partContract.scope, part: context.partContract.parts['indicator'] ?? 'indicator' }
    const active = computed(() => context.slotProps.value.checked !== false)
    const forcePresent = computed(() => props.forcePresent)
    const presence = useConditionalPresence(active, forcePresent)
    return (): VNodeChild => {
      const state = context.slotProps.value
      return h(Primitive, mergeProps(attrs, {
        as: props.as,
        asChild: props.asChild,
        elementRef: presence.register,
        hidden: presence.hidden.value,
        'aria-hidden': 'true',
        'data-scope': part.scope,
        'data-part': part.part,
        'data-state': context.dataState.value,
      }), {
        default: () => slots['default']?.(state),
      })
    }
  },
})

function toDOMValue(value: CheckboxValue): DOMCheckboxValue {
  return value === 'indeterminate' ? 'mixed' : value
}

function fromDOMValue(value: DOMCheckboxValue): CheckboxValue {
  return value === 'mixed' ? 'indeterminate' : value
}
