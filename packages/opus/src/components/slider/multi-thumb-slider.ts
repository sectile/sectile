import {
  MultiThumbSliderRange, MultiThumbSliderRoot, MultiThumbSliderThumb, MultiThumbSliderTrack,
  type MultiThumbSliderRootProps,
} from '@sectile/vue/multi-thumb-slider'
import { defineComponent, h, type PropType } from 'vue'
import { hasCustomControlContent, useReadingDirection } from '../shared/control.attributes'
import { controlSizeProp, sliderRecipe, sliderVariantProp, type SliderVariant, type WithControlSize, type WithVariant } from '../shared/control.style'
import { withPolicyProps, type WithPolicyProps } from '../shared/policy-props'

type SizedMultiThumbSlider = WithVariant<WithControlSize<typeof MultiThumbSliderRoot>, SliderVariant>

const MultiThumbSliderComposition = defineComponent({
  name: 'UIMultiThumbSlider',
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    thumbs: { type: Array as PropType<MultiThumbSliderRootProps['thumbs']>, required: true },
    direction: String as PropType<MultiThumbSliderRootProps['direction']>,
    size: controlSizeProp,
    variant: sliderVariantProp,
    policies: Object as PropType<MultiThumbSliderRootProps['policies']>,
    getThumbLabel: Function as PropType<MultiThumbSliderRootProps['getThumbLabel']>,
    formatValue: Function as PropType<MultiThumbSliderRootProps['formatValue']>,
  },
  setup(props, { attrs, slots }) {
    const readDirection = useReadingDirection(props, attrs)
    const getThumbLabel = (id: string) => props.getThumbLabel?.(id) ?? id
    const formatValue = (value: string, id: string) => props.formatValue?.(value, id) ?? value

    return () => {
      const direction = readDirection()
      const custom = hasCustomControlContent(attrs, slots)
      return h(MultiThumbSliderRoot, {
        ...attrs,
        ...sliderRecipe({ size: props.size, appearance: props.variant }).root,
        direction,
        dir: direction,
        thumbs: props.thumbs,
        ...(props.policies === undefined ? {} : { policies: props.policies }),
        // A thumb that the application draws can carry its own name, which a default would replace.
        ...(props.getThumbLabel || !custom ? { getThumbLabel } : {}),
        ...(props.formatValue ? { formatValue } : {}),
      }, custom ? slots : {
        default: () => h(MultiThumbSliderTrack, null, () => [
          h(MultiThumbSliderRange),
          ...props.thumbs.map(value => h(MultiThumbSliderThumb, { key: value, value })),
        ]),
      })
    }
  },
}) as unknown as SizedMultiThumbSlider
const multiThumbSliderPolicyProps = { minGap: true, allowCross: ['allowCross', true] } as const
export const UIMultiThumbSlider: WithPolicyProps<SizedMultiThumbSlider, typeof multiThumbSliderPolicyProps> =
  withPolicyProps(MultiThumbSliderComposition, multiThumbSliderPolicyProps)
