<script setup lang="ts">
import { ref } from "vue";
import Example, { windowSize, formatMinute } from "../sources/chart-live-heatmap.vue";

const minute = ref(0);
const running = ref(false);
const playbackRate = ref(1);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="minute++">다음 분</UIButton>
      <PlaygroundChartPlayback v-model:running="running" v-model:rate="playbackRate" />
    </template>
    <Example v-model:minute="minute" :running :playback-rate="playbackRate" />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">최근 {{ windowSize }}분 ({{ formatMinute(minute) }}–{{ formatMinute(minute + windowSize - 1) }})</output>
    </template>
  </PlaygroundExample>
</template>
