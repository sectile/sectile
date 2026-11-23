<script setup lang="ts">
import { DrawerContent, type DrawerPartProps } from "@sectile/vue/drawer";
import { overlayPanelRecipe } from "./overlay-recipe";

const { as, asChild, size = "md", block } = defineProps<DrawerPartProps & {
  as?: DrawerPartProps["as"];
  asChild?: boolean;
  size?: "sm" | "md" | "lg";
  block?: boolean;
}>();
</script>

<template>
  <DrawerContent
    :as="as" :as-child="asChild" v-bind="overlayPanelRecipe({ panel: 'sheet', size, block: block ? 'full' : undefined }).root"
  >
    <slot />
  </DrawerContent>
</template>
