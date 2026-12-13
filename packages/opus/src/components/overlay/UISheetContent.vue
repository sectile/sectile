<script setup lang="ts">
import { DrawerContent, DrawerDescription, DrawerHandle, DrawerTitle, type DrawerPartProps } from '@sectile/vue/drawer'
import OverlayPanelSections from './OverlayPanelSections.vue'
import { overlayPanelRecipe } from './overlay-panel.style'
import { withAnimatedOverlayPart } from './overlay-part.motion'
import { withOverlayContentSlot } from './overlay-content-slot'

const SheetSurface = withOverlayContentSlot(withAnimatedOverlayPart(DrawerContent, {
  trackAnchor: false,
  panel: { sections: OverlayPanelSections, headings: [DrawerTitle, DrawerDescription], decorations: [DrawerHandle] },
}))

const { as, asChild, size, block } = defineProps<DrawerPartProps & {
  as?: DrawerPartProps['as']
  asChild?: boolean
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
}>()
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
    <template v-if="$slots['actions']" #actions><slot name="actions" /></template>
  </SheetSurface>
</template>
