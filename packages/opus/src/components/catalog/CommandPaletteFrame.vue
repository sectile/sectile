<script setup lang="ts">
import { UIDialog } from "./panel-composition";

defineProps<{
  dialog: boolean;
  open: boolean;
  title: string;
  inputElement?: HTMLElement;
}>();
const emit = defineEmits<{ "update:open": [open: boolean] }>();
defineSlots<{
  default?(): unknown;
  trigger?(): unknown;
}>();
</script>

<template>
  <UIDialog v-if="dialog" :open="open" :title="title" :initial-focus="inputElement" :show-close="false"
    panel-class="ui-command-palette-dialog" @update:open="emit('update:open', $event)">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
    <template #body><slot /></template>
  </UIDialog>
  <slot v-else />
</template>

<style>
.ui-command-palette-dialog.ui-dialog-panel:not([hidden]) {
  --ui-command-palette-top: clamp(var(--ui-space-lg), 10dvh, 6rem);
  --ui-dialog-padding: var(--ui-space-lg);

  inset: var(--ui-command-palette-top) auto auto 50%;
  translate: -50% 0;
  inline-size: min(44rem, calc(100vi - 2 * var(--ui-space-lg)));
  max-block-size: calc(100dvh - var(--ui-command-palette-top) - var(--ui-space-lg));
}
</style>
