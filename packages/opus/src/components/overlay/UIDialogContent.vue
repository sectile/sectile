<script setup lang="ts">
import { DialogClose, DialogContent, DialogDescription, DialogHandle, DialogTitle, type DialogPartProps } from '@sectile/vue/dialog'
import { inject, watch } from 'vue'
import DialogLayout from './DialogLayout.vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withOverlayContentSlot } from './overlay-content-slot'
import { overlaySheet } from './overlay-sheet'
import { overlayPanelRoot } from './overlay.controller'

const Content = withOverlayContentSlot(DialogContent)

const { as, asChild, showClose = true, closeLabel, movable, moveLabel, rememberPosition } = defineProps<DialogPartProps & {
  showClose?: boolean
  closeLabel?: string
  movable?: boolean
  moveLabel?: string
  rememberPosition?: boolean
}>()
const savedPosition = { x: 0, y: 0 }
const headings = [DialogTitle, DialogDescription]
const decorations = [DialogHandle]
const root = inject(overlayPanelRoot, undefined)
const sheet = inject(overlaySheet, undefined)
// The position outlives the move controls while the dialog is a sheet, but not the opening it was made in.
watch(() => root?.open, (open) => {
  if (open && !rememberPosition) Object.assign(savedPosition, { x: 0, y: 0 })
})
defineSlots<{
  default?(): unknown
  'footer-leading'?(): unknown
  actions?(): unknown
}>()
</script>

<template>
  <Content :as="as" :as-child="asChild" :adopted-slot="asChild ? $slots['default'] : undefined" v-bind="overlayPanelRecipe({
    surface: asChild ? undefined : 'dialog',
    close: !asChild && showClose ? 'visible' : undefined,
  }).root">
    <DialogLayout v-if="!asChild" animate-size :headings="headings" :decorations="decorations"
      :movable="movable && !sheet?.presented" :move-label="moveLabel"
      :saved-position="rememberPosition || root ? savedPosition : undefined">
      <slot />
      <template v-if="sheet?.presented" #decoration><DialogHandle /></template>
      <template v-if="$slots['footer-leading']" #footer-leading><slot name="footer-leading" /></template>
      <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
      <template v-if="showClose" #close>
        <OverlayPanelClose :part="DialogClose" :label="closeLabel" />
      </template>
    </DialogLayout>
  </Content>
</template>
