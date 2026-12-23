<script setup lang="ts">
import { MoveDownIcon, MoveEndIcon, MoveIcon, MoveStartIcon, MoveUpIcon } from '../shared/icons'
import { ref, useId, useTemplateRef } from 'vue'
import { defineComponentHandlers } from '../../component-handlers'
import UIButton from '../button/UIButton.vue'
import UIIconButton from '../button/UIIconButton.vue'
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
  { x: -16, y: 0, icon: MoveStartIcon, message: 'moveLeft' },
  { x: 16, y: 0, icon: MoveEndIcon, message: 'moveRight' },
  { x: 0, y: -16, icon: MoveUpIcon, message: 'moveUp' },
  { x: 0, y: 16, icon: MoveDownIcon, message: 'moveDown' },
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
  <div ref="controls" class="opus-overlay-move-controls" @keydown.esc="closeControls" @focusout="leaveControls">
    <span ref="handle">
      <UIIconButton
        class="opus-overlay-move-handle" :label="label ?? messages.move" :icon="MoveIcon" variant="ghost" size="sm"
        :aria-expanded="expanded" :aria-controls="expanded ? id : undefined"
        v-bind="toggleHandlers" @pointerdown="move.down" @pointermove="move.pointerMove"
        @pointerup="move.finish($event)" @pointercancel="move.finish($event, true)" @lostpointercapture="move.finish($event, true)"
      />
    </span>
    <div v-if="expanded" :id="id" role="group" :aria-label="label ?? messages.move" class="opus-overlay-move-options">
      <UIIconButton v-for="step in steps" :key="step.message" :label="messages[step.message]" :icon="step.icon"
        variant="ghost" size="sm" @click="move.nudge(step.x, step.y)" />
      <UIButton variant="ghost" size="sm" @click="move.center()">{{ messages.moveToCenter }}</UIButton>
    </div>
  </div>
</template>

<style>
[data-opus-overlay-movable] {
  --opus-overlay-safe-top: env(safe-area-inset-top, 0px);
  --opus-overlay-safe-right: env(safe-area-inset-right, 0px);
  --opus-overlay-safe-bottom: env(safe-area-inset-bottom, 0px);
  --opus-overlay-safe-left: env(safe-area-inset-left, 0px);
  --opus-overlay-move-x: 0px;
  --opus-overlay-move-y: 0px;
  translate: var(--opus-overlay-move-x) var(--opus-overlay-move-y);
}

[data-opus-overlay-movable][data-placement="free"][data-part="content"] {
  translate: calc(-50% + var(--opus-overlay-move-x)) calc(-50% + var(--opus-overlay-move-y));
}

.opus-overlay-move-controls, .opus-overlay-move-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-2xs);
}

.opus-overlay-move-controls {
  padding: var(--opus-space-xs) var(--opus-space-sm);
  padding-inline-end: max(var(--opus-space-sm), var(--opus-dialog-close-edge, 0px));
}

.opus-overlay-move-handle {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

[data-opus-overlay-dragging] .opus-overlay-move-handle { cursor: grabbing; }
</style>
