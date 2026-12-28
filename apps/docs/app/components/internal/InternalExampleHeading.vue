<script setup lang="ts">
defineProps<{ id: string; title: string; description?: string }>()
</script>

<template>
  <h3 :id="id" data-internal-heading tabindex="-1">{{ title }}</h3>
  <p v-if="description"><InternalInlineText :text="description" /></p>
</template>

<style scoped>
h3 {
  margin: 0;
  font-size: var(--internal-example-title-size);
  font-weight: var(--opus-font-weight-semibold);
  letter-spacing: var(--internal-section-title-tracking);
  overflow-wrap: anywhere;
}

p {
  margin: var(--opus-space-sm) 0 0;
  color: var(--opus-color-text-muted);
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
