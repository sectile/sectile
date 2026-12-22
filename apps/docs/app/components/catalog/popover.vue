<script setup lang="ts">
import { SlidersHorizontal } from '@lucide/vue'
</script>

<template>
  <UIPopover trigger-label="팝오버 열기" :trigger-icon="SlidersHorizontal" title="팝오버" close-button>
    <template #body><WireframePlaceholder block size="sm" /></template>
  </UIPopover>
</template>
