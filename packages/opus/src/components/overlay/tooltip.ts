import { TooltipArrow, TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger, type TooltipGroup, type TooltipRootSlotProps } from '@sectile/vue/tooltip'
import { defineComponent, h, shallowRef, type PropType, type VNodeChild } from 'vue'
import { tooltipDelays } from './overlay-hover-delays'
import { withAnimatedOverlayPart } from './overlay-part.motion'

// The DOM tooltip owns dismissal on presses, one pointer tooltip per document and group
// replacement; it marks a replaced tooltip with `data-replaced`, which skips the exit motion.
export const TooltipSurface = withAnimatedOverlayPart(TooltipContent, { animateSize: false }) as unknown as typeof TooltipContent

type TooltipInstance = InstanceType<typeof TooltipRoot>
type TooltipWithText = new () => Omit<TooltipInstance, '$props' | '$slots'> & {
  /** `portal: false` renders the composed tooltip in place instead of in the portal target. */
  $props: TooltipInstance['$props'] & { text?: string; portal?: boolean }
  $slots: TooltipInstance['$slots'] & { trigger?: (state: TooltipRootSlotProps) => VNodeChild }
}

export const UITooltip = defineComponent({
  name: 'UITooltip',
  inheritAttrs: false,
  props: { group: Object as PropType<TooltipGroup>, text: String, openDelay: { type: Number, default: tooltipDelays.openDelay }, closeDelay: { type: Number, default: tooltipDelays.closeDelay }, portal: { type: Boolean, default: true } },
  setup(props, { attrs, expose, slots }) {
    const root = shallowRef<InstanceType<typeof TooltipRoot> | null>(null)
    expose({ requestClose: () => root.value?.requestClose() })

    return () => h(TooltipRoot, { ...attrs, group: props.group, openDelay: props.openDelay, closeDelay: props.closeDelay, ref: root }, {
      default: (state: TooltipRootSlotProps) => slots['default'] ? slots['default'](state) : slots['trigger'] && [
        h(TooltipTrigger, { asChild: true }, () => slots['trigger']?.(state)),
        h(TooltipPortal, props.portal ? null : { disabled: true }, () => h(TooltipSurface, null, () => [h(TooltipArrow), props.text])),
      ],
    })
  },
}) as unknown as TooltipWithText
