<script setup lang="ts">
import type { ChartSelection } from '@sectile/opus'
import { computed, shallowRef } from 'vue'
import Example, { samplesInSelection, slowRequests } from '../sources/chart-scatter-selection.vue'

const selection = shallowRef<ChartSelection>({ type: 'points', ids: [] })
const summary = computed(() => {
  const samples = samplesInSelection(selection.value)
  if (!samples.length) return '선택한 요청 없음'
  const mean = Math.round(samples.reduce((sum, row) => sum + row.latency, 0) / samples.length)
  return `선택 ${samples.length}건, 평균 응답 시간 ${mean}ms`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIButton size="sm" variant="outline" @click="selection = slowRequests">120ms 이상 선택</UIButton>
      <UIButton size="sm" variant="outline" :disabled="selection.type === 'points' && !selection.ids.length"
        @click="selection = { type: 'points', ids: [] }">선택 지우기</UIButton>
    </template>
    <Example v-model="selection" />
    <template #footer>
      <output>{{ summary }}</output>
    </template>
  </InternalExample>
</template>
