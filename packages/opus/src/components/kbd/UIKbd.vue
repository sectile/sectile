<script setup lang="ts">
import { shortcutText, useApplePlatform } from '../headless/shortcut-text'

defineProps<{
  /** The shortcut as `useShortcuts` takes it, such as `Mod+K`. Other text stays as it is written. */
  shortcut?: string
}>()
defineSlots<{ default?(): unknown }>()
const apple = useApplePlatform()
</script>

<template>
  <kbd class="opus-kbd"><slot>{{ shortcut && shortcutText(shortcut, apple) }}</slot></kbd>
</template>

<style scoped>
.opus-kbd {
  --_ui-kbd-size: calc(var(--opus-font-size-caption) + 2 * var(--opus-space-xs));

  display: inline-grid;
  flex: none;
  box-sizing: border-box;
  place-items: center;
  min-inline-size: var(--_ui-kbd-size);
  block-size: var(--_ui-kbd-size);
  padding-inline: var(--opus-space-xs);
  border-radius: var(--opus-radius-xs);
  background: var(--opus-kbd-fill, var(--opus-color-fill));
  color: var(--opus-kbd-ink, var(--opus-color-text-muted));
  font: var(--opus-font-weight-regular) var(--opus-font-size-caption) / 1 var(--opus-font-sans);
  vertical-align: middle;
  white-space: nowrap;
}
</style>
