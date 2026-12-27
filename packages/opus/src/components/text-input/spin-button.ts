import { DecreaseIcon, DownIcon, IncreaseIcon, UpIcon } from '../shared/icons'
import { SpinButtonDecrement, SpinButtonIncrement, SpinButtonInput, SpinButtonRoot } from '@sectile/vue/spin-button'
import { defineComponent, h, type Component, type PropType } from 'vue'
import { definedProps, hasCustomControlContent, splitSpokenAttrs } from '../shared/control.attributes'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'
import { controlSizeProp, fieldFrameRecipe, fieldVariantProp, type ControlSize, type FieldVariant } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import { provideNumberIssues } from './text-field.composition'
import { textInputMessages } from './text-input.messages'

type Instance = InstanceType<typeof SpinButtonRoot>
type DefaultProps = {
  id?: string
  name?: string
  form?: string
  required?: boolean
  placeholder?: string
  unit?: string
  size?: ControlSize
  variant?: FieldVariant
  layout?: 'stepper' | 'field'
}
const spinRecipe = defineRecipe({
  slots: { root: {} },
  variants: { layout: attributeVariants('root', ['data-layout'], ['stepper', 'field']) },
})

const SpinButtonComposition = defineComponent({
  inheritAttrs: false,
  props: {
    id: String,
    name: String,
    form: String,
    required: { type: Boolean, default: undefined },
    placeholder: String,
    unit: String,
    size: controlSizeProp,
    variant: fieldVariantProp,
    layout: String as PropType<DefaultProps['layout']>,
  },
  setup(props, { attrs, slots }) {
    const messages = useMessages('textInput', textInputMessages)
    provideNumberIssues()
    return () => {
      const root: Component = SpinButtonRoot
      const { id, name, form, required, placeholder, unit, size, variant, layout } = props
      const bindings = { ...attrs, ...fieldFrameRecipe({ size, appearance: variant }).root, ...spinRecipe({ layout }).root }
      if (hasCustomControlContent(attrs, slots)) {
        return h(root, { ...bindings, id, name, form, required }, slots)
      }
      const field = (layout ?? attrs['data-layout']) === 'field'
      const { spoken, rest } = splitSpokenAttrs(bindings)
      const own = attrs['label'] ?? attrs['aria-label'], label = typeof own === 'string' ? own : undefined
      return h(root, rest, {
        default: () => {
          const input = h('span', { class: 'opus-numeric-value' }, [
            h(SpinButtonInput, { ...spoken, ...definedProps({ id, name, form, required, placeholder }) }),
            unit ? h('span', { class: 'opus-numeric-unit', 'aria-hidden': 'true' }, unit) : null,
          ])
          const increase = h(SpinButtonIncrement, { label: messages.value.increase(label) },
            () => h(field ? UpIcon : IncreaseIcon, { 'aria-hidden': 'true' }))
          const decrease = h(SpinButtonDecrement, { label: messages.value.decrease(label) },
            () => h(field ? DownIcon : DecreaseIcon, { 'aria-hidden': 'true' }))
          return field ? [input, increase, decrease] : [decrease, input, increase]
        },
      })
    }
  },
}) as unknown as new () => Omit<Instance, '$props'> & { $props: Instance['$props'] & DefaultProps }
const spinButtonPolicyProps = { page: true, parse: true } as const
export const UISpinButton: WithPolicyProps<typeof SpinButtonComposition, typeof spinButtonPolicyProps> =
  withPolicyProps(SpinButtonComposition, spinButtonPolicyProps)
