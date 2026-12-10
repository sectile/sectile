import { TooltipArrow, TooltipContent, TooltipRoot, TooltipTrigger, type TooltipGroup, type TooltipRootSlotProps } from '@sectile/vue/tooltip'
import { defineComponent, h, shallowRef, type PropType, type VNodeChild } from 'vue'
import { withAnimatedOverlayPart } from './overlay-part.motion'

// The DOM tooltip owns dismissal on presses, one pointer tooltip per document and group
// replacement; it marks a replaced tooltip with `data-replaced`, which skips the exit motion.
export const TooltipSurface = withAnimatedOverlayPart(TooltipContent, { animateSize: false }) as unknown as typeof TooltipContent

type TooltipInstance = InstanceType<typeof TooltipRoot>
type TooltipWithText = new () => Omit<TooltipInstance, '$props' | '$slots'> & {
  $props: TooltipInstance['$props'] & { text?: string }
  $slots: TooltipInstance['$slots'] & { trigger?: (state: TooltipRootSlotProps) => VNodeChild }
}

export const UITooltip = defineComponent({
  name: 'UITooltip',
  inheritAttrs: false,
  props: { group: Object as PropType<TooltipGroup>, text: String, openDelay: { type: Number, default: 500 } },
  setup(props, { attrs, expose, slots }) {
    const root = shallowRef<InstanceType<typeof TooltipRoot> | null>(null)
    expose({ requestClose: () => root.value?.requestClose() })

    return () => h(TooltipRoot, { ...attrs, group: props.group, openDelay: props.openDelay, ref: root }, {
      default: (state: TooltipRootSlotProps) => slots['default'] ? slots['default'](state) : slots['trigger'] && [
        h(TooltipTrigger, { asChild: true }, () => slots['trigger']?.(state)),
        h(TooltipSurface, null, () => [h(TooltipArrow), props.text]),
      ],
    })
  },
}) as unknown as TooltipWithText
