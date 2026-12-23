<script setup lang="ts">
import type { PopupOpenChangeRequestDetails } from '@sectile/vue/popover'
import { useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { actionElement } from '../headless/action-source'
import { ControlledPopover } from './overlay-panel.composition'
import { UIPopoverContent, UIPopoverPortal } from './overlay.runtime'
import { useSharedOverlayTriggers, type SharedOverlayPosition, type SharedOverlaySlots } from './shared-overlay-triggers'

withDefaults(defineProps<SharedOverlayPosition & {
  label: string
  unmountOnExit?: boolean
  /** `false` renders the popover in place instead of in the portal target. */
  portal?: boolean
}>(), { side: 'bottom', portal: true })
defineSlots<SharedOverlaySlots & {
  /** Actions row at the end of the panel for the active trigger value, laid out like the popover content's actions. */
  actions?(state: { value: string; close(): void }): unknown
}>()

const emit = defineEmits<{
  /** A request to open or close, from a trigger or the popover, before it is applied; `cancel()` refuses it. */
  openChangeRequest: [details: PopupOpenChangeRequestDetails]
}>()

const panel = useTemplateRef<InstanceType<typeof UIPopoverContent>>('panel')
const { active, anchor, open, close, trigger, isTriggerEvent } = useSharedOverlayTriggers(
  () => actionElement(panel.value), details => emit('openChangeRequest', details),
)

const handlers = defineComponentHandlers(ControlledPopover, {
  'update:open'(value) {
    if (!value) close()
  },
  'openChangeRequest'(details) {
    // A press on a trigger is outside the panel, but the trigger group owns what it does.
    if (details.reason === 'interact-outside' && details.event && isTriggerEvent(details.event)) details.cancel()
    else emit('openChangeRequest', details)
  },
})
</script>

<template>
  <ControlledPopover
    :open="open"
    :label="label"
    :side="side"
    :auto-focus="false"
    :unmount-on-exit="unmountOnExit"
    v-bind="{
      ...(anchor === undefined ? {} : { anchor, restoreFocusTarget: anchor }),
      ...(align === undefined ? {} : { align }),
      ...(sideOffset === undefined ? {} : { sideOffset }),
      ...handlers,
    }"
  >
    <slot :trigger="trigger" />
    <UIPopoverPortal :disabled="!portal">
      <UIPopoverContent ref="panel" tabindex="-1">
        <slot v-if="active" name="content" :value="active.value" :close="close" />
        <template v-if="$slots['actions'] && active" #actions>
          <slot name="actions" :value="active.value" :close="close" />
        </template>
      </UIPopoverContent>
    </UIPopoverPortal>
  </ControlledPopover>
</template>
