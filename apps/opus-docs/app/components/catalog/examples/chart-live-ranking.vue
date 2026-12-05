<script setup lang="ts">
import { computed, ref } from "vue";
import Example, { trafficAt } from "../sources/chart-live-ranking.vue";

const hour = ref(0);
const running = ref(false);
const playbackRate = ref(1);

const leader = computed(() => trafficAt(hour.value).toSorted((a, b) => a.users - b.users).at(-1)!);

const timeLabel = computed(() => `${8 + hour.value % 16}:00`);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="hour++">다음 시간대</UIButton>
      <PlaygroundChartPlayback v-model:running="running" v-model:rate="playbackRate" />
    </template>
    <Example v-model:hour="hour" :running :playback-rate="playbackRate" />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">{{ timeLabel }} 1위 {{ leader.name }} {{ leader.users }}명</output>
    </template>
  </PlaygroundExample>
</template>
