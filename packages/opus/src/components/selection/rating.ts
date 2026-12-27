import { StarIcon } from '../shared/icons'
import { RadioGroupItem, RadioGroupRoot } from '@sectile/vue/radio-group'
import { computed, defineComponent, h, type Component, type PropType } from 'vue'
import { provideRequiredMessage } from '../form/required-message'
import { controlFlag, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'
import type { SelectionOption } from './selection-options'

type RatingInstance = InstanceType<typeof RadioGroupRoot>
type RatingOption = Pick<SelectionOption, 'value' | 'label' | 'disabled'>

/** A score is a horizontal radio group over ordered values, shown as icons. */
export const UIRating = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    options: { type: Array as PropType<readonly RatingOption[]>, required: true },
    label: String,
    size: controlSizeProp,
    icon: [Object, Function] as PropType<Component>,
  },
  setup(props, { attrs }) {
    provideRequiredMessage(messages => messages.requiredChoice)
    const { required, editable } = useInputState({
      get required() { return controlFlag(attrs['required']) },
      get disabled() { return controlFlag(attrs['disabled']) },
      get readonly() { return controlFlag(attrs['readonly']) },
    })
    // Stable while the options are the same array, so a value change does not rebuild the controller.
    const values = computed(() => props.options.map(option => option.value))
    const disabledByOption = computed(() => props.options.filter(option => option.disabled).map(option => option.value))
    return () => {
      const {
        clearable: _clearable, clearLabel: _clearLabel, 'clear-label': _clearLabelAttr,
        'disabled-items': _disabledKebab, disabledItems: _disabledCamel, ...rootAttrs
      } = attrs
      const options = props.options
      return h(RadioGroupRoot, {
        ...rootAttrs,
        disabledItems: disabledByOption.value,
        ...controlRecipe({ size: props.size }).root,
        class: [rootAttrs.class, 'opus-rating'],
        asChild: false,
        items: values.value,
        orientation: 'horizontal',
        'aria-roledescription': 'rating',
        required: required.value && editable.value,
        ...(props.label !== undefined ? { 'aria-label': props.label } : {}),
      }, {
        default: () => options.map(({ value, label }) =>
          h(RadioGroupItem, { key: value, value, class: 'opus-rating__item', 'aria-label': label }, () =>
            h(props.icon ?? StarIcon, { 'aria-hidden': 'true', focusable: 'false' }))),
      })
    }
  },
}) as unknown as new () => Omit<RatingInstance, '$props' | '$slots'> & {
  $props: Omit<RatingInstance['$props'], 'items' | 'disabledItems' | 'asChild' | 'orientation'
    | 'highlightedValue' | 'defaultHighlightedValue' | 'onUpdate:highlightedValue'> & {
    options: readonly RatingOption[]
    label?: string
    icon?: Component
    size?: ControlSize
  }
}
