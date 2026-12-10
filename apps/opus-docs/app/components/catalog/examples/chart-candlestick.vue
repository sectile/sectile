<script setup lang="ts">
import { ref, shallowRef, useTemplateRef } from "vue";
import Example, { initialLatest, format } from "../sources/chart-candlestick.vue";

const latest = shallowRef(initialLatest);
const running = ref(false);
const playbackRate = ref(1);
const candles = useTemplateRef<InstanceType<typeof Example>>("candles");
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="candles?.updateCandle()">현재 봉 갱신</UIButton>
      <UIButton size="sm" variant="outline" :disabled="running" @click="candles?.appendCandle()">다음 봉 추가</UIButton>
      <PlaygroundChartPlayback v-model:running="running" v-model:rate="playbackRate" />
    </template>
    <Example ref="candles" v-model:latest-reading="latest" :running :playback-rate="playbackRate" />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">
        <strong>{{ format.format(latest.date) }}</strong> 시가 {{ latest.open }}, 고가 {{ latest.high }}, 저가 {{ latest.low }}, 종가 {{ latest.close }}
      </output>
    </template>
  </PlaygroundExample>
</template>
