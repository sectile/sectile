import { PinInputInput, PinInputRoot, type PinInputRootSlotProps } from '@sectile/vue/pin-input'
import { defineComponent, h, type InputHTMLAttributes, type PropType, type VNode } from 'vue'
import { withControlModel } from '../clear/clearable.composition'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { usesAsChild, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
import { useMessages } from '../shared/opus.messages'
import { textInputMessages, type TextInputMessages } from './text-input.messages'

type PinInputInstance = InstanceType<typeof PinInputRoot>
type PinInputComponent = new () => Omit<PinInputInstance, '$props' | '$emit'> & {
  $props: PinInputInstance['$props'] & {
    placeholder?: string
    size?: ControlSize
    inputmode?: InputMode
  }
  $emit: InstanceType<typeof PinInputComposition>['$emit']
}
type InputMode = InputHTMLAttributes['inputmode']

/** The cell where typing goes on, which is the first empty one of a code that is not complete. */
const currentCell = '[data-scope="pin-input"][data-part="input"][tabindex="0"]'

const PinInputComposition = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    placeholder: { type: String, default: '◦' },
    size: controlSizeProp,
    inputmode: { type: String as PropType<InputMode>, default: 'numeric' },
    length: { type: Number, default: 6 },
    modelValue: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
  },
  emits: {
    'update:modelValue': (_value: string) => true,
    'complete': (_value: string) => true,
  },
  setup(props, { attrs, slots, emit }) {
    const { readonly, disabled, attrs: stateAttrs } = useInputState(props)
    const messages = useMessages('textInput', textInputMessages)
    const value = () => props.modelValue ?? ''
    const complete = () => Array.from(value()).length === props.length
    const renderForm = useCompositeValueForm(props, {
      values: () => [value()],
      complete,
      focus: currentCell,
      get requiredMessage() { return messages.value.pinRequired },
    })
    let defaultParts: {
      count: number; name: string; placeholder: string; inputmode: InputMode; cell: TextInputMessages['pinCell']; cells: VNode[]
    } | undefined

    function defaultCells() {
      const count = props.length
      const name = typeof attrs['label'] === 'string' ? attrs['label'] : messages.value.pinCode
      const { placeholder, inputmode } = props
      const cell = messages.value.pinCell
      // Keep the cells stable when the slot state changes.
      if (defaultParts?.count === count && defaultParts.name === name && defaultParts.placeholder === placeholder
        && defaultParts.inputmode === inputmode && defaultParts.cell === cell) return defaultParts.cells
      const cells = Array.from({ length: count }, (_, index) => h(PinInputInput, {
        key: index,
        index,
        placeholder,
        inputmode,
        'aria-label': cell(name, index + 1, count),
      }))
      defaultParts = { count, name, placeholder, inputmode, cell, cells }
      return cells
    }

    return () => {
      const bindings = {
        ...attrs,
        ...(props.size && controlRecipe({ size: props.size }).root),
        ...stateAttrs.value,
        ...(props.modelValue === undefined ? {} : { modelValue: props.modelValue }),
        length: props.length,
        'aria-disabled': disabled.value || undefined,
        readonly: readonly.value,
        disabled: disabled.value,
        'onUpdate:modelValue': (value: string) => emit('update:modelValue', value),
        onComplete: (value: string) => emit('complete', value),
      }
      if (usesAsChild(attrs)) return renderForm(metadata => h(PinInputRoot, { ...metadata, ...bindings }, slots))
      return renderForm(metadata => h(PinInputRoot, { ...metadata, ...bindings }, {
        default: (state: PinInputRootSlotProps) => slots['default']?.(state) ?? defaultCells(),
      }))
    }
  },
})

const pinInputPolicyProps = { accept: true } as const
export const UIPinInput: WithPolicyProps<PinInputComponent, typeof pinInputPolicyProps> =
  withControlModel(withPolicyProps(PinInputComposition as unknown as PinInputComponent, pinInputPolicyProps), '')
