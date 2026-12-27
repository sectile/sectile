<script setup lang="ts">
import { computed } from 'vue'

// Inline markup of a guide description: `code`, <kbd>key</kbd> and [label](#example-id) for a link to another example.
const props = defineProps<{ text: string }>()
const parts = computed(() => props.text.split(/(`[^`\r\n]+`|<kbd>[^<>\r\n]+<\/kbd>|\[[^\]\r\n]+\]\([^)\s]+\))/g))
const link = (part: string) => {
  const split = part.indexOf('](')
  return { label: part.slice(1, split), to: part.slice(split + 2, -1) }
}
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <template v-if="index % 2 === 0">{{ part }}</template>
    <code v-else-if="part.startsWith('`')">{{ part.slice(1, -1) }}</code>
    <UIKbd v-else-if="part.startsWith('<kbd>')">{{ part.slice(5, -6) }}</UIKbd>
    <NuxtLink v-else :to="link(part).to">{{ link(part).label }}</NuxtLink>
  </template>
</template>
