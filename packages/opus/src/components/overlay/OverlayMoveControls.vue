<script setup lang="ts">
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Move } from '@lucide/vue'
import { ref, useId, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIButton from '../button/UIButton.vue'
import { useMessages } from '../shared/opus.messages'
import { useMovableOverlay, type OverlayMovePoint } from './overlay-drag-position'
import { overlayMessages } from './overlay.messages'

const props = defineProps<{
  layout?: HTMLElement | null | undefined
  label?: string | undefined
  savedPosition?: OverlayMovePoint | undefined
  takeOffset: () => { x: number; y: number }
}>()
const messages = useMessages('overlay', overlayMessages)
const expanded = ref(false)
const id = useId()
const controls = useTemplateRef<HTMLElement>('controls')
const move = useMovableOverlay(() => props.layout, () => expanded.value ? controls.value : null, props.takeOffset, () => props.savedPosition)
const steps = [
  { x: -16, y: 0, icon: ArrowLeft, message: 'moveLeft' },
  { x: 16, y: 0, icon: ArrowRight, message: 'moveRight' },
  { x: 0, y: -16, icon: ArrowUp, message: 'moveUp' },
  { x: 0, y: 16, icon: ArrowDown, message: 'moveDown' },
] as const

const toggleHandlers = defineComponentHandlers(UIButton, {
  click(event) {
    if (move.acceptClick(event)) expanded.value = !expanded.value
  },
})

function closeControls(event: KeyboardEvent) {
  if (!expanded.value) return
  expanded.value = false
  event.stopPropagation()
  move.handle.value?.querySelector('button')?.focus()
}

function leaveControls(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && controls.value?.contains(event.relatedTarget)) return
  expanded.value = false
}
</script>

<template>
  <div ref="controls" class="ui-overlay-move-controls" @keydown.esc="closeControls" @focusout="leaveControls">
    <span ref="handle">
      <UIButton
        class="ui-overlay-move-handle" :label="label ?? messages.move" :icon="Move" variant="ghost" size="sm"
        :aria-expanded="expanded" :aria-controls="expanded ? id : undefined"
        v-bind="toggleHandlers" @pointerdown="move.down" @pointermove="move.pointerMove"
        @pointerup="move.finish($event)" @pointercancel="move.finish($event, true)" @lostpointercapture="move.finish($event, true)"
      />
    </span>
    <div v-if="expanded" :id="id" role="group" :aria-label="label ?? messages.move" class="ui-overlay-move-options">
      <UIButton v-for="step in steps" :key="step.message" :label="messages[step.message]" :icon="step.icon"
        variant="ghost" size="sm" @click="move.nudge(step.x, step.y)" />
      <UIButton variant="ghost" size="sm" @click="move.center()">{{ messages.moveToCenter }}</UIButton>
    </div>
  </div>
</template>

<style>
[data-ui-overlay-movable] {
  --ui-overlay-safe-top: env(safe-area-inset-top, 0px);
  --ui-overlay-safe-right: env(safe-area-inset-right, 0px);
  --ui-overlay-safe-bottom: env(safe-area-inset-bottom, 0px);
  --ui-overlay-safe-left: env(safe-area-inset-left, 0px);
  --ui-overlay-move-x: 0px;
  --ui-overlay-move-y: 0px;
  translate: var(--ui-overlay-move-x) var(--ui-overlay-move-y);
}

[data-ui-overlay-movable][data-scope="dialog"][data-part="content"] {
  translate: calc(-50% + var(--ui-overlay-move-x)) calc(-50% + var(--ui-overlay-move-y));
}

.ui-overlay-move-controls, .ui-overlay-move-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2xs);
}

.ui-overlay-move-controls {
  padding: var(--ui-space-xs) var(--ui-space-sm);
  padding-inline-end: max(var(--ui-space-sm), var(--ui-dialog-close-edge, 0px));
}

.ui-overlay-move-handle {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

[data-ui-overlay-dragging] .ui-overlay-move-handle { cursor: grabbing; }
</style>
