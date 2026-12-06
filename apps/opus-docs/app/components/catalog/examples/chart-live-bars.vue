<script setup lang="ts">
import { computed, ref, watch } from "vue";
import Example, { hourlyRequests } from "../sources/chart-live-bars.vue";

const step = ref(0);
const running = ref(false);
const playbackRate = ref(1);

const resultStep = ref(step.value);
const latest = computed(() => hourlyRequests(resultStep.value).at(-1)!);

watch([step, running], ([value, playing], _, onCleanup) => {
  if (!playing) {
    resultStep.value = value;
    return;
  }
  // Let the chart measure its viewport before the result text changes the layout.
  const frame = requestAnimationFrame(() => { resultStep.value = value; });
  onCleanup(() => cancelAnimationFrame(frame));
}, { flush: "post" });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="step++">집계 추가</UIButton>
      <PlaygroundChartPlayback v-model:running="running" v-model:rate="playbackRate" />
    </template>
    <Example v-model:step="step" :running :playback-rate="playbackRate" />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">{{ latest.hour }}에 {{ latest.count }}건 집계 중</output>
    </template>
  </PlaygroundExample>
</template>
