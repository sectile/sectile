<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import Example, { type Observation } from '../sources/chart-live-scatter.vue'

const observation = shallowRef<Observation>()
const phase = ref(0)
const running = ref(false)
const playbackRate = ref(1)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :disabled="running" @click="phase++">다음 관측</UIButton>
      <InternalChartPlayback v-model:running="running" v-model:rate="playbackRate" :interval="760" @tick="phase++" />
    </template>
    <Example v-model:observation="observation" :phase />
    <template #footer>
      <output v-if="observation" :aria-live="running ? 'off' : 'polite'">
        관측 #{{ observation.phase + 1 }} ({{ observation.points }}점), X축 0–{{ observation.maximumLoad }}건, Y축 0–{{ observation.maximumLatency }}ms
      </output>
    </template>
  </InternalExample>
</template>
