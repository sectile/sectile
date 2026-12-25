import type { SliderSlotProps } from '@sectile/vue/slider'
import { WindowSplitterPane, WindowSplitterRoot, type WindowSplitterRootProps } from '@sectile/vue/window-splitter'
import { defineComponent, h, type PropType, type VNodeChild } from 'vue'
import { hasCustomControlContent, useReadingDirection } from '../shared/control.attributes'
import UIWindowSplitterHandle from './UIWindowSplitterHandle.vue'

type SplitterInstance = InstanceType<typeof WindowSplitterRoot>
type SplitterWithPanes = new () => Omit<SplitterInstance, '$slots'> & {
  $slots: SplitterInstance['$slots'] & {
    before?: (state: SliderSlotProps) => VNodeChild
    after?: (state: SliderSlotProps) => VNodeChild
    grip?: () => VNodeChild
  }
}

export const UIWindowSplitter = defineComponent({
  name: 'UIWindowSplitter',
  inheritAttrs: false,
  props: {
    step: [Number, String],
    pageStep: Number,
    direction: String as PropType<WindowSplitterRootProps['direction']>,
  },
  setup(props, { attrs, slots }) {
    const readDirection = useReadingDirection(props, attrs)
    return () => {
      const direction = readDirection()
      const content = hasCustomControlContent(attrs, slots) ? slots : {
        default: (state: SliderSlotProps) => [
          h(WindowSplitterPane, { side: 'before' }, () => slots['before']?.(state)),
          h(UIWindowSplitterHandle, null, slots['grip'] ? { default: slots['grip'] } : undefined),
          h(WindowSplitterPane, { side: 'after' }, () => slots['after']?.(state)),
        ],
      }
      return h(WindowSplitterRoot, {
        ...attrs, direction, dir: direction,
        ...(props.step === undefined ? {} : { step: props.step }),
        ...(props.pageStep === undefined ? {} : { pageStep: props.pageStep }),
      }, content)
    }
  },
}) as unknown as SplitterWithPanes
