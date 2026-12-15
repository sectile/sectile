import { StarIcon } from '../shared/icons'
import { RadioGroupItem, RadioGroupRoot } from '@sectile/vue/radio-group'
import { defineComponent, h, type Component, type PropType } from 'vue'
import { controlFlag, useInputState } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type ControlSize } from '../shared/control.style'

type RatingInstance = InstanceType<typeof RadioGroupRoot>

/** A score is a horizontal radio group over ordered values, shown as icons. */
export const UIRating = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    label: String,
    size: controlSizeProp,
    icon: [Object, Function] as PropType<Component>,
  },
  setup(props, { attrs }) {
    const { required, editable } = useInputState({
      get required() { return controlFlag(attrs['required']) },
      get disabled() { return controlFlag(attrs['disabled']) },
      get readonly() { return controlFlag(attrs['readonly']) },
    })
    return () => {
      const { clearable: _clearable, clearLabel: _clearLabel, 'clear-label': _clearLabelAttr, ...rootAttrs } = attrs
      const items = rootAttrs['items'] as readonly string[]
      return h(RadioGroupRoot, {
        ...rootAttrs,
        ...(props.size && controlRecipe({ size: props.size }).root),
        class: [rootAttrs.class, 'opus-rating'],
        asChild: false,
        items,
        orientation: 'horizontal',
        'aria-roledescription': 'rating',
        required: required.value && editable.value,
        ...(props.label !== undefined ? { 'aria-label': props.label } : {}),
      }, {
        default: () => items.map(value =>
          h(RadioGroupItem, { key: value, value, class: 'opus-rating__item', 'aria-label': value }, () =>
            h(props.icon ?? StarIcon, { 'aria-hidden': 'true', focusable: 'false' }))),
      })
    }
  },
}) as unknown as new () => Omit<RatingInstance, '$props' | '$slots'> & {
  $props: Omit<RatingInstance['$props'], 'asChild' | 'orientation' | 'onHighlight'> & { label?: string; icon?: Component; size?: ControlSize }
}
