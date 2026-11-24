<script setup lang="ts">
import { DialogClose, DialogContent, type DialogPartProps } from "@sectile/vue/dialog";
import DialogLayout from "./DialogLayout.vue";
import OverlayPanelClose from "./OverlayPanelClose.vue";
import { overlayPanelRecipe } from "./overlay-recipe";

const { as, asChild, showClose = true, closeLabel = "닫기", movable, moveLabel } = defineProps<DialogPartProps & {
  showClose?: boolean;
  closeLabel?: string;
  movable?: boolean;
  moveLabel?: string;
}>();
defineSlots<{
  default?(): unknown;
  "footer-leading"?(): unknown;
  actions?(): unknown;
}>();
</script>

<template>
  <DialogContent :as="as" :as-child="asChild" v-bind="overlayPanelRecipe({
    surface: asChild ? undefined : 'dialog',
    close: !asChild && showClose ? 'visible' : undefined,
  }).root">
    <slot v-if="asChild" />
    <DialogLayout v-else animate-size :movable="movable" :move-label="moveLabel">
      <slot />
      <template v-if="$slots['footer-leading']" #footer-leading><slot name="footer-leading" /></template>
      <template v-if="$slots.actions" #actions><slot name="actions" /></template>
      <template v-if="showClose" #close>
        <OverlayPanelClose :part="DialogClose" :label="closeLabel" />
      </template>
    </DialogLayout>
  </DialogContent>
</template>
