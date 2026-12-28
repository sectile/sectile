<script setup lang="ts">
import { ref } from 'vue'
import Example, { initialWindow, minutesPerDay, number, time } from '../sources/chart-windowed-series.vue'

const visibleWindow = ref(initialWindow)

const sampleCount = ref(0)

const drawnPoints = ref(0)

defineOptions({ inheritAttrs: false })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:visible-window="visibleWindow" v-model:sample-count="sampleCount" v-model:drawn-points="drawnPoints" />
    <template #footer>
      <output v-if="drawnPoints" aria-live="off">
        {{ time.formatRange(visibleWindow.minimum, visibleWindow.maximum) }} UTC
        <br>
        캐시한 관측값 {{ number.format(sampleCount) }}개 ({{ sampleCount / minutesPerDay }}일),
        그린 점 {{ number.format(drawnPoints) }}개
      </output>
    </template>
  </InternalExample>
</template>
