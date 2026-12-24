import { formatColorValue } from '@sectile/core/color-picker'
import {
  ColorPickerAlphaSlider, ColorPickerArea, ColorPickerAreaThumb, ColorPickerHueSlider,
  ColorPickerRoot, ColorPickerSwatch, ColorPickerTextInput, type ColorPickerRootSlotProps,
} from '@sectile/vue/color-picker'
import { provideFormControlMessages } from '@sectile/vue/form-boundary'
import { defineComponent, h } from 'vue'
import { controlFlag, hasCustomControlContent } from '../shared/control.attributes'
import { controlRecipe, controlSizeProp, type WithControlSize } from '../shared/control.style'
import { useMessages } from '../shared/opus.messages'
import { colorPickerMessages } from './color-picker.messages'
import { UIColorPickerSample } from './color-picker.parts'

export const UIColorPicker = defineComponent({
  name: 'UIColorPicker',
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: { size: controlSizeProp },
  setup(props, { attrs, slots }) {
    const messages = useMessages('colorPicker', colorPickerMessages)
    provideFormControlMessages(issue => issue === 'invalid-format' ? messages.value.invalid : '')
    return () => h(ColorPickerRoot, { ...attrs, ...(props.size && controlRecipe({ size: props.size }).root) }, hasCustomControlContent(attrs, slots)
      ? slots
      : {
        default: ({ value, format }: ColorPickerRootSlotProps) => {
          const example = formatColorValue(value, format)
          const text = messages.value
          return [
            h(ColorPickerArea, { 'aria-label': text.area }, () => h(ColorPickerAreaThumb)),
            h(ColorPickerHueSlider, { 'aria-label': text.hue }),
            controlFlag(attrs['allowAlpha'] ?? attrs['allow-alpha']) && h(ColorPickerAlphaSlider, { 'aria-label': text.alpha }),
            h(UIColorPickerSample, null, () => [
              h(ColorPickerSwatch, { role: 'img' }),
              h(ColorPickerTextInput, { 'aria-label': text.value, placeholder: example.ok ? text.example(example.value) : undefined }),
            ]),
          ]
        },
      })
  },
}) as unknown as WithControlSize<typeof ColorPickerRoot>
