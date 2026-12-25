import { SliderRange, SliderRoot, SliderThumb, SliderTrack, type SliderRootProps } from '@sectile/vue/slider'
import { defineComponent, h, type PropType } from 'vue'
import { hasCustomControlContent, useReadingDirection } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type WithControlSize } from '../shared/control.style'

export const UISlider = defineComponent({
  name: 'UISlider',
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    direction: String as PropType<SliderRootProps['direction']>,
    size: controlSizeProp,
  },
  setup(props, { attrs, slots }) {
    const readDirection = useReadingDirection(props, attrs)
    return () => {
      const direction = readDirection()
      const bindings = { ...attrs, ...(props.size ? controlRecipe({ size: props.size }).root : {}), direction, dir: direction }
      return h(SliderRoot, bindings, hasCustomControlContent(attrs, slots) ? slots : {
        default: () => h(SliderTrack, null, () => [h(SliderRange), h(SliderThumb)]),
      })
    }
  },
}) as unknown as WithControlSize<typeof SliderRoot>
