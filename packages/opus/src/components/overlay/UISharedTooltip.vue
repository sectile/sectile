<script setup lang="ts">
import type { PopupOpenChangeRequestDetails } from '@sectile/vue/tooltip'
import { computed, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { actionElement } from '../headless/action-source'
import { UITooltip, UITooltipArrow, UITooltipContent, UITooltipPortal } from './overlay.runtime'
import { tooltipDelays } from './overlay-hover-delays'
import { useSharedOverlayTriggers, type SharedOverlayPosition, type SharedOverlaySlots } from './shared-overlay-triggers'

const props = withDefaults(defineProps<SharedOverlayPosition & {
  unmountOnExit?: boolean
  /** Pointer hover delay before the group opens, in milliseconds. */
  openDelay?: number
  /** Grace period for crossing between triggers and content, in milliseconds. */
  closeDelay?: number
  /** `false` renders the tooltip in place instead of in the portal target. */
  portal?: boolean
}>(), { side: 'top', sideOffset: 6, openDelay: tooltipDelays.openDelay, closeDelay: tooltipDelays.closeDelay, portal: true })
defineSlots<SharedOverlaySlots>()

const emit = defineEmits<{
  /** A request to open or close, from a trigger or the tooltip, before it is applied; `cancel()` refuses it. */
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
}>()

const panel = useTemplateRef<InstanceType<typeof UITooltipContent>>('panel')
const { active, anchor, open, close, trigger } = useSharedOverlayTriggers(
  () => actionElement(panel.value), details => emit('openChangeRequest', details), () => props,
)

// Sectile's tooltip uses the same runtime anchor binding as its positioned popover.
const placement = computed(() => ({ anchor: anchor.value, side: props.side, align: props.align, sideOffset: props.sideOffset }))
const handlers = defineComponentHandlers(UITooltip, {
  'update:open'(value) {
    if (!value) close()
  },
  'openChangeRequest'(details) {
    emit('openChangeRequest', details)
  },
})
</script>

<template>
  <UITooltip :open="open" :unmount-on-exit="props.unmountOnExit" v-bind="{ ...placement, ...handlers }">
    <slot :trigger="trigger" />
    <UITooltipPortal :disabled="!props.portal">
      <UITooltipContent ref="panel">
        <UITooltipArrow />
        <!-- An element of its own keeps the text at its final width while the tooltip resizes between triggers. -->
        <div v-if="active">
          <slot name="content" :value="active.value" :close="close">{{ active.value }}</slot>
        </div>
      </UITooltipContent>
    </UITooltipPortal>
  </UITooltip>
</template>
