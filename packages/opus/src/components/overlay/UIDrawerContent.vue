<script setup lang="ts">
import { DrawerClose, DrawerContent, DrawerDescription, DrawerHandle, DrawerTitle, type DrawerPartProps } from '@sectile/vue/drawer'
import DialogLayout from './DialogLayout.vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withOverlayContentSlot } from './overlay-content-slot'

const Content = withOverlayContentSlot(DrawerContent)
const headings = [DrawerTitle, DrawerDescription]
const decorations = [DrawerHandle]

const { as, asChild, showClose = true, closeLabel } = defineProps<DrawerPartProps & {
  showClose?: boolean
  closeLabel?: string
}>()

defineSlots<{
  default?(): unknown
  'footer-leading'?(): unknown
  actions?(): unknown
}>()
</script>

<template>
  <Content :as="as" :as-child="asChild" :adopted-slot="asChild ? $slots['default'] : undefined" v-bind="overlayPanelRecipe({
    panel: 'drawer',
    surface: asChild ? undefined : 'dialog',
    close: !asChild && showClose ? 'visible' : undefined,
  }).root">
    <DialogLayout v-if="!asChild" animate-size :headings="headings" :decorations="decorations">
      <slot />
      <template v-if="$slots['footer-leading']" #footer-leading><slot name="footer-leading" /></template>
      <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
      <template v-if="showClose" #close>
        <OverlayPanelClose :part="DrawerClose" :label="closeLabel" />
      </template>
    </DialogLayout>
  </Content>
</template>
