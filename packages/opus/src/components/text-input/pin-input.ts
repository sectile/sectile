import { PinInputInput, PinInputRoot, type PinInputRootProps, type PinInputRootSlotProps } from '@sectile/vue/pin-input'
import { defineComponent, h, nextTick, watch, type PropType, type VNode } from 'vue'
import { createTransitionReporter, type StateTransitionContext, type TransitionHandler } from '../../component-transitions'
import { withControlModel } from '../clear/clearable.composition'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { usesAsChild, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'

type PinInputInstance = InstanceType<typeof PinInputRoot>
type Transitions = { completion: StateTransitionContext<boolean, 'value'> }
type PinInputComponent = new () => Omit<PinInputInstance, '$props' | '$emit'> & {
  $props: Omit<PinInputInstance['$props'], 'onComplete'> & {
    placeholder?: string
    size?: ControlSize
    transition?: TransitionHandler<Transitions>
  }
  $emit: InstanceType<typeof PinInputComposition>['$emit']
}

const inputSelector = '[data-scope="pin-input"][data-part="input"]'
const rootSelector = '[data-scope="pin-input"][data-part="root"]'

const PinInputComposition = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    placeholder: { type: String, default: '◦' },
    size: controlSizeProp,
    length: { type: Number, default: 6 },
    modelValue: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    transition: Function as PropType<TransitionHandler<Transitions>>,
  },
  emits: {
    'update:modelValue': (_value: string) => true,
  },
  setup(props, { attrs, slots, emit }) {
    const report = createTransitionReporter<Transitions>(() => props.transition)
    const { readonly, disabled, editable, attrs: stateAttrs } = useInputState(props)
    const value = () => props.modelValue ?? ''
    const complete = () => Array.from(value()).length === props.length
    watch(complete, (current, previous) => report({ name: 'completion', previous, current, reason: 'value' }))
    const renderForm = useCompositeValueForm(props, {
      values: () => [value()],
      complete,
      focus: inputSelector,
      requiredMessage: '확인 코드의 모든 자리를 입력하세요.',
    })
    let currentState: PinInputRootSlotProps | undefined
    let defaultParts: { count: number; name: string; placeholder: string; cells: VNode[] } | undefined

    function paste(event: ClipboardEvent, index: number, count: number, state: PinInputRootSlotProps) {
      if (!editable.value || state.disabled || state.readonly || !event.clipboardData) return
      event.preventDefault()
      const pasted = Array.from(event.clipboardData.getData('text').trim())
      if (pasted.length === 0) return
      const current = Array.from(state.value)
      const start = pasted.length >= count ? 0 : Math.min(index, current.length)
      const replacement = pasted.slice(0, count - start)
      const policies = attrs['policies'] as PinInputRootProps['policies']
      if (replacement.some((value, offset) => policies?.accept?.(value, start + offset) === false)) return
      current.splice(start, replacement.length, ...replacement)
      const value = current.join('')
      if (value !== state.value) emit('update:modelValue', value)
      if (event.currentTarget instanceof HTMLInputElement) {
        const root = event.currentTarget.closest(rootSelector)
        void nextTick(() => root?.querySelectorAll<HTMLInputElement>(inputSelector)[Math.min(count - 1, start + replacement.length)]?.focus())
      }
    }

    function defaultCells() {
      const count = props.length
      const name = typeof attrs['label'] === 'string' ? attrs['label'] : '인증 코드'
      const { placeholder } = props
      // Keep the cells and their paste handlers stable when the slot state changes.
      if (defaultParts?.count === count && defaultParts.name === name && defaultParts.placeholder === placeholder) return defaultParts.cells
      const cells = Array.from({ length: count }, (_, index) => h(PinInputInput, {
        key: index,
        index,
        placeholder,
        'aria-label': `${name} ${count}자리 중 ${index + 1}번째`,
        onPaste: (event: ClipboardEvent) => {
          if (currentState) paste(event, index, count, currentState)
        },
      }))
      defaultParts = { count, name, placeholder, cells }
      return cells
    }

    return () => {
      // Report completion from the shared model so pasted codes count too.
      const { onComplete: _onComplete, onCompleteOnce: _onCompleteOnce, ...rootAttrs } = attrs
      const bindings = {
        ...rootAttrs,
        ...(props.size && controlRecipe({ size: props.size }).root),
        ...stateAttrs.value,
        ...(props.modelValue === undefined ? {} : { modelValue: props.modelValue }),
        length: props.length,
        'aria-disabled': disabled.value || undefined,
        readonly: readonly.value,
        disabled: disabled.value,
        'onUpdate:modelValue': (value: string) => { if (editable.value) emit('update:modelValue', value) },
      }
      if (usesAsChild(attrs)) return renderForm(metadata => h(PinInputRoot, { ...metadata, ...bindings }, slots))
      return renderForm(metadata => h(PinInputRoot, { ...metadata, ...bindings }, {
        default: (state: PinInputRootSlotProps) => {
          currentState = state
          return slots['default']?.(state) ?? defaultCells()
        },
      }))
    }
  },
})

const pinInputPolicyProps = { accept: true } as const
export const UIPinInput: WithPolicyProps<PinInputComponent, typeof pinInputPolicyProps> =
  withControlModel(withPolicyProps(PinInputComposition as unknown as PinInputComponent, pinInputPolicyProps), '')
