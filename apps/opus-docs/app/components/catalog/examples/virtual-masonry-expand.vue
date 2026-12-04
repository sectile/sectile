<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-masonry-expand.vue";

const expanded = ref<number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:expanded="expanded" />
    <template #footer>
      <output aria-live="polite">{{ expanded ? `메모 ${expanded}번 열림` : '열린 메모 없음' }}</output>
    </template>
  </PlaygroundExample>
</template>
