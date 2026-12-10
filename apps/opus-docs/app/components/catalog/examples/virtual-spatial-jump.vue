<script setup lang="ts">
import { ref } from "vue";
import Example from "../sources/virtual-spatial-jump.vue";

const current = ref<number>();
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:current="current" />
    <template #footer>
      <output aria-live="polite">{{ current ? `선반 ${current} 위치` : '창고 선반 6,000개' }}</output>
    </template>
  </PlaygroundExample>
</template>
