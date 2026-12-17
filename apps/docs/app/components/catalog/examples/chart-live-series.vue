<script setup lang="ts">
import { useActionBinding } from '@sectile/opus'
import { computed, ref } from 'vue'
import Example, { requestSamples } from '../sources/chart-live-series.vue'

const step = ref(0)
const running = ref(false)
const playbackRate = ref(1)

const latest = computed(() => requestSamples(step.value).at(-1)!)
const corrected = computed(() => step.value % 2 === 1)
const updateLabel = computed(() => step.value === 0 ? '초기 관측' : corrected.value ? '최근 값 수정' : '새 관측 추가')

function appendSample() {
  step.value += corrected.value ? 1 : 2
}

// Correcting makes the button unavailable; it stays focusable instead of dropping keyboard focus.
const correctSample = useActionBinding({
  pending: false,
  canInvoke: () => !running.value && !corrected.value,
  invoke: () => { step.value++ },
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" :action="correctSample">최근 값 수정</UIButton>
      <UIButton size="sm" variant="outline" :disabled="running" @click="appendSample">새 관측 추가</UIButton>
      <InternalChartPlayback v-model:running="running" v-model:rate="playbackRate" :interval="500" @tick="step++" />
    </template>
    <Example :step />
    <template #footer>
      <output :aria-live="running ? 'off' : 'polite'">{{ updateLabel }}, 관측 #{{ latest.id + 1 }} ({{ latest.count }}건)</output>
    </template>
  </InternalExample>
</template>
