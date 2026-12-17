<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import { actionElement } from '../headless/action-source'
import { UIPopover, UIPopoverContent, UIPopoverPortal } from './overlay.runtime'
import { useSharedOverlayTriggers, type SharedOverlayPosition, type SharedOverlaySlots } from './shared-overlay-triggers'

withDefaults(defineProps<SharedOverlayPosition & { label: string; unmountOnExit?: boolean }>(), { side: 'bottom' })
defineSlots<SharedOverlaySlots & {
  /** Actions row at the end of the panel for the active trigger value, laid out like the popover content's actions. */
  actions?(state: { value: string; close(): void }): unknown
}>()

const panel = useTemplateRef<InstanceType<typeof UIPopoverContent>>('panel')
const { active, anchor, open, close, trigger, isTriggerEvent } = useSharedOverlayTriggers(() => actionElement(panel.value))

const handlers = defineComponentHandlers(UIPopover, {
  'update:open'(value) {
    if (!value) close()
  },
  'interactOutside'(event) {
    if (isTriggerEvent(event.originalEvent)) event.preventDefault()
  },
})
</script>

<template>
  <UIPopover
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
    <UIPopoverPortal>
      <UIPopoverContent ref="panel" tabindex="-1">
        <slot v-if="active" name="content" :value="active.value" :close="close" />
        <template v-if="$slots['actions'] && active" #actions>
          <slot name="actions" :value="active.value" :close="close" />
        </template>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
