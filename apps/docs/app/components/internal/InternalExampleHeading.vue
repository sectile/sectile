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
  font-weight: 680;
  letter-spacing: var(--internal-section-title-tracking);
  overflow-wrap: anywhere;
}

p {
  margin: 0.625rem 0 0;
  color: var(--opus-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
