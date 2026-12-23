<script setup lang="ts">
import { DrawerClose, DrawerContent, DrawerDescription, DrawerHandle, DrawerTitle, type DrawerPartProps } from '@sectile/vue/drawer'
import { inject } from 'vue'
import OverlayPanelClose from './OverlayPanelClose.vue'
import OverlayPanelSections from './OverlayPanelSections.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withAnimatedOverlayPart } from './overlay-part.motion'
import { withOverlayContentSlot } from './overlay-content-slot'
import { overlayPanelRoot } from './overlay.controller'

const SheetSurface = withOverlayContentSlot(withAnimatedOverlayPart(DrawerContent, {
  trackAnchor: false,
  panel: { sections: OverlayPanelSections, headings: [DrawerTitle, DrawerDescription], decorations: [DrawerHandle] },
}))

const { as, asChild, size, block, showClose = true, closeLabel } = defineProps<DrawerPartProps & {
  as?: DrawerPartProps['as']
  asChild?: boolean
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
  showClose?: boolean
  closeLabel?: string
}>()
const root = inject(overlayPanelRoot, undefined)
defineSlots<{ default?(): unknown; actions?(): unknown }>()
</script>

<template>
  <SheetSurface
    :as="as" :as-child="asChild"
    v-bind="{
      ...(asChild && $slots['default'] ? { adoptedSlot: $slots['default'] } : {}),
      ...overlayPanelRecipe({ panel: 'sheet', size, block: block ? 'full' : undefined }).root,
    }"
  >
    <slot />
    <template v-if="root?.swipe" #panelDecoration><DrawerHandle /></template>
    <template v-if="showClose && !root?.inline" #panelClose><OverlayPanelClose :part="DrawerClose" :label="closeLabel" /></template>
    <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
  </SheetSurface>
</template>
