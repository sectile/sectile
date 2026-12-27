<script setup lang="ts">
import { Search, Send } from '@lucide/vue'
</script>

<template>
  <div class="actions">
    <UIButton variant="outline" :icon="Search" aria-keyshortcuts="Control+K Meta+K">검색 <UIKbd shortcut="Mod+K" aria-hidden="true" /></UIButton>
    <UIButton :icon="Send" aria-keyshortcuts="Control+Enter Meta+Enter">보내기 <UIKbd shortcut="Mod+Enter" aria-hidden="true" /></UIButton>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}
</style>
