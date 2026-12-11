<script setup lang="ts">
import { Check } from '@lucide/vue'
</script>

<template>
  <div class="badge-tones" role="group" aria-label="배지 톤">
    <UIBadge>PDF</UIBadge>
    <UIBadge tone="accent">검토 중</UIBadge>
    <UIBadge tone="success" :icon="Check">검토 완료</UIBadge>
    <UIBadge tone="warning" dot>검토 대기</UIBadge>
    <UIBadge tone="danger">검토 실패</UIBadge>
  </div>
</template>

<style scoped>
.badge-tones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--opus-space-sm);
}
</style>
