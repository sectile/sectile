<script setup lang="ts">
import { ref } from "vue";
import Example, { windowSize, formatMinute } from "../sources/chart-live-heatmap.vue";

const minute = ref(0);
const running = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="running = !running">{{ running ? "일시정지" : "재생" }}</UIButton>
    </template>
    <Example v-model:minute="minute" :running />
    <template #footer>
      <output aria-live="off">최근 {{ windowSize }}분 ({{ formatMinute(minute) }}–{{ formatMinute(minute + windowSize - 1) }})</output>
    </template>
  </PlaygroundExample>
</template>
