<script setup lang="ts">
import { ref, shallowRef, useTemplateRef } from "vue";
import Example, { initialLatest } from "../sources/chart-live-series.vue";

const latest = shallowRef(initialLatest);

const running = ref(false);
const playbackRate = ref(1);

const updateLabel = ref("초기 관측");

const series = useTemplateRef<InstanceType<typeof Example>>("series");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="series?.reviseLatest()">최근 값 수정</UIButton>
      <UIButton size="sm" variant="outline" :disabled="running" @click="series?.appendSample()">새 관측 추가</UIButton>
      <PlaygroundChartPlayback v-model:running="running" v-model:rate="playbackRate" />
    </template>
    <Example ref="series" v-model:update-label="updateLabel" v-model:latest-reading="latest" :running :playback-rate="playbackRate" />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">{{ updateLabel }}, 관측 #{{ latest.id + 1 }} ({{ latest.count }}건)</output>
    </template>
  </PlaygroundExample>
</template>
