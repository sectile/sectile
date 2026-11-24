<script setup lang="ts">
import { DrawerContent, type DrawerPartProps } from "@sectile/vue/drawer";
import { overlayPanelRecipe } from "./overlay-recipe";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { withOverlayContentSlot } from "./overlay-content-slot";

const SheetSurface = withOverlayContentSlot(withAnimatedOverlayPart(DrawerContent, { frame: true, trackAnchor: false }));

const { as, asChild, size = "md", block } = defineProps<DrawerPartProps & {
  as?: DrawerPartProps["as"];
  asChild?: boolean;
  size?: "sm" | "md" | "lg";
  block?: boolean;
}>();
</script>

<template>
  <SheetSurface
    :as="as" :as-child="asChild" :adopted-slot="asChild ? $slots.default : undefined"
    v-bind="overlayPanelRecipe({ panel: 'sheet', size, block: block ? 'full' : undefined }).root"
  >
    <slot />
  </SheetSurface>
</template>
