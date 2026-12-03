<script setup lang="ts">
const ids = Array.from({ length: 50_000 }, (_, index) => index + 1);
</script>

<template>
  <UIVirtualList :items="ids" :get-i-d="id => id" :item-size="48" role="region" tabindex="0" aria-label="변경 기록">
    <template #item="{ value }">변경 기록 {{ value }}</template>
  </UIVirtualList>
</template>
