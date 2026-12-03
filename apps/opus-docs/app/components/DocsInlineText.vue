<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ text: string }>();
const parts = computed(() => props.text.split(/(`[^`\r\n]+`|<kbd>[^<>\r\n]+<\/kbd>)/g));
</script>

<template>
  <template v-for="(part, index) in parts" :key="index">
    <template v-if="index % 2 === 0">{{ part }}</template>
    <code v-else-if="part.startsWith('`')">{{ part.slice(1, -1) }}</code>
    <kbd v-else>{{ part.slice(5, -6) }}</kbd>
  </template>
</template>
