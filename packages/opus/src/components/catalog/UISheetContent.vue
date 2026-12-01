<script setup lang="ts">
import { DrawerContent, type DrawerPartProps } from "@sectile/vue/drawer";
import { overlayPanelRecipe } from "./overlay-recipe";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { withOverlayContentSlot } from "./overlay-content-slot";

const SheetSurface = withOverlayContentSlot(withAnimatedOverlayPart(DrawerContent, { trackAnchor: false, panel: true }));

const { as, asChild, size = "md", block } = defineProps<DrawerPartProps & {
  as?: DrawerPartProps["as"];
  asChild?: boolean;
  size?: "sm" | "md" | "lg";
  block?: boolean;
}>();
defineSlots<{ default?(): unknown; actions?(): unknown }>();
</script>

<template>
  <SheetSurface
    :as="as" :as-child="asChild" :adopted-slot="asChild ? $slots.default : undefined"
    v-bind="overlayPanelRecipe({ panel: 'sheet', size, block: block ? 'full' : undefined }).root"
  >
    <slot />
    <template v-if="$slots.actions" #actions><slot name="actions" /></template>
  </SheetSurface>
</template>
