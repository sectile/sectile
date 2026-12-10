<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { actionElement } from '../headless/action-source'
import { UITooltip, UITooltipArrow, UITooltipContent, UITooltipPortal } from './overlay.runtime'
import { useSharedOverlayTriggers, type SharedOverlayPosition, type SharedOverlaySlots } from './shared-overlay-triggers'

const props = withDefaults(defineProps<SharedOverlayPosition & {
  unmountOnExit?: boolean
  /** Pointer hover delay before the group opens, in milliseconds. */
  openDelay?: number
  /** Grace period for crossing between triggers and content, in milliseconds. */
  closeDelay?: number
}>(), { side: 'top', sideOffset: 6, openDelay: 500, closeDelay: 140 })
defineSlots<SharedOverlaySlots>()

const panel = useTemplateRef<InstanceType<typeof UITooltipContent>>('panel')
const { active, anchor, open, close, trigger, enterPanel, leavePanel } = useSharedOverlayTriggers(
  () => actionElement(panel.value), () => props,
)

// Sectile's tooltip uses the same runtime anchor binding as its positioned popover.
const placement = computed(() => ({ anchor: anchor.value, side: props.side, align: props.align, sideOffset: props.sideOffset }))
const handlers = defineComponentHandlers(UITooltip, {
  'update:open'(value) {
    if (!value) close()
  },
})
</script>

<template>
  <UITooltip :open="open" :unmount-on-exit="props.unmountOnExit" v-bind="{ ...placement, ...handlers }">
    <slot :trigger="trigger" />
    <UITooltipPortal>
      <UITooltipContent ref="panel" @pointerenter="enterPanel" @pointerleave="leavePanel">
        <UITooltipArrow />
        <slot v-if="active" name="content" :value="active.value" :close="close">
          {{ active.value }}
        </slot>
      </UITooltipContent>
    </UITooltipPortal>
  </UITooltip>
</template>
