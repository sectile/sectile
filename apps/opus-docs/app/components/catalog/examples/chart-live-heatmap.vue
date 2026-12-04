<script setup lang="ts">
import { ref } from "vue";
import Example, { windowSize, formatMinute } from "../sources/chart-live-heatmap.vue";

const minute = ref(0);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:minute="minute" />
    <template #footer>
      <output aria-live="off">최근 {{ windowSize }}분 ({{ formatMinute(minute) }}–{{ formatMinute(minute + windowSize - 1) }})</output>
    </template>
  </PlaygroundExample>
</template>
