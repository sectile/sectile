<script setup lang="ts">
import { DialogClose, DialogContent, DialogDescription, DialogTitle, type DialogPartProps } from '@sectile/vue/dialog'
import DialogLayout from './DialogLayout.vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withOverlayContentSlot } from './overlay-content-slot'

const Content = withOverlayContentSlot(DialogContent)

const { as, asChild, showClose = true, closeLabel, closeDisabled, movable, moveLabel, rememberPosition } = defineProps<DialogPartProps & {
  showClose?: boolean
  closeLabel?: string
  closeDisabled?: boolean
  movable?: boolean
  moveLabel?: string
  rememberPosition?: boolean
}>()
const savedPosition = { x: 0, y: 0 }
const headings = [DialogTitle, DialogDescription]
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
    <DialogLayout v-if="!asChild" animate-size :headings="headings" :movable="movable" :move-label="moveLabel"
      :saved-position="rememberPosition ? savedPosition : undefined">
      <slot />
      <template v-if="$slots['footer-leading']" #footer-leading><slot name="footer-leading" /></template>
      <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
      <template v-if="showClose" #close>
        <OverlayPanelClose :part="DialogClose" :label="closeLabel" :disabled="closeDisabled" />
      </template>
    </DialogLayout>
  </Content>
</template>
