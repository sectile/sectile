<script setup lang="ts">
defineProps<{ id: string; title: string; description?: string; omitFromOutline?: boolean }>();
</script>

<template>
  <h3 :id="id" :data-playground-heading="omitFromOutline ? 'example' : ''" tabindex="-1">{{ title }}</h3>
  <p v-if="description"><DocsInlineText :text="description" /></p>
</template>

<style scoped>
h3 {
  margin: 0;
  font-size: var(--playground-example-title-size);
  font-weight: 680;
  letter-spacing: var(--playground-section-title-tracking);
  overflow-wrap: anywhere;
}

p {
  margin: 0.625rem 0 0;
  color: var(--ui-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
