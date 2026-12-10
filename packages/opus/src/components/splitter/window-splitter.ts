import type { SliderSlotProps } from '@sectile/vue/slider'
import { WindowSplitterPane, WindowSplitterRoot } from '@sectile/vue/window-splitter'
import { defineComponent, h, type VNodeChild } from 'vue'
import { hasCustomControlContent } from '../shared/control.attributes'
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
  },
  setup(props, { attrs, slots }) {
    return () => {
      const content = hasCustomControlContent(attrs, slots) ? slots : {
        default: (state: SliderSlotProps) => [
          h(WindowSplitterPane, { side: 'before' }, () => slots['before']?.(state)),
          h(UIWindowSplitterHandle, null, slots['grip'] ? { default: slots['grip'] } : undefined),
          h(WindowSplitterPane, { side: 'after' }, () => slots['after']?.(state)),
        ],
      }
      // Page Up and Page Down still move ten percentage points with the finer default step.
      const pageStep = props.pageStep ?? (props.step === undefined ? 100 : undefined)
      return h(WindowSplitterRoot, {
        ...attrs,
        step: props.step ?? 0.1,
        ...(pageStep === undefined ? {} : { pageStep }),
      }, content)
    }
  },
}) as unknown as SplitterWithPanes
