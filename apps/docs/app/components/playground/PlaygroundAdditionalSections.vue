<script setup lang="ts">
const route = useRoute()
const restoringHistory = import.meta.client && useNuxtApp().$isDocsHistoryNavigation()
// Let the router scroll to anchors and saved positions after the full layout is mounted.
const waitForPosition = Boolean(route.hash || route.query.code || restoringHistory)
</script>

<template>
  <Suspense :suspensible="waitForPosition">
    <div><slot /></div>
    <template #fallback>
      <p class="playground-additional-sections__status" role="status">사용법을 불러오는 중입니다.</p>
    </template>
  </Suspense>
</template>

<style scoped>
.playground-additional-sections__status {
  margin-block: var(--opus-space-lg);
  color: var(--opus-color-text-muted);
}
</style>
